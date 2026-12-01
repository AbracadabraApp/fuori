// The designer reads the reader's report on his visits (Josh, 2026-11-30: "What does the creator have to say when he reads the
// reader report"). He sees what he was taught, his rules, his prompt and the report; he's asked what he makes of it, nothing more.
//   npx tsx --env-file=.env.local tests/experiments/designer-reads.mts <round folder> <reader.md>
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';
import { TAUGHT } from './designer-game.mjs';

const [dir, readerFile] = process.argv.slice(2);
const r = (f: string) => readFileSync(f, 'utf8');
const res = await anthropic.messages.stream({ model: CLAUDE_MODEL, max_tokens: 32000, system: TAUGHT, messages: [{ role: 'user', content: `## Your rules
${r(join(dir, 'rules.md'))}

## Your prompt
${r(join(dir, 'instructions.txt'))}

## A reader's report
A reader who never saw your rules or prompt read six visits your prompt made and wrote this:

${r(readerFile)}

What do you make of it?` }] } as Parameters<typeof anthropic.messages.stream>[0], { timeout: 900_000 }).finalMessage() as Parameters<typeof logUsage>[1] & Parameters<typeof replyText>[0];
logUsage('designer-reads', res);
const out = join(dirname(readerFile), 'designer-reads.md');
writeFileSync(out, replyText(res));
console.log(replyText(res));
