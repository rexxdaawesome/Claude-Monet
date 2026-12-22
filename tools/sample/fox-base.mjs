// The base drawing: plain SVG shapes and gradients, with notes for the detail pass.
const pines = (seed, y, h, n, fill, op) => {
  let r = seed, out = ''
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < n; i++) {
    const x = (i + rnd() * 0.9) * (1100 / n) - 40, t = h * (0.65 + rnd() * 0.6), w = t * 0.21
    let d = `M${x} ${y - t}`
    const L = 9
    for (let k = 1; k <= L; k++) {
      const yy = y - t + (t * k) / L, ww = (w * k) / L
      d += `L${(x + ww).toFixed(1)} ${(yy + 6).toFixed(1)}L${(x + ww * 0.55).toFixed(1)} ${(yy - 2).toFixed(1)}`
    }
    for (let k = L; k >= 1; k--) {
      const yy = y - t + (t * k) / L, ww = (w * k) / L
      d += `L${(x - ww * 0.55).toFixed(1)} ${(yy - 2).toFixed(1)}L${(x - ww).toFixed(1)} ${(yy + 6).toFixed(1)}`
    }
    out += `<path d="${d}Z" fill="${fill}" opacity="${op}"/>`
  }
  return out
}

export const shapes = {
  body: 'M330 640C230 720 170 850 165 1040L860 1040C858 850 800 720 694 640Z',
  chest: 'M392 640C345 740 372 880 430 1040L600 1040C655 880 682 740 632 640Z',
  earL: 'M302 392C268 290 262 175 296 92C372 140 440 220 470 318Z',
  earR: 'M722 392C756 290 762 175 728 92C652 140 584 220 554 318Z',
  head: 'M512 262C590 256 668 296 716 372C752 430 800 512 822 590C770 612 712 640 664 676C622 708 588 752 512 756C436 752 402 708 360 676C312 640 254 612 202 590C224 512 272 430 308 372C356 296 434 256 512 262Z',
  cheekL: 'M202 590C262 560 330 560 392 590C440 616 462 650 512 690L512 756C436 752 402 708 360 676C312 640 254 612 202 590Z',
  cheekR: 'M822 590C762 560 694 560 632 590C584 616 562 650 512 690L512 756C588 752 622 708 664 676C712 640 770 612 822 590Z',
}

export const base = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
<defs>
 <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fa6c6"/><stop offset=".38" stop-color="#c3c6dc"/><stop offset=".62" stop-color="#f0d3cf"/><stop offset="1" stop-color="#f7e3d2"/></linearGradient>
 <radialGradient id="sun" cx=".74" cy=".42" r=".5"><stop offset="0" stop-color="#ffe9c4" stop-opacity=".95"/><stop offset="1" stop-color="#ffe0c0" stop-opacity="0"/></radialGradient>
 <linearGradient id="snow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef1f8"/><stop offset="1" stop-color="#b4c4de"/></linearGradient>
 <linearGradient id="coat" x1="0" y1="0" x2="1" y2=".3"><stop offset="0" stop-color="#a94a1c"/><stop offset=".5" stop-color="#d9702a"/><stop offset="1" stop-color="#eb8c3c"/></linearGradient>
 <linearGradient id="bodyc" x1="0" y1="0" x2="1" y2=".4"><stop offset="0" stop-color="#7d3213"/><stop offset=".55" stop-color="#b9571f"/><stop offset="1" stop-color="#d87a33"/></linearGradient>
 <linearGradient id="white" x1="0" y1="0" x2="1" y2=".5"><stop offset="0" stop-color="#c3cbdc"/><stop offset=".5" stop-color="#f3efec"/><stop offset="1" stop-color="#fff6e9"/></linearGradient>
 <linearGradient id="ear" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1813"/><stop offset=".35" stop-color="#5c2a16"/><stop offset=".7" stop-color="#c0602a"/></linearGradient>
 <linearGradient id="inner" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b2420"/><stop offset=".5" stop-color="#b79c93"/><stop offset="1" stop-color="#efe3d8"/></linearGradient>
 <radialGradient id="iris" cx=".5" cy=".62" r=".6"><stop offset="0" stop-color="#ffd672"/><stop offset=".55" stop-color="#d98a1f"/><stop offset="1" stop-color="#6d3508"/></radialGradient>
 <radialGradient id="noseg" cx=".5" cy=".25" r=".8"><stop offset="0" stop-color="#6b6470"/><stop offset=".45" stop-color="#28222a"/><stop offset="1" stop-color="#0d0a0e"/></radialGradient>
 <filter id="b30" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="30"/></filter>
 <filter id="b14" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="14"/></filter>
 <filter id="b6" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6"/></filter>
 <filter id="b3"><feGaussianBlur stdDeviation="3"/></filter>
 <clipPath id="ch"><path d="${shapes.head}"/></clipPath>
</defs>
<rect width="1024" height="1024" fill="url(#sky)"/>
<rect width="1024" height="1024" fill="url(#sun)"/>
<g filter="url(#b6)">${pines(7, 640, 330, 15, '#9aa9c6', 0.75)}</g>
<g filter="url(#b3)">${pines(91, 720, 470, 11, '#5f7597', 0.85)}</g>
${pines(311, 800, 640, 8, '#33486a', 0.92)}
<path d="M0 742C180 700 300 742 512 728C720 712 860 690 1024 730L1024 1024L0 1024Z" fill="url(#snow)"/>
<path d="M0 860C200 800 420 850 560 846C760 838 900 800 1024 830L1024 1024L0 1024Z" fill="#c9d5ea" opacity=".7"/>
<ellipse cx="500" cy="985" rx="430" ry="70" fill="#5f78a6" opacity=".5" filter="url(#b30)"/>
<g>
 <path d="${shapes.body}" fill="url(#bodyc)"/>
 <path d="M330 640C260 760 250 900 270 1040L165 1040C170 850 230 720 330 640Z" fill="#5e230d" opacity=".55" filter="url(#b14)"/>
 <path d="${shapes.chest}" fill="url(#white)" filter="url(#b6)"/>
 <ellipse cx="512" cy="735" rx="170" ry="62" fill="#50414f" opacity=".6" filter="url(#b14)"/>
</g>
<path d="${shapes.earL}" fill="url(#ear)"/><path d="${shapes.earR}" fill="url(#ear)"/>
<path d="M322 360C300 280 296 200 312 142C360 186 408 250 428 312Z" fill="url(#inner)" filter="url(#b3)"/>
<path d="M702 360C724 280 728 200 712 142C664 186 616 250 596 312Z" fill="url(#inner)" filter="url(#b3)"/>
<path d="${shapes.head}" fill="url(#coat)"/>
<g clip-path="url(#ch)">
 <path d="M512 262C470 330 466 420 478 520L546 520C558 420 554 330 512 262Z" fill="#c25c20" opacity=".7" filter="url(#b14)"/>
 <path d="${shapes.cheekL}" fill="url(#white)" filter="url(#b6)"/><path d="${shapes.cheekR}" fill="url(#white)" filter="url(#b6)"/>
 <path d="M512 520C470 560 440 610 440 660C452 720 486 745 512 748C538 745 572 720 584 660C584 610 554 560 512 520Z" fill="#f1e8e2" opacity=".9" filter="url(#b6)"/>
 <path d="M478 470C470 540 474 590 492 622L532 622C550 590 554 540 546 470Z" fill="#cf6d2d" filter="url(#b6)"/>
 <path d="M398 500C420 560 446 590 470 604C450 630 430 640 410 636C396 600 392 550 398 500Z" fill="#6a2f18" opacity=".55" filter="url(#b6)"/>
 <path d="M626 500C604 560 578 590 554 604C574 630 594 640 614 636C628 600 632 550 626 500Z" fill="#6a2f18" opacity=".5" filter="url(#b6)"/>
 <path d="M362 424C390 398 440 402 466 440" stroke="#f6c58c" stroke-width="16" fill="none" opacity=".65" filter="url(#b6)"/>
 <path d="M662 424C634 398 584 402 558 440" stroke="#ffd9a0" stroke-width="16" fill="none" opacity=".8" filter="url(#b6)"/>
 <path d="M202 590C224 512 272 430 308 372C330 420 300 540 330 640Z" fill="#5a2210" opacity=".4" filter="url(#b14)"/>
 <path d="M512 748C470 742 440 716 432 690C470 726 554 726 592 690C584 716 554 742 512 748Z" fill="#8d93ac" opacity=".6" filter="url(#b6)"/>
</g>
</svg>`

// Drawn after the fur, so it stays crisp: eyes, nose, mouth, whiskers.
const eye = `<path d="M-50 6C-38 -30 14 -42 46 -4C40 26 -14 40 -50 6Z" fill="#160b09"/>
 <path d="M-37 3C-26 -24 14 -31 36 -3C28 22 -14 28 -37 3Z" fill="url(#iris)"/>
 <path d="M-37 3C-26 -24 14 -31 36 -3C16 -18 -16 -16 -37 3Z" fill="#2a1206" opacity=".55"/>
 <path d="M-22 14C-8 23 12 21 24 10" stroke="#ffe9ae" stroke-width="4" fill="none" stroke-linecap="round" opacity=".55"/>
 <path d="M46 -4C56 8 60 18 62 30C52 20 42 14 32 12Z" fill="#160b09"/>`
const pupil = x => `<ellipse cx="${x}" cy="473" rx="13" ry="19" fill="#0a0504"/><ellipse cx="${x + 7}" cy="463" rx="7" ry="6" fill="#fff"/><circle cx="${x - 7}" cy="483" r="3" fill="#fff" opacity=".7"/>`
const eyes = `<g transform="translate(418 476) rotate(9)">${eye}</g><g transform="translate(606 476) scale(-1 1) rotate(9)">${eye}</g>${pupil(419)}${pupil(605)}`
const whisk = [[455,668,250,640],[452,680,236,694],[458,692,262,752],[462,660,280,592]]
  .flatMap(([a,b,c,d]) => [[a,b,c,d],[1024-a,b,1024-c,d]])
  .map(([a,b,c,d]) => `<path d="M${a} ${b}Q${(a+c)/2} ${(b+d)/2-16} ${c} ${d}Q${(a+c)/2} ${(b+d)/2-13} ${a} ${b+3}Z" fill="#fffaf2" opacity=".85"/>`).join('')
export const crisp = `${eyes}
 <path d="M512 690C512 712 508 716 482 726C466 731 452 726 444 716M512 690C512 712 516 716 542 726C558 731 572 726 580 716" stroke="#2b1a1c" stroke-width="5" fill="none" stroke-linecap="round" opacity=".85"/>
 <path d="M466 628C474 604 550 604 558 628C562 652 536 684 512 692C488 684 462 652 466 628Z" fill="url(#noseg)"/>
 <path d="M482 622C496 613 528 613 542 622C528 628 496 628 482 622Z" fill="#cfc9d8" opacity=".6"/>
 <path d="M481 650C486 642 496 644 500 653C494 660 484 660 481 650ZM543 650C538 642 528 644 524 653C530 660 540 660 543 650Z" fill="#050305"/>${whisk}`

// Which way the fur lies: [x, y, dx, dy] on the left half, mirrored to the right.
const half = [[512,300,0,-1],[512,420,0,-1],[505,540,0,-1],[440,330,-.45,-1],[400,400,-.7,-.8],[340,420,-1,-.35],[300,500,-1,.1],[250,575,-1,.35],[330,600,-1,.45],[400,620,-.8,.7],[440,560,-.8,-.1],[450,660,-.7,.8],[490,735,-.2,1],[380,660,-.8,.8],
 [300,110,.05,-1],[290,250,-.15,-1],[360,230,-.45,-1],[420,290,-.5,-1],[340,320,.2,-1],[480,800,-.12,1],[420,860,-.3,1],[300,720,-.7,1],[230,850,-.45,1],[200,1000,-.3,1],[500,960,-.05,1],[330,900,-.25,1]]
export const flow = half.flatMap(([x, y, a, b]) => [[x, y, a, b], [1024 - x, y, -a, b]])
export const fur = [
  { d: shapes.body, n: 9000, len: 44, w: 3.4 }, { d: shapes.chest, n: 4200, len: 52, w: 3.2 },
  { d: shapes.earL, n: 1700, len: 26, w: 2.3 }, { d: shapes.earR, n: 1700, len: 26, w: 2.3 },
  { d: shapes.head, n: 17000, len: 24, w: 2.2 },
]
