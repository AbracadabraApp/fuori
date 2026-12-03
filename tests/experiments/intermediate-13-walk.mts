// The walk for Intermediate 13 (docs/intermediate-13.md): the same places played as an Intermediate learner on production's
// prompt and on intermediate-13.md, a simulated learner (one Claude call a turn), counted by code, transcripts printed for reading.
// Product development, not a card: a direction, Josh's play decides.
//   npx tsx --env-file=.env.local tests/experiments/intermediate-13-walk.mts [places=8] [turns=8]
//   COUNTRY=es-mx npx tsx --env-file=.env.local tests/experiments/intermediate-13-walk.mts
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cities, language } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { runTurn } from '@/lib/turn';
import { noteOf, pickShapes } from '@/lib/shapes';
import { windDownNote, closeNote } from '@/lib/dialogue/rules';
import { upperPromptFile } from '@/lib/app-tree';
import { assemblePieces } from '@/lib/dialogue/pieces';
import type { Turn } from '@/lib/types';
import { ask, OUT, pool } from './common.mjs';

const nPlaces = Number(process.argv[2] ?? 8), nTurns = Number(process.argv[3] ?? 8);
const file = upperPromptFile('app-tree-13.md');
if (!file) throw new Error('no intermediate-13.md for this country');
const all = cities.flatMap((c) => c.places.filter((p) => characterForVisit(c.id, p.id)).map((p) => ({ city: c.id, place: p.id })));
const picks = Array.from({ length: nPlaces }, (_, i) => all[Math.floor((i + 0.5) * all.length / nPlaces)]);

async function learner(name: string, role: string, transcript: Turn[]): Promise<string> {
  const said = transcript.map((t) => `${t.who === 'npc' ? name : 'You'}: ${t.transcript}`).join('\n');
  return ask(`You are playing a learner of ${language.name} at an intermediate level: you follow most of it and answer in plain ${language.name}, one or two short sentences, sometimes with a small mistake. You are talking with ${name}, a ${role}. In about one turn in three, ask them one short question of your own about what they said. Never say you are an AI or a learner. Reply with only your line.\n\n${said}\n\nYour line:`, { max: 1500 });
}

// ARMS="production,intermediate-13-half.md,intermediate-13.md": production's prompt, or prompt files to play
const ARMS = (process.env.ARMS ?? 'production,intermediate-13').split(',').map((a) => (a === 'intermediate-13' ? file : a)) as string[];
async function visit(at: { city: string; place: string }, arm: string) {
  const character = characterForVisit(at.city, at.place)!;
  const transcript: Turn[] = [];
  let learnerSaid = '';
  const lines: string[] = [];
  for (let t = 0; t < nTurns; t++) {
    const shapes = pickShapes({ learnerSaid });
    const endNote = t === 8 ? windDownNote() : t === 9 ? closeNote() : undefined;
    const r = await runTurn({ character, transcript, learnerSaid, learnerLevel: 'intermediate', note: noteOf(shapes.length ? shapes : null, endNote), withDone: true, ...(arm !== 'production' ? { promptFile: arm } : {}) });
    const line = assemblePieces(r.line).replace(/\s+/g, ' ').trim();
    lines.push(line);
    transcript.push({ who: 'npc', transcript: line } as Turn);
    if (r.done) break;
    learnerSaid = await learner(character.name, character.role, transcript);
    transcript.push({ who: 'learner', transcript: learnerSaid } as Turn);
  }
  return { character, lines, transcript };
}

const jobs = picks.flatMap((at) => ARMS.map((arm) => async () => ({ at, arm, ...(await visit(at, arm)) })));
const results = await pool(jobs, 4);
const endsQ = (l: string) => /[?¿]\s*["”»]?\s*$/.test(l);
const guess = (l: string) => /\b(adivin|indovin|guess)/i.test(l);
let md = `# Intermediate 13 walk (${language.name}, ${picks.length} places, up to ${nTurns} turns)\n\n`;
for (const arm of ARMS) {
  const rs = results.filter((r) => r.arm === arm), ls = rs.flatMap((r) => r.lines);
  const q = ls.filter(endsQ).length;
  const lens = ls.map((l) => l.split(/\s+/).length);
  console.log(`${arm.padEnd(16)} turns ${ls.length} | end on a question ${q} (${Math.round(100 * q / ls.length)}%) | mean words ${Math.round(lens.reduce((a, b) => a + b, 0) / ls.length)} | "guess" words ${ls.filter(guess).length}`);
}
for (const at of picks) {
  for (const arm of ARMS) {
    const r = results.find((x) => x.at === at && x.arm === arm)!;
    md += `## ${r.character.name}, ${r.character.role} · ${arm}\n\n`;
    r.transcript.forEach((t, i) => { md += `${t.who === 'npc' ? '**' + r.character.name.split(' ')[0] + '**' : '*you*'}: ${t.transcript}\n\n`; });
  }
}
const out = join(OUT, `intermediate-13-walk-${language.code}.md`);
writeFileSync(out, md);
console.log('transcripts:', out);
