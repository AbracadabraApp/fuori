// The designer's questions (docs/ideas/creator-designer.md → His questions): taught the game and nothing else, he asks what
// he needs to know before he writes his rules. Claude drafts answers; Josh approves (Josh: "2").
//   npx tsx --env-file=.env.local tests/experiments/designer-questions.mts <folder>
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';
import { TAUGHT } from './designer-game.mjs';

const folder = process.argv[2];
mkdirSync(folder, { recursive: true });
const res = await anthropic.messages.stream({ model: CLAUDE_MODEL, max_tokens: 16000, messages: [{ role: 'user', content: `${TAUGHT}

Before you design it: what do you need to know about the game that you haven't been told? Ask your questions, numbered, each in a sentence or two. Ask only what you need.` }] }, { timeout: 600_000 }).finalMessage();
logUsage('designer-questions', res);
writeFileSync(join(folder, 'questions.md'), `${replyText(res)}\n`);
console.log(replyText(res));
