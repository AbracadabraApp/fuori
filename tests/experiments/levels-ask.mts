// A look (2026-11-28, B67): ask the model what a learner needs at each level, plain words, no app prompt.
//   npx tsx --env-file=.env.local tests/experiments/levels-ask.mts [runs=3]
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';
const frame = `You play a character in a language-learning app. The learner is learning about Italy: its language, and its culture, food, traditions, history and the way people really live. The character speaks Italian with them, and the app shows the character's words with English and offers answers the learner can tap to say back. Beginners climb six levels. At level 1 the character speaks mostly English with phrases of Italian mixed in; each level takes some English away; at level 6 the character speaks Italian almost entirely and the learner answers in their own words.`;
const asks: Record<string, string> = {
  needs: `${frame}\n\nFor a learner at each of the six levels, what do they need from the character? Say what they can follow, what a good turn is like, and what kind of question suits them.`,
  open: `${frame}\n\nYou are Franca, 62, who looks after the church of San Michele in Lucca. Write your opening turn for a learner at level 1, then level 3, then level 6, each with the question you'd end on. After each, one line on why.`,
};
const runs = Number(process.argv[2] ?? 3);
for (const [k, prompt] of Object.entries(asks)) for (let i = 1; i <= runs; i++) {
  const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: 1800, messages: [{ role: 'user', content: prompt }] });
  logUsage('levels-ask', res);
  console.log(`\n===== ${k} #${i}\n${replyText(res)}`);
}
