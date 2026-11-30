// The writer makes the edits it proposed (Josh, 2026-11-30: "Make edits"). One call: its instructions, its answer to the
// designer's note, and the go; it returns the whole new instructions. The wind-down change it asked about is left out:
// Josh didn't answer that question.
//   npx tsx --env-file=.env.local tests/experiments/author-edit.mts <folder with author-prompt.txt, note-to-writer.md, writer-answer.md> <out folder>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';

const [folder, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const content = `You are the writer of visits for a language-learning game. Your instructions:\n\n${readFileSync(join(folder, 'author-prompt.txt'), 'utf8')}\n\nThe designer sent you this note:\n\n${readFileSync(join(folder, 'note-to-writer.md'), 'utf8')}\n\nYou answered:\n\n${readFileSync(join(folder, 'writer-answer.md'), 'utf8')}\n\nThe designer says: make the edits for the three problems. Leave the wind-down as it is for now. Keep {country} and {language} as they are, and don't add examples of words or phrases to use or avoid beyond what you proposed. Return the whole new instructions between <instructions> and </instructions>, and nothing else.`;
const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: 8000, messages: [{ role: 'user', content }] }, { timeout: 600_000 });
logUsage('author-edit', res);
const text = replyText(res).match(/<instructions>([\s\S]*?)<\/instructions>/)?.[1].trim();
if (!text) throw new Error(replyText(res).slice(0, 400));
writeFileSync(join(out, 'author-prompt.txt'), text);
console.log(`${text.split(/\s+/).length} words\n\n${text}`);
