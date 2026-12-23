import type { Crowd } from './crowd.ts';
import type { Lang } from './text.ts';
import type { Snapshot } from './types.ts';

export type Notice = { code: 'avalanche'; level: number } | { code: 'peak'; date: string; today: boolean } | { code: 'gust'; kmh: number } | { code: 'snow'; cm: number } | { code: 'closed' } | { code: 'noReport' } | { code: 'stale' };

/** Provisional limits for what is worth interrupting someone for. */
export const NOTICE = { avalanche: 3, gustKmh: 60, snowCm: 10 };

/** What stands out at a resort now, most serious first. */
export function notices(s: Snapshot, crowds: Crowd[], now = Date.now()): Notice[] {
  const out: Notice[] = [];
  if (s.avalanche.ok && s.avalanche.data.level >= NOTICE.avalanche) out.push({ code: 'avalanche', level: s.avalanche.data.level });
  if (s.summary.ok && s.summary.data.state !== 'open') out.push({ code: s.summary.data.state === 'closed' ? 'closed' : 'noReport' });
  if (s.weather.ok && !s.weather.stale) {
    const day = s.weather.data.filter((h) => { const t = new Date(h.time).getTime(); return t >= now && t < now + 864e5; });
    const kmh = Math.round(Math.max(0, ...day.map((h) => h.gustKmh ?? 0))), cm = Math.round(day.reduce((a, h) => a + (h.snowfallCm ?? 0), 0));
    if (kmh >= NOTICE.gustKmh) out.push({ code: 'gust', kmh });
    if (cm >= NOTICE.snowCm) out.push({ code: 'snow', cm });
  }
  const peak = crowds.findIndex((c) => c.level === 'peak');
  if (peak >= 0) out.push({ code: 'peak', date: crowds[peak]!.date, today: peak === 0 });
  if ([s.summary, s.detail, s.avalanche].some((x) => x.ok && x.stale)) out.push({ code: 'stale' });
  return out;
}

/** A short subject and one sentence. */
export function noticeText(n: Notice, lang: Lang): [subject: string, text: string] {
  const zh = lang === 'zh';
  const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(zh ? 'zh-CN' : 'en-GB', { timeZone: 'UTC', month: zh ? 'long' : 'short', day: 'numeric' });
  switch (n.code) {
    case 'avalanche': return zh ? ['雪崩', `今天 ${n.level} 级，不要离开开放的雪道`] : ['Avalanche', `Level ${n.level} today. Stay on open pistes`];
    case 'closed': return zh ? ['雪场', '今天未营业'] : ['Resort', 'Closed today'];
    case 'noReport': return zh ? ['雪场', '没有当天报告，出发前请查看雪场网站'] : ['Resort', 'No report today. Check its website before you go'];
    case 'gust': return zh ? ['大风', `未来 24 小时阵风 ${n.kmh} km/h，高处缆车可能停运`] : ['Wind', `Gusts of ${n.kmh} km/h in the next 24 hours. High lifts may stop`];
    case 'snow': return zh ? ['新雪', `未来 24 小时约 ${n.cm} cm`] : ['Fresh snow', `About ${n.cm} cm in the next 24 hours`];
    case 'peak': return zh ? ['人流', n.today ? '今天预计高峰' : `${day(n.date)}起预计高峰`] : ['Crowds', n.today ? 'Peak expected today' : `Peak expected from ${day(n.date)}`];
    case 'stale': return zh ? ['数据', '部分数据刷新失败，显示的是旧数据'] : ['Data', 'Some data could not be refreshed. Older data is shown'];
  }
}
