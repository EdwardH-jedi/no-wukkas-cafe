import { dayNumber } from '../sim/challenge';

const DAY_MS = 86_400_000;

/** "Tue 22 Dec 2026" for a YYYY-MM-DD day. */
export function dayLabel(day: string): string {
  const parts = new Intl.DateTimeFormat('en-AU', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).formatToParts(dayNumber(day) * DAY_MS);
  const get = (type: string): string => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('weekday')} ${get('day')} ${get('month')} ${get('year')}`;
}

/** The moment (ms) the day after `day` starts in Sydney. */
export function nextDayStart(day: string): number {
  const utc = (dayNumber(day) + 1) * DAY_MS;
  // UTC+11 in summer time, else UTC+10, when 11 hours back is still the evening before.
  const summer = utc - 11 * 3_600_000;
  return sydneyDay(new Date(summer)) === day ? utc - 10 * 3_600_000 : summer;
}

/** The calendar day in Sydney as YYYY-MM-DD, wherever the player is: friends abroad get the same
 *  daily challenge, and it turns over at midnight in Surry Hills. */
export function sydneyDay(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-AU', {
    timeZone: 'Australia/Sydney',
    calendar: 'gregory',
    numberingSystem: 'latn',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: string): string => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}
