// Where the page gets its data: here from the local server. The public website uses src/site.ts instead.
const get = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`); return r.json(); };
export const api = {
  /** Crowd notes stay in this browser. False here: they go to a file on this computer. */
  here: false,
  resorts: () => get('api/resorts'),
  terrain: (id) => get(`terrain/${id}.json`),
  report: (id, rider, lang) => get(`api/resorts/${id}?${new URLSearchParams({ ...rider, lang })}`),
  route: (id, rider, stops) => get(`api/resorts/${id}/route?${new URLSearchParams([...Object.entries(rider), ...stops.map((s) => ['stop', s])])}`),
  async note(resort, actual) {
    const r = await fetch('api/crowd-log', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ resort, actual }) });
    if (!r.ok) throw new Error(`crowd-log: HTTP ${r.status}`);
  },
};
