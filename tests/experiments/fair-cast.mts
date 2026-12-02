// The fair comparison (handoff 2026-12-02, open item 3): the same random cast for every tree, drawn by a seed, not
// picked by hand, so the 12-sellers-of-20 cast of earlier runs doesn't decide the counts. Levels alternate 1 and 4.
//   COUNTRY=it SEED=1 N=10 TREES=app-tree-6.md,app-tree-10.md npx tsx --env-file=.env.local tests/experiments/fair-cast.mts <out-dir>
// With DRAW_ONLY=1 it prints the cast and calls nothing. One visit per character and tree, written whole.
import { mkdirSync, writeFileSync } from 'node:fs';
import { visits } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { writeWholeTree, systemFor, schemaFor, TREE_TURNS } from '@/lib/app-tree';

const seed = Number(process.env.SEED ?? 1), N = Number(process.env.N ?? 10);
const trees = (process.env.TREES ?? 'app-tree-6.md,app-tree-10.md').split(',');
let s = seed >>> 0;
const rand = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// Every place a conversation can open (content: visits), in the files' order, so a seed draws the same cast
const pool = visits.map((v) => ({ city: v.city.id, place: v.place.id, kind: v.place.kind ?? '' })).filter((x) => characterForVisit(x.city, x.place));
for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
// LEVELS=4 or LEVELS=4,6 plays the same cast at those levels in turn; the default alternates 1 and 4.
const levels = (process.env.LEVELS ?? "1,4").split(",").map(Number);
const cast = pool.slice(0, N).map((x, i) => ({ ...x, level: levels[i % levels.length] }));
console.log(cast.map((x) => { const ch = characterForVisit(x.city, x.place)!; return `L${x.level} ${x.city}/${x.place} (${x.kind}) ${ch.name}, ${ch.role}`; }).join('\n'));
if (process.env.DRAW_ONLY) process.exit(0);

const dir = process.argv[2]; if (!dir) throw new Error('give an output directory');
mkdirSync(dir, { recursive: true });
for (const file of trees) {
  const out = await Promise.all(cast.map(async (x) => {
    const ch = characterForVisit(x.city, x.place)!; const t0 = Date.now();
    const tree = await writeWholeTree(ch, x.level, undefined, new Date(), systemFor(file, x.level, ch), false, TREE_TURNS - 1, schemaFor(file, TREE_TURNS - 1));
    return { who: `${ch.name}, ${ch.role}`, city: x.city, place: x.place, kind: x.kind, level: x.level, ms: Date.now() - t0, ...tree };
  }));
  writeFileSync(`${dir}/${file.replace(/\.md$/, '')}-${process.env.COUNTRY ?? 'it'}.json`, JSON.stringify(out, null, 1));
  console.log(`${file}: ${out.length} visits`);
}
