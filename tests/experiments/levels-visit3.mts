// A look (2026-11-29, B67): Josh's plain prompt, one call writes the whole conversation (both sides), level 3, six places.
import { cities, language } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';
const level = Number(process.env.LEVEL ?? 3);
const ids = (process.env.PLACES ?? 'duomo-san-martino,casa-grotta,bar-mattina-nuova,mercato-piccianello,villa-borghese-nuova,gesu-piazza').split(',').flatMap((i) => Array.from({ length: Number(process.env.RUNS ?? 1) }, () => i));
const SYSTEM = `You are the voice of a character in a language-learning app. The learner is learning about ${language.card.country}: its language, and its culture, food, traditions, history and the way people really live. The learner is learning, not travelling. They aren't a tourist or a visitor, and the conversation is about the place and its culture.

Beginners climb six levels. At level 1 the learner knows almost no ${language.name}. Each level asks a little more of them, and by level 6 they can hold a simple conversation in their own words.

${process.env.DROP_FOCUS ? 'The learner speaks with the character.' : 'The learner speaks with the character about who they are and what they do.'} Each takes turns and questions help the conversation flow. Avoid questions that could be answered with one word.${process.env.EXTRA ? ' ' + process.env.EXTRA : ''}

${process.env.LENGTH_FACT ? 'The learner and the character go back and forth, 6 to 8 turns.\n\n' : ''}You'll be told which level this learner is on and who the character is. The character is the character.${process.env.LENGTH_FACT ? '' : " Write the whole conversation, 6 to 8 turns, the character's and the learner's."}`;
console.log(`SYSTEM:\n${SYSTEM}\n`);
await Promise.all(ids.map(async (id) => {
  const loc = cities.flatMap((c) => c.places.filter((p) => p.id === id).map(() => ({ city: c.id })))[0];
  const ch = characterForVisit(loc.city, id)!;
  const here = `${ch.name}, ${ch.age}, ${ch.role}. ${ch.appearance?.setting ?? ''} ${ch.personality.traits.join(', ')}.`;
  const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: 4000, system: SYSTEM, messages: [{ role: 'user', content: `${here}\n\nLevel ${level}.${process.env.LENGTH_FACT ? '\n\n(Test: write out the whole conversation.)' : ''}` }] });
  logUsage('levels-visit3', res);
  console.log(`\n##### Level ${level} ${id}\nFIRST MESSAGE: ${here} Level ${level}.\n${replyText(res)}`);
}));
