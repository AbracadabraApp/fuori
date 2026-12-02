// A model fills a reading sheet (path-read.mts's output): for each visit it gets the one walked path and the named
// causes (reading-causes.mts) and writes the Retell and Wince lines. A second reader, never the verdict: its marks are
// counted beside a person's or Claude's own reading (reading-tally.mts) to see where they agree. Josh, 2026-12-02: "can
// a simle model sccore trees with this framework".
//   CLAUDE_MODEL=<a small model> npx tsx --env-file=.env.local tests/experiments/reading-model.mts <sheet.md> > <filled.md>
import { readFileSync } from 'node:fs';
import { ask, pool } from './common.mjs';
import { RETELL, WINCE } from './reading-causes.mjs';

const sheet = readFileSync(process.argv[2], 'utf8');
const [body, counted = ''] = sheet.split('\n## Counted by code');
const visits = body.split(/\n(?=## \d+\. )/).filter((b) => b.startsWith('## ')).map((b) => b.split('\n').filter((l) => !/^\*\*(Retell|Wince):\*\*/.test(l)).join('\n').trim());
const list = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `- ${k}: ${v}`).join('\n');

const system = `You are reading one visit of a voice-first language-learning game the way its player gets it. The player is a beginner (step 1 knows almost nothing; step 4 can follow simple sentences). Each turn they HEAR the character, see one line PRINTED, and say one of two ANSWERS aloud (the arrow marks the one said). You see only the path they walked.

Read it turn by turn as that player. Then report two things.

Wince: each moment the player would wince, with the number of the turn and one cause from this list. Mark only what a player would feel, not what a reviewer could argue. "stops" is true only when the player would give up the visit there.
${list(WINCE)}

Retell: after the visit, without looking back, what would the player tell a friend about it tonight? Each thing with one cause from this list. Facts alone are not enough: if nothing stayed, give none.
${list(RETELL)}

Quote a few of the visit's own words in each "what".`;

const schema = {
  type: 'object', additionalProperties: false, required: ['wince', 'retell'],
  properties: {
    wince: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['turn', 'cause', 'stops', 'what'], properties: { turn: { type: 'integer' }, cause: { type: 'string', enum: Object.keys(WINCE) }, stops: { type: 'boolean' }, what: { type: 'string' } } } },
    retell: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['cause', 'what'], properties: { cause: { type: 'string', enum: Object.keys(RETELL) }, what: { type: 'string' } } } },
  },
};
const flat = (s: string) => s.replace(/[;\n]/g, ',').trim();

const out = await pool(visits.map((v) => async () => {
  const r = JSON.parse(await ask(v, { system, schema, max: 8000 })) as { wince: { turn: number; cause: string; stops: boolean; what: string }[]; retell: { cause: string; what: string }[] };
  const retell = r.retell.map((x) => `${x.cause}: ${flat(x.what)}`).join('; ') || 'none';
  const wince = r.wince.map((x) => `t${Math.min(9, Math.max(1, x.turn))} ${x.cause}${x.stops ? '!' : ''}: ${flat(x.what)}`).join('; ') || 'none';
  return `${v}\n\n**Retell:** ${retell}\n**Wince:** ${wince}`;
}), 5);
console.log(`\n${out.join('\n\n')}\n${counted ? `\n## Counted by code${counted}` : ''}`);
