/**
 * What lies under the row of figures: the details of the one that is chosen, or else what matters most today.
 * `tools` are the helpers of app.js; `now()` gives the words, the data and the reports of the other resorts as they are at that moment.
 */
export function createDetails({ el, link, button, grade, now, on, age, show, nameLift, namePiste, runsOf, rideOf, tidy, api, failed, redraw }) {
  let day = 0, hourDay = 0;
  const running = (s) => s === 'open' || s === 'scheduled', comma = () => (now().S.lang === 'zh' ? '，' : ', '), end = () => (now().S.lang === 'zh' ? '。' : '. ');
  const note = (...text) => el('p', 'note', ...text), from = (...origins) => note(`${now().T.sourceOf}${now().S.lang === 'zh' ? '：' : ': '}`, ...origins.flatMap((o, i) => [i ? comma() : '', ...age(o)]));
  const fact = (k, v, small) => el('div', '', el('dt', '', k), el('dd', '', v, small ? el('small', '', small) : null));
  const RISK = { low: 1, moderate: 2, considerable: 3, high: 4, very_high: 5 };
  const paris = () => new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Paris' });

  /** Rows of lifts or pistes under a small heading. A row that is on the map leads there. */
  const group = (title, rows) => (rows.length ? [el('h3', '', title), el('ul', 'rows', ...rows)] : []);
  const entry = (place, sign, name, ...about) => {
    const inside = [sign, el('span', '', name), el('small', '', ...about)];
    return el('li', '', place ? button('', () => show(place), ...inside) : el('div', '', ...inside));
  };

  function lifts() {
    const { T, data } = now(), all = data.lifts;
    if (!data.detail.ok || !all.length) return [note(T.noReport), from(data.detail)];
    const row = (l) => {
      const { name, line } = nameLift(l), about = [line && T.up(line.topM), running(l.state) && l.hours && l.hours.map((t) => t.replace(/^0/, '')).join('–')].filter(Boolean).join(' · ');
      return entry(l.line, el('i', `ride ${rideOf(line?.type ?? l.type)}`), name, about);
    };
    return [data.dayOver ? note(T.dayOverNote) : null, ...['open', 'scheduled', 'on_hold', 'closed', 'unknown'].flatMap((s) => { const rows = all.filter((l) => l.state === s); return group(T.heading(s === 'unknown' ? T.stateUnknown : T[s], rows.length), rows.map(row)); }),
      all.some((l) => running(l.state) && l.hours) ? note(T.plannedHours) : null, from(data.detail)];
  }

  function pistes() {
    const { T, S, data } = now(), all = data.pistes, known = data.detail.ok, order = ['green', 'blue', 'red', 'black', null];
    const row = (p) => {
      const runs = runsOf(p), sum = (k) => runs.reduce((a, r) => a + r[k], 0), long = sum('lengthM');
      const about = [T[{ groomed: 'groomed', partial: 'partial', none: 'ungroomed' }[p.grooming]], runs.length && (long >= 1000 ? `${(long / 1000).toFixed(1)} km` : `${long} m`)].filter(Boolean).join(' · ');
      return entry(p.runs[0], grade(p.difficulty), namePiste(p), S.suit && p.verdict !== 'unknown' ? el('b', p.verdict, T[p.verdict]) : '', S.suit && p.verdict !== 'unknown' && about ? ' · ' : '', about);
    };
    if (data.offPiste && !all.length) return [note(T.wildNote), note(T.wildNeeds), el('p', 'go', link(`${T.wildStatus} ›`, data.offPiste.status), link(`${T.wildGuide} ›`, data.offPiste.guide)), from(data.detail)];
    if (!known) return [note(T.noReport), from(data.detail)];
    const rows = order.map((d) => { const mine = all.filter((p) => (order.includes(p.difficulty) ? p.difficulty : null) === d); return { d, mine, open: mine.filter((p) => running(p.state)) }; }).filter((x) => x.mine.length);
    const groomed = all.filter((p) => running(p.state) && p.grooming === 'groomed').length, shut = all.filter((p) => !running(p.state));
    return [data.dayOver ? note(T.dayOverNote) : null,
      el('dl', 'facts', ...rows.map(({ d, mine, open }) => fact(el('span', '', grade(d), T[d] ?? T.noGrade), String(open.length), `/ ${mine.length}`)), groomed ? fact(T.groomed, String(groomed), `/ ${all.length - shut.length}`) : null),
      ...rows.flatMap(({ d, open }) => group(T.openOf(T[d] ?? T.noGrade, open.length), open.map(row))),
      shut.length ? el('details', '', el('summary', '', T.heading(T.notRunning, shut.length)), el('ul', 'rows', ...shut.map((p) => entry(p.runs[0], grade(p.difficulty), namePiste(p), p.state === 'closed' ? '' : p.state === 'unknown' ? T.stateUnknown : T[p.state])))) : null,
      from(data.detail)];
  }

  function snow() {
    const { T, data, resorts, reports } = now(), usable = (x) => (x?.summary.data && x.summary.data.state !== 'no_report' ? x.summary.data : null), d = usable(data), cm = (v) => (v === null || v === undefined ? '–' : String(v));
    const rows = resorts.map((r) => { const x = usable(reports.get(r.id)); return { r, loading: !reports.has(r.id), top: x?.snowSummitCm ?? null, base: x?.snowBaseCm ?? null }; }), most = Math.max(1, ...rows.flatMap((x) => [x.top ?? 0, x.base ?? 0]));
    const bar = (kind, v) => { const i = el('i', kind); i.style.width = `${((v ?? 0) / most) * 100}%`; return i; };
    const ago = d?.lastSnowfall ? Math.round((Date.parse(data.crowd[0].date) - Date.parse(d.lastSnowfall.slice(0, 10))) / 864e5) : null;
    return [
      d ? el('dl', 'facts', fact(T.snow, cm(d.snowSummitCm), 'cm'), fact(T.snowBase, cm(d.snowBaseCm), d.snowBaseAt ? `cm${comma()}${[tidy(d.snowBaseAt.name), `${d.snowBaseAt.m} m`].filter(Boolean).join(comma())}` : 'cm'), d.lastSnowfall ? fact(T.lastSnow, on(d.lastSnowfall.slice(0, 10), { month: 'long', day: 'numeric' }), ago >= 0 ? T.daysAgo(ago) : '') : null) : note(T.noReport),
      el('h3', '', T.depthAll),
      el('ul', 'depths', ...[...Map.groupBy(rows, (x) => x.r.region)].flatMap(([region, some]) => [el('li', 'region', T.regions[region]), ...some.map(({ r, loading, top, base }) => el('li', r.id === data.resort.id ? 'here' : '', el('span', '', r.name), el('span', 'pair', bar('top', top), bar('base', base)),
        el('small', '', loading ? '…' : top === null && base === null ? T.noReport : [top !== null && `${T.topShort} ${top} cm`, base !== null && `${T.base} ${base} cm`].filter(Boolean).join(comma()))))])),
      rows.some((x) => x.top !== null) ? note(T.depthNote) : null, from(data.summary.origin)];
  }

  /** The forecast by day. An amount belongs to the hour before the time it carries, so midnight ends a day. */
  function days(hours) {
    const back = (t) => new Date(Date.parse(`${t}Z`) - 36e5).toISOString().slice(0, 10), today = now().data.crowd[0].date;
    return [...Map.groupBy(hours, (h) => back(h.time))].filter(([date, all]) => date >= today && all.length > 20).map(([date, all]) => ({ date, cm: all.reduce((a, h) => a + (h.snowfallCm ?? 0), 0), skiing: hours.filter((h) => h.time >= `${date}T09` && h.time <= `${date}T17:00`) }));
  }
  const round = (v, step = 1) => (v === null || v === undefined ? '–' : String(Math.round(v / step) * step)), little = (v) => (v === null ? '–' : v < 0.05 ? '0' : v.toFixed(1)), degrees = (v) => (v === null ? '–' : round(v).replace(/^-0$/, '0').replace('-', '−'));
  /** Days side by side with a bar each; choosing one shows more about it below. */
  const chart = (rows, chosen, choose) => el('ol', 'days', ...rows.map(({ date, level, share, text }, i) => {
    const bar = el('i'); bar.style.height = `${share * 100}%`;
    const b = button(level ?? '', () => { choose(i); redraw(); document.querySelector('#detail .days [aria-pressed=true]')?.focus({ preventScroll: true }); }, el('span', '', on(date, { weekday: 'short' })), el('span', 'date', String(+date.slice(8))), el('span', 'bar', bar), el('em', '', text));
    b.setAttribute('aria-pressed', i === chosen);
    return el('li', '', b);
  }));

  function weather() {
    const { T, data } = now(), all = data.weather.data ? days(data.weather.data) : [];
    if (!all.length) return [note(T.none), from(data.weather.origin)];
    hourDay = Math.min(hourDay, all.length - 1);
    const most = Math.max(10, ...all.map((d) => d.cm)), d = all[hourDay], cell = (v, c) => el('td', c, v), windy = d.skiing.some((h) => h.gustKmh >= data.gustLimitKmh);
    const strong = (h) => (h.gustKmh !== null && h.gustKmh >= data.gustLimitKmh ? 'bad' : '');
    return [el('div', 'two', el('div', '', el('h3', '', T.snowByDay), chart(all.map((x) => ({ date: x.date, share: x.cm / most, text: `${x.cm < 0.05 ? 0 : x.cm < 1 ? x.cm.toFixed(1) : round(x.cm)} cm` })), hourDay, (i) => { hourDay = i; })),
      el('div', '', el('h3', '', T.hoursOf(on(d.date, { month: 'long', day: 'numeric', weekday: 'long' }))), el('table', 'hours', el('thead', '', el('tr', '', ...T.hourHeads.map(([name, unit]) => el('th', '', name, unit ? el('small', '', unit) : null)))),
        el('tbody', '', ...d.skiing.map((h) => el('tr', '', el('th', '', h.time.slice(11, 16).replace(/^0/, '')), cell(degrees(h.tempC)), cell(little(h.snowfallCm)), cell(little(h.rainMm)), cell(round(h.gustKmh), strong(h)), cell(round(h.freezingLevelM, 50)))))))),
    note(windy ? T.windNote(data.gustLimitKmh) : '', T.forecastNote(data.resort.summitM)), from(data.weather.origin)];
  }

  function avalanche() {
    const { T, data, S } = now(), a = data.avalanche.data;
    if (!a) return [note(T.none), from(data.avalanche.origin)];
    const word = (n) => T.grades[`risk${n}`], tone = ['good', 'fair', 'poor', 'bad', 'bad'];
    return [
      el('ol', 'scale', ...[1, 2, 3, 4, 5].map((n) => { const li = el('li', n === a.level ? `on grade-of ${tone[n - 1]}` : '', el('b', '', String(n)), el('span', '', word(n))); if (n === a.level) li.setAttribute('aria-current', 'true'); return li; })),
      el('dl', 'facts', ...a.bands.filter((b) => RISK[b.level] && (b.fromM !== null || b.toM !== null)).toReversed().map((b) => fact(b.fromM !== null && b.toM !== null ? `${b.fromM}–${b.toM} m` : b.fromM !== null ? T.above(b.fromM) : T.under(b.toM), T.levelIs(RISK[b.level]), word(RISK[b.level]))),
        a.massif ? fact(T.massif, a.massif) : null, a.validUntil ? fact(T.validUntil, new Date(a.validUntil).toLocaleString(S.lang === 'zh' ? 'zh-CN' : 'en-GB', { timeZone: 'Europe/Paris', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }), Date.parse(a.validUntil) < Date.now() ? el('span', 'late', T.expired) : '') : null),
      note(T.avalancheNote), from(data.avalanche.origin)];
  }

  function crowd() {
    const { T, data } = now(), rows = data.crowd, height = { quiet: 0.25, medium: 0.5, busy: 0.75, peak: 1 };
    day = Math.min(day, rows.length - 1);
    const log = el('div', 'log', el('span', '', T.actual), ...['quiet', 'medium', 'busy', 'peak'].map((l) => {
      const b = button('', async () => {
        try { await api.note(data.resort.id, l); } catch { failed(); return; }
        data.noted = l; if (data === now().data) redraw();
      }, T[l]);
      b.setAttribute('aria-pressed', data.noted === l);
      return b;
    }), data.noted ? el('small', '', api.here ? T.notedHere : T.noted) : null);
    // Links to the resort's own live pictures, those with a lift station first: a look at the queue beats the estimate.
    const cameras = el('div', 'cameras', el('h3', '', T.cameras), note(T.camerasNote),
      el('dl', '', ...['lift', 'slopes', 'village'].flatMap((k) => { const all = data.cameras.filter((c) => c.shows === k); return all.length ? [el('dt', '', T.shows[k]), el('dd', '', ...all.map((c) => link(c.name, c.url)))] : []; })));
    return [el('div', 'two', el('div', '', el('h3', '', T.crowd), chart(rows.map((c) => ({ date: c.date, level: c.level, share: height[c.level], text: T[c.level] })), day, (i) => { day = i; }),
      note(`${rows[day].reasons.join(T.stop)}${end()}${T.crowdNote}`), log), data.cameras.length ? cameras : null)];
  }

  /** Nothing chosen: when lifts run, the weather while they do, and how full it may be. In the evening the weather is that of tomorrow. */
  function today() {
    const { T, data } = now(), hours = data.lifts.filter((l) => running(l.state) && l.hours).map((l) => l.hours), rows = [];
    const all = data.weather.data ? days(data.weather.data) : [], late = paris().slice(11, 13) >= '16' && all.length > 1, d = all[late ? 1 : 0];
    if (hours.length) rows.push([T.liftHours, `${hours.map((h) => h[0]).sort()[0].replace(/^0/, '')}–${hours.map((h) => h[1]).sort().at(-1)}`, T.planned]);
    if (d?.skiing.length) {
      const of = (k) => d.skiing.filter((h) => h[k] !== null), t = of('tempC').map((h) => h.tempC), sum = (k) => d.skiing.slice(1).reduce((a, h) => a + (h[k] ?? 0), 0), cm = sum('snowfallCm'), mm = sum('rainMm'), g = of('gustKmh').reduce((a, h) => (!a || h.gustKmh > a.gustKmh ? h : a), null);
      const sky = [cm >= 0.1 && T.snowOf(cm < 1 ? cm.toFixed(1) : round(cm)), mm >= 0.1 && T.rainOf(mm.toFixed(1))].filter(Boolean).join(comma()) || T.dry;
      const low = degrees(Math.min(...t)), high = degrees(Math.max(...t));
      rows.push([late ? T.weatherTomorrow : T.weatherToday, t.length ? (low === high ? `${low} °C` : T.span(low, high)) : '–', sky]);
      if (g) rows.push([T.wind, `${round(g.gustKmh)} km/h`, T.strongestAt(g.time.slice(11, 16).replace(/^0/, '')), g.gustKmh >= data.gustLimitKmh]);
    }
    const c = data.crowd, order = ['quiet', 'medium', 'busy', 'peak'], calm = c.slice(1).find((x) => order.indexOf(x.level) < order.indexOf(c[0].level));
    rows.push([T.today, T[c[0].level], calm ? T.quieterOn(on(calm.date, { month: 'numeric', day: 'numeric', weekday: 'short' }), T[calm.level]) : T.guess]);
    return [el('h2', '', T.todayHead), el('dl', 'glance', ...rows.map(([k, v, small, bad]) => el('div', bad ? 'bad' : '', el('dt', '', k), el('dd', '', el('b', '', v), el('small', '', small)))))];
  }

  return { today, topics: { lifts, pistes, snow, newSnow: weather, avalanche, crowd }, reset() { day = 0; hourDay = 0; } };
}
