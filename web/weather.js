// Snow and rain falling in front of the mountain while the forecast says so. They have a canvas of their own, so the mountain is not drawn again for them.

/** lineOf(metres): how far down the picture a height on the mountain is, in pixels. Returns a function that takes what falls, as in src/sky.ts, or null for nothing; then nothing runs. */
export function createWeather(canvas, lineOf) {
  const c = canvas.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)');
  let sky = null, drops = [], frame = 0, last = 0, seen = true;
  // One of the two shares falls as rain below the line, the other as snow above it; what is on the wrong side is not drawn.
  const drop = (rain) => { const near = Math.random() ** 2; return { rain, x: Math.random(), y: Math.random(), size: rain ? 11 + near * 15 : 1.1 + near * 1.8, speed: rain ? 380 + near * 260 : 26 + near * 60, sway: Math.random() * 6.3, alpha: (rain ? 0.4 : 0.45) + near * 0.4 }; };
  function draw(now) {
    frame = 0;
    const w = canvas.clientWidth, h = canvas.clientHeight, k = Math.min(2, devicePixelRatio || 1), step = Math.min(0.1, (now - last) / 1000); last = now;
    if (canvas.width !== Math.round(w * k) || canvas.height !== Math.round(h * k)) { canvas.width = Math.round(w * k); canvas.height = Math.round(h * k); }
    c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, w, h); c.fillStyle = '#e4edff'; c.strokeStyle = '#dbe8ff'; c.lineWidth = 1.3;
    const line = sky.lineM === null ? null : lineOf(sky.lineM);
    for (const d of drops) {
      d.y += (d.speed * step) / h; d.sway += step;
      if (d.y > 1.02) { d.y = -0.02; d.x = Math.random() * 1.1; }
      const y = d.y * h, x = d.x * w;
      // Around the line both are seen, fading over 40 pixels.
      const part = line === null ? 1 : Math.min(1, Math.max(0, 0.5 + ((d.rain ? 1 : -1) * (y - line)) / 40));
      if (!part) continue;
      c.globalAlpha = d.alpha * part; c.beginPath();
      if (d.rain) { c.moveTo(x - y * 0.1, y); c.lineTo(x - (y - d.size) * 0.1, y - d.size); c.stroke(); } else { c.arc(x + Math.sin(d.sway) * 7, y, d.size, 0, 6.3); c.fill(); }
    }
    run();
  }
  const run = () => { if (!frame && drops.length && seen && !still.matches && !document.hidden) frame = requestAnimationFrame(draw); };
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; last = performance.now(); run(); }).observe(canvas);
  document.addEventListener('visibilitychange', () => { last = performance.now(); run(); });
  return (next) => {
    const share = (much) => (much ? Math.round(Math.min(1, 0.35 + much / 4) * (innerWidth <= 760 ? 220 : 420)) : 0);
    sky = next; drops = next ? [...Array.from({ length: share(next.snowCm) }, () => drop(false)), ...Array.from({ length: share(next.rainMm) }, () => drop(true))] : [];
    canvas.hidden = !drops.length; last = performance.now(); run();
  };
}
