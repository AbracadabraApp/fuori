// Characters know the day of the week and the month in the country's own
// time zone (lib/today.ts), and it reaches the setting of both prompts. No API calls.
import { todayLine, withToday } from '@/lib/today';
import { language, pack } from '@/content';

const problems: string[] = [];
const check = (what: string, ok: boolean, got?: unknown) => { if (!ok) problems.push(`${what}${got === undefined ? '' : `: ${JSON.stringify(got)}`}`); };

// 23:30 UTC on Thursday 5 November 2026: already Friday in Rome, still Thursday in Mexico City
const late = new Date('2026-11-05T23:30:00Z');
check('Rome is past midnight', todayLine(late, 'Europe/Rome') === "It's Friday, in November.", todayLine(late, 'Europe/Rome'));
check('Mexico City is not', todayLine(late, 'America/Mexico_City') === "It's Thursday, in November.", todayLine(late, 'America/Mexico_City'));
check('month turns over by the local clock', todayLine(new Date('2026-11-30T23:30:00Z'), 'Europe/Rome') === "It's Tuesday, in December.", todayLine(new Date('2026-11-30T23:30:00Z'), 'Europe/Rome'));
check('no date numbers', !/\d/.test(todayLine(late)), todayLine(late));
check('the country has a time zone', typeof language.timeZone === 'string' && language.timeZone.includes('/'), language.timeZone);
check('added after the setting', withToday('Bar Angolo, a bar in Testaccio', late).startsWith('Bar Angolo, a bar in Testaccio. It'), withToday('Bar Angolo, a bar in Testaccio', late));
check('no doubled full stop', !withToday('At the market.', late).includes('..'), withToday('At the market.', late));
const at = (iso: string, tz: string) => todayLine(new Date(iso), tz, true);
check('the part of the day by the country clock', at('2026-12-02T18:40:00Z', 'Europe/Rome') === "It's Wednesday evening, in December." && at('2026-12-02T18:40:00Z', 'America/Mexico_City') === "It's Wednesday afternoon, in December." && at('2026-12-02T08:00:00Z', 'Europe/Rome') === "It's Wednesday morning, in December.", at('2026-12-02T18:40:00Z', 'Europe/Rome'));
check('no part of the day at night', at('2026-12-02T23:30:00Z', 'Europe/Rome') === "It's Thursday, in December." && at('2026-12-02T04:59:00Z', 'Europe/Rome') === "It's Wednesday, in December." && at('2026-12-02T22:30:00Z', 'Europe/Rome') === "It's Wednesday, in December.", at('2026-12-02T23:30:00Z', 'Europe/Rome'));
check('only where asked for (production has none)', !/morning|afternoon|evening/.test(withToday('At the bar.', new Date('2026-12-02T18:40:00Z'))) && withToday('At the bar.', new Date('2026-12-02T18:40:00Z'), undefined, undefined, true).includes(' evening,') === (language.timeZone === 'Europe/Rome'), withToday('At the bar.', new Date('2026-12-02T18:40:00Z')));
check('empty setting still gets the day', withToday('', late) === todayLine(late), withToday('', late));

if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log(`OK: characters know the day and the month (${pack.id}, ${language.timeZone})`);
