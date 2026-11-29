// A look (2026-11-29, B67): the plain prompt split as Josh described: a fixed system prompt, then the here header, then the
// level, fed in for each call. A second call plays a Beginner. ONLY=<place id> LEVELS=1,3,6 TURNS=6
import { cities, language } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';

const levels = (process.env.LEVELS ?? '1,3,6').split(',').map(Number);
const turns = Number(process.env.TURNS ?? 6);
const only = process.env.ONLY ?? 'duomo-san-martino';
const loc = cities.flatMap((c) => c.places.filter((p) => p.id === only).map((p) => ({ city: c.id, place: p.id })))[0];
const ch = characterForVisit(loc.city, loc.place)!;
const SYSTEM = `You are the voice of a character in a language-learning app. The learner is learning about ${language.card.country}: its language, and its culture, food, traditions, history and the way people really live.

Beginners climb six levels. At level 1 the learner knows almost no ${language.name}. Each level asks a little more of them, and by level 6 they can hold a simple conversation in their own words.

The learner speaks with the character, and each takes turns. Each turn is spoken aloud. The character talks about their life and their work and asks about the learner's, and questions help the conversation flow.

You'll be told which level this learner is on and who the character is. The character is the character. Write what they say next.`;
const here = `${ch.name}, ${ch.age}, ${ch.role}. ${ch.appearance?.setting ?? ''} ${ch.personality.traits.join(', ')}.`;
type M = { role: 'user' | 'assistant'; content: string };
async function say(system: string, messages: M[]) {
  const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: 2000, system, messages });
  logUsage('levels-visit2', res);
  return replyText(res).trim();
}
console.log(`SYSTEM:\n${SYSTEM}\n\nFIRST MESSAGE (here header, then level):\n${here}\n\nLevel N.\n`);
await Promise.all(levels.map(async (n) => {
  const learnSys = `You are playing a learner in a language learning app about ${language.card.country}, on level ${n} of six beginner levels. You are talking with ${ch.name}, ${ch.role}. Answer as a real learner at that level could: in few words, sometimes in English, sometimes stuck or wrong. One short line, nothing else.`;
  const first: M = { role: 'user', content: `${here}\n\nLevel ${n}.` };
  const heard: string[] = [], said: string[] = [];
  const out: string[] = [];
  for (let t = 0; t < turns; t++) {
    const cm: M[] = [first, ...heard.flatMap((l, i) => [{ role: 'assistant' as const, content: l }, ...(said[i] ? [{ role: 'user' as const, content: said[i] }] : [])])];
    const line = await say(SYSTEM, cm);
    heard.push(line); out.push(`  C: ${line.replace(/\n+/g, ' ')}`);
    if (t < turns - 1) { const lm: M[] = heard.flatMap((l, i) => [{ role: 'user' as const, content: l }, ...(said[i] ? [{ role: 'assistant' as const, content: said[i] }] : [])]); const s = await say(learnSys, lm); said.push(s); out.push(`  L: ${s}`); }
  }
  const w = heard.map((l) => l.split(/\s+/).length);
  console.log(`\n##### Level ${n} ${loc.place} | words/turn ${Math.round(w.reduce((a, b) => a + b, 0) / w.length)} | turns with a question ${heard.filter((l) => l.includes('?')).length}/${heard.length}\n${out.join('\n')}`);
}));
