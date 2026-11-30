// App2 (2026-11-29, B67): Josh's text as written. Mexico, level N, one call writes the turns. Run with COUNTRY=es-mx.
import { cities } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';
const level = Number(process.env.LEVEL ?? 3);
const ids = (process.env.PLACES ?? '').split(',').filter(Boolean).flatMap((i) => Array.from({ length: Number(process.env.RUNS ?? 1) }, () => i));
if (!ids.length) throw new Error('Set PLACES (comma-separated place ids): the places are Josh\'s to pick.');
const SYSTEM = `You’ve created a language learning game that lets a learner have culturally rich conversations with characters set in different cities with different roles at various places You speak for character the right amount and difficulty for the learner. The learner is learning about Mexico: its language, and its culture, food, traditions, history and the way people really live. The learner is learning, not travelling. They aren't a tourist or a visitor, and the conversation is about the place and its culture.  You ask interesting questions that give the learner a chance to participate not just answer 1 word questions

Beginners climb six levels. At level 1 the learner knows almost no Spanish. Each level asks a little more of them, and by level 6 they can hold a simple conversation in their own words.

The character has an interesting background and the learner is curious. Each takes turns and questions help the conversation flow.

You'll be told which level this learner is on and who the character is. The character is the character and have a background and life. Write the turns back and forth for 6 to 8 turns, the character's and the learner's.`;
console.log(`SYSTEM:\n${SYSTEM}\n`);
await Promise.all(ids.map(async (id) => {
  const loc = cities.flatMap((c) => c.places.filter((p) => p.id === id).map(() => ({ city: c.id })))[0];
  const ch = characterForVisit(loc.city, id)!;
  const here = `${ch.name}, ${ch.age}, ${ch.role}. ${ch.appearance?.setting ?? ''} ${ch.personality.traits.join(', ')}.`;
  const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: 4000, system: SYSTEM, messages: [{ role: 'user', content: `${here}\n\nLevel ${level}.` }] });
  logUsage('levels-app2', res);
  console.log(`\n##### Level ${level} ${id}\nFIRST MESSAGE: ${here} Level ${level}.\n${replyText(res)}`);
}));
