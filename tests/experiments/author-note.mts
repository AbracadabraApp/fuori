// A note to the writer (Josh, 2026-11-30: "Tell the app creator what you want to be different and what they'd change.
// Don't use your jargon describe examples"; "Send"). One call: the writer's instructions, its two Lalo visits, and the
// note; it answers with what it would change and why, without changing anything.
//   npx tsx --env-file=.env.local tests/experiments/author-note.mts <folder with author-prompt.txt, note-to-writer.md> <first visit's folder>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';
import type { TreeTurn, Sentence } from '@/lib/app-tree';

const [folder, firstFolder] = process.argv.slice(2);
const say = (ss: Sentence[]) => ss.map((s) => `${s.text} (${s.en})`).join(' ');
const show = (file: string) => {
  const t = JSON.parse(readFileSync(file, 'utf8')) as { header: string; turns: TreeTurn[]; windDown: TreeTurn };
  return `${t.header}\n${[...t.turns, t.windDown].map((turn, i) => `${i === t.turns.length ? 'Wind-down' : `Turn ${i + 1}`}: ${say(turn.say)}${turn.answers.map((a, k) => `\n  ${'AB'[k]}) ${a.text} (${a.en}) → ${say(a.reply)}`).join('')}`).join('\n')}`;
};
const content = `You are the writer of visits for a language-learning game. These are the instructions you were given:\n\n${readFileSync(join(folder, 'author-prompt.txt'), 'utf8')}\n\nThese are two visits you wrote from them, for the same person:\n\n# First visit\n${show(join(firstFolder, 'lalo-pescador.json'))}\n\n# Second visit\n${show(join(folder, 'lalo-pescador.json'))}\n\nThe game's designer read them and sends you this:\n\n${readFileSync(join(folder, 'note-to-writer.md'), 'utf8')}`;
const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: 8000, messages: [{ role: 'user', content }] }, { timeout: 600_000 });
logUsage('author-note', res);
const answer = replyText(res);
writeFileSync(join(folder, 'writer-answer.md'), answer);
console.log(answer);
