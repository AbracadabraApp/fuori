// A look, not a card (2026-11-25): how many Beginner step-1 openings at church places mention candles.
//   COUNTRY=es-mx npx tsx --env-file=.env.local tests/experiments/church-candles.mts [runsPerPlace]
import { cities } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { runTurn } from '@/lib/turn';
import { CLUSTER_1, frameBrief, lineWithAnswers, OPENER, setupLine } from '@/lib/beginner-2';
import { assemblePieces } from '@/lib/dialogue/pieces';

const runs = Number(process.argv[2] ?? 1);
const only = process.env.ONLY;
import { readFileSync } from 'fs';
const squares: Record<string, string> = process.env.SQUARES ? JSON.parse(readFileSync(process.env.SQUARES, 'utf8')) : {};
const prefix = process.env.PREFIX; // e.g. 'Catholic Church': put it in front of the place's name in the header
const kinds = (process.env.KINDS ?? 'church,chiesa').split(',');
const perKind = Number(process.env.PER_KIND ?? 999);
const taken: Record<string, number> = {};
const churches = cities.filter((c) => !c.hidden).flatMap((c) => c.places.filter((p) => !p.hidden && p.characterId && (only ? p.id === only : kinds.includes(p.kind) && (taken[p.kind] = (taken[p.kind] ?? 0) + 1) <= perKind)).map((p) => [c.id, p.id] as const));
const re = /candel|candle|veladora|\bcirio|\bvela\b|\bvelas\b/i;
let n = 0, hit = 0;
const cats: Record<string, [RegExp, number]> = { flowers: [/flor|fiori|fiore|flower|cempas/i, 0], christ: [/jes[uú]s|cristo|christ\b|evangeli|gospel|vangelo|biblia|bibbia|bible|parábola|parabola/i, 0], sacraments: [/sacrament|comuni[oó]n|comunione|communion|bautis|battesim|baptis|confesi|confession|matrimoni|boda|nozze|eucarist|cresima/i, 0], mass: [/\bmisa\b|\bmessa\b|\bmass\b/i, 0], like: [/Le piace|Le piacciono|Ti piace|¿Le gusta|¿Le gustan|¿Te gusta|Do you like/, 0], firsttime: [/prima volta|primera vez|first time|new here/i, 0], colour: [/colore|colori|\bcolor\b|colores/i, 0], app: [/\bapp\b|lesson|lección|lezione|practic|pratic|\blearn|aprend|imparar|teach|insegn|ense[ñn]/i, 0] };
let words = 0;
const jobs = churches.flatMap(([c, p]) => Array.from({ length: runs }, () => [c, p] as const));
let i = 0;
async function worker() {
  while (i < jobs.length) {
    const [city, place] = jobs[i++];
    const character = characterForVisit(city, place);
    if (!character) continue;
    if (prefix) {
      const name = cities.find((c) => c.id === city)!.places.find((x) => x.id === place)!.name;
      character.appearance = { ...character.appearance, setting: (character.appearance?.setting ?? '').replace(name, `${prefix} ${name}${squares[place] ? ' ' + squares[place] : ''}`) } as typeof character.appearance;
    }
    try {
      const r = await runTurn({ character, transcript: [], learnerSaid: '', brief: frameBrief(CLUSTER_1), note: setupLine(OPENER), answers: true, withDone: true });
      const out = lineWithAnswers({ ...r, line: assemblePieces(r.line) }, OPENER, CLUSTER_1);
      n++; words += out.line.split(/\s+/).length; const h = re.test(out.line); if (h) hit++; for (const k of Object.keys(cats)) if (cats[k][0].test(out.line)) cats[k][1]++;
      console.log(`${h ? 'CANDLE' : '  -   '} ${city}/${place} (${character.name}, ${character.role ?? ''}): ${out.line.replace(/\s+/g, ' ')}`);
    } catch (e) { console.log(`ERROR ${city}/${place}: ${(e as Error).message}`); }
  }
}
await Promise.all(Array.from({ length: 4 }, worker));
console.log(`avg words heard ${Math.round(words / Math.max(n, 1))}`);
console.log(Object.entries(cats).map(([k, v]) => `${k} ${v[1]}`).join(' | '));
console.log(`\n${process.env.COUNTRY ?? 'it'}: ${hit} of ${n} openings mention candles (${churches.length} church places x ${runs})`);
