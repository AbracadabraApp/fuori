// Echoes in what the learner hears (Josh, 2026-12-01: "we cant have the echos - they happen in dialogue and in
// composition"; names, sound effects and glosses "all have unique piece"). A count, nothing in the game changes.
// Reads saved conversations (the admin export, a JSON array) and checks each character line as spoken, after the step's
// composition, by code that works in any language: no word lists.
//   sentence twice  a whole sentence said twice in one line (B76; Dante's English echoed in English, B41)
//   name            a capitalised word in a short sentence (5 words or fewer) said again in its English echo (B54: "Mucho gusto, Joshua. Nice to meet you, Joshua.")
//   word            a lower-case word said in a sentence and again in its English echo: glossed with itself (B29: "il rustico, the rustico")
//   sound           one letter drawn out ("mmm", "ahhh") or a short sound said again at once ("ja, ja"); B72, B41's exclamations
//   npx tsx tests/experiments/echoes.mts <export.json> [out.md]
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const MEXICO = new Set(readdirSync('content/es-mx/cities').map((f) => f.replace(/\.ts$/, '')));

type Conv = { id: string; prompt_version: string | null; city_id: string | null; turns: { who: string; text: string; en?: string }[] };
const [file, outFile] = process.argv.slice(2);
const convs = JSON.parse(readFileSync(file, 'utf8')) as Conv[];

const norm = (s: string) => s.toLowerCase().replace(/\*/g, '').replace(/[^\p{L}\p{N}\s']/gu, ' ').replace(/\s+/g, ' ').trim();
const words = (s: string) => norm(s).split(' ').filter(Boolean);
const sentences = (s: string) => s.replace(/\*/g, '').split(/(?<=[.!?…])\s+/).map((x) => x.trim()).filter(Boolean);
const isSound = (w: string) => /(\p{L})\1{2,}/u.test(w) || /^(\p{L}{1,2})\1{1,}$/u.test(w);
const family = (v: string | null) => (v ?? '?').replace(/\/.*/, '').replace(/-\d{4}-\d\d-\d\d.*/, '').replace(/^\d{4}-.*/, 'production (Intermediate)');

const KINDS = ['sentence twice', 'name', 'word', 'sound'] as const;
type Kind = (typeof KINDS)[number];
const count = new Map<string, { lines: number; hit: Record<Kind, number>; ex: Record<Kind, string[]> }>();

for (const c of convs) {
  const fam = `${family(c.prompt_version)} · ${MEXICO.has(c.city_id ?? '') ? 'Mexico' : 'Italy'}`;
  if (/lesson|onboarding/.test(fam)) continue;
  const row = count.get(fam) ?? { lines: 0, hit: { 'sentence twice': 0, name: 0, word: 0, sound: 0 }, ex: { 'sentence twice': [], name: [], word: [], sound: [] } };
  count.set(fam, row);
  for (const t of c.turns.filter((t) => t.who === 'npc' && t.text)) {
    row.lines++;
    const found = new Set<Kind>();
    const w = words(t.text);
    // a whole sentence said twice (B76: the question's English added again; Dante's English echoed in English)
    const ss = sentences(t.text);
    const seen = new Set<string>();
    for (const x of ss.map(norm)) { if (x.split(' ').length >= 3 && seen.has(x)) found.add('sentence twice'); seen.add(x); }
    // a sentence and the English echo after it: the English sentences are the ones found in the turn's English
    const en = norm(t.en ?? '');
    for (let i = 0; i + 1 < ss.length; i++) {
      const a = ss[i], b = ss[i + 1];
      if (!en || en.includes(norm(a)) || !en.includes(norm(b)) || norm(a) === norm(b)) continue;
      const bw = new Set(words(b));
      for (const raw of a.replace(/[^\p{L}\p{N}\s']/gu, ' ').split(/\s+/).filter(Boolean).slice(1)) {
        const lw = raw.toLowerCase();
        if (lw.length < 3 || !bw.has(lw) || isSound(lw)) continue;
        // a name in a short sentence is most of what's said twice ("Mucho gusto, Joshua. Nice to meet you, Joshua."); a
        // place in a long sentence ("Qui a Lucca… Here in Lucca…") is needed by both and isn't counted
        if (/^\p{Lu}/u.test(raw)) { if (words(a).length <= 5) found.add('name'); }
        else found.add('word');
      }
    }
    // a sound: one letter drawn out ("mmm", "ahhh"), or a short sound said again at once ("ja, ja", "ha ha")
    if (w.some(isSound) || w.some((x, i) => x.length <= 3 && w[i + 1] === x && /^\p{L}+$/u.test(x) && !/[aeiou]{2}/.test(x) && x.length >= 2 && x === w[i + 1])) found.add('sound');
    for (const k of found) { row.hit[k]++; if (row.ex[k].length < 4) row.ex[k].push(`${t.text.slice(0, 220)} (${c.id.slice(0, 8)})`); }
  }
}

const lines = ['| engine · country | character lines | ' + KINDS.join(' | ') + ' |', '|---|---|' + KINDS.map(() => '---|').join('')];
for (const [fam, r] of [...count].sort()) lines.push(`| ${fam} | ${r.lines} | ${KINDS.map((k) => `${r.hit[k]} (${Math.round((100 * r.hit[k]) / Math.max(1, r.lines))}%)`).join(' | ')} |`);
const examples = [...count].flatMap(([fam, r]) => KINDS.flatMap((k) => r.ex[k].map((e) => `- **${fam}, ${k}:** ${e}`)));
const report = [`Echoes in ${convs.length} saved conversations`, '', ...lines, '', '## Examples', '', ...examples].join('\n');
console.log(report);
if (outFile) writeFileSync(outFile, report + '\n');
