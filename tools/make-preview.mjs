// A page that plays the card as the conversation shows it: out/card-preview.html
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dots, picture, reveal } from '../hooks/card.ts'
const S = { width: 480, height: 480 }, b64 = n => readFileSync(new URL(`../assets/sample-${n}.jpg`, import.meta.url)).toString('base64')
const steps = [dots(S, 'Generating image…', 'Still painting…'), reveal(S, b64('reveal')), picture(S, b64('card'))].map(s => '<style>body{margin:0}svg{display:block;width:100%;height:auto}</style>' + s)
mkdirSync(new URL('out/', import.meta.url), { recursive: true })
writeFileSync(new URL('out/card-preview.html', import.meta.url), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Claude Monet card</title>
<style>body{margin:0;font:15px system-ui,sans-serif;display:flex;flex-wrap:wrap;min-height:100vh}section{flex:1 1 320px;padding:24px;box-sizing:border-box}.l{background:#fff;color:#222}.d{background:#1f1e1d;color:#eee}.f{position:relative;max-width:480px;aspect-ratio:1}iframe{position:absolute;inset:0;width:100%;height:100%;border:0}button{font:inherit;padding:8px 14px;border-radius:8px;border:1px solid #8886;background:none;color:inherit;cursor:pointer}small{opacity:.6}</style>
<section class="l"><p>make me an image of a fox in the snow</p><div class="f"></div><p><small>Test picture. Nothing was generated.</small></p><button>Play again</button></section>
<section class="d"><p>make me an image of a fox in the snow</p><div class="f"></div><p><small>Test picture. Nothing was generated.</small></p><button>Play again</button></section>
<script>const S=${JSON.stringify(steps).replace(/</g, '\\u003c')};let run=0
const show=i=>document.querySelectorAll('.f').forEach(f=>{const n=document.createElement('iframe');n.srcdoc=S[i];n.onload=()=>{while(f.firstChild!==n)f.firstChild.remove()};f.append(n)})
const wait=ms=>new Promise(r=>setTimeout(r,ms))
async function play(){const me=++run;show(0);await wait(5000);if(me!==run)return;show(1);await wait(1500);if(me===run)show(2)}
document.querySelectorAll('button').forEach(b=>b.onclick=play);play()</script>`)
