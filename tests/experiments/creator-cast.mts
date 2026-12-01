// A new cast for the creator loop (Josh, 2026-11-30: "3A vs 500 with new characters"; "Use 20"): ten people a learner
// can meet in the country COUNTRY selects, drawn at random, none of the loop's own cast, levels spread. Prints JSON.
//   COUNTRY=es-mx npx tsx tests/experiments/creator-cast.mts <seed>
import { pack, cities } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { CAST } from './creator-game.mjs';

const levels = pack.id === 'it' ? [1, 1, 2, 2, 3, 3, 4, 5, 6, 6] : [1, 2, 2, 3, 3, 4, 4, 5, 5, 6];
let seed = Number(process.argv[2] ?? 1);
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const taken = new Set(CAST.map(([, w]) => w));
const people = cities.flatMap((c) => c.places.map((p) => `${c.id}/${p.id}`)).filter((w) => !taken.has(w)).filter((w) => {
  const [c, p] = w.split('/');
  try { return !!characterForVisit(c, p); } catch { return false; }
});
const names = new Set<string>();
const out: [string, string, number][] = [];
while (out.length < levels.length) {
  const w = people[Math.floor(rand() * people.length)];
  const [c, p] = w.split('/');
  const name = characterForVisit(c, p)!.name;
  if (names.has(name)) continue; // one person once
  names.add(name);
  out.push([pack.id, w, levels[out.length]]);
}
console.log(JSON.stringify(out));
