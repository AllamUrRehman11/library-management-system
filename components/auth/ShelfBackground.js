'use client';

// ShelfBackground: the animated bookshelves behind the login book.
// Rows of book spines drift sideways, books lift when the mouse is over them, and a soft lamp follows the mouse.
// Reduced-motion users get a still picture.

import { useEffect, useRef } from 'react';

const COLORS = ['#7d2d40', '#236152', '#3b56a0', '#96702a', '#5b3868', '#2a6079', '#8a4a2b'];
const TITLES = ['Emma', 'Dracula', 'Odyssey', 'Iliad', 'Hamlet', 'Ulysses', 'Walden', 'Beowulf', 'Candide', 'Utopia'];

export default function ShelfBackground() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const c = canvas.getContext('2d');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rnd = (a, b) => a + Math.random() * (b - a);
    let W = 0, H = 0, rows = [], mx = -999, my = -999, last = 0, frameId = 0;

    function build() {
      W = canvas.width = window.innerWidth;
      H = canvas.height = window.innerHeight;
      const gap = Math.max(150, H / 4);
      rows = [];
      for (let y = gap, r = 0; y < H + gap; y += gap, r++) {
        const books = [];
        let len = 0;
        while (len < W + 300) {
          const w = rnd(24, 46), lean = Math.random() < 0.07;
          books.push({
            x: len, w, h: rnd(0.55, 0.82) * gap,
            col: COLORS[(books.length * 3) % 7],
            t: TITLES[(books.length + r * 3) % 10],
            lean, lift: 0,
          });
          len += w + (lean ? 34 : 3);
        }
        rows.push({ y, books, len, dir: r % 2 ? -1 : 1, speed: 14 + r * 6, off: 0 });
      }
    }

    function drawBook(b, x, y) {
      c.save();
      c.translate(x, y - b.lift * 30);
      if (b.lean) c.rotate(0.16);
      const k = 1 + b.lift * 0.14;
      c.scale(k, k);
      if (b.lift > 0.05) { c.shadowColor = '#ffd97a'; c.shadowBlur = 35 * b.lift; }
      c.globalAlpha = 0.45 + b.lift * 0.55;
      c.fillStyle = b.col;
      c.fillRect(0, -b.h, b.w, b.h);
      c.shadowBlur = 0;
      const g = c.createLinearGradient(0, 0, b.w, 0);
      g.addColorStop(0, '#0009'); g.addColorStop(0.35, '#fff3'); g.addColorStop(1, '#000b');
      c.fillStyle = g;
      c.fillRect(0, -b.h, b.w, b.h);
      c.fillStyle = '#e6c36a';
      for (const d of [10, 16, b.h - 18]) c.fillRect(3, -b.h + d, b.w - 6, 2);
      c.translate(b.w / 2, -b.h / 2);
      c.rotate(-Math.PI / 2);
      c.fillStyle = '#fff3cf';
      c.font = '600 13px Playfair Display, serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(b.t, 0, 0, b.h - 44);
      c.restore();
    }

    function frame(ms) {
      const t = still ? 0 : ms / 1000;
      const dt = Math.min(t - last, 0.05);
      last = t;
      c.clearRect(0, 0, W, H);
      for (const row of rows) {
        c.globalAlpha = 0.85;
        const wood = c.createLinearGradient(0, row.y, 0, row.y + 14);
        wood.addColorStop(0, '#a9773f');
        wood.addColorStop(1, '#2d1b0d');
        c.fillStyle = wood;
        c.fillRect(0, row.y, W, 14);
        row.off = (row.off + dt * row.speed * row.dir + row.len) % row.len;
        for (const b of row.books) {
          const x = ((b.x + row.off) % row.len) - 150;
          const near = Math.abs(mx - x - b.w / 2) < b.w / 2 + 2 && my < row.y && my > row.y - b.h - 30;
          b.lift += ((near ? 1 : 0) - b.lift) * 0.12;
          drawBook(b, x, row.y);
        }
      }
      c.globalAlpha = 1;
      const lx = mx < 0 ? W / 2 + Math.sin(t * 0.5) * W * 0.3 : mx;
      const ly = my < 0 ? H / 2 : my;
      const lamp = c.createRadialGradient(lx, ly, 20, lx, ly, 420);
      lamp.addColorStop(0, '#ffd47a30');
      lamp.addColorStop(0.45, '#0000');
      lamp.addColorStop(1, '#040814b0');
      c.fillStyle = lamp;
      c.fillRect(0, 0, W, H);
      if (!still) frameId = requestAnimationFrame(frame);
    }

    function onMove(e) { mx = e.clientX; my = e.clientY; }

    build();
    window.addEventListener('resize', build);
    window.addEventListener('pointermove', onMove);
    frameId = requestAnimationFrame(frame);
    if (still) frame(0);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', build);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  return <canvas ref={ref} className="login-bg" aria-hidden="true" />;
}
