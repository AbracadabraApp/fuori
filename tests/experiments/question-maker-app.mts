// Question maker on App-prompt conversations (2026-11-29, B67): the first two exchanges of each App visit in, the third character turn out, beside the one the App visit wrote.
import { readFileSync } from 'node:fs';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';
const level = Number(process.env.LEVEL ?? 3);
const PLUS = process.env.PLUS1 ? 'You write interesting questions that give the learner a chance to participate, not just answer with one word. ' : '';
const SYSTEM = `You are the learning instructor in a language-learning game. You hear the conversation between the character and the learner. Your job is to write the character's next question, and the two replies the learner can choose from. Pick them to suit the learner's level.

${PLUS}The question is open-ended, so it takes a phrase or a sentence to answer, and it follows from what the character and learner have just talked about. The two replies are different answers the learner could give, each a phrase or a sentence they could say out loud.

Never write a yes/no or either/or question, or a question like "Do you like the church?" or "Do you like red?"`;
const src = readFileSync(process.env.SOURCE!, 'utf8');
const visits = src.split('\n##### ').slice(1);
const isLearner = (l: string) => /^(Learner|Aprendiz|Tú|Learner's?)$/i.test(l);
await Promise.all(visits.map(async (v) => {
  const [head, ...rest] = v.split('\n');
  const body = rest.filter((l) => !l.startsWith('FIRST MESSAGE') && !l.startsWith('{"level"'));
  const turns: { who: string; text: string }[] = [];
  for (const l of body) {
    const m = l.match(/^\*\*([^*:]+):\*\*\s*(.*)$/);
    if (m) turns.push({ who: isLearner(m[1].trim()) ? 'Learner' : m[1].trim(), text: m[2] });
    else if (turns.length && l.trim()) turns[turns.length - 1].text += ' ' + l.trim();
  }
  let learners = 0, cut = -1;
  for (let i = 0; i < turns.length; i++) if (turns[i].who === 'Learner' && ++learners === 2) { cut = i; break; }
  if (cut < 0 || !turns[cut + 1]) return console.log(`\n##### ${head}: skipped, fewer than two exchanges`);
  const input = turns.slice(0, cut + 1).map((t) => `${t.who}: ${t.text}`).join('\n');
  const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: 1000, system: SYSTEM, messages: [{ role: 'user', content: `${input}\n\nLevel ${level}.` }] });
  logUsage('question-maker-app', res);
  console.log(`\n##### ${head}\nWROTE IN THE APP VISIT: ${turns[cut + 1].text}\nNEW:\n${replyText(res)}`);
}));
