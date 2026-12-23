// The card in Chromium, light and dark, each drawing in a sandboxed frame that blocks embedded photos: node preview.mjs drawing.svg...
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dots, picture, reveal, room } from '../hooks/card.ts'
import { clean, finish } from '../hooks/detail.mjs'
import { initWasm } from '../hooks/vendor/resvg.mjs'
const { chromium } = createRequire(import.meta.url)('playwright')
await initWasm(readFileSync(new URL('../hooks/vendor/resvg.wasm', import.meta.url)))
const S = { width: 648, height: 648 }, C = { width: 1024, height: 1024 }, shots = [[dots(S, 'Generating image…', 'Still painting…'), 2600]]
for (const file of process.argv.slice(2)) {
  const steps = finish({ svg: clean(readFileSync(file, 'utf8'), C), size: C, width: 1280, room: room(S) })
  let step; do step = steps.next(); while (!step.done)
  shots.push([reveal(S, C, step.value.art), 420], [picture(S, C, step.value.art), 0])
}
console.log('characters', shots.map(s => s[0].length))
const page = await (await chromium.launch()).newPage({ viewport: { width: 664 * shots.length + 16, height: 1360 } })
const head = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><style>body{margin:0}</style>'
const frame = svg => `<iframe sandbox="allow-same-origin" srcdoc="${(head + svg).replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"></iframe>`
await page.setContent(['#fff', '#1f1e1d'].map(bg => `<div style="background:${bg};display:flex;gap:16px;padding:16px">${shots.map(s => frame(s[0])).join('')}</div>`).join('') + '<style>body{margin:0}iframe{border:0;width:648px;height:648px;flex:none}</style>')
await Promise.all(page.frames().slice(1).map((f, i) => f.evaluate(t => document.getAnimations().forEach(a => { a.pause(); a.currentTime = t }), shots[i % shots.length][1])))
await page.screenshot({ path: new URL('out/card.png', import.meta.url).pathname })
await page.context().browser().close()
