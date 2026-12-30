// The time a Live transcript's lines are saved with (lib/live-session.ts lineTimes): the phone's own stamp when it is believable,
// the server's clock when it is not. No database, no calls.
import { lineTimes } from '@/lib/live-session';

const failures: string[] = [];
const now = new Date('2026-12-30T21:00:00.000Z');
const seconds = 300;
const at = (s: number) => new Date(now.getTime() - s * 1000).toISOString();
const check = (name: string, got: string[], want: string[]) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) failures.push(`${name}: got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`);
};

check('real times are kept, in order', lineTimes([{ at: at(280) }, { at: at(250) }, { at: at(40) }], now, seconds), [at(280), at(250), at(40)]);
check('a phone that sends no times gets the server clock, as before', lineTimes([{}, {}], now, seconds), [now.toISOString(), now.toISOString()]);
check('a time from before the visit began is replaced', lineTimes([{ at: at(3600) }], now, seconds), [now.toISOString()]);
check('a time from the future is replaced', lineTimes([{ at: '2026-12-30T22:00:00.000Z' }], now, seconds), [now.toISOString()]);
check('a time that is not a date is replaced', lineTimes([{ at: 'yesterday' }], now, seconds), [now.toISOString()]);
check('a time just inside the visit\'s span is kept', lineTimes([{ at: at(seconds + 30) }], now, seconds), [at(seconds + 30)]);
check('a phone with a short visit and a time 10 minutes ago is replaced', lineTimes([{ at: at(600) }], now, 60), [now.toISOString()]);

if (failures.length) { console.error(failures.join('\n')); process.exit(1); }
console.log('live times ok');
