// Finishes one drawing outside the mod: node helper.mjs <new png>, with the job as JSON on standard input.
// Answers the card's two small pictures as JSON. Never overwrites a file.
import { readFileSync, writeFileSync } from 'node:fs'
import { finish } from './detail.mjs'
import { initWasm } from './vendor/resvg.mjs'

const job = JSON.parse(readFileSync(0, 'utf8'))
await initWasm(readFileSync(new URL('./vendor/resvg.wasm', import.meta.url)))
const steps = finish(job)
let step = steps.next()
while (!step.done) step = steps.next()
const { file, reveal, card } = step.value
if (!reveal || !card) throw new Error('the picture does not fit the card')
writeFileSync(process.argv[2], file, { flag: 'wx' })
process.stdout.write(JSON.stringify({ reveal, card }))
