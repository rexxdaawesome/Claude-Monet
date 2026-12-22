// SVG -> details -> PNG.
// 1. render the base drawing  2. read its colours and edges  3. paint strokes that follow them  4. render again
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { initWasm, Resvg } from '@resvg/resvg-wasm'

const require = createRequire(import.meta.url)
await initWasm(await readFile(require.resolve('@resvg/resvg-wasm/index_bg.wasm')))

export function render(svg, width) {
  return new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render()
}

const random = seed => () => (seed = (seed * 48271) % 2147483647) / 2147483647
const clamp = v => (v < 0 ? 0 : v > 255 ? 255 : v)
const hex = (r, g, b) => '#' + [r, g, b].map(v => (clamp(v) | 0).toString(16).padStart(2, '0')).join('')
const f = v => v.toFixed(1)

function blur(a, w, h, r) {
  const t = new Float32Array(a.length), o = new Float32Array(a.length), n = 2 * r + 1
  for (let y = 0; y < h; y++) {
    let s = 0
    for (let x = -r; x <= r; x++) s += a[y * w + Math.min(w - 1, Math.max(0, x))]
    for (let x = 0; x < w; x++) { t[y * w + x] = s / n; s += a[y * w + Math.min(w - 1, x + r + 1)] - a[y * w + Math.max(0, x - r)] }
  }
  for (let x = 0; x < w; x++) {
    let s = 0
    for (let y = -r; y <= r; y++) s += t[Math.min(h - 1, Math.max(0, y)) * w + x]
    for (let y = 0; y < h; y++) { o[y * w + x] = s / n; s += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x] }
  }
  return o
}

// The direction edges run in, everywhere: strokes laid along it keep the drawing's forms.
function edges(px, w, h) {
  const L = new Float32Array(w * h)
  for (let i = 0; i < L.length; i++) L[i] = 0.3 * px[i * 4] + 0.59 * px[i * 4 + 1] + 0.11 * px[i * 4 + 2]
  const xx = new Float32Array(w * h), yy = new Float32Array(w * h), xy = new Float32Array(w * h)
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, gx = L[i + 1] - L[i - 1], gy = L[i + w] - L[i - w]
    xx[i] = gx * gx; yy[i] = gy * gy; xy[i] = gx * gy
  }
  const [a, b, c] = [xx, yy, xy].map(m => blur(blur(m, w, h, 7), w, h, 7))
  return { angle: i => 0.5 * Math.atan2(2 * c[i], a[i] - b[i]) + Math.PI / 2, energy: i => Math.sqrt(a[i] + b[i]) }
}

// Loose, broken-colour brushwork over the whole picture, finer where there is more to see.
export function brushwork(svg, { size, seed = 5, skip } = {}) {
  const img = render(svg, size), { width: w, height: h } = img, px = img.pixels, e = edges(px, w, h), rnd = random(seed)
  const out = []
  for (const [n, len, wid, min, op, jit] of [[2600, 46, 11, 0, 0.35, 12], [6500, 24, 5, 0, 0.45, 14], [9000, 13, 2.2, 3, 0.6, 16]]) {
    for (let k = 0; k < n; k++) {
      const x = rnd() * w, y = rnd() * h, i = (y | 0) * w + (x | 0)
      if (e.energy(i) < min || skip?.(x, y)) continue
      const t = e.energy(i) < 1.2 ? (rnd() - 0.5) * 0.5 : e.angle(i) + (rnd() - 0.5) * 0.35
      const l = len * (0.5 + rnd()) / 2, dx = Math.cos(t) * l, dy = Math.sin(t) * l, c = (rnd() - 0.5) * jit * 2, v = (rnd() - 0.5) * jit
      out.push(`<path d="M${f(x - dx)} ${f(y - dy)}Q${f(x + dy * 0.25)} ${f(y - dx * 0.25)} ${f(x + dx)} ${f(y + dy)}" stroke="${hex(px[i * 4] + c + v, px[i * 4 + 1] + c, px[i * 4 + 2] + c - v)}" stroke-width="${f(wid * (0.6 + rnd() * 0.7))}" opacity="${op}"/>`)
    }
  }
  return `<g fill="none" stroke-linecap="round">${out.join('')}</g>`
}

// Fur: tapered hairs that follow the drawing's own flow notes, root to tip.
export function fur(svg, regions, flow, { size, seed = 11 }) {
  const px = render(svg, size).pixels, rnd = random(seed)
  const dir = (x, y) => {
    let a = 0, b = 0
    for (const [gx, gy, dx, dy] of flow) {
      const d = (gx - x) ** 2 + (gy - y) ** 2 + 60, m = Math.hypot(dx, dy), q = 1 / (d * d)
      a += (dx / m) * q; b += (dy / m) * q
    }
    const m = Math.hypot(a, b) || 1
    return [a / m, b / m]
  }
  return regions.map(({ d, n, len, w }) => {
    const mask = render(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}"><path d="${d}" fill="#000"/></svg>`, size).pixels
    const roots = []
    for (let tries = 0; roots.length < n && tries < n * 12; tries++) {
      const x = rnd() * size, y = rnd() * size
      if (mask[((y | 0) * size + (x | 0)) * 4 + 3] > 128) roots.push([x, y])
    }
    // Tips overlap the roots of the hair in front, as on a real coat.
    const hairs = roots.map(([x, y]) => { const [a, b] = dir(x, y); return { x, y, a, b, z: x * a + y * b } })
    hairs.sort((p, q) => rnd() - 0.5)
    let s = ''
    hairs.forEach(({ x, y, a, b }, k) => {
      const i = ((y | 0) * size + (x | 0)) * 4, late = k / hairs.length
      const l = len * (0.55 + rnd() * 0.75), bend = (rnd() - 0.5) * l * 0.35, half = (w * (0.6 + rnd() * 0.6)) / 2
      const tx = x + a * l - b * bend, ty = y + b * l + a * bend, mx = x + a * l * 0.5 + b * bend * 0.3, my = y + b * l * 0.5 - a * bend * 0.3
      // Under-hairs darker and cooler, top hairs catching the light.
      const v = (rnd() - 0.62 + late * 0.35) * 74, warm = (rnd() - 0.5) * 16
      const col = hex(px[i] + v + warm, px[i + 1] + v * 0.9, px[i + 2] + v * 0.8 - warm)
      s += `<path d="M${f(x - b * half)} ${f(y + a * half)}Q${f(mx - b * half)} ${f(my + a * half)} ${f(tx)} ${f(ty)}Q${f(mx + b * half)} ${f(my - a * half)} ${f(x + b * half)} ${f(y - a * half)}Z" fill="${col}" opacity="${f(0.55 + rnd() * 0.4)}"/>`
    })
    return `<g>${s}</g>`
  })
}

export function snowfall({ size, n = 330, seed = 23 }) {
  const rnd = random(seed)
  let s = '<defs><radialGradient id="flake"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>'
  for (let k = 0; k < n; k++) {
    const z = rnd() ** 5, r = 1.5 + z * 15
    s += `<ellipse cx="${f(rnd() * size)}" cy="${f(rnd() * size)}" rx="${f(r)}" ry="${f(r * 1.12)}" fill="url(#flake)" opacity="${f(0.9 - z * 0.45)}"/>`
  }
  return s
}
