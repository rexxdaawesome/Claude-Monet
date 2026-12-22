// Finishes an SVG file as the mod does: node try.mjs drawing.svg out.png [width]
import { readFileSync, writeFileSync } from 'node:fs'
import { clean, paint, png } from '../hooks/detail.mjs'
import { initWasm } from '../hooks/vendor/resvg.mjs'
const [file, to, width = 1280] = process.argv.slice(2), text = readFileSync(file, 'utf8')
await initWasm(readFileSync(new URL('../hooks/vendor/resvg.wasm', import.meta.url)))
const [, , w, h] = text.match(/viewBox="([^"]*)"/)[1].split(/[\s,]+/).map(Number), size = { width: w, height: h }
const start = performance.now(), steps = paint(clean(text, size), size, Number(width))
let step; do step = steps.next(); while (!step.done)
const bytes = png(step.value); writeFileSync(to, bytes)
console.log(to, Math.round(performance.now() - start), 'ms', bytes.length >> 10, 'KB')
