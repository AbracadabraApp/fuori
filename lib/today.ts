/**
 * What day it is for the characters: the day of the week and the month in
 * the country's own time zone (content/<country>/language.ts → timeZone),
 * never the date itself (Josh, 2026-11-05: "Thursday, November, not 11/9").
 * Added to the character's setting, a fact like the place, not a rule.
 */
import { language } from '@/content';
import { weatherLine } from '@/lib/weather';

/** The part of the day by the country's clock, or nothing at night (11 pm to 6 am), when most places are shut and the
 *  learner is likely somewhere it isn't night (Josh, 2026-12-02: "maybe its better to use the time we have than none
 *  at all"; from the Pacific coast Italy is nine hours ahead) */
export function partOfDay(now: Date = new Date(), timeZone: string = language.timeZone): string {
  const hour = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone }).format(now));
  return hour < 6 || hour >= 23 ? '' : hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
}

/** "It's Thursday, in November."; with the part of the day (the App Tree's header only), "It's Thursday evening, in November." */
export function todayLine(now: Date = new Date(), timeZone: string = language.timeZone, withPart = false): string {
  const part = withPart ? partOfDay(now, timeZone) : '';
  const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone }).format(now) + (part ? ` ${part}` : '');
  const month = new Intl.DateTimeFormat('en-US', { month: 'long', timeZone }).format(now);
  return `It's ${weekday}, in ${month}.`;
}

/** The setting, then the day and, for a character who drew it, the city's weather today (lib/weather.ts):
 *  "Bar Angolo, a bar in Testaccio. It's Thursday, in November. Today's weather: fog." */
export function withToday(setting: string, now: Date = new Date(), cityId?: string, characterId?: string, withPart = false): string {
  const s = setting.trim();
  const day = [todayLine(now, undefined, withPart), weatherLine(cityId, now, characterId)].filter(Boolean).join(' ');
  if (!s) return day;
  return `${/[.!?]$/.test(s) ? s : `${s}.`} ${day}`;
}
