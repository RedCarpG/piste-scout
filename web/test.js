// ?test in the address: the page makes the same moves on every device, counts the pictures the screen showed meanwhile and
// ends with a table that can be copied and sent. It presses the page's own buttons, so it measures what a reader would get.
// Nothing is sent anywhere. The look is put back by loading the page again without ?test.

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
/** When the buttons were pressed, to see whether a long picture belongs to the start or the end of a move. */
const pressed = [];
const press = (q) => { pressed.push(performance.now()); document.querySelector(q)?.click(); };
/** What counts as a picture that came too late to look smooth, in ms. */
const LATE = 50;

/** Counts the pictures of the screen while `moves` runs; the first 300 ms are left out, where panels fade. */
async function watch(moves, mountain) {
  const gaps = [], long = []; let on = true, last = 0; const from = performance.now();
  mountain().probe?.(true);
  const beat = (now) => { if (!on) return; mountain().probed; if (last && now - from > 300) { gaps.push(now - last); if (now - last > LATE) long.push([last, now]); } last = now; requestAnimationFrame(beat); };
  requestAnimationFrame(beat);
  await moves();
  on = false;
  const all = gaps.reduce((a, g) => a + g, 0), sorted = gaps.toSorted((a, b) => a - b);
  // Behind the figures: how long the page itself worked on a picture, how long the graphics card took, and for each long picture
  // how long after the last press it came and how much of it was the page's own work.
  const seen = [...mountain().probed].filter((e) => e.at - from > 300), drawn = seen.filter((e) => e.world), mid = (list) => list.toSorted((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;
  const cpu = drawn.map((e) => e.cpu), gpu = drawn.filter((e) => e.gpu !== null).map((e) => e.gpu);
  const more = { drawn: drawn.length, of: seen.length, cpu: [mid(cpu), Math.max(0, ...cpu)], gpu: gpu.length ? [mid(gpu), Math.max(...gpu)] : null,
    long: long.map(([a, b]) => [Math.round(a - (pressed.findLast((t) => t <= a + 5) ?? a)), Math.round(Math.max(0, ...seen.filter((e) => e.at >= a - 5 && e.at <= b + 5).map((e) => e.cpu)))]) };
  mountain().probe?.(false);
  // The screen goes on refreshing while the mountain waits for the graphics card, so its pictures are counted by themselves, over the stretches in which it moved.
  const steps = drawn.slice(1).map((e, i) => e.at - drawn[i].at).filter((g) => g < 250).toSorted((a, b) => a - b), span = steps.reduce((a, g) => a + g, 0);
  more.anew = steps.length > 4 ? { fps: (1000 * steps.length) / span, usual: steps[Math.floor(steps.length * 0.95)] } : null;
  return !gaps.length ? null : { more, fps: (1000 * gaps.length) / all, worst: sorted.at(-1), usual: sorted[Math.floor(sorted.length * 0.95)], late: gaps.filter((g) => g > LATE).reduce((a, g) => a + g, 0) / all };
}

export async function run(mountain, words, ready) {
  const params = new URLSearchParams(location.search), kept = (() => { try { return localStorage.getItem('piste-scout'); } catch { return null; } })();
  const chip = document.body.appendChild(Object.assign(document.createElement('output'), { id: 'test-chip' }));
  Object.assign(chip.style, { position: 'fixed', left: '50%', top: 'calc(88px + env(safe-area-inset-top, 0px))', translate: '-50% 0', zIndex: 900, padding: '8px 14px', borderRadius: '999px', background: 'var(--plate, #000c)', color: 'var(--ink, #fff)', boxShadow: 'inset 0 0 0 1px var(--hair, #fff3)', font: '14px/1.3 Jost, system-ui, sans-serif', pointerEvents: 'none', whiteSpace: 'nowrap' });
  chip.textContent = words().waiting;
  const began = performance.now();
  while (!ready() || !mountain()) { await wait(200); if (performance.now() - began > 60_000) { chip.textContent = words().failed; return; } }
  const readyMs = performance.now();
  await wait(1500);
  scrollTo(0, 0);
  const look = document.documentElement.dataset.look, turnFor = async (ms) => { for (const end = performance.now() + ms; performance.now() < end;) { press('#right'); await wait(450); } };
  const steps = [
    ['idle', () => wait(3000)],
    ['turn', () => turnFor(3600)],
    ['near', async () => { for (let i = 0; i < 4; i++) { press('#in'); await wait(450); } await turnFor(2700); }],
    ['day', async () => { press('#all'); await wait(900); press('#look .day'); await wait(600); await turnFor(2700); }],
    ['map', async () => { press('#look .map'); await wait(600); await turnFor(2700); }],
    ['piste', async () => { press(`#look .${look}`); await wait(700); (document.querySelector('#list li button:not(.more)') ?? document.querySelector('#list button:not(.more)'))?.click(); await wait(4000); }],
  ];
  const rows = [];
  for (const [i, [name, moves]] of steps.entries()) {
    chip.textContent = `${words().running} ${i + 1}/${steps.length} · ${words().steps[name]}`;
    const r = await watch(moves, mountain), p = mountain().pace;
    rows.push({ name, r, p });
  }
  chip.remove();
  try { if (kept === null) localStorage.removeItem('piste-scout'); else localStorage.setItem('piste-scout', kept); } catch {}

  const T = words(), files = performance.getEntriesByType('resource'), bytes = files.reduce((a, f) => a + (f.transferSize || 0), 0), card = rows[0].p.card;
  const grade = (r) => {
    if (!r) return T.none;
    const fps = Math.min(r.fps, r.more.anew?.fps ?? Infinity);
    return fps >= 50 && r.late < 0.05 ? T.grades[0] : fps >= 30 && r.late < 0.2 ? T.grades[1] : T.grades[2];
  };
  const facts = [
    [T.device, navigator.userAgent.replace(/^Mozilla\/5\.0 /, '')],
    [T.screen, `${screen.width}×${screen.height} ×${devicePixelRatio}, ${T.window} ${innerWidth}×${innerHeight}`],
    [T.card, card],
    [T.chip, `${navigator.hardwareConcurrency ?? '?'} ${T.cores}${navigator.deviceMemory ? `, ${navigator.deviceMemory} GB` : ''}`],
    [T.net, `${navigator.connection?.effectiveType ?? '?'}, ${(bytes / 1e6).toFixed(1)} MB, ${files.length} ${T.files}`],
    [T.opened, `${(readyMs / 1000).toFixed(1)} s`],
    [T.resort, `${document.body.dataset.ready}, ${look}${params.get('weather') ? `, ${params.get('weather')}` : ''}`],
  ];
  const line = ({ name, r, p }) => [T.steps[name], r ? r.fps.toFixed(0) : '-', r?.more.anew ? `${r.more.anew.fps.toFixed(0)} (${r.more.anew.usual.toFixed(0)} ms)` : '-', r ? r.usual.toFixed(0) : '-', r ? r.worst.toFixed(0) : '-', r ? `${(r.late * 100).toFixed(0)}%` : '-', `${p.width}×${p.height}${p.every > 1 ? ` /${p.every}` : ''}${p.slow ? ' slow' : ''}${p.flakes < 1 ? ` flakes ${p.flakes}` : ''}`, grade(r)];
  const behind = ({ name, r }) => !r?.more ? null : `${T.steps[name]}: ${T.behind.drawn} ${r.more.drawn}/${r.more.of}, ${T.behind.page} ${r.more.cpu.map((v) => v.toFixed(0)).join('/')} ms, ${T.behind.card} ${r.more.gpu ? r.more.gpu.map((v) => v.toFixed(0)).join('/') : '-'} ms, ${T.behind.long} ${r.more.long.length}${r.more.long.length ? ': ' + r.more.long.slice(0, 14).map(([after, own]) => `+${after}(${own})`).join(' ') : ''}`;
  const text = [`Piste Scout ?test  ${new Date().toISOString().slice(0, 16)}Z  ${location.host}`, ...facts.map(([k, v]) => `${k}: ${v}`), '', T.heads.join(' | '), ...rows.map((x) => line(x).join(' | ')), '', T.behind.title, ...rows.map(behind).filter(Boolean)].join('\n');

  const el = (tag, style, ...kids) => { const e = document.createElement(tag); Object.assign(e.style, style); e.append(...kids); return e; };
  const cell = { padding: '7px 10px 7px 0', textAlign: 'left', borderBottom: '1px solid var(--hair, #8884)', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' };
  const table = el('table', { borderCollapse: 'collapse', width: '100%', fontSize: '14px' },
    el('tr', {}, ...[T.heads[0], T.heads[2].split(/ ?[（(]/)[0], T.heads[4], T.heads[7]].map((h) => el('th', { ...cell, fontWeight: 400, color: 'var(--dim, #999)' }, h))),
    ...rows.map((x) => { const l = line(x); return el('tr', {}, ...[l[0], l[2].split(' ')[0], x.r ? `${l[4]} ms` : '-', l[7]].map((v, i) => el('td', { ...cell, ...(i === 3 ? { fontWeight: 500 } : {}) }, v))); }));
  const button = (label, onclick, main) => Object.assign(el('button', { minHeight: '46px', padding: '0 20px', borderRadius: '10px', font: 'inherit', cursor: 'pointer', color: main ? 'var(--lit-ink, #fff)' : 'var(--ink, #fff)', background: main ? 'var(--lit, #345)' : 'none', boxShadow: 'inset 0 0 0 1px var(--hair, #8886)', border: 0 }, label), { type: 'button', onclick });
  const said = el('p', { margin: '10px 0 0', minHeight: '1.4em', fontSize: '14px', color: 'var(--dim, #999)' }, T.hint);
  const raw = Object.assign(el('textarea', { width: '100%', height: '120px', marginTop: '12px', padding: '8px', boxSizing: 'border-box', borderRadius: '8px', border: '1px solid var(--hair, #8886)', background: 'none', color: 'inherit', font: '12px/1.4 ui-monospace, monospace', display: 'none' }), { readOnly: true, value: text });
  const copy = button(T.copy, async () => {
    try { await navigator.clipboard.writeText(text); said.textContent = T.copied; }
    catch { raw.style.display = 'block'; raw.focus(); raw.select(); said.textContent = T.byHand; }
  }, true);
  const close = button(T.close, () => { params.delete('test'); location.replace(`${location.pathname}${params.size ? `?${params}` : ''}`); });
  const box = el('div', { width: 'min(460px, 100%)', maxHeight: '100%', overflow: 'auto', boxSizing: 'border-box', padding: '20px 20px 22px', borderRadius: '14px', background: 'var(--plate, #111)', backdropFilter: 'blur(18px)', color: 'var(--ink, #fff)', boxShadow: 'inset 0 0 0 1px var(--hair, #8884), 0 20px 60px #0008', font: '15px/1.45 Jost, system-ui, sans-serif' },
    el('h2', { margin: '0 0 2px', fontSize: '21px', fontWeight: 500 }, T.title), el('p', { margin: '0 0 12px', fontSize: '14px', color: 'var(--dim, #999)' }, `${/^ANGLE \((.*)\)$/.exec(card)?.[1].split(', ')[1] ?? card} · ${(readyMs / 1000).toFixed(1)} s · ${(bytes / 1e6).toFixed(1)} MB`), table, said, el('div', { display: 'flex', gap: '10px', marginTop: '12px' }, copy, close), raw);
  const sheet = el('div', { position: 'fixed', inset: 0, zIndex: 900, display: 'grid', placeItems: 'center', padding: 'calc(12px + env(safe-area-inset-top, 0px)) 12px calc(12px + env(safe-area-inset-bottom, 0px))', background: '#0008' }, box);
  sheet.id = 'test-result'; sheet.dataset.text = text;
  document.body.append(sheet);
  copy.focus();
}
