// A look (2026-11-29, B67): ask for a good example conversation at each beginner level, plain words.
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';
const prompt = `You are an AI powering the dialogue in a language learning app about Italy: its language, and its culture, food, traditions, history and the way people really live. The learner talks with a character in a place. It has 6 beginner levels. For each level, write a good example of a whole conversation between the character and the learner, as it should really go. The character speaks Italian with English where the learner needs it.`;
const runs = Number(process.argv[2] ?? 2);
for (let i = 1; i <= runs; i++) {
  const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: 12000, messages: [{ role: 'user', content: prompt }] });
  logUsage('levels-example', res);
  console.log(`\n===== #${i} (${res.stop_reason})\n${replyText(res)}`);
}
