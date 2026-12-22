import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import { REVEAL_MS, dots, notice, picture, reveal } from './card'

// Stage 1: the card alone. No picture is made yet: after a fake wait it shows a bundled test picture, and says so.
const TOOL = 'mcp__monet__generate_image'
const FAKE_WAIT_MS = 5000
const SIZE = { width: 480, height: 480 }
const COLUMNS = 60
const ROWS = 28
const ALT = 'Test picture: a fox in the snow'
const CAPTION = 'Test picture. Nothing was generated.'

const revealing = atom({ plugin: 'monet', key: 'revealing' } as const, [])

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await update($, revealing, () => [])
    await $.tool.register({
      name: 'generate_image',
      title: 'Claude Monet',
      description:
        'TEST BUILD: shows the image card with a bundled test picture, whatever the prompt. Use it when the user asks to see or test the Claude Monet card. The card is already on screen afterwards: reply with one short line at most, and do not describe the picture.',
      inputSchema: {
        type: 'object',
        properties: { prompt: { type: 'string', description: 'What the picture should show.' } },
        required: ['prompt'],
      },
      isDeferred: false,
      isConcurrencySafe: true,
    })

    return next(e)
  })

  on('tool.call', { tool: TOOL }, async ($, e, next) => {
    await $.clock.sleep(FAKE_WAIT_MS, { signal: next.signal })
    const id = e.tool_use_id
    await update($, revealing, list => [...list, id])
    $.clock.after(REVEAL_MS + 500, () => update($, revealing, list => list.filter(one => one !== id)))

    return { result: 'The card now shows the bundled test picture. No image was generated.' }
  })

  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    if (e.props.tool !== TOOL) return next(e)
    const { isRunning, isErrored, isInterrupted, tool_use_id: id } = e.props
    const isStopped = isErrored || isInterrupted
    const sentence = isInterrupted ? 'Stopped' : 'The card could not finish.'

    if (e.surface === 'terminal') {
      const { Box, Image, Text } = $.ui.resolve(e)
      if (!isRunning && !isStopped) {
        const { base64 } = await $.fs.read(`${$.plugin.root}/assets/sample.png`, { as: 'bytes' })
        return (
          <Box flexDirection="column">
            <Image source={{ png: base64 }} columns={COLUMNS} rows={ROWS} alt={ALT} />
            <Text dimColor>{CAPTION}</Text>
          </Box>
        )
      }
      return (
        <Box flexDirection="column">
          <Box width={COLUMNS} height={ROWS} borderStyle="round" borderDimColor flexDirection="column" paddingX={1}>
            <Text dimColor>{isStopped ? sentence : 'Generating image…'}</Text>
          </Box>
          <Text> </Text>
        </Box>
      )
    }

    const { Box, Svg, Text } = $.ui.resolve(e)
    const card = (source: string, alt: string, caption: string) => (
      <Box flexDirection="column" gap={0.5}>
        <Svg source={source} alt={alt} isInteractive />
        <Text size="caption" dimColor>
          {caption}
        </Text>
      </Box>
    )
    // The caption's row is there from the start, so the card keeps its height.
    if (isRunning) return card(dots(SIZE, 'Generating image…', 'Still painting…'), 'Generating image…', ' ')
    if (isStopped) return card(notice(SIZE, sentence), sentence, ' ')

    const isAppearing = (await read($, revealing)).includes(id)
    const file = isAppearing ? 'sample-reveal.jpg' : 'sample-card.jpg'
    const { base64 } = await $.fs.read(`${$.plugin.root}/assets/${file}`, { as: 'bytes' })
    return card((isAppearing ? reveal : picture)(SIZE, base64), ALT, CAPTION)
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
