// The open Beginner's Live prompt (lib/live-prompt.ts): built for every character, no reply format, none of the three lines that were
// wrong for a voice model, and the ending told to the model (Beginner 0, 2026-12-28).
import { cities } from '@/content';
import { characterForPlace } from '@/lib/characters/for-place';
import { liveSystemPrompt } from '@/lib/live-prompt';

const failures: string[] = [];
let n = 0;
for (const city of cities) {
  for (const place of city.places) {
    const c = characterForPlace(city, place);
    if (!c) continue;
    n++;
    let s = '';
    try { s = liveSystemPrompt(c, 0); } catch (e) { failures.push(`${c.name}: ${(e as Error).message}`); continue; }
    if (/speech-to-text/i.test(s)) failures.push(`${c.name}: still says speech-to-text`);
    if (/two answers/i.test(s)) failures.push(`${c.name}: still mentions its two answers`);
    if (/Respond with JSON|"line"/.test(s)) failures.push(`${c.name}: the reply format is in it`);
    if ((s.match(/call end_visit/g) ?? []).length !== 2) failures.push(`${c.name}: end_visit should be named in the wind-down and the goodbye`);
    if (!s.includes('no more than three short sentences')) failures.push(`${c.name}: the length line is missing`);
    if (/\{\w+\}/.test(s)) failures.push(`${c.name}: unfilled placeholder ${s.match(/\{\w+\}/)?.[0]}`);
  }
}
if (!n) failures.push('no characters checked');
if (failures.length) { console.error(failures.slice(0, 20).join('\n')); process.exit(1); }
console.log(`live prompt ok for ${n} characters`);
