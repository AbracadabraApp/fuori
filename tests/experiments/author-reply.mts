// The next message to the writer, after the earlier exchange (Josh, 2026-11-30: "Yes" to sending our answers to its
// questions). Rebuilds the conversation from the saved notes and answers, sends the newest note, saves the answer.
//   npx tsx --env-file=.env.local tests/experiments/author-reply.mts <first folder> <second folder> <new note> <answer file>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';

const [first, second, noteFile, answerFile] = process.argv.slice(2);
const r = (f: string) => readFileSync(f, 'utf8');
const messages = [
  { role: 'user' as const, content: `You are the writer of visits for a language-learning game. The designer sent you a note about two visits you wrote:\n\n${r(join(first, 'note-to-writer.md'))}` },
  { role: 'assistant' as const, content: r(join(first, 'writer-answer.md')) },
  { role: 'user' as const, content: 'Make the edits for the three problems; leave the wind-down for now.' },
  { role: 'assistant' as const, content: `Here are the new instructions:\n\n${r(join(second, 'author-prompt.txt'))}` },
  { role: 'user' as const, content: r(join(second, 'note-to-writer-2.md')) },
  { role: 'assistant' as const, content: r(join(second, 'writer-answer-2.md')) },
  { role: 'user' as const, content: r(noteFile) },
];
const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: 8000, messages }, { timeout: 600_000 });
logUsage('author-reply', res);
writeFileSync(answerFile, replyText(res));
console.log(replyText(res));
