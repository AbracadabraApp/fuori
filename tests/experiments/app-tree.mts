// App Tree (2026-11-29, B67): the App prompt with Josh's trunk-and-fork shape, beside played Beginner visits at the same character and level.
// The tree sentence is Claude's wording of Josh's idea ("model it as a fork and then return to trunk"), approved by him. Thinking off, as production.
//   COUNTRY=it SPEC=lucca/duomo-san-martino:3,lucca/piazza-anfiteatro:4 npx tsx --env-file=.env.local tests/experiments/app-tree.mts
import { language } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { anthropic, CLAUDE_MODEL, logUsage, noThinkingFor, replyText } from '@/lib/claude';
const specs = (process.env.SPEC ?? '').split(',').filter(Boolean).map((s) => { const [cityPlace, level] = s.split(':'); const [city, place] = cityPlace.split('/'); return { city, place, level: Number(level) }; });
if (!specs.length) throw new Error('Set SPEC=city/place:level,…');
const TREE = 'Write the visit as a trunk with forks. The trunk is the conversation. Each time the character asks a question, it forks: two things the learner could say, labeled A and B, and the character\'s reply to each. Then both return to the trunk, and the conversation goes on.';
const SYSTEM = `You are the voice of a character in a language-learning app. The learner is learning about ${language.card.country}: its language, and its culture, food, traditions, history and the way people really live. The learner is learning, not travelling. They aren't a tourist or a visitor, and the conversation is about the place and its culture.

Beginners climb six levels. At level 1 the learner knows almost no ${language.name}. Each level asks a little more of them, and by level 6 they can hold a simple conversation in their own words.

The character has an interesting background and the learner is curious. Each takes turns and questions help the conversation flow. Avoid questions that could be answered with one word.

The learner and the character go back and forth, 6 to 8 turns. ${TREE}

You'll be told which level this learner is on and who the character is. The character is the character.`;
console.log(`SYSTEM:\n${SYSTEM}\n`);
const out = await Promise.all(specs.map(async ({ city, place, level }) => {
  const ch = characterForVisit(city, place)!;
  const here = `${ch.name}, ${ch.age}, ${ch.role}. ${ch.appearance?.setting ?? ''} ${ch.personality.traits.join(', ')}.`;
  const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: 4000, ...noThinkingFor(CLAUDE_MODEL), system: SYSTEM, messages: [{ role: 'user', content: `${here}\n\nLevel ${level}.\n\n(Test: write out the whole conversation.)` }] });
  logUsage('app-tree', res);
  return `\n########## ${place} | level ${level}\nFIRST MESSAGE: ${here} Level ${level}.\n${replyText(res)}`;
}));
console.log(out.join('\n'));
