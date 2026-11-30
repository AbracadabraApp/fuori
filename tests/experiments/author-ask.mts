// A conversation with the writer (Josh, 2026-11-30: "Ask the writer, tell him your concerns. Explain the same prompt is
// used in multiple languages. Ask about length. Ask if he has questions for you about the game or previous
// experiences"). Sends the earlier exchange and a new note; prints and saves the writer's answer.
//   npx tsx --env-file=.env.local tests/experiments/author-ask.mts <first exchange folder> <folder with author-prompt.txt> <note file> <answer file>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';

const [first, folder, noteFile, answerFile] = process.argv.slice(2);
const messages = [
  { role: 'user' as const, content: `You are the writer of visits for a language-learning game. The designer sent you a note about two visits you wrote:\n\n${readFileSync(join(first, 'note-to-writer.md'), 'utf8')}` },
  { role: 'assistant' as const, content: readFileSync(join(first, 'writer-answer.md'), 'utf8') },
  { role: 'user' as const, content: `Make the edits for the three problems; leave the wind-down for now.` },
  { role: 'assistant' as const, content: `Here are the new instructions:\n\n${readFileSync(join(folder, 'author-prompt.txt'), 'utf8')}` },
  { role: 'user' as const, content: readFileSync(noteFile, 'utf8') },
];
const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: 8000, messages }, { timeout: 600_000 });
logUsage('author-ask', res);
const answer = replyText(res);
writeFileSync(answerFile, answer);
console.log(answer);
