// The card's drawings. Each is one SVG of the same size, so the card never changes shape.
// Motion is CSS in the drawing itself: nothing is redrawn while it plays.

export type Size = { width: number; height: number }

const CELL = 24
const NEUTRAL = '#8b8d94'
const TINTS = ['#5B7FA6', '#9A8BC0', '#E3A6B4']
export const REVEAL_MS = 1000
export const SOURCE_LIMIT = 131072

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const round = (value: number, places = 1) => Number(value.toFixed(places))

/** Slow, crossing swells, like light on water. In turns: 1 is a whole wave. */
function swell(x: number, y: number) {
  return (
    x * 0.052 + y * 0.034 + 0.2 * Math.sin(x * 0.31 + y * 0.12) + 0.16 * Math.sin(y * 0.37 - x * 0.15)
  )
}

function tint(x: number, y: number) {
  const field = Math.sin(x * 0.24 + 1.3) + Math.sin(y * 0.29 - x * 0.11)
  if (field < 0.75) return NEUTRAL
  const which = Math.floor((x * 0.13 + y * 0.09) % TINTS.length)
  return TINTS[which] ?? NEUTRAL
}

function grid({ width, height }: Size) {
  const points: { x: number; y: number; column: number; row: number }[] = []
  for (let row = 0; row < height / CELL; row++)
    for (let column = 0; column < width / CELL; column++)
      points.push({ x: column * CELL + CELL / 2, y: row * CELL + CELL / 2, column, row })
  return points
}

const open = ({ width, height }: Size) =>
  `<svg xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMinYMin meet" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`
const panel = ({ width, height }: Size) =>
  `<rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" rx="16" fill="${NEUTRAL}" fill-opacity=".08" stroke="${NEUTRAL}" stroke-opacity=".22"/>`
const words = (text: string, kind: string) =>
  `<text class="${kind}" x="20" y="36" font-family="system-ui,-apple-system,'Segoe UI',sans-serif" font-size="16" font-weight="500" fill="url(#shine)">${escape(text)}</text>`

/** The card while the picture is being made. */
export function dots(size: Size, label: string, later: string) {
  const circles = grid(size)
    // Room for the words, top left.
    .filter(p => !(p.row < 2 && p.x < 210))
    .map(p => {
      const t = swell(p.column, p.row)
      const wave = round((((t % 1) + 1) % 1) * 5.2, 2)
      const glow = round((((t * 0.6 + p.row * 0.02) % 1) + 1) % 1 * 8.4, 2)
      return `<circle cx="${p.x}" cy="${p.y}" r="4" fill="${tint(p.column, p.row)}" style="animation-delay:-${wave}s,-${glow}s"/>`
    })
    .join('')

  return `${open(size)}<defs><linearGradient id="shine" gradientUnits="userSpaceOnUse" x1="0" x2="110" y1="0" y2="0" spreadMethod="reflect"><stop offset="0" stop-color="#7d7f86"/><stop offset=".6" stop-color="#7d7f86"/><stop offset="1" stop-color="#a9abb3"/><animateTransform attributeName="gradientTransform" type="translate" from="0" to="220" dur="3.6s" repeatCount="indefinite"/></linearGradient></defs><style>circle{transform-box:fill-box;transform-origin:center;transform:scale(.45);opacity:.35;animation:swell 5.2s ease-in-out infinite,glow 8.4s ease-in-out infinite}@keyframes swell{0%,100%{transform:scale(.32)}50%{transform:scale(1)}}@keyframes glow{0%,100%{opacity:.2}50%{opacity:.78}}.now{animation:leave .6s 20s both}.later{animation:leave .6s 20s reverse both}@keyframes leave{to{opacity:0}}@media (prefers-reduced-motion:reduce){circle{animation:none}}</style>${panel(size)}${circles}${words(label, 'now')}${words(later, 'later')}</svg>`
}

// The picture is vector, never an embedded photo: apps drop those from a drawing.
const scene = ({ width, height }: Size, canvas: Size, art: string) =>
  `<svg x="0" y="0" width="${width}" height="${height}" viewBox="0 0 ${canvas.width} ${canvas.height}">${art}</svg>`
const rounded = ({ width, height }: Size) =>
  `<clipPath id="monet-card"><rect width="${width}" height="${height}" rx="16"/></clipPath>`

/** The dots grow into the picture, in a wave from the top left. */
export function reveal(size: Size, canvas: Size, art: string) {
  const { width, height } = size
  const circles = grid(size)
    .map(p => {
      const wait = ((p.x + p.y) / (width + height)) * 0.42 + 0.06 * (1 + Math.sin(p.column * 0.7 - p.row * 0.5))
      return `<circle cx="${p.x}" cy="${p.y}" r="18" style="animation-delay:${round(wait, 2)}s"/>`
    })
    .join('')

  return `${open(size)}<style>#monet-dots circle{fill:#fff;transform-box:fill-box;transform-origin:center;animation:monet-grow .42s cubic-bezier(.3,0,.2,1) both}@keyframes monet-grow{from{transform:scale(.13)}}.monet-ink{animation:monet-fade .55s ease-out both}@keyframes monet-fade{to{opacity:0}}@media (prefers-reduced-motion:reduce){#monet-dots circle,.monet-ink{animation-duration:.01s;animation-delay:0s!important}}</style><defs><mask id="monet-dots" maskUnits="userSpaceOnUse" x="0" y="0" width="${width}" height="${height}">${circles}</mask>${rounded(size)}</defs>${panel(size)}<g clip-path="url(#monet-card)"><g mask="url(#monet-dots)">${scene(size, canvas, art)}<rect class="monet-ink" width="${width}" height="${height}" fill="${NEUTRAL}"/></g></g></svg>`
}

/** How many characters of picture fit beside the reveal's dots. */
export const room = (size: Size) => SOURCE_LIMIT - reveal(size, size, '').length - 64

/** The finished card. */
export function picture(size: Size, canvas: Size, art: string) {
  return `${open(size)}<defs>${rounded(size)}</defs>${panel(size)}<g clip-path="url(#monet-card)">${scene(size, canvas, art)}</g></svg>`
}

/** The same card with one plain sentence in it. */
export function notice(size: Size, sentence: string) {
  const { width, height } = size
  const still = grid(size)
    .filter(p => Math.abs(p.y - height / 2) > 30)
    .map(p => `<circle cx="${p.x}" cy="${p.y}" r="1.2"/>`)
    .join('')
  return `${open(size)}${panel(size)}<g fill="${NEUTRAL}" opacity=".3">${still}</g><text x="${width / 2}" y="${height / 2 + 5}" text-anchor="middle" font-family="system-ui,-apple-system,'Segoe UI',sans-serif" font-size="15" font-weight="500" fill="#7d7f86">${escape(sentence)}</text></svg>`
}
