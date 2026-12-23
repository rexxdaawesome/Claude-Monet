import { expect, mock, test } from 'claude-code/testing'

const TOOL = 'mcp__monet__generate_image'
const row = (surface: 'desktop' | 'vscode' | 'mobile', props: object) =>
  ({
    plugin: 'monet',
    surface,
    component: 'ToolUse',
    requestId: 'call-1',
    props: {
      tool_use_id: 'call-1',
      tool: TOOL,
      input: { prompt: 'a fox in the snow' },
      isRunning: false,
      isErrored: false,
      isInterrupted: false,
      ...props,
    },
  }) as const
const box = (svg: string) => svg.match(/viewBox="[^"]*" width="\d+" height="\d+"/)?.[0]

const DRAWING =
  '<svg viewBox="0 0 1024 1024" data-finish="painted"><rect width="1024" height="1024" fill="#9ab"/><path d="M300 300L700 300L700 700L300 700Z" fill="#c63" data-fur="30" data-lie="0,1"/><g id="crisp"><circle cx="500" cy="500" r="20"/></g></svg>'
const PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
const answer = (text: string) => ({ isAnswered: true, text, usage: {}, model: 'x' })

/** Files in memory, a home folder, and a model that says `reply`. */
function world(on: any, reply: unknown, hasNode = true) {
  on('ui.log', (_: unknown, e: any) => ({ value: undefined }))
  const files = new Map<string, any>()
  mock.env(on, { HOME: '/home/me' })
  on('clock.sleep', () => ({ value: undefined }) as never)
  on('clock.after', () => ({ value: undefined }) as never)
  on('clock.now', () => ({ value: 1798000000000 }) as never)
  const asked: any[] = []
  on('process.run', (_: unknown, e: any) => {
    if (!hasNode) throw new Error('ENOENT')
    expect(JSON.stringify(e.argv).includes('<svg')).toBe(false)
    files.set(e.argv[2], { base64: PNG })
    return { value: { exitCode: 0, stdout: JSON.stringify({ art: '<circle id="ball" r="9"/>' }), stderr: '' } }
  })
  on('session.model', () => ({ value: 'opus' }))
  on('model.complete', (_: unknown, e: any) => (asked.push(e), { value: reply }))
  on('fs.exists', (_: unknown, e: any) => ({ value: files.has(e.path) }))
  on('fs.write', (_: unknown, e: any) => (files.set(e.path, e.data ?? e.content ?? e.text ?? (e.base64 && { base64: e.base64 })), { value: { isSet: true, version: 1 } }))
  on('fs.read', (_: unknown, e: any) => {
    if (!files.has(e.path)) throw new Error('ENOENT')
    return { value: files.get(e.path) }
  })
  return { files, asked }
}
const draw = ($: any, input: object, id = 'call-1') => $.tool.call({ tool: TOOL, tool_use_id: id, ...input })
const sourceOf = async (ui: any) => (await ui.find({ type: 'Svg' }))!.props.source as string

test('a request becomes a PNG and the same card shows it', async ($, on) => {
  const { files, asked } = world(on, answer(DRAWING))
  const said = JSON.stringify(await draw($, { prompt: 'a fox in the snow' }))
  expect(said.includes('on screen')).toBe(true)
  expect(asked.length).toBe(1)
  const path = [...files.keys()].find(name => name.endsWith('.png'))!
  expect(/^\/home\/me\/\.claude\/monet\/images\/\d{4}-\d\d-\d\d-fox-snow\.png$/.test(path)).toBe(true)
  for (const surface of ['desktop', 'vscode', 'mobile'] as const) {
    const running = await $.ui.mount(row(surface, { isRunning: true }))
    const before = await sourceOf(running)
    await running.unmount()
    const done = await $.ui.mount(row(surface, { output: 'done' }))
    const after = await sourceOf(done)
    await done.unmount()
    expect(before.includes('Generating image…')).toBe(true)
    expect(after.includes('id="ball"') && !/<image|data:/.test(after)).toBe(true)
    expect(after.length <= 131072 && before.length <= 131072).toBe(true)
    expect(box(after)).toBe(box(before))
  }
})

test('an edit sends the last drawing back and never overwrites', async ($, on) => {
  const { files, asked } = world(on, answer(DRAWING))
  await draw($, { prompt: 'a fox', aspect: 'square' })
  await draw($, { prompt: 'a fox', edit_last: true }, 'call-2')
  expect(JSON.stringify(asked[1]).includes('data-fur')).toBe(true)
  expect([...files.keys()].filter(name => name.endsWith('.png')).length).toBe(2)
})

const failures: [string, unknown, string][] = [
  ['a usage limit', { isAnswered: false, reason: 'api-error', status: 429, usage: {} }, 'usage limit'],
  ['no connection', { isAnswered: false, reason: 'api-error', usage: {} }, 'could not be reached'],
  ['a timeout', { isAnswered: false, reason: 'aborted', usage: {} }, 'took too long'],
  ['a reply with no drawing', answer('Sorry, no.'), 'came back broken'],
]
for (const [name, reply, words] of failures)
  test(`${name} is one sentence in the card, asked once, nothing saved`, async ($, on) => {
    const { files, asked } = world(on, reply)
    const said = JSON.stringify(await draw($, { prompt: 'a fox' }))
    expect(said.includes(words)).toBe(true)
    expect(asked.length).toBe(1)
    expect([...files.keys()].filter(name => name.endsWith('.png')).length).toBe(0)
    const ui = await $.ui.mount(row('desktop', { isErrored: true, output: said }))
    const source = await sourceOf(ui)
    expect(source.includes(words) && !source.includes('<image')).toBe(true)
    await ui.unmount()
  })

test('stopping shows Stopped in the same card', async $ => {
  const ui = await $.ui.mount(row('desktop', { isErrored: true, isInterrupted: true }))
  expect((await sourceOf(ui)).includes('>Stopped<')).toBe(true)
  await ui.unmount()
})

test('the terminal draws the picture with Image', async ($, on) => {
  const { files } = world(on, answer(DRAWING))
  await draw($, { prompt: 'a fox' })
  const ui = await $.ui.mount({ ...row('desktop', { output: 'done' }), surface: 'terminal' } as const)
  expect(await ui.find({ type: 'Image' })).toBeDefined()
  await ui.unmount()
})

test("another tool's row is left alone", async ($, on) => {
  on('ui.render', { component: 'ToolUse' }, async ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>its own row</Text>
  })
  const ui = await $.ui.mount(row('desktop', { tool: 'Bash', input: { command: 'ls' } }))
  expect(await ui.find({ type: 'Svg' })).toBeUndefined()
  await ui.unmount()
})

test('no result block, and a group holding our call unfolds', async ($, on) => {
  const seen: boolean[] = []
  on('ui.render', { component: 'ToolGroup' }, async ($, e) => {
    seen.push(e.props.isExpanded)
    const { Text } = $.ui.resolve(e)
    return <Text>group</Text>
  })
  const result = await $.ui.mount({
    plugin: 'monet', surface: 'desktop', component: 'ToolResult', requestId: 'call-1',
    props: { tool_use_id: 'call-1', tool: TOOL, output: 'done', isErrored: false },
  } as never)
  expect(await result.find({ type: 'Text' })).toBeUndefined()
  await result.unmount()
  for (const tool of [TOOL, 'Read']) {
    const group = await $.ui.mount({
      plugin: 'monet', surface: 'desktop', component: 'ToolGroup', requestId: tool,
      props: { calls: [{ tool, tool_use_id: 'call-1', input: {} }], isActive: false, isExpanded: false },
    } as never)
    await group.unmount()
  }
  expect(seen).toEqual([true, false])
})

test('the card is large, at the left edge, and holds no embedded photo', async ($, on) => {
  world(on, answer(DRAWING))
  await draw($, { prompt: 'a ball' })
  const ui = await $.ui.mount(row('desktop', { output: 'done' }))
  const svg = (await ui.find({ type: 'Svg' }))!.props
  expect(svg.width).toBe(648)
  expect(svg.height).toBe(648)
  expect(svg.source.includes('preserveAspectRatio="xMinYMin meet"')).toBe(true)
  expect(/<image|data:/.test(svg.source)).toBe(false)
})
