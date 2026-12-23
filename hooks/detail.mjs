// SVG -> details -> PNG. The drawing is rendered once; its colours and edges are read back, and
// thousands of fine strokes that follow them are painted straight onto the pixels, which is quick.
import { Resvg } from './vendor/resvg.mjs';
import { zlibSync } from './vendor/fflate.js';
function render(svg, width) {
    const engine = new Resvg(svg, { fitTo: { mode: 'width', value: width }, font: { loadSystemFonts: false } });
    const image = engine.render();
    const out = { width: image.width, height: image.height, pixels: image.pixels };
    engine.free();
    return out;
}
const random = (seed) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
function blur(a, w, h, r) {
    const t = new Float32Array(a.length), o = new Float32Array(a.length), n = 2 * r + 1;
    for (let y = 0; y < h; y++) {
        let s = 0;
        for (let x = -r; x <= r; x++)
            s += a[y * w + Math.min(w - 1, Math.max(0, x))];
        for (let x = 0; x < w; x++) {
            t[y * w + x] = s / n;
            s += a[y * w + Math.min(w - 1, x + r + 1)] - a[y * w + Math.max(0, x - r)];
        }
    }
    for (let x = 0; x < w; x++) {
        let s = 0;
        for (let y = -r; y <= r; y++)
            s += t[Math.min(h - 1, Math.max(0, y)) * w + x];
        for (let y = 0; y < h; y++) {
            o[y * w + x] = s / n;
            s += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x];
        }
    }
    return o;
}
/** Paints one soft-edged stroke, a curve through a control point, from radius `r0` to `r1`. */
function stroke({ width: w, height: h, pixels: px, ink }, x0, y0, cx, cy, x1, y1, r0, r1, red, green, blue, alpha) {
    ink?.push([x0, y0, x1, y1, r0 + r1, red, green, blue, alpha]);
    const pad = Math.max(r0, r1) + 1;
    const left = Math.max(0, Math.floor(Math.min(x0, cx, x1) - pad)), right = Math.min(w - 1, Math.ceil(Math.max(x0, cx, x1) + pad));
    const top = Math.max(0, Math.floor(Math.min(y0, cy, y1) - pad)), bottom = Math.min(h - 1, Math.ceil(Math.max(y0, cy, y1) + pad));
    // Two straight halves through the curve's middle are enough at this size.
    const mx = (x0 + 2 * cx + x1) / 4, my = (y0 + 2 * cy + y1) / 4;
    const ax = mx - x0, ay = my - y0, bx = x1 - mx, by = y1 - my, al = ax * ax + ay * ay || 1, bl = bx * bx + by * by || 1;
    for (let y = top; y <= bottom; y++)
        for (let x = left; x <= right; x++) {
            const px0 = x + 0.5 - x0, py0 = y + 0.5 - y0, px1 = x + 0.5 - mx, py1 = y + 0.5 - my;
            let t = (px0 * ax + py0 * ay) / al, u = (px1 * bx + py1 * by) / bl;
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            u = u < 0 ? 0 : u > 1 ? 1 : u;
            const d1x = px0 - ax * t, d1y = py0 - ay * t, d2x = px1 - bx * u, d2y = py1 - by * u;
            const c1 = r0 + ((r1 - r0) * t) / 2 - Math.sqrt(d1x * d1x + d1y * d1y), c2 = r0 + ((r1 - r0) * (1 + u)) / 2 - Math.sqrt(d2x * d2x + d2y * d2y);
            let cover = (c1 > c2 ? c1 : c2) + 0.5;
            if (cover <= 0)
                continue;
            cover = (cover > 1 ? 1 : cover) * alpha;
            const i = (y * w + x) * 4;
            px[i] = px[i] + (red - px[i]) * cover;
            px[i + 1] = px[i + 1] + (green - px[i + 1]) * cover;
            px[i + 2] = px[i + 2] + (blue - px[i + 2]) * cover;
        }
}
const byte = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
/** Broken-colour brushwork along the drawing's own edges, finer where there is more to see. */
function brushwork(on, unit) {
    const small = resize(on, 640), { width: w, height: h, pixels: px } = small, k = on.width / w;
    const L = new Float32Array(w * h), xx = new Float32Array(w * h), yy = new Float32Array(w * h), xy = new Float32Array(w * h);
    for (let i = 0; i < L.length; i++)
        L[i] = 0.3 * px[i * 4] + 0.59 * px[i * 4 + 1] + 0.11 * px[i * 4 + 2];
    for (let y = 1; y < h - 1; y++)
        for (let x = 1; x < w - 1; x++) {
            const i = y * w + x, gx = L[i + 1] - L[i - 1], gy = L[i + w] - L[i - w];
            xx[i] = gx * gx;
            yy[i] = gy * gy;
            xy[i] = gx * gy;
        }
    const [a, b, c] = [xx, yy, xy].map(m => blur(blur(m, w, h, 4), w, h, 4));
    const source = on.pixels.slice(), rnd = random(5), area = (on.width * on.height) / (unit * unit * 1048576);
    for (const [n, len, wid, min, op, jit] of [[2600, 46, 11, 0, 0.35, 12], [7500, 24, 5, 0, 0.45, 14], [16000, 13, 2.2, 2.5, 0.6, 16]])
        for (let s = 0; s < n * area; s++) {
            const x = rnd() * on.width, y = rnd() * on.height;
            const i = Math.min(h - 1, (y / k) | 0) * w + Math.min(w - 1, (x / k) | 0), energy = Math.sqrt(a[i] + b[i]);
            if (energy < min)
                continue;
            const t = energy < 1.2 ? (rnd() - 0.5) * 0.5 : 0.5 * Math.atan2(2 * c[i], a[i] - b[i]) + Math.PI / 2 + (rnd() - 0.5) * 0.35;
            const l = (len * unit * (0.5 + rnd())) / 2, dx = Math.cos(t) * l, dy = Math.sin(t) * l, r = (wid * unit * (0.6 + rnd() * 0.7)) / 2;
            const light = (rnd() - 0.5) * jit * 2, warm = (rnd() - 0.5) * jit, j = ((y | 0) * on.width + (x | 0)) * 4;
            stroke(on, x - dx, y - dy, x + dy * 0.25, y - dx * 0.25, x + dx, y + dy, r, r, byte(source[j] + light + warm), byte(source[j + 1] + light), byte(source[j + 2] + light - warm), op);
        }
}
/** Tapered hairs over one marked shape, root to tip. */
function hairs(on, source, tag, size, most) {
    const d = attribute(tag, 'd');
    if (!d)
        return 0;
    const unit = on.width / size.width, length = Math.min(90, Math.max(8, Number(attribute(tag, 'data-fur')) || 24)) * unit;
    const [fx, fy] = numbers(attribute(tag, 'data-from')), [lx = 0, ly = 1] = numbers(attribute(tag, 'data-lie'));
    const mask = render(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size.width} ${size.height}"><path d="${d}"/></svg>`, 320);
    const inside = [], cell = on.width / mask.width;
    for (let i = 0; i < mask.width * mask.height; i++)
        if (mask.pixels[i * 4 + 3] > 128)
            inside.push(i);
    if (!inside.length)
        return 0;
    const count = Math.min(most, Math.round((inside.length * cell * cell) / (unit * Math.max(7, (length / unit) * 0.42)) / unit)), rnd = random(11 + inside.length);
    const thick = Math.max(1.5, Math.min(3.4, (length / unit) * 0.08)) * unit;
    for (let k = 0; k < count; k++) {
        const i = inside[(rnd() * inside.length) | 0], x = ((i % mask.width) + rnd()) * cell, y = (((i / mask.width) | 0) + rnd()) * cell;
        let a = lx, b = ly;
        if (fx !== undefined && fy !== undefined) {
            a = x - fx * unit;
            b = y - fy * unit;
        }
        const m = Math.hypot(a, b) || 1, sway = 0.16 * Math.sin(x / (37 * unit) + y / (53 * unit)) + (rnd() - 0.5) * 0.3;
        const ca = Math.cos(sway), sa = Math.sin(sway), A = (a * ca - b * sa) / m, B = (a * sa + b * ca) / m;
        const l = length * (0.55 + rnd() * 0.75), bend = (rnd() - 0.5) * l * 0.35, r = (thick * (0.6 + rnd() * 0.6)) / 2;
        // Under-hairs darker, top hairs catching the light.
        const v = (rnd() - 0.62 + (k / count) * 0.35) * 74, warm = (rnd() - 0.5) * 16;
        const j = (Math.min(on.height - 1, y | 0) * on.width + Math.min(on.width - 1, x | 0)) * 4;
        stroke(on, x, y, x + A * l * 0.5 + B * bend, y + B * l * 0.5 - A * bend, x + A * l, y + B * l, r, 0.1, byte(source[j] + v + warm), byte(source[j + 1] + v * 0.9), byte(source[j + 2] + v * 0.8 - warm), 0.55 + rnd() * 0.4);
    }
    return count;
}
const attribute = (tag, name) => tag.match(new RegExp(`\\s${name}\\s*=\\s*"([^"]*)"`))?.[1];
const numbers = (text) => (text?.match(/-?\d*\.?\d+/g) ?? []).map(Number);
/** The model's reply as a clean drawing of the asked size, or undefined when it holds none. */
export function clean(reply, size) {
    const whole = reply.match(/<svg\b[^>]*>([\s\S]*)<\/svg>/i);
    if (!whole)
        return undefined;
    const finish = attribute(whole[0].slice(0, whole[0].indexOf('>') + 1), 'data-finish') === 'smooth' ? 'smooth' : 'painted';
    const inner = whole[1]
        .replace(/<(script|foreignObject|text|style)\b[\s\S]*?<\/\1>/gi, '')
        .replace(/<image\b[^>]*>/gi, '')
        .replace(/&(?!(amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);)/gi, '&amp;');
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${size.width} ${size.height}" width="${size.width}" height="${size.height}" data-finish="${finish}">${inner}</svg>`;
}
/** The last top-level `<g id="crisp">`, which is laid over the strokes. */
function split(svg) {
    const at = svg.search(/<g\b[^>]*\bid="crisp"/);
    if (at < 0)
        return { rest: svg, crisp: undefined };
    const end = svg.lastIndexOf('</svg>');
    const defs = (svg.slice(0, at).match(/<defs\b[\s\S]*?<\/defs>/g) ?? []).join('');
    return { rest: `${svg.slice(0, at)}</svg>`, crisp: `${svg.slice(0, svg.indexOf('>') + 1)}${defs}${svg.slice(at, end)}</svg>` };
}
const isClosed = (svg) => (svg.match(/<g\b[^>]*[^/]>|<g>/g) ?? []).length === (svg.match(/<\/g>/g) ?? []).length;
/** The finished picture, in steps, so that a caller can rest between them. */
export function* paint(svg, size, width, ink) {
    let { rest, crisp } = split(svg);
    if (!isClosed(rest))
        [rest, crisp] = [svg, undefined];
    const out = render(rest, width), px = out.pixels;
    for (let i = 0; i < px.length; i += 4) {
        const gap = 255 - px[i + 3];
        if (gap) {
            px[i] = px[i] + gap;
            px[i + 1] = px[i + 1] + gap;
            px[i + 2] = px[i + 2] + gap;
            px[i + 3] = 255;
        }
    }
    yield;
    const source = px.slice(), unit = width / size.width;
    if (svg.includes('data-finish="painted"')) {
        out.ink = ink?.brush;
        brushwork(out, unit);
        yield;
    }
    out.ink = ink?.hair;
    let left = 60000;
    for (const tag of rest.match(/<path\b[^>]*\sdata-fur="[^"]*"[^>]*>/g) ?? []) {
        if (left <= 0)
            break;
        left -= hairs(out, source, tag, size, left);
        yield;
    }
    if (crisp) {
        const over = render(crisp, width).pixels;
        for (let i = 0; i < px.length; i += 4) {
            const keep = 1 - over[i + 3] / 255;
            if (keep < 1)
                for (let c = 0; c < 3; c++)
                    px[i + c] = byte(over[i + c] + px[i + c] * keep);
        }
        yield;
    }
    return out;
}
/** A smaller copy, each pixel the average of what it covers. */
export function resize({ width: w, height: h, pixels: px }, width) {
    const height = Math.round((h * width) / w), out = new Uint8Array(width * height * 4), k = w / width;
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
            const x0 = Math.floor(x * k), x1 = Math.max(x0 + 1, Math.min(w, Math.round((x + 1) * k))), y0 = Math.floor(y * k), y1 = Math.max(y0 + 1, Math.min(h, Math.round((y + 1) * k)));
            let r = 0, g = 0, b = 0;
            for (let j = y0; j < y1; j++)
                for (let i = x0; i < x1; i++) {
                    const p = (j * w + i) * 4;
                    r += px[p];
                    g += px[p + 1];
                    b += px[p + 2];
                }
            const n = (x1 - x0) * (y1 - y0), o = (y * width + x) * 4;
            out[o] = r / n;
            out[o + 1] = g / n;
            out[o + 2] = b / n;
            out[o + 3] = 255;
        }
    return { width, height, pixels: out };
}
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++)
    n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
export function png({ width: w, height: h, pixels: px }) {
    // Each row as its difference from the pixel to its left, which packs well.
    const raw = new Uint8Array(h * (w * 3 + 1));
    let o = 0;
    for (let y = 0; y < h; y++) {
        raw[o++] = 1;
        for (let x = 0, i = y * w * 4; x < w; x++, i += 4)
            for (let c = 0; c < 3; c++)
                raw[o++] = px[i + c] - (x ? px[i + c - 4] : 0);
    }
    const head = new Uint8Array(13), view = new DataView(head.buffer);
    view.setUint32(0, w);
    view.setUint32(4, h);
    head[8] = 8;
    head[9] = 2;
    const chunks = [['IHDR', head], ['IDAT', zlibSync(raw, { level: 6 })], ['IEND', new Uint8Array()]];
    const out = new Uint8Array(8 + chunks.reduce((sum, [, data]) => sum + 12 + data.length, 0)), at = new DataView(out.buffer);
    out.set([137, 80, 78, 71, 13, 10, 26, 10]);
    let p = 8;
    for (const [name, data] of chunks) {
        at.setUint32(p, data.length);
        for (let i = 0; i < 4; i++)
            out[p + 4 + i] = name.charCodeAt(i);
        out.set(data, p + 8);
        let crc = 0xffffffff;
        for (let i = p + 4; i < p + 8 + data.length; i++)
            crc = TABLE[(crc ^ out[i]) & 255] ^ (crc >>> 8);
        at.setUint32(p + 8 + data.length, ~crc >>> 0);
        p += 12 + data.length;
    }
    return out;
}
const inner = (svg) => svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'));
/** The strongest strokes as vector lines, at most `room` characters: same colours together, laid in order. */
function lines(ink, unit, room) {
    for (let count = Math.min(ink.length, Math.floor(room / 15)); count > 50; count = Math.floor(count * 0.8)) {
        const every = ink.length / count, wide = Math.min(1.9, Math.sqrt(every)), layers = 4;
        let out = '';
        for (let layer = 0; layer < layers; layer++) {
            const groups = new Map();
            for (let k = Math.floor((count * layer) / layers); k < Math.floor((count * (layer + 1)) / layers); k++) {
                const [x0, y0, x1, y1, w, r, g, b] = ink[Math.floor(k * every)];
                const color = '#' + [r, g, b].map(v => Math.min(15, Math.round(v / 17)).toString(16)).join('');
                const size = Math.max(1, Math.round(((w * wide) / unit) * 0.8));
                const key = `${color}" stroke-width="${size > 3 ? Math.round(size / 3) * 3 : size}`;
                const X = Math.round(x0 / unit), Y = Math.round(y0 / unit);
                groups.set(key, `${groups.get(key) ?? ''}M${X} ${Y}l${Math.round((x1 - x0) / unit)} ${Math.round((y1 - y0) / unit)}`);
            }
            for (const [key, d] of groups)
                out += `<path stroke="${key}" d="${d}"/>`;
        }
        if (out.length <= room)
            return `<g fill="none" stroke-linecap="round" stroke-opacity=".55">${out}</g>`;
    }
    return '';
}
/** The picture as pure vector, for the card: the drawing, as many strokes as fit, then the crisp parts. */
export function vector(svg, size, room, brush = [], hair = [], unit = 1) {
    let { rest, crisp } = split(svg);
    if (!isClosed(rest))
        [rest, crisp] = [svg, undefined];
    const under = inner(rest), over = crisp ? inner(crisp.replace(/<defs\b[\s\S]*?<\/defs>/g, '')) : '';
    const left = room - under.length - over.length - 700;
    if (left < -700)
        return undefined;
    const strokes = left < 2000 ? '' : lines(brush, unit, hair.length ? left * 0.3 : left) + lines(hair, unit, left * 0.7);
    return under + strokes + over;
}
/** Paints a job and makes its PNG and its card, in steps, so that a caller can rest between them. */
export function* finish({ svg, size, width, room }) {
    const ink = { brush: [], hair: [] };
    let full = yield* paint(svg, size, width, ink);
    yield;
    const art = vector(svg, size, room, ink.brush, ink.hair, width / size.width);
    yield;
    let file = png(full);
    // One write from the mod holds at most 4 MiB.
    while (file.length > 4100000)
        file = png((full = resize(full, Math.round(full.width * 0.85))));
    return { file, art };
}
export const toBase64 = (bytes) => bytes.toBase64();
