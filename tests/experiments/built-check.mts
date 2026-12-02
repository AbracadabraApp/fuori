// The built candidate (app-tree-01b.md through lib/app-tree.ts: systemFor, the one-sentence schema, the parish field)
// on the vs-prod-20261201 characters, counted as the experiment was, so the bugs close on the built engine's numbers
// (Josh, 2026-12-01: build, check locally, close at release).
//   COUNTRY=es-mx npx tsx --env-file=.env.local tests/experiments/built-check.mts <out.json>
import { writeFileSync } from 'node:fs';
import { characterForVisit } from '@/lib/characters/for-visit';
import { writeWholeTree, systemFor, treeSchema, writesOneSentenceReply, TREE_TURNS } from '@/lib/app-tree';
const FILE = process.env.TREE_FILE ?? 'app-tree-01b.md';
const mx = process.env.COUNTRY === 'es-mx';
const spots: Record<number, string[]> = mx
  ? { 1: ['oaxaca/templo-san-matias-jalatlaco', 'ciudad-de-mexico/cafe-amapola', 'ciudad-de-mexico/tacos-el-trompo-rojo', 'oaxaca/monte-alban', 'veracruz/lanchas-boca-del-rio'], 4: ['puebla/barrio-xanenetla', 'oaxaca/chocolate-mayordomo-mina', 'ciudad-de-mexico/cantina-la-opera', 'guadalajara/taller-ceramica-tlaquepaque', 'san-miguel-de-allende/parroquia-san-miguel-arcangel'] }
  : { 1: ['roma-nuova/basilica-santa-maria', 'roma-nuova/bar-monti-corner', 'roma-nuova/piazza-navona', 'matera/mercato-piccianello', 'napoli/presepi-san-gregorio'], 4: ['torino/caffe-san-carlo', 'roma-nuova/trattoria-garbatella', 'roma-nuova/colosseo', 'bologna/sfoglia-rina', 'venezia/squero-san-trovaso'] };
const out = await Promise.all(Object.entries(spots).flatMap(([lvl, list]) => list.map(async (s) => {
  const [c, p] = s.split('/'); const ch = characterForVisit(c, p)!; const level = Number(lvl);
  const t0 = Date.now();
  const tree = await writeWholeTree(ch, level, undefined, new Date(), systemFor(FILE, level, ch), false, TREE_TURNS - 1, treeSchema(TREE_TURNS - 1, writesOneSentenceReply(FILE)));
  return { who: `${ch.name}, ${ch.role}`, level, ms: Date.now() - t0, ...tree };
})));
writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
console.log(`${out.length} visits`);
