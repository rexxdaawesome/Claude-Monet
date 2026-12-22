// A glossy 3D ball: real sphere geometry, lit patch by patch, drawn as SVG, then PNG.
import { mkdir, writeFile } from 'node:fs/promises'
import { render } from './detail.mjs'
const C = [512, 470], R = 300, f = v => v.toFixed(1)
const norm = v => { const m = Math.hypot(...v); return v.map(x => x / m) }
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t)
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const light = norm([-0.55, 0.75, 0.62]), half = norm([light[0], light[1], light[2] + 1])
const ax = 0.5, az = -0.42
const turn = ([x, y, z]) => { const X = x * Math.cos(az) - y * Math.sin(az), Y = x * Math.sin(az) + y * Math.cos(az); return [X, Y * Math.cos(ax) - z * Math.sin(ax), Y * Math.sin(ax) + z * Math.cos(ax)] }
const paint = [[64, 112, 172], [222, 214, 204], [226, 128, 148], [222, 214, 204], [128, 108, 190], [222, 214, 204]]
// Patches twist with the panels, so every panel edge is a clean line.
const at = (lat, turnBy) => { const lon = turnBy - 0.82 * Math.sin(lat * 1.5) + 0.62; return turn([Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)]) }
const N = 170, M = 540
let patches = ''
for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
  const a = -Math.PI / 2 + (i * Math.PI) / N, b = a + Math.PI / N, c = (j * 2 * Math.PI) / M, d = c + (2 * Math.PI) / M
  const lat = (a + b) / 2, n = at(lat, (c + d) / 2)
  if (n[2] < -0.03) continue
  const s = ((j + 0.5) / M) * 6, k = Math.floor(s), u = s - k
  let col = paint[k]
  const seam = Math.min(u, 1 - u), cap = step(1.27, 1.285, Math.abs(lat))
  col = mix(mix(col, [40, 44, 70], 0.5 * (1 - step(0, 0.03, seam))), [222, 214, 204], cap)
  const diff = Math.max(0, dot(n, light)), sky = 0.5 + 0.5 * n[1], z = Math.max(0, n[2]), rim = (1 - z) ** 3.2
  const amb = mix([0.3, 0.27, 0.34], [0.46, 0.5, 0.6], sky), bounce = Math.max(0, -n[1]) ** 1.6 * 0.24
  const spec = Math.max(0, dot(n, half)) ** 40 * 46
  col = col.map((v, q) => v * (amb[q] + diff * [0.72, 0.69, 0.63][q] + bounce * [1, 0.86, 0.8][q]) + spec + rim * [70, 84, 116][q] * (0.35 + sky * 0.8))
  const rgb = '#' + col.map(v => Math.max(0, Math.min(255, v | 0)).toString(16).padStart(2, '0')).join('')
  const p = [at(a, c), at(a, d), at(b, d), at(b, c)].map(v => `${f(C[0] + v[0] * R)} ${f(C[1] - v[1] * R)}`)
  patches += `<path d="M${p.join('L')}Z" fill="${rgb}" stroke="${rgb}"/>`
}
const blur = (id, s) => `<filter id="${id}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${s}"/></filter>`
const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1024 1024" width="1024" height="1024"><defs>
<linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfd6e4"/><stop offset="1" stop-color="#f3eeec"/></linearGradient>
<linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eee8e8"/><stop offset="1" stop-color="#c9cbd9"/></linearGradient>
<radialGradient id="glow" cx=".28" cy=".2" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="win" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity=".35"/></linearGradient>
<linearGradient id="fade" x1="0" y1="770" x2="0" y2="930" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<mask id="fm" maskUnits="userSpaceOnUse" x="0" y="768" width="1024" height="256"><rect y="768" width="1024" height="256" fill="url(#fade)"/></mask>
<clipPath id="ball"><circle cx="512" cy="470" r="300"/></clipPath>${blur('b40', 40)}${blur('b16', 16)}${blur('b7', 7)}${blur('b2', 1.6)}${blur('b30', 30)}</defs>
<rect width="1024" height="1024" fill="url(#wall)"/><rect x="-300" y="640" width="1624" height="700" fill="url(#floor)" filter="url(#b40)"/><rect width="1024" height="1024" fill="url(#glow)"/>
<g mask="url(#fm)"><g filter="url(#b7)"><g transform="matrix(1 0 0 -1 0 1540)"><g id="s">${patches}</g></g></g></g>
<ellipse cx="640" cy="800" rx="330" ry="52" fill="#4b4f78" opacity=".42" filter="url(#b40)"/><ellipse cx="548" cy="780" rx="180" ry="26" fill="#2b2c4c" opacity=".6" filter="url(#b16)"/><ellipse cx="516" cy="771" rx="70" ry="8" fill="#14142a" opacity=".8" filter="url(#b7)"/>
<g clip-path="url(#ball)"><circle cx="512" cy="470" r="299"  fill="#8d93b0"/>${patches}
<path d="M345 300C372 256 412 228 458 214L476 262C436 276 404 300 382 334Z" fill="url(#win)" filter="url(#b2)"/>
<path d="M334 320L370 351C360 368 353 385 348 404L306 388C312 363 321 340 334 320Z" fill="url(#win)" opacity=".75" filter="url(#b2)"/>
<path d="M690 660C742 612 772 552 780 486" stroke="#fff" stroke-width="12" stroke-linecap="round" fill="none" opacity=".35" filter="url(#b7)"/>
<path d="M360 712C450 772 574 772 664 712" stroke="#ffe9e0" stroke-width="16" fill="none" opacity=".35" filter="url(#b7)"/></g>
</svg>`
await mkdir('out', { recursive: true })
await writeFile('out/ball.png', render(svg, 1536).asPng())
console.log('patches', (patches.match(/<path/g)).length)
