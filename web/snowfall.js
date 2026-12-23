// Snow falling in front of the mountain while the forecast says so. It has a canvas of its own, so the mountain is not drawn again for it.

/** Returns a function that takes the centimetres falling in an hour; below 0.1 nothing falls and nothing runs. */
export function createSnowfall(canvas) {
  const c = canvas.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)');
  let flakes = [], frame = 0, last = 0, seen = true;
  const flake = () => { const near = Math.random() ** 2; return { x: Math.random(), y: Math.random(), size: 0.7 + near * 1.6, speed: 26 + near * 60, sway: Math.random() * 6.3, alpha: 0.28 + near * 0.45 }; };
  function draw(now) {
    frame = 0;
    const w = canvas.clientWidth, h = canvas.clientHeight, k = Math.min(2, devicePixelRatio || 1), step = Math.min(0.1, (now - last) / 1000); last = now;
    if (canvas.width !== Math.round(w * k) || canvas.height !== Math.round(h * k)) { canvas.width = Math.round(w * k); canvas.height = Math.round(h * k); }
    c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, w, h); c.fillStyle = '#e4edff';
    for (const f of flakes) {
      f.y += (f.speed * step) / h; f.sway += step;
      if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
      c.globalAlpha = f.alpha; c.beginPath(); c.arc(f.x * w + Math.sin(f.sway) * 7, f.y * h, f.size, 0, 6.3); c.fill();
    }
    run();
  }
  const run = () => { if (!frame && flakes.length && seen && !still.matches && !document.hidden) frame = requestAnimationFrame(draw); };
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; last = performance.now(); run(); }).observe(canvas);
  document.addEventListener('visibilitychange', () => { last = performance.now(); run(); });
  return (cm) => {
    const count = cm < 0.1 ? 0 : Math.round(Math.min(1, 0.35 + cm / 3) * (innerWidth <= 760 ? 150 : 260));
    flakes = Array.from({ length: count }, flake);
    canvas.hidden = !count; last = performance.now(); run();
  };
}
