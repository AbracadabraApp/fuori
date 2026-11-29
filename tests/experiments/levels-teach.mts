// A look (2026-11-29, B67): ask the model what should be taught at each of the six Beginner levels. Plain words.
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';
const prompt = `You are powering the dialogue in a language-learning app. The learner is learning about Italy: its language, and its culture, food, traditions, history and the way people really live, so they can talk about real things with real people in Italian. They talk with characters (a baker, a church keeper, a ticket seller), each in their own place, one visit of about seven turns at a time. Beginners climb six levels.\n\nWhat should be taught at each of the six levels? For each: what the learner should come away able to do and know, in the language and in the culture, and what the characters should talk about and ask.`;
const runs = Number(process.argv[2] ?? 3);
for (let i = 1; i <= runs; i++) {
  const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: 7000, messages: [{ role: 'user', content: prompt }] });
  logUsage('levels-teach', res);
  console.log(`\n===== teach #${i}\n${replyText(res)}`);
}
