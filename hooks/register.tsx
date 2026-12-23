import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import { RULES, ask } from './artist'
import { REVEAL_MS, dots, notice, picture, reveal, room } from './card'
import { clean, finish, toBase64, vector } from './detail.mjs'
import type { Finished, Job, Shape } from './detail.mjs'
import { initWasm } from './vendor/resvg.mjs'

const TOOL = 'mcp__monet__generate_image'
const MINUTE = 60_000

type Aspect = 'square' | 'landscape' | 'portrait'
const ASPECTS: Record<Aspect, { canvas: Shape; card: Shape; png: number; rows: number }> = {
  square: { canvas: { width: 1024, height: 1024 }, card: { width: 648, height: 648 }, png: 1280, rows: 28 },
  landscape: { canvas: { width: 1536, height: 1024 }, card: { width: 720, height: 480 }, png: 1536, rows: 19 },
  portrait: { canvas: { width: 1024, height: 1536 }, card: { width: 480, height: 720 }, png: 1024, rows: 42 },
}
const aspectOf = (input: unknown): Aspect => {
  const asked = (input as { aspect?: string } | undefined)?.aspect
  return asked === 'landscape' || asked === 'portrait' ? asked : 'square'
}

// Every way it can fail, in one plain sentence. The card finds its sentence in the call's own output.
const FAILED = {
  limit: 'Claude has hit a usage limit. Try again later.',
  slow: 'The drawing took too long, so it was stopped.',
  reach: 'Claude could not be reached. Nothing was drawn.',
  broken: 'The drawing came back broken. Nothing was saved.',
  nothing: 'There is no earlier picture here to edit.',
} as const

/** What a finished card is redrawn from, beside the pictures. */
type Saved = { path: string; prompt: string; aspect: Aspect; svg: string; art?: string }

const revealing = atom({ plugin: 'monet', key: 'revealing' } as const, [])
const last = atom({ plugin: 'monet', key: 'last' } as const, '')

let ready: Promise<unknown> | undefined

async function folder($: EngineInterface) {
  const home = (await $.env.get('HOME')) ?? (await $.env.get('USERPROFILE')) ?? '.'
  return `${home}/.claude/monet`
}

async function saved($: EngineInterface, id: string): Promise<Saved | undefined> {
  try {
    return JSON.parse(await $.fs.read(`${await folder($)}/cards/${id.replace(/[^\w-]/g, '')}.json`)) as Saved
  } catch {
    return undefined
  }
}

/** A readable name that no picture has yet. */
async function freeName($: EngineInterface, prompt: string) {
  const day = new Date(await $.clock.now()).toISOString().slice(0, 10)
  const skip = new Set(['a', 'an', 'the', 'of', 'in', 'on', 'with', 'and', 'at', 'to', 'its', 'is'])
  const words = prompt.toLowerCase().match(/[a-z0-9]+/g) ?? []
  const slug = words.filter(word => !skip.has(word)).slice(0, 5).join('-') || 'picture'
  const base = `${await folder($)}/images/${day}-${slug}`
  let path = `${base}.png`
  for (let n = 2; await $.fs.exists(path); n++) path = `${base}-${n}.png`
  return path
}

/**
 * Runs the finishing step in a process of its own, which takes a few seconds. Code inside a mod runs
 * many times slower. Undefined when this computer has neither Node nor Bun.
 */
async function helper($: EngineInterface, job: Job, path: string, signal: AbortSignal) {
  await $.fs.write(`${await folder($)}/images/.keep`, '')
  for (const runtime of ['node', 'bun']) {
    let ran: { exitCode: number; stdout: string; stderr: string }
    try {
      ran = await $.process.run([runtime, `${$.plugin.root}/hooks/helper.mjs`, path], { stdin: JSON.stringify(job), timeoutMs: 2 * MINUTE })
    } catch {
      signal.throwIfAborted()
      continue
    }
    signal.throwIfAborted()
    if (ran.exitCode === 0) return JSON.parse(ran.stdout) as Pick<Finished, 'art'>
    $.ui.log(`${runtime} helper failed: ${ran.stderr.slice(0, 300)}`, { to: 'debug' })
  }
  return undefined
}

/** The same step inside the mod, at half size. */
async function inside($: EngineInterface, job: Job, signal: AbortSignal) {
  ready ??= $.wasm.compile('./vendor/resvg.wasm').then(module => initWasm(module))
  await ready
  const steps = finish(job)
  let step = steps.next()
  // Short rests, so other cards keep drawing and Esc is heard.
  for (; !step.done; step = steps.next()) await $.clock.sleep(1, { signal })
  return step.value
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await update($, revealing, () => [])
    await $.tool.register({
      name: 'generate_image',
      title: 'Claude Monet',
      description:
        'Makes a picture and shows it large in the conversation, in its own card. ALWAYS use this for any request to make, draw, generate, render or change an image, picture, illustration, drawing, icon or artwork, including "make a 3D ball" or "now at night". Never make a picture any other way: no SVG or code in the reply, no scripts that write image files, no files sent to the user. Make one picture unless the user asks for more; for several, call it once for each, at the same time. ' +
        'The user already sees the picture when it returns: do not read, open or send the file, do not describe the picture and do not repeat its path. Reply with one short line at most. If it fails, say so and do not call it again unless the user asks.',
      inputSchema: {
        type: 'object',
        properties: {
          prompt: {
            type: 'string',
            description:
              'A full description of the picture: subject, pose, setting, light, colours, mood and style. Expand a short request, and keep everything the user specified. For an edit, say what changes.',
          },
          name: { type: 'string', description: 'Two to four plain words for the file name, such as "fox in snow".' },
          aspect: { type: 'string', enum: ['square', 'landscape', 'portrait'], description: 'Default square. An edit keeps the shape of the picture it changes.' },
          edit_last: { type: 'boolean', description: 'True to change the newest picture in this conversation instead of making a new one.' },
        },
        required: ['prompt'],
      },
      isDeferred: false,
      isConcurrencySafe: true,
    })

    return next(e)
  })

  on('tool.call', { tool: TOOL }, async ($, e, next) => {
    const { prompt, name, edit_last: isEdit } = e as unknown as { prompt: string; name?: string; edit_last?: boolean }
    const id = e.tool_use_id
    const before = isEdit ? await saved($, await read($, last)) : undefined
    if (isEdit && !before) return { deny: FAILED.nothing }
    const aspect = before?.aspect ?? aspectOf(e)
    const { canvas, card, png: width } = ASPECTS[aspect]

    // One request, never repeated by itself.
    const reply = await $.model.complete(
      {
        model: await $.session.model(),
        system: RULES,
        prompt: ask(prompt, canvas, before?.svg),
        maxTokens: 40_000,
        effort: 'medium',
        thinking: true,
        timeoutMs: 5 * MINUTE,
      },
      { signal: next.signal },
    )
    if (!reply.isAnswered) {
      if (reply.reason === 'aborted') return { deny: FAILED.slow }
      return { deny: reply.reason === 'api-error' && reply.status === 429 ? FAILED.limit : FAILED.reach }
    }
    const svg = clean(reply.text, canvas)
    if (!svg) return { deny: FAILED.broken }

    const path = await freeName($, name || prompt)
    const job: Job = { svg, size: canvas, width, room: room(card) }
    try {
      let done = await helper($, job, path, next.signal)
      if (!done) {
        const small = await inside($, { ...job, width: Math.round(canvas.width / 2) }, next.signal)
        await $.fs.write(path, { base64: toBase64(small.file) }, { ifVersion: 0 })
        done = small
      }
      if (!done.art) return { deny: FAILED.broken }
      const made: Saved = { path, prompt, aspect, svg, art: done.art }
      await $.fs.write(`${await folder($)}/cards/${id.replace(/[^\w-]/g, '')}.json`, JSON.stringify(made))
    } catch (error) {
      if (next.signal.aborted) throw error
      $.ui.log(`could not finish a drawing: ${String(error).slice(0, 300)}`, { to: 'debug' })
      return { deny: FAILED.broken }
    }

    await update($, last, () => id)
    await update($, revealing, list => [...list, id])
    $.clock.after(REVEAL_MS + 500, () => update($, revealing, list => list.filter(one => one !== id)))

    return { result: `The picture is on screen, in its card. Saved as ${path}` }
  })

  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    if (e.props.tool !== TOOL) return next(e)
    const { isRunning, isErrored, isInterrupted, tool_use_id: id, input, output } = e.props
    const isEdit = (input as { edit_last?: boolean } | undefined)?.edit_last === true
    const label = isEdit ? 'Editing image…' : 'Generating image…'
    const isDone = !isRunning && !isErrored && !isInterrupted
    const made = isDone ? await saved($, id) : undefined
    const before = isEdit && !made ? await saved($, await read($, last)) : undefined
    const { card, rows } = ASPECTS[made?.aspect ?? before?.aspect ?? aspectOf(input)]
    const said = typeof output === 'string' ? output : JSON.stringify(output ?? '')
    const sentence = isInterrupted
      ? 'Stopped'
      : isDone
        ? 'This picture is no longer on this computer.'
        : (Object.values(FAILED).find(one => said.includes(one)) ?? 'The picture could not be made.')

    if (e.surface === 'terminal') {
      const { Box, Image, Text } = $.ui.resolve(e)
      if (made) {
        const { base64 } = await $.fs.read(made.path, { as: 'bytes' })
        // A tree holds at most 2 MiB of picture.
        if (base64.length < 2_700_000) return <Image source={{ png: base64 }} columns={60} rows={rows} alt={made.prompt} />
      }
      return (
        <Box width={60} height={rows} borderStyle="round" borderDimColor paddingX={1}>
          <Text dimColor>{isRunning ? label : made ? `Saved: ${made.path}` : sentence}</Text>
        </Box>
      )
    }

    const { Box, Svg } = $.ui.resolve(e)
    const art = made && (made.art ?? vector(made.svg, ASPECTS[made.aspect].canvas, room(card)))
    const isAppearing = art !== undefined && (await read($, revealing)).includes(id)
    const canvas = ASPECTS[made?.aspect ?? 'square'].canvas
    const [source, alt] = isRunning
      ? [dots(card, label, 'Still painting…'), label]
      : art === undefined
        ? [notice(card, sentence), sentence]
        : [(isAppearing ? reveal : picture)(card, canvas, art), made?.prompt ?? label]
    // Left edge of the conversation, at a firm size. A phone fits the drawing to its own width.
    const size = e.surface === 'mobile' ? {} : { width: card.width, height: card.height }
    return (
      <Box width="100%" flexDirection="column" alignItems="flex-start">
        <Svg source={source} alt={alt} {...size} isInteractive />
      </Box>
    )
  })

  // The card is the whole experience: no result block under it, no folding into a count line.
  on('ui.render', { component: 'ToolResult' }, async ($, e, next) => {
    if (e.props.tool !== TOOL) return next(e)
    const { Box } = $.ui.resolve(e)
    return <Box />
  })

  on('ui.render', { component: 'ToolGroup' }, async ($, e, next) =>
    e.props.calls.some(call => call.tool === TOOL)
      ? next({ ...e, props: { ...e.props, isExpanded: true } })
      : next(e),
  )
}
