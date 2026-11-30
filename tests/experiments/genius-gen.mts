// Genius loop (2026-11-29, B67), the visit writer: one App Tree visit per spec, timed, for one country. Run by genius-loop.mts.
//   COUNTRY=it PROMPT_FILE=p.txt SPEC=lucca/duomo-san-martino:1,… OUT=visits.json npx tsx --env-file=.env.local tests/experiments/genius-gen.mts
// The prompt file is a template: {country} and {language} are filled from the country's language.ts.
// The first message's format line is a test device (Claude's), outside the prompt, so code can count the turns.
import { readFileSync, writeFileSync } from 'node:fs';
import { cities, language } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { anthropic, CLAUDE_MODEL, logUsage, noThinkingFor, replyText } from '@/lib/claude';
const FORMAT = '(Test: write out the whole conversation. Start each line with who says it: C: for the character on the trunk, A: and B: for the learner\'s two answers, RA: and RB: for the character\'s reply to each. One line each, no headings.)';
const template = readFileSync(process.env.PROMPT_FILE!, 'utf8');
const system = template.replaceAll('{country}', language.card.country).replaceAll('{language}', language.name);
const specs = process.env.SPEC!.split(',').map((s) => { const [cp, level] = s.split(':'); const [city, place] = cp.split('/'); return { city, place, level: Number(level) }; });
const visits = await Promise.all(specs.map(async ({ city, place, level }) => {
  const ch = characterForVisit(city, place)!;
  const person = cities.find((c) => c.id === city)?.characters?.find((p) => p.id === ch.id);
  const header = `${ch.name}, ${ch.age}, ${ch.role}. ${ch.appearance?.setting ?? ''} ${ch.personality.traits.join(', ')}.`;
  const t0 = Date.now();
  const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: 8000, ...noThinkingFor(CLAUDE_MODEL), system, messages: [{ role: 'user', content: `${header}\n\nLevel ${level}.\n\n${FORMAT}` }] }, { timeout: 300_000 });
  logUsage('genius-gen', res);
  return { country: process.env.COUNTRY ?? 'it', city, place, level, name: ch.name, header, here: person?.here ?? '', text: replyText(res), stop: res.stop_reason, outTokens: res.usage.output_tokens, ms: Date.now() - t0 };
}));
writeFileSync(process.env.OUT!, JSON.stringify(visits, null, 1));
