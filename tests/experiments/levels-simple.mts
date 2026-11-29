// A look (2026-11-29, B67): the plain question, nothing else.
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';
const prompt = `You are an AI powering the dialogue in a language learning app. It has 6 beginner levels. For each level: how long should a conversation go, how many words per turn, what types of questions, and what content?`;
for (let i = 1; i <= 3; i++) {
  const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: 3000, messages: [{ role: 'user', content: prompt }] });
  logUsage('levels-simple', res);
  console.log(`\n===== #${i}\n${replyText(res)}`);
}
