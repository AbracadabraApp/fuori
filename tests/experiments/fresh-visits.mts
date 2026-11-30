// Fresh visits, production vs the new App prompt (2026-11-29, B67). Both get the production here line on every turn; the learner always says the first of the two answers offered.
// Production: the game's own Beginner 2 turn call (as b2-turn-length.mts). New App: the App prompt + one sentence asking for the next line and two things the learner could say (A and B).
//   COUNTRY=es-mx PLACES=a,b npx tsx --env-file=.env.local tests/experiments/fresh-visits.mts
import { readFileSync } from 'node:fs';
import { cities, language } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { buildTurnPrompt } from '@/lib/prompts/build-turn-prompt';
import { runTurn } from '@/lib/turn';
import { CLUSTER_1, frameBrief, lineWithAnswers, pickSetup, setupLine } from '@/lib/beginner-2';
import { noteOf, pickShapes } from '@/lib/shapes';
import { assemblePieces } from '@/lib/dialogue/pieces';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';
import type { Turn } from '@/lib/types';
const level = Number(process.env.LEVEL ?? 3);
const LEARNER_REPLIES = 7; // production's own wind-down point at Beginner
const ids = (process.env.PLACES ?? '').split(',').filter(Boolean);
if (!ids.length) throw new Error('Set PLACES');
const NEW = 'Each turn, write the character\'s next line, ending on a question, and two things the learner could say next, labeled A and B.';
const DEFAULT_SYSTEM = `You are the voice of a character in a language-learning app. The learner is learning about ${language.card.country}: its language, and its culture, food, traditions, history and the way people really live. The learner is learning, not travelling. They aren't a tourist or a visitor, and the conversation is about the place and its culture.

Beginners climb six levels. At level 1 the learner knows almost no ${language.name}. Each level asks a little more of them, and by level 6 they can hold a simple conversation in their own words.

The character has an interesting background and the learner is curious. Each takes turns and questions help the conversation flow. Avoid questions that could be answered with one word.

The learner and the character go back and forth, 6 to 8 turns. ${NEW}

You'll be told which level this learner is on and who the character is. The character is the character.`;
const SYSTEM = process.env.NEWAPP_FILE ? readFileSync(process.env.NEWAPP_FILE, 'utf8') : DEFAULT_SYSTEM;
console.log(`NEW APP SYSTEM:\n${SYSTEM}\n`);

async function production(character: NonNullable<ReturnType<typeof characterForVisit>>, id: string) {
  const out: string[] = []; const transcript: Turn[] = []; let learnerSaid: string | undefined; let learnerTurns = 0;
  for (;;) {
    const npcTurns = transcript.filter((t) => t.who === 'npc').length;
    const setup = pickSetup({ conversationId: `fresh-${id}`, turn: npcTurns, learnerId: null, characterId: character.id, learnerSaid }, CLUSTER_1);
    const raw = await runTurn({ character, transcript, learnerSaid, brief: frameBrief(CLUSTER_1), note: noteOf(pickShapes({ learnerSaid }), setupLine(setup)), answers: setup.maxAnswers > 0, withDone: true });
    const r = lineWithAnswers({ ...raw, line: assemblePieces(raw.line) }, setup, CLUSTER_1);
    const answers = r.parts.filter((p) => p.kind === 'answer').map((p) => p.text);
    out.push(`${character.name} [${setup.id}]: ${r.line}\n   offered: ${answers.join(' | ') || '(none)'}`);
    if (learnerSaid) transcript.push({ who: 'learner', transcript: learnerSaid } as Turn);
    transcript.push({ who: 'npc', transcript: r.line, translation: r.en, ...(answers.length ? { offered: answers } : {}) } as Turn);
    if (raw.done || !answers.length) { out.push(raw.done ? '(character ended it)' : '(no answers offered: stopped here)'); break; }
    learnerSaid = answers[0];
    out.push(`Learner: ${learnerSaid}`);
    if (++learnerTurns >= LEARNER_REPLIES) break;
  }
  return out.join('\n');
}

async function newApp(character: NonNullable<ReturnType<typeof characterForVisit>>) {
  const here = buildTurnPrompt({ character, transcript: [] }).system.split('\n')[0];
  const out: string[] = []; const convo: string[] = [];
  for (let i = 0; i < LEARNER_REPLIES; i++) {
    const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: 1200, system: SYSTEM, messages: [{ role: 'user', content: `${here}\n\nLevel ${level}.${convo.length ? `\n\nThe conversation so far:\n${convo.join('\n')}` : ''}` }] });
    logUsage('fresh-visits', res);
    const text = replyText(res).trim();
    out.push(text);
    const a = text.match(/(?:^|\n)\W*A\W{0,3}[:.)\]]*\s*(.+)/);
    const line = text.split(/\n\W*A\W{0,3}[:.)\]]/)[0].replace(/^\W*(Character|[^:\n]{1,30}):\s*/, '').trim();
    if (!a) { out.push('(no A found: stopped here)'); break; }
    convo.push(`Character: ${line}`, `Learner: ${a[1].trim()}`);
  }
  return out.join('\n---\n');
}

await Promise.all(ids.map(async (id) => {
  const loc = cities.flatMap((c) => c.places.filter((p) => p.id === id).map(() => ({ city: c.id })))[0];
  const ch = characterForVisit(loc.city, id)!;
  const [p, a] = await Promise.all([process.env.ARMS === 'new' ? Promise.resolve('(production not run)') : production(ch, id), newApp(ch)]);
  console.log(`\n########## ${id} (${ch.name})\n=== PRODUCTION\n${p}\n\n=== NEW APP\n${a}`);
}));
