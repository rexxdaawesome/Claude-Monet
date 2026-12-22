export type Shape = { width: number; height: number }
export type Picture = Shape & { pixels: Uint8Array }
export type Job = { svg: string; size: Shape; width: number; card: number; room: { reveal: number; card: number } }
export type Finished = { file: Uint8Array; reveal: string | undefined; card: string | undefined }
export function clean(reply: string, size: Shape): string | undefined
export function paint(svg: string, size: Shape, width: number): Generator<void, Picture>
export function png(picture: Picture): Uint8Array
export function finish(job: Job): Generator<void, Finished>
export function toBase64(bytes: Uint8Array): string
