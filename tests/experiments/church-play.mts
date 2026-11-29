// A look (2026-11-25): one church place played through several turns, as-is and with the fuller name in the header.
// The learner takes the first offered answer each turn. Prints every character line for reading.
//   npx tsx --env-file=.env.local tests/experiments/church-play.mts <city/place> <squares.json> [turns=7] [plays=2]
import { readFileSync } from 'node:fs';
import { cities } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { runTurn } from '@/lib/turn';
import { CLUSTER_1, frameBrief, lineWithAnswers, OPENER, pickSetup, setupLine } from '@/lib/beginner-2';
import { noteOf, pickShapes } from '@/lib/shapes';
import { assemblePieces } from '@/lib/dialogue/pieces';
import type { Turn } from '@/lib/types';

const [at, sqFile, nT = '7', nP = '2'] = process.argv.slice(2);
const [city, place] = at.split('/');
const squares = JSON.parse(readFileSync(sqFile, 'utf8')) as Record<string, string>;
const placeName = cities.find((c) => c.id === city)!.places.find((p) => p.id === place)!.name;
const cats: Record<string, RegExp> = {
  candles: /candel|candle|veladora|cirio|\bvela/i,
  flowers: /flor|fiori|fiore|flower/i,
  mass: /\bmisa\b|\bmessa\b|\bmass\b/i,
  christ: /ges[uù]|jes[uú]s|cristo|christ\b|vangelo|gospel|bibbia|bible|parabol/i,
  sacraments: /sacrament|comunion|battesim|baptis|confession|matrimoni|cresima|eucarist/i,
};
for (const variant of ['as now', 'Catholic Church + square']) {
  for (let play = 1; play <= Number(nP); play++) {
    const character = characterForVisit(city, place)!;
    if (variant !== 'as now') character.appearance = { ...character.appearance, setting: (character.appearance?.setting ?? '').replace(placeName, `Catholic Church ${placeName} ${squares[place] ?? ''}`.trim()) } as typeof character.appearance;
    console.log(`\n===== ${character.name} · ${variant} · play ${play}\n  header: ${character.appearance?.setting}`);
    const transcript: Turn[] = [];
    const tally: Record<string, number> = Object.fromEntries(Object.keys(cats).map((k) => [k, 0]));
    let learnerSaid = '';
    for (let t = 0; t < Number(nT); t++) {
      const first = t === 0;
      const setup = first ? OPENER : pickSetup({ conversationId: `play-${play}`, turn: t, learnerId: null, characterId: character.id, learnerSaid }, CLUSTER_1);
      const r = await runTurn({ character, transcript, learnerSaid, brief: frameBrief(CLUSTER_1), note: first ? setupLine(OPENER) : noteOf(pickShapes({ learnerSaid }), setupLine(setup)), answers: first ? true : setup.maxAnswers > 0, withDone: true });
      const out = lineWithAnswers({ ...r, line: assemblePieces(r.line) }, setup, CLUSTER_1);
      for (const [k, rx] of Object.entries(cats)) if (rx.test(out.line)) tally[k]++;
      console.log(`  ${t + 1}. ${out.line.replace(/\s+/g, ' ')}`);
      const answer = out.parts.find((p) => p.kind === 'answer')?.text;
      transcript.push({ who: 'npc', transcript: out.line, ...(answer ? { offered: out.parts.filter((p) => p.kind === 'answer').map((p) => p.text) } : {}) } as Turn);
      learnerSaid = answer ?? 'Sì, mi piace molto.';
      transcript.push({ who: 'learner', transcript: learnerSaid } as Turn);
      console.log(`       you: ${learnerSaid}`);
    }
    console.log(`  turns that mention: ${Object.entries(tally).map(([k, v]) => `${k} ${v}`).join(' | ')}`);
  }
}
