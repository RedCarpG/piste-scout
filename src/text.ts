import type { CrowdLevel, CrowdReason } from './crowd.ts';
import type { Reason } from './fit.ts';

export type Lang = 'en' | 'zh';

export function fitText(r: Reason, lang: Lang): string {
  const zh = lang === 'zh';
  switch (r.code) {
    case 'steepest': return zh ? `最陡一段 ${r.pct}%` : `steepest part ${r.pct}%`;
    case 'gentle': return zh ? `最陡不超过 ${r.pct}%` : `never steeper than ${r.pct}%`;
    case 'flat': return zh ? `连续平路 ${r.m} 米` : `${r.m} m nearly flat`;
    case 'poling': return zh ? `连续平路 ${r.m} 米，需撑杖` : `${r.m} m nearly flat, needs poling`;
    case 'groomed': return zh ? '已压雪' : 'groomed';
    case 'ungroomed': return zh ? '未压雪' : 'not groomed';
    case 'unmatched': return zh ? '地图上没有对应雪道，坡度未知' : 'not matched to the map, slope unknown';
  }
}

export const crowdLevelText = (l: CrowdLevel, lang: Lang) => (lang === 'zh' ? { quiet: '人少', medium: '适中', busy: '拥挤', peak: '高峰' }[l] : l);

export function crowdText(r: CrowdReason, lang: Lang): string {
  const zh = lang === 'zh';
  switch (r.code) {
    case 'zones': return zh ? `学校假期：${r.zones.join('、')} 区` : `school holidays: zone ${r.zones.join(', ')}`;
    case 'newYearWeek': return zh ? '新年周，全季最满的一周之一' : 'New Year week, among the fullest of the season';
    case 'christmasWeek': return zh ? '比新年周空一些' : 'less full than New Year week';
    case 'weekend': return zh ? '周末' : 'weekend';
    case 'publicHoliday': return zh ? '公共假日' : 'public holiday';
    case 'changeover': return zh ? '周六换客，雪道人少、路上堵' : 'changeover Saturday: quieter pistes, full roads';
    case 'dayTrips': return zh ? '休息日，附近城市当天往返的人多' : 'day off, many day trips from nearby towns';
    case 'workday': return zh ? '工作日' : 'workday';
    case 'badWeather': return zh ? '大风或下雨' : 'strong wind or rain';
    case 'freshSnow': return zh ? `夜间新雪 ${r.cm} 厘米` : `${r.cm} cm of fresh snow overnight`;
    case 'fewLifts': return zh ? `缆车只开 ${r.open}/${r.total}，排队集中` : `only ${r.open}/${r.total} lifts open, longer queues`;
    case 'noCalendar': return zh ? '没有这一天的假期数据' : 'no school calendar for this day';
    case 'noWeather': return zh ? '未计入天气' : 'weather not included';
  }
}
