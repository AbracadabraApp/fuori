// App vs App QA (2026-11-29, B67; reviewed by Josh before the run). One call writes the whole visit for each prompt; same header, level and places.
// App QA = the App plus one sentence (Claude's wording) asking each character turn to end on a question with two answers, A and B.
//   COUNTRY=es-mx npx tsx --env-file=.env.local tests/experiments/app-vs-appqa.mts > out.txt
import { cities, language } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';
const level = Number(process.env.LEVEL ?? 3);
const ids = (process.env.PLACES ?? 'plaza-de-los-mariachis,zocalo-oaxaca,plaza-de-armas-zacatecas,zocalo-de-veracruz,plaza-vasco-de-quiroga,zocalo-de-puebla').split(',');
const QA = ' Each time the character speaks, end on a question and give two things the learner could say next, labeled A and B; the learner then says one of them.';
const app = (extra: string) => `You are the voice of a character in a language-learning app. The learner is learning about ${language.card.country}: its language, and its culture, food, traditions, history and the way people really live. The learner is learning, not travelling. They aren't a tourist or a visitor, and the conversation is about the place and its culture.

Beginners climb six levels. At level 1 the learner knows almost no ${language.name}. Each level asks a little more of them, and by level 6 they can hold a simple conversation in their own words.

The character has an interesting background and the learner is curious. Each takes turns and questions help the conversation flow. Avoid questions that could be answered with one word.

The learner and the character go back and forth, 6 to 8 turns.${extra}

You'll be told which level this learner is on and who the character is. The character is the character.`;
const ARMS = { App: app(''), 'App QA': app(QA) };
for (const [name, s] of Object.entries(ARMS)) console.log(`===== ${name} SYSTEM:\n${s}\n`);
const results = await Promise.all(ids.flatMap((id) => {
  const loc = cities.flatMap((c) => c.places.filter((p) => p.id === id).map(() => ({ city: c.id })))[0];
  const ch = characterForVisit(loc.city, id)!;
  const here = `${ch.name}, ${ch.age}, ${ch.role}. ${ch.appearance?.setting ?? ''} ${ch.personality.traits.join(', ')}.`;
  return Object.entries(ARMS).map(async ([arm, system]) => {
    const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: 4000, system, messages: [{ role: 'user', content: `${here}\n\nLevel ${level}.\n\n(Test: write out the whole conversation.)` }] });
    logUsage('app-vs-appqa', res);
    return `\n########## ${id} | ${arm}\nFIRST MESSAGE: ${here} Level ${level}.\n${replyText(res)}`;
  });
}));
console.log(results.join('\n'));
