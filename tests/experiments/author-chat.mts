// Working with the writer (Josh, 2026-11-30: "Yes. Work on it together"). The conversation is kept in a JSON file of
// messages; each run adds one note from Claude, gets the writer's answer, saves both, and prints the answer.
//   npx tsx --env-file=.env.local tests/experiments/author-chat.mts <history.json> <note file>
//   (a history.json that doesn't exist yet is started from the first three exchanges: AUTHOR_FIRST, AUTHOR_SECOND folders)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';

type Msg = { role: 'user' | 'assistant'; content: string };
const [historyFile, noteFile] = process.argv.slice(2);
const r = (f: string) => readFileSync(f, 'utf8');
let messages: Msg[];
if (existsSync(historyFile)) messages = JSON.parse(r(historyFile));
else {
  const first = process.env.AUTHOR_FIRST!, second = process.env.AUTHOR_SECOND!;
  messages = [
    { role: 'user', content: `You are the writer of visits for a language-learning game. The designer sent you a note about two visits you wrote:\n\n${r(join(first, 'note-to-writer.md'))}` },
    { role: 'assistant', content: r(join(first, 'writer-answer.md')) },
    { role: 'user', content: 'Make the edits for the three problems; leave the wind-down for now.' },
    { role: 'assistant', content: `Here are the new instructions:\n\n${r(join(second, 'author-prompt.txt'))}` },
    { role: 'user', content: r(join(second, 'note-to-writer-2.md')) },
    { role: 'assistant', content: r(join(second, 'writer-answer-2.md')) },
    { role: 'user', content: r(join(second, 'note-to-writer-3.md')) },
    { role: 'assistant', content: r(join(second, 'writer-answer-3.md')) },
  ];
}
messages.push({ role: 'user', content: r(noteFile) });
const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: 10000, messages }, { timeout: 600_000 });
logUsage('author-chat', res);
messages.push({ role: 'assistant', content: replyText(res) });
writeFileSync(historyFile, JSON.stringify(messages, null, 1));
console.log(replyText(res));
