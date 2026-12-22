import { writeFile, mkdir } from 'node:fs/promises'
import jpeg from 'jpeg-js'
import { brushwork, fur, render, snowfall } from './detail.mjs'
import { base, crisp, flow, fur as coat, shapes } from './sample/fox-base.mjs'

const size = 1024, inner = base.replace(/^<svg[^>]*>|<\/svg>$/g, '')
const wrap = s => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${s}</svg>`
const strokes = brushwork(base, { size })
const [body, chest, earL, earR, head] = fur(base, coat, flow, { size })
const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(77)
// Snow caught in the coat and a drift in front.
let settled = ''
for (let i = 0; i < 330; i++) {
  const top = i < 190, u = (rnd() + rnd() + rnd()) / 1.5 - 1
  const x = top ? 512 + u * 190 : 180 + rnd() * 660
  const y = top ? 266 + u * u * 95 + rnd() ** 2.6 * 95 : 720 + rnd() * 240
  settled += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.8 + rnd() ** 2 * 3.4).toFixed(1)}" fill="#fff" opacity="${(0.5 + rnd() * 0.45).toFixed(2)}"/>`
}
const drift = `<path d="M0 968C120 930 240 948 360 960C480 972 560 940 700 950C840 958 930 930 1024 944L1024 1024L0 1024Z" fill="#f3f6fc"/><path d="M0 1000C200 972 420 1000 620 984C800 972 900 988 1024 976L1024 1024L0 1024Z" fill="#d5dff0"/>`
const full = wrap(inner + strokes + body + chest + earL + earR + head + crisp + settled + drift + snowfall({ size }))
await mkdir('../assets', { recursive: true }); await mkdir('out', { recursive: true })
await writeFile('out/fox-base.svg', base); await writeFile('out/fox-base.png', render(base, size).asPng())
await writeFile('out/fox-detailed.svg', full)
const png = render(full, size).asPng()
await writeFile('out/fox-full.png', png)
await writeFile('../assets/sample.png', render(full, 960).asPng())
// Small enough to sit inside the card's SVG (131,072 characters in all, base64 included).
for (const [name, width, limit] of [['card', 800, 129000], ['reveal', 480, 82000]]) {
  const { pixels, width: w, height: h } = render(full, width)
  let quality = 92, data
  do data = jpeg.encode({ data: pixels, width: w, height: h }, (quality -= 2)).data
  while (Math.ceil(data.length / 3) * 4 > limit)
  await writeFile(`../assets/sample-${name}.jpg`, data)
  console.log(name, width, 'quality', quality, data.length >> 10, 'KB')
}
console.log('strokes', (full.match(/<path/g) || []).length, 'svg KB', full.length >> 10, 'png KB', png.length >> 10)
