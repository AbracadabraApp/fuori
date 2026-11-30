// The scientist revises its own draft from how it played (2026-11-29, B67). Draft 2's prompt and its six visits (question + A answer per turn) in; one revision out.
import { readFileSync, writeFileSync } from 'node:fs';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';
const [draftFile, visitsFile, outFile] = process.argv.slice(2);
const draft = readFileSync(draftFile, 'utf8').trim();
const visits = readFileSync(visitsFile, 'utf8').trim();
const BRIEF = `Below is a prompt you wrote for a language-learning app, then six visits it produced: for each, the character's question and the learner's A answer, turn by turn. Learners are learning about Mexico: its language, and its culture, food, traditions, history and the way people really live, not as tourists. Each turn the character says a line and asks one question, and the learner sees two answers, A and B, picks one and says it. Read the visits and find what is still weak. Revise the prompt to fix it.

What we noticed: most visits open on the same kind of question, and several questions are generic ("what do you think of this?") and could be asked about anything. The answers are nearly all "I think… because…".

Keep what works: open questions, no invented facts about the learner's life, no repeated offers, treating only the chosen answer as said. Keep the prompt the same length or shorter. Don't put examples from the visits into the prompt. Return only the revised prompt.

THE PROMPT:
${draft}

THE VISITS:
${visits}`;
const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: 2500, messages: [{ role: 'user', content: BRIEF }] });
logUsage('scientist-revise', res);
writeFileSync(outFile, replyText(res).trim());
