import * as maplibregl from 'maplibre-gl';

export const DIFFICULTY = { green: '#178a4c', blue: '#1f63d6', red: '#d3222f', black: '#15171c', none: '#7b8494' };
export const FIT = { good: '#0b8f8a', ok: '#6f7f99', avoid: '#c2560c', unknown: '#a3abb8' };
export const FLAT = '#ffb000';
const running = (s) => s === 'open' || s === 'scheduled';
const line = (coordinates, properties) => ({ type: 'Feature', properties, geometry: { type: 'LineString', coordinates } });
const collection = (features) => ({ type: 'FeatureCollection', features });

/** Part of a run between two distances from the top, in metres. */
function part(run, [from, to]) {
  const k = Math.cos((run.line[0][1] * Math.PI) / 180), at = [0];
  for (let i = 1; i < run.line.length; i++) at.push(at[i - 1] + Math.hypot((run.line[i][0] - run.line[i - 1][0]) * k, run.line[i][1] - run.line[i - 1][1]));
  const scale = at.at(-1) / run.lengthM, a = from * scale, b = Math.min(to * scale, at.at(-1));
  const point = (d) => {
    const i = Math.max(1, at.findIndex((x) => x >= d - 1e-12)), t = (d - at[i - 1]) / (at[i] - at[i - 1] || 1);
    return [0, 1].map((n) => run.line[i - 1][n] + (run.line[i][n] - run.line[i - 1][n]) * t);
  };
  return [point(a), ...run.line.filter((_, i) => at[i] > a && at[i] < b), point(b)];
}

function arrow() {
  const c = document.createElement('canvas');
  c.width = c.height = 24;
  const g = c.getContext('2d');
  g.strokeStyle = '#fff'; g.lineWidth = 4; g.lineCap = g.lineJoin = 'round';
  g.beginPath(); g.moveTo(9, 6); g.lineTo(15, 12); g.lineTo(9, 18); g.stroke();
  return g.getImageData(0, 0, 24, 24);
}

export function createMap(container, onPick) {
  const map = new maplibregl.Map({
    container, attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, maxZoom: 17,
    style: { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#dfe7f0' } }] },
  });
  map.touchZoomRotate.disableRotation();
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
  map.addControl(new maplibregl.ScaleControl(), 'bottom-left');

  const ready = map.once('load').then(() => {
    map.addImage('arrow', arrow(), { pixelRatio: 2 });
    for (const id of ['runs', 'flats', 'lifts', 'picked', 'pickedFlat', 'pickedSteep']) map.addSource(id, { type: 'geojson', data: collection([]) });
    const round = { 'line-cap': 'round', 'line-join': 'round' }, open = ['get', 'running'];
    const width = (a, b) => ['interpolate', ['linear'], ['zoom'], 12, a, 16, b];
    const add = (id, source, paint, extra = {}) => map.addLayer({ id, source, type: 'line', layout: round, paint, ...extra });
    add('lifts', 'lifts', { 'line-color': '#2b3444', 'line-width': width(1, 2.2) }, { filter: open });
    add('lifts-closed', 'lifts', { 'line-color': '#2b3444', 'line-width': width(0.8, 1.6), 'line-opacity': 0.45, 'line-dasharray': [3, 3] }, { filter: ['!', open] });
    add('runs-closed', 'runs', { 'line-color': ['get', 'colour'], 'line-width': width(1, 3), 'line-opacity': 0.35 }, { filter: ['!', open] });
    add('flats', 'flats', { 'line-color': FLAT, 'line-width': width(7, 17) });
    add('runs-edge', 'runs', { 'line-color': '#fff', 'line-width': width(4.4, 10.5) }, { filter: open });
    add('runs', 'runs', { 'line-color': ['get', 'colour'], 'line-width': width(2.8, 7.5) }, { filter: open });
    map.addLayer({ id: 'arrows', source: 'runs', type: 'symbol', minzoom: 13.5, filter: open, layout: { 'symbol-placement': 'line', 'symbol-spacing': 90, 'icon-image': 'arrow', 'icon-size': ['interpolate', ['linear'], ['zoom'], 14, 0.8, 16, 1.2], 'icon-allow-overlap': true } });
    add('picked-halo', 'picked', { 'line-color': '#fff', 'line-width': width(13, 24), 'line-opacity': 0.9 });
    add('picked-flat', 'pickedFlat', { 'line-color': FLAT, 'line-width': width(10, 19) });
    add('picked-steep', 'pickedSteep', { 'line-color': '#7c1fd1', 'line-width': width(10, 19) });
    add('picked', 'picked', { 'line-color': ['get', 'colour'], 'line-width': width(4.5, 10) });
    add('hit', 'runs', { 'line-color': '#000', 'line-opacity': 0, 'line-width': 22 });
  });
  const near = (e) => map.queryRenderedFeatures([[e.point.x - 3, e.point.y - 3], [e.point.x + 3, e.point.y + 3]], { layers: ['hit'] })
    .sort((a, b) => b.properties.running - a.properties.running)[0];
  map.on('click', (e) => onPick(map.getLayer('hit') ? near(e)?.properties.id ?? null : null));
  map.on('mousemove', (e) => { if (map.getLayer('hit')) map.getCanvas().style.cursor = near(e) ? 'pointer' : ''; });

  let shown = null, byId = new Map();
  return {
    async terrain(t) {
      await ready;
      if (shown === t.resort) return;
      shown = t.resort;
      byId = new Map(t.pistes.map((p) => [p.id, p]));
      const [w, s, e, n] = t.bounds;
      if (map.getLayer('relief')) { map.removeLayer('relief'); map.removeSource('relief'); }
      map.addSource('relief', { type: 'image', url: `/terrain/${t.resort}.webp`, coordinates: [[w, n], [e, n], [e, s], [w, s]] });
      map.addLayer({ id: 'relief', type: 'raster', source: 'relief', paint: { 'raster-fade-duration': 0 } }, 'lifts');
      const box = new maplibregl.LngLatBounds();
      for (const x of [...t.pistes, ...t.lifts]) for (const p of x.line) box.extend(p);
      map.setMinZoom(0);
      map.fitBounds(box, { padding: { top: 70, bottom: 46, left: 24, right: 24 }, animate: false });
      map.setMinZoom(map.getZoom() - 1);
    },
    /** `colour` and `state` take a run id. */
    async draw(t, colour, state, liftState) {
      await ready;
      const runs = t.pistes.map((p) => line(p.line, { id: p.id, colour: colour(p), running: running(state(p.id)) }));
      map.getSource('runs').setData(collection(runs));
      map.getSource('flats').setData(collection(t.pistes.filter((p) => p.flatM >= 100 && running(state(p.id))).map((p) => line(part(p, p.flatAt), {}))));
      map.getSource('lifts').setData(collection(t.lifts.map((l) => line(l.line, { running: running(liftState(l.id)) }))));
    },
    async pick(ids, colour, move) {
      await ready;
      const runs = ids.map((id) => byId.get(id)).filter(Boolean), flat = runs.filter((p) => p.flatM >= 100);
      map.getSource('picked').setData(collection(runs.map((p) => line(p.line, { colour: colour(p) }))));
      map.getSource('pickedFlat').setData(collection(flat.map((p) => line(part(p, p.flatAt), {}))));
      const steep = runs.reduce((a, p) => (!a || p.maxPct > a.maxPct ? p : a), null);
      map.getSource('pickedSteep').setData(collection(steep ? [line(part(steep, steep.steepAt), {})] : []));
      if (!move || !runs.length) return;
      const box = new maplibregl.LngLatBounds();
      for (const p of runs) for (const c of p.line) box.extend(c);
      const small = map.getContainer().clientWidth < 600;
      map.fitBounds(box, { padding: { top: 80, left: 40, right: 40, bottom: small ? 190 : 170 }, maxZoom: 15.5, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500 });
    },
  };
}
