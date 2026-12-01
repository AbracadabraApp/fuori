// The brief shared with the designer before it's added (Josh, 2026-11-30: "What we've learned we need to make the game great
// for a learner. I'd share it and ask the creator if they have questions or additions before adding it").
//   npx tsx --env-file=.env.local tests/experiments/designer-brief.mts <folder>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';
import { TAUGHT } from './designer-game.mjs';

import { BRIEF } from './designer-game.mjs';
export { BRIEF };

const folder = process.argv[2];
const res = await anthropic.messages.stream({ model: CLAUDE_MODEL, max_tokens: 32000, messages: [{ role: 'user', content: `${TAUGHT}

## Your questions, and the answers
${readFileSync(join(folder, 'questions.md'), 'utf8')}

${readFileSync(join(folder, 'answers.md'), 'utf8')}

${BRIEF}

Before this goes into your design brief: do you have questions about it, or anything you'd add to it from designing the game so far? Number them, a sentence or two each. Only what matters.` }] }, { timeout: 900_000 }).finalMessage();
logUsage('designer-brief', res);
writeFileSync(join(folder, 'brief-response.md'), `${replyText(res)}\n`);
console.log(replyText(res));
