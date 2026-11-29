// A look, not a card (2026-11-28, B67): Beginner openings at a given step, one per place, for the current prompt and
// the free-prompt trial side by side. STEP=1|3|6, N places (default 12), COUNTRY. Counts what's heard and the question.
//   STEP=3 npx tsx --env-file=.env.local tests/experiments/levels-look.mts [places=12]
import { cities } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { runTurn } from '@/lib/turn';
import { CLUSTERS, frameBrief, lineWithAnswers, OPENER, setupLine } from '@/lib/beginner-2';
import { assemblePieces } from '@/lib/dialogue/pieces';

const step = Number(process.env.STEP ?? 1);
const cluster = CLUSTERS[step - 1];
const want = Number(process.argv[2] ?? 12);
const seen = new Set<string>();
const places = cities.filter((c) => !c.hidden).flatMap((c) => c.places.filter((p) => !p.hidden && p.characterId).map((p) => [c.id, p.id, p.kind] as const))
  .filter(([, , k]) => (seen.has(k) ? false : (seen.add(k), true))).slice(0, want);
const like = /Le piace|Le piacciono|Ti piace|¿Le gusta|¿Le gustan|¿Te gusta|Do you like/;
let n = 0, words = 0, qwords = 0, likes = 0, answers = 0;
let i = 0;
async function worker() {
  while (i < places.length) {
    const [city, place] = places[i++];
    const character = characterForVisit(city, place);
    if (!character) continue;
    try {
      const r = await runTurn({ character, transcript: [], learnerSaid: '', brief: frameBrief(cluster), note: setupLine(OPENER), answers: true, withDone: true });
      const out = lineWithAnswers({ ...r, line: assemblePieces(r.line) }, OPENER, cluster);
      n++; words += out.line.split(/\s+/).length; qwords += (out.question?.text ?? '').split(/\s+/).length; if (like.test(out.line)) likes++; answers += out.parts.filter((x) => x.kind === 'answer').length;
      console.log(`${place} (${character.name}, ${character.role ?? ''}): ${out.line.replace(/\s+/g, ' ')} || Q: ${out.question?.text ?? ''} || A: ${out.parts.filter((x) => x.kind === 'answer').map((x) => (x as { text?: string }).text).join(' / ')}`);
    } catch (e) { console.log(`ERROR ${place}: ${(e as Error).message}`); }
  }
}
await Promise.all(Array.from({ length: 4 }, worker));
console.log(`step ${step}: ${n} openings | words heard ${Math.round(words / Math.max(n, 1))} | question words ${Math.round(qwords / Math.max(n, 1))} | "do you like" ${likes} | answers offered ${answers}`);
