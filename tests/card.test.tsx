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

for (const surface of ['desktop', 'vscode', 'mobile'] as const) {
  test(`${surface}: dots, then the picture, in a card of one size`, async ($, on) => {
    on('fs.read', () => ({ value: { base64: 'QUJD' } }) as never)
    const running = await $.ui.mount(row(surface, { isRunning: true }))
    const before = (await running.find({ type: 'Svg' }))!.props.source as string
    expect(before.includes('Generating image…')).toBe(true)
    expect(before.length < 131072).toBe(true)
    await running.unmount()

    const done = await $.ui.mount(row(surface, { output: 'done' }))
    const after = (await done.find({ type: 'Svg' }))!.props.source as string
    expect(after.includes('data:image/jpeg;base64,QUJD')).toBe(true)
    expect(box(after)).toBe(box(before))
    await done.unmount()
  })
}

test('stopping shows Stopped in the same card', async $ => {
  const ui = await $.ui.mount(row('desktop', { isErrored: true, isInterrupted: true }))
  const source = (await ui.find({ type: 'Svg' }))!.props.source as string
  expect(source.includes('>Stopped<')).toBe(true)
  expect(source.includes('<image')).toBe(false)
  await ui.unmount()
})

test('the tool waits, then answers without claiming a picture was made', async ($, on) => {
  const clock = mock.clock(on)
  const call = $.tool.call({ tool: TOOL, tool_use_id: 'call-1', prompt: 'a fox' } as never)
  await clock.advance(5000)
  const answer = JSON.stringify(await call)
  expect(answer.includes('No image was generated')).toBe(true)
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

test('the terminal draws the picture with Image', async ($, on) => {
  on('fs.read', () => ({ value: { base64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==' } }) as never)
  const ui = await $.ui.mount({ ...row('desktop', { output: 'done' }), surface: 'terminal' } as const)
  expect(await ui.find({ type: 'Image' })).toBeDefined()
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
