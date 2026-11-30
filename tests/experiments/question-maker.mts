// Question maker (2026-11-29, B67): Josh's prompt. Real Beginner transcripts in, new question + replies out, beside the ones that were played.
import { readFileSync } from 'node:fs';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';
const level = Number(process.env.LEVEL ?? 3);
const N = Number(process.env.N ?? 10);
const AT = Number(process.env.AT ?? 3); // the character turn (counting from 1) whose question is replaced
const PLUS = process.env.PLUS1 ? 'You write interesting questions that give the learner a chance to participate, not just answer with one word. ' : '';
const SYSTEM = `You are the learning instructor in a language-learning game. You hear the conversation between the character and the learner. Your job is to write the character's next question, and the two replies the learner can choose from. Pick them to suit the learner's level.

${PLUS}The question is open-ended, so it takes a phrase or a sentence to answer, and it follows from what the character and learner have just talked about. The two replies are different answers the learner could give, each a phrase or a sentence they could say out loud.

Never write a yes/no or either/or question, or a question like "Do you like the church?" or "Do you like red?"`;
const all: any[] = JSON.parse(readFileSync(process.env.ARCHIVE ?? `${process.env.HOME}/fuori-archive/partial-conversations-2026-11-25T2157-since-2026-11-10.json`, 'utf8'));
const ok = all.filter((c) => String(c.prompt_version).startsWith('beginner-2') && c.turns.filter((t: any) => t.who === 'npc').length > AT && c.turns.filter((t: any) => t.who === 'npc')[AT - 1].parts?.some((p: any) => p.kind === 'answer'))
  .sort((a, b) => a.id.localeCompare(b.id));
const step = Math.max(1, Math.floor(ok.length / N));
const picks = ok.filter((_, i) => i % step === 0).slice(0, N);
console.log(`SYSTEM:\n${SYSTEM}\n\n${ok.length} eligible, ${picks.length} picked (every ${step}th by id), character turn ${AT}, Level ${level}.`);
await Promise.all(picks.map(async (c) => {
  let n = 0; const lines: string[] = []; let said = { q: '', a: [] as string[] };
  for (const t of c.turns) {
    if (t.who === 'learner') { lines.push(`Learner: ${t.text}`); continue; }
    n++;
    if (n < AT) { lines.push(`${c.character_id}: ${t.text}`); continue; }
    if (n === AT) {
      said = { q: t.text, a: t.parts.filter((p: any) => p.kind === 'answer').map((p: any) => p.text) };
      break;
    }
  }
  const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: 1000, system: SYSTEM, messages: [{ role: 'user', content: `${lines.join('\n')}\n\nLevel ${level}.` }] });
  logUsage('question-maker', res);
  console.log(`\n##### ${c.id.slice(0, 8)} ${c.place_id}\nTRANSCRIPT END: ${lines.slice(-3).join(' | ').slice(0, 500)}\nPLAYED: ${said.q}\n  replies: ${said.a.join(' / ')}\nNEW:\n${replyText(res)}`);
}));
