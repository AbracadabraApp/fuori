// The Studio (lib/studio.ts): who may use it, the prompt a person starts with, and that a Live session can lock in a sent prompt
// without changing what a visit gets. Free: no model is called.
//   npm run test:studio
import { visits } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { liveSetup } from '@/lib/live-session';
import { liveSystemPrompt } from '@/lib/live-prompt';
import { cultureSet } from '@/lib/culture';
import { studioAllowed, studioPrompt } from '@/lib/studio';

const failures: string[] = [];
const check = (ok: boolean, what: string) => { if (!ok) failures.push(what); };

// Who may use it: only learners named in STUDIO_LEARNERS; unset means nobody
const before = process.env.STUDIO_LEARNERS;
delete process.env.STUDIO_LEARNERS;
check(!studioAllowed('abc'), 'with STUDIO_LEARNERS unset nobody is allowed');
process.env.STUDIO_LEARNERS = '';
check(!studioAllowed(''), 'an empty id is never allowed');
process.env.STUDIO_LEARNERS = 'abc, def\nghi';
check(studioAllowed('abc') && studioAllowed('def') && studioAllowed('ghi'), 'ids separated by commas, spaces or new lines are allowed');
check(!studioAllowed('ab') && !studioAllowed('abcd') && !studioAllowed('xyz'), 'only whole ids match');
if (before === undefined) delete process.env.STUDIO_LEARNERS; else process.env.STUDIO_LEARNERS = before;

const withVoice = (() => { try { return visits.some((v) => { const p = characterForVisit(v.city.id, v.place.id); return p && liveSetup(p, 0); }); } catch { return false; } })();
if (!withVoice) {
  // Live is Mexico's only (no voices or studio.md elsewhere): the routes answer "No Live voice for this country"
  console.log(failures.length ? failures.join('\n') : 'OK: the Studio allows only named learners (no Live in this country, so no prompt to check)');
  process.exit(failures.length ? 1 : 0);
}

let seen = 0;
for (const v of visits) {
  const person = characterForVisit(v.city.id, v.place.id);
  if (!person || person.id !== v.place.characterId) continue;
  seen++;
  const prompt = studioPrompt(person, v.city.id, new Date('2026-12-31T18:00:00Z'));
  const tag = `${person.id}:`;
  check(prompt.startsWith(`You are ${person.name}`), `${tag} the prompt starts with who they are`);
  check(!/Respond with JSON|Reply with JSON/.test(prompt), `${tag} no reply format is left in it`);
  check(!/speech-to-text/.test(prompt) && /You hear them by voice/.test(prompt), `${tag} how they hear is the voice line`);
  check(!/\{\w+\}/.test(prompt), `${tag} no placeholder is left unfilled`);
  check(/Say each sentence in \w+, then say it again in English\./.test(prompt), `${tag} it ends with the speakable level paragraph`);
  check(/You know enough English to help them follow\./.test(prompt), `${tag} it has the English lines`);
  const here = v.city.characters?.find((p) => p.id === person.id)?.here;
  if (here) check(prompt.split('\n\n')[0]!.includes(here), `${tag} their place notes are in the first paragraph`);
  const facts = cultureSet().filter((it) => it.cityId === v.city.id);
  if (facts.length) check(facts.every((it) => prompt.includes(it.facts.trim())) && prompt.includes('Things you know from living here'), `${tag} what their city's culture items say is in it`);
  else check(!prompt.includes('Things you know from living here'), `${tag} a city with no culture items adds no "Things you know" line`);

  // A session can lock in a sent prompt; a visit's own prompt is untouched
  if (seen <= 3) {
    check(liveSetup(person, 0, undefined, 'SENT').systemInstruction.parts[0]!.text === 'SENT', `${tag} a Live session locks in the prompt it is sent`);
    check(liveSetup(person, 0).systemInstruction.parts[0]!.text === liveSystemPrompt(person, 0), `${tag} a visit's Live prompt is unchanged`);
  }
}
check(seen > 0, 'no person was checked');

if (failures.length) { console.error(failures.join('\n')); process.exit(1); }
console.log(`OK: the Studio allows only named learners, and ${seen} people's starting prompts have their place notes, their city's culture, the voice line and the speakable level paragraph`);
