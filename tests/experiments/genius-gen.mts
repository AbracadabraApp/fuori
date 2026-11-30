// Genius loop (2026-11-29, B67), the visit writer: one App Tree visit per spec, timed, for one country. Run by genius-loop.mts.
//   COUNTRY=it PROMPT_FILE=p.txt SPEC=lucca/duomo-san-martino:1,… OUT=visits.json npx tsx --env-file=.env.local tests/experiments/genius-gen.mts
// The prompt file is a template: {country} and {language} are filled from the country's language.ts.
// The first message's format line is a test device (Claude's), outside the prompt, so code can count the turns.
import { readFileSync, writeFileSync } from 'node:fs';
import { cities, language } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { anthropic, CLAUDE_MODEL, logUsage, noThinkingFor, replyText } from '@/lib/claude';
import { SETTINGS, saySentences, seedOf } from '@/lib/dialogue/pieces';
const FORMAT = '(Test: write out the whole conversation. Start each line with who says it: C: for the character on the trunk, A: and B: for the learner\'s two answers, RA: and RB: for the character\'s reply to each. One line each, no headings.)';
// Return visits (2026-11-30, loop 3): production's relationship line (character.md) with the notes of Josh's real visit to the same character, a week ago
const NOTES: Record<string, string[]> = process.env.NOTES_FILE ? Object.fromEntries(Object.entries(JSON.parse(readFileSync(process.env.NOTES_FILE, 'utf8')) as Record<string, { notes: string[] }>).map(([id, n]) => [id, n.notes])) : {};
const template = readFileSync(process.env.PROMPT_FILE!, 'utf8');
const system = template.replaceAll('{country}', language.card.country).replaceAll('{language}', language.name);
const specs = process.env.SPEC!.split(',').map((s) => { const [cp, level, r] = s.split(':'); const [city, place] = cp.split('/'); return { city, place, level: Number(level), returning: r === 'r' }; });
const visits = await Promise.all(specs.map(async ({ city, place, level, returning }) => {
  const ch = characterForVisit(city, place)!;
  const person = cities.find((c) => c.id === city)?.characters?.find((p) => p.id === ch.id);
  const header = `${ch.name}, ${ch.age}, ${ch.role}. ${ch.appearance?.setting ?? ''} ${ch.personality.traits.join(', ')}.`;
  const notes = NOTES[ch.id];
  const meeting = returning && notes ? `You've met them once. The last time was a week ago.\nYou remember: ${notes.join('; ')}` : "You're meeting them for the first time.";
  const t0 = Date.now();
  // Streamed (2026-11-30): when the first trunk line and the first whole fork (its RB reply) are written, as the app would use them
  let text = '', firstLineMs = 0, firstForkMs = 0;
  const stream = anthropic.messages.stream({ model: CLAUDE_MODEL, max_tokens: 8000, ...noThinkingFor(CLAUDE_MODEL), system, messages: [{ role: 'user', content: `${header}\n\n${meeting}\n\nLevel ${level}.\n\n${FORMAT}` }] }, { timeout: 300_000 });
  stream.on('text', (d) => {
    text += d;
    if (!firstLineMs && /(^|\n)\W*C\W*:[^\n]*\n/.test(text)) firstLineMs = Date.now() - t0;
    if (!firstForkMs && /(^|\n)\W*RB\W*:[^\n]*\n/.test(text)) firstForkMs = Date.now() - t0;
  });
  const res = await stream.finalMessage();
  logUsage('genius-gen', res);
  // What a learner at this step would hear: each character line through the step's setting, as production says its lines
  const setting = SETTINGS[level - 1];
  const said = setting ? replyText(res).split('\n').map((l) => { const m = l.replace(/\*\*(?=[A-Z]+\s*:)|(?<=:)\*\*/g, '').match(/^\s*(RA|RB|C)\s*:\s*(.*)$/); return m && m[2].includes('{') ? `${m[1]}: ${saySentences(m[2], setting, seedOf(`${place}${level}`))}` : l; }).join('\n') : '';
  return { country: process.env.COUNTRY ?? 'it', city, place, level, returning, meeting, said, name: ch.name, header, here: person?.here ?? '', text: replyText(res), stop: res.stop_reason, outTokens: res.usage.output_tokens, ms: Date.now() - t0, firstLineMs, firstForkMs };
}));
writeFileSync(process.env.OUT!, JSON.stringify(visits, null, 1));
