// The gloss trial (docs/ideas/ideas.md → Glossing new words in her bubble): Intermediate 13 with a gloss list, played on the walk's places by a
// simulated learner, counted by code, lines printed with their glosses for reading. Product development, not a card: a direction.
// Plays intermediate-13.md (the Glosses block is in it) straight through runTurn, as take-turn does for an upper visit.
//   npx tsx --env-file=.env.local tests/experiments/gloss-trial.mts [places=8] [turns=8]
//   COUNTRY=es-mx npx tsx --env-file=.env.local tests/experiments/gloss-trial.mts
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cities, language } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { runTurn } from '@/lib/turn';
import { upperPromptFile } from '@/lib/app-tree';
import { noteOf, pickShapes } from '@/lib/shapes';
import { windDownNote, closeNote } from '@/lib/dialogue/rules';
import type { Turn } from '@/lib/types';
import { ask, OUT, pool } from './common.mjs';

const nPlaces = Number(process.argv[2] ?? 8), nTurns = Number(process.argv[3] ?? 8);
const FILE = upperPromptFile('app-tree-13.md')!; // intermediate-13.md, which carries the Glosses block since 2026-12-03c
const all = cities.flatMap((c) => c.places.filter((p) => characterForVisit(c.id, p.id)).map((p) => ({ city: c.id, place: p.id })));
const picks = Array.from({ length: nPlaces }, (_, i) => all[Math.floor((i + 0.5) * all.length / nPlaces)]);

async function learner(name: string, role: string, transcript: Turn[]): Promise<string> {
  const said = transcript.map((t) => `${t.who === 'npc' ? name : 'You'}: ${t.transcript}`).join('\n');
  return ask(`You are playing a learner of ${language.name} at an intermediate level: you follow most of it and answer in plain ${language.name}, one or two short sentences, sometimes with a small mistake. You are talking with ${name}, a ${role}. In about one turn in three, ask them one short question of your own about what they said. Never say you are an AI or a learner. Reply with only your line.\n\n${said}\n\nYour line:`, { max: 1500 });
}

type G = { text: string; en: string };
async function visit(at: { city: string; place: string }) {
  const character = characterForVisit(at.city, at.place)!;
  const transcript: Turn[] = [];
  let learnerSaid = '';
  const turns: { line: string; glosses: G[] }[] = [];
  for (let t = 0; t < nTurns; t++) {
    const shapes = pickShapes({ learnerSaid });
    const endNote = t === 8 ? windDownNote() : t === 9 ? closeNote() : undefined;
    const r = await runTurn({ character, transcript, learnerSaid, learnerLevel: 'intermediate', note: noteOf(shapes.length ? shapes : null, endNote), glosses: true, withDone: true, promptFile: FILE });
    const line = r.line.replace(/\s+/g, ' ').trim();
    const glosses = r.glosses ?? [];
    turns.push({ line, glosses });
    transcript.push({ who: 'npc', transcript: line, translation: r.en, glosses } as Turn);
    if (r.done) break;
    learnerSaid = await learner(character.name, character.role, transcript);
    transcript.push({ who: 'learner', transcript: learnerSaid } as Turn);
  }
  return { character, turns };
}

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const results = await pool(picks.map((at) => async () => ({ at, ...(await visit(at)) })), 4);
const all_ = results.flatMap((r) => r.turns);
const counts = all_.map((t) => t.glosses.length);
const notInLine = all_.flatMap((t) => t.glosses.filter((g) => !fold(t.line).includes(fold(g.text))));
const seen = new Set<string>(); let repeats = 0;
for (const r of results) { seen.clear(); for (const t of r.turns) for (const g of t.glosses) { const k = fold(g.text); if (seen.has(k)) repeats++; seen.add(k); } }
const brackets = all_.filter((t) => /[(\[]/.test(t.line)).length;
const mean = (a: number[]) => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
const summary = `turns ${all_.length} | glosses per turn mean ${mean(counts)} (none ${counts.filter((c) => c === 0).length}, 1-2 ${counts.filter((c) => c >= 1 && c <= 2).length}, 3-4 ${counts.filter((c) => c >= 3 && c <= 4).length}, 5+ ${counts.filter((c) => c >= 5).length}, max ${Math.max(...counts)}) | glosses whose text isn't in the line ${notInLine.length} | a word glossed twice in a visit ${repeats} | lines with brackets ${brackets} | mean words a line ${mean(all_.map((t) => t.line.split(/\s+/).length))}`;
console.log(summary);

let md = `# Gloss trial (${language.name}, ${picks.length} places, up to ${nTurns} turns)\n\n${summary}\n\nGlosses are shown after their word as ‹…›; a gloss whose text isn't in the line is shown at the end of the line with ⚠.\n\n`;
for (const r of results) {
  md += `## ${r.character.name}, ${r.character.role}\n\n`;
  for (const t of r.turns) {
    let line = t.line;
    const missed: string[] = [];
    for (const g of t.glosses) {
      const i = fold(line).indexOf(fold(g.text));
      if (i < 0) { missed.push(`⚠ ${g.text} ‹${g.en}›`); continue; }
      const end = i + g.text.length;
      line = `${line.slice(0, end)} ‹${g.en}›${line.slice(end)}`;
    }
    md += `**${r.character.name}**: ${line}${missed.length ? ` ${missed.join(' ')}` : ''}\n\n`;
  }
}
writeFileSync(join(OUT, `gloss-trial-${language.code === 'es' ? 'es' : 'it'}.md`), md);
