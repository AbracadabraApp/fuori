// One path through each written visit, as a player gets it: what's heard (the reply to their pick and the next turn,
// said the step's way by production's saySentences), what's printed (the question and its English), the two answers,
// and the one they say. Josh, 2026-12-02: "i wonder if youve been reading output and not user paths": trees read whole,
// both answers side by side, hid what six guesses in a row are like to play.
//   COUNTRY=es-mx npx tsx tests/experiments/path-read.mts <visits.json> [first pick: a|b]
// Picks alternate from the first, shifting by one each visit, so both sides of every fork get walked across a run.
import { readFileSync } from 'node:fs';
import { braced } from '@/lib/app-tree';
import { SETTINGS, saySentences, seedOf } from '@/lib/dialogue/pieces';

type S = { text: string; en: string };
type A = S & { reply: S[] };
type T = { say: S[]; answers: A[] };
const visits = JSON.parse(readFileSync(process.argv[2], 'utf8')) as { who: string; level: number; turns: T[]; windDown?: T }[];
const start = process.argv[3] === 'b' ? 1 : 0;
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
const plain = (s: string) => s.replace(/\*/g, '');

visits.forEach((v, n) => {
  const setting = SETTINGS[v.level - 1]!;
  console.log(`\n## ${v.who}, step ${v.level}\n`);
  let reply: S[] = [];
  const turns = [...v.turns, ...(v.windDown ? [v.windDown] : [])];
  turns.forEach((t, i) => {
    const all = [...reply, ...(t.say ?? [])].filter((s) => s.text.trim() && s.text !== 'x');
    if (!all.length) return;
    const heard = saySentences(braced(all), setting, seedOf(`${v.who}${i}`));
    const q = t.say?.[t.say.length - 1];
    console.log(`**Heard** (${words(heard)} words): ${heard}`);
    if (!t.answers?.length) return;
    if (q && t !== v.windDown) console.log(`**Printed:** ${plain(q.text)} / ${plain(q.en)}`);
    const pick = (start + n + i) % 2;
    const a = t.answers[pick] ?? t.answers[0];
    console.log(`**Answers:** ${t.answers.map((x, k) => `${k === pick ? '→ ' : ''}${x.text} (${x.en})`).join('  |  ')}\n`);
    reply = a.reply ?? [];
  });
  const last = turns[turns.length - 1];
  if (last?.answers?.length && reply.length) console.log(`**Heard:** ${saySentences(braced(reply), setting, seedOf(`${v.who}end`))}`);
});
