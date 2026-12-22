// Draws the card's SVGs in Chromium, light and dark, as a contact sheet: node preview.mjs
import { readFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dots, notice, picture, reveal } from '../hooks/card.ts'
const { chromium } = createRequire(import.meta.url)('playwright')
const S = { width: 480, height: 480 }, b64 = n => readFileSync(new URL(`../assets/sample-${n}.jpg`, import.meta.url)).toString('base64')
const D = dots(S, 'Generating image…', 'Still painting…'), R = reveal(S, b64('reveal')), P = picture(S, b64('card'))
console.log('characters', { dots: D.length, reveal: R.length, picture: P.length })
const shots = [['dots', D, 800], ['dots', D, 2600], ['late', D, 21000], ['reveal', R, 120], ['reveal', R, 330], ['reveal', R, 560], ['picture', P, 0], ['stopped', notice(S, 'Stopped'), 0]]
const page = await (await chromium.launch()).newPage({ viewport: { width: 2000, height: 2000 } })
// One sandboxed frame each, as in the app: a drawing's styles must not reach its neighbours.
const frame = svg => `<iframe sandbox="allow-same-origin" srcdoc="${('<style>body{margin:0}svg{display:block}</style>' + svg).replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"></iframe>`
await page.setContent(['#ffffff', '#1f1e1d'].map(bg => `<div style="background:${bg};display:grid;grid-template-columns:repeat(4,480px);gap:16px;padding:16px">${shots.map(([, s]) => frame(s)).join('')}</div>`).join('') + '<style>body{margin:0}iframe{border:0;width:480px;height:480px}</style>')
await Promise.all(page.frames().slice(1).map((f, i) => f.evaluate(t => {
  const svg = document.querySelector('svg'); svg.pauseAnimations(); svg.setCurrentTime(t / 1000)
  document.getAnimations().forEach(a => { a.pause(); a.currentTime = t })
}, shots[i % shots.length][2])))
mkdirSync(new URL('out/', import.meta.url), { recursive: true })
await page.screenshot({ path: new URL('out/card.png', import.meta.url).pathname })
await page.context().browser().close()
