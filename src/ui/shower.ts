const TOYS = ['#ffd21f', '#ff2f8e', '#58f0ff', '#35c95a', '#fffdf5'], SIZE = 26, LAST = 1.9;
interface Bit { x: number; y: number; vx: number; vy: number; at: number; turn: number; spin: number; tip: number; roll: number; size: number; art: HTMLCanvasElement; hits: number }

/** One small piece of plastic: a brick with two pegs, a round peg, or a wheel; or a sugar sprinkle. All are lit from above like the buttons. */
function piece(shape: number, color: string, k: number) {
  const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = c.height = SIZE * k; g.scale(k, k); g.fillStyle = color; g.beginPath();
  if (shape === 0) { g.roundRect(3, 9, 20, 12, 2.5); g.roundRect(6, 5, 5.5, 5, 1.2); g.roundRect(14.5, 5, 5.5, 5, 1.2); } else if (shape === 3) g.roundRect(4, 10, 18, 6.5, 3.2); else g.arc(13, 13, shape === 1 ? 7 : 9.5, 0, 7);
  if (shape === 2) g.arc(13, 13, 4.2, 0, 7, true);
  g.fill('evenodd'); g.globalCompositeOperation = 'source-atop'; const l = g.createLinearGradient(0, 4, 0, 23); l.addColorStop(0, '#ffffff80'); l.addColorStop(.35, '#ffffff00'); l.addColorStop(.62, '#00000000'); l.addColorStop(1, '#0000004d'); g.fillStyle = l; g.fillRect(0, 0, SIZE, SIZE);
  if (shape === 1) { g.fillStyle = '#ffffff66'; g.beginPath(); g.arc(11, 10.5, 2, 0, 7); g.fill(); } return c;
}

/** For the first three places: a boxful of small plastic pieces is tipped over the page, once. They land on the board and on the lower edge of the screen, hop, and are gone in under two seconds. `sugar`: hundreds and thousands instead, for the ice cream van. */
export function shower(e: HTMLElement, place: number, color = TOYS[0], sugar = false) {
  const W = innerWidth, H = innerHeight, k = Math.min(2, devicePixelRatio), c = document.createElement('canvas'), g = c.getContext('2d')!; c.className = 'r-shower'; c.setAttribute('aria-hidden', 'true'); c.width = W * k; c.height = H * k; e.append(c);
  // Every other piece is in the vehicle's colour.
  const art = TOYS.concat(TOYS.map(() => color)).flatMap(p => (sugar ? [3] : [0, 1, 2]).map(s => piece(s, p, k * 1.6))), few = Math.min(W, H) < 600 ? .7 : 1, n = Math.round([64, 44, 30][place - 1] * few), pull = H * 3.1, shelf = e.querySelector('.r-board')?.getBoundingClientRect() ?? new DOMRect();
  const bits: Bit[] = Array.from({ length: n }, (_, i) => ({ x: W * (i + Math.random()) / n, y: -SIZE - Math.random() * H * .12, vx: (Math.random() - .5) * 150, vy: H * (.1 + Math.random() * .35), at: Math.random() * .5, turn: Math.random() * 6.3, spin: (Math.random() - .5) * 13, tip: Math.random() * 6.3, roll: 4 + Math.random() * 7, size: (.95 + Math.random() * .65) * few, art: art[Math.floor(Math.random() * art.length)], hits: 0 }));
  const t0 = performance.now(); let was = t0;
  const frame = (now: number) => {
    const t = (now - t0) / 1000, dt = Math.min(.034, Math.max(0, now - was) / 1000); was = now; if (t > LAST || !c.isConnected) { c.remove(); return; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.globalAlpha = Math.min(1, (LAST - t) / .35);
    for (const b of bits) {
      if (t < b.at) continue; const y = b.y; b.vy += pull * dt; b.y += b.vy * dt; b.x += b.vx * dt; b.turn += b.spin * dt; b.tip += b.roll * dt;
      const floor = b.x > shelf.left && b.x < shelf.right && y <= shelf.top - 5 ? shelf.top - 6 : H - 7;
      if (b.y > floor && b.hits < 3) { b.y = floor; b.hits++; b.vy *= -(.28 + Math.random() * .16); b.vx *= .8; b.spin *= -.6; if (b.hits === 3) { b.vy = 0; b.vx = b.spin = b.roll = 0; } } else if (b.hits === 3) { b.y = y; b.vy = 0; }
      const s = b.size * k, flat = .45 + .55 * Math.abs(Math.cos(b.tip)), q = Math.cos(b.turn) * s, w = Math.sin(b.turn) * s; g.setTransform(q, w, -w * flat, q * flat, b.x * k, b.y * k); g.drawImage(b.art, -SIZE / 2, -SIZE / 2, SIZE, SIZE);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
