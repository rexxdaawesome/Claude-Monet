// The fox used in the tests and the preview, marked up as the mod's rules ask: node fox.mjs > fox.svg
import { base, crisp, shapes } from './fox-base.mjs'
const fur = (d, length, from) => `<path d="${d}" fill="none" data-fur="${length}" data-from="${from}"/>`
console.log(base.replace('<svg ', '<svg data-finish="painted" ').replace('</svg>',
  fur(shapes.body, 44, '512,560') + fur(shapes.chest, 48, '512,500') + fur(shapes.earL, 24, '400,420') + fur(shapes.earR, 24, '624,420') + fur(shapes.head, 25, '512,600') +
  `<g id="crisp">${crisp}</g></svg>`))
