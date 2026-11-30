// Header discovery by the genius (Josh, 2026-11-30: "We should look at a similar process with here headers"; "Yes"). The
// same shape as genius-discover.mts, on what a character's header produces: App Tree writes one whole visit per header
// (no play needed: the tree is the dialogue), the genius names header faults and header gold, a separate call grades
// each header and its visit against them, and the page goes to Claude and Josh to review. No header is rewritten here.
//   COUNTRY=it    npx tsx --env-file=.env.local tests/experiments/genius-headers.mts gen <folder>
//   COUNTRY=es-mx npx tsx --env-file=.env.local tests/experiments/genius-headers.mts gen <folder>
//   npx tsx --env-file=.env.local tests/experiments/genius-headers.mts discover <folder>
//   N=10 (characters per country) STEP=3 (the Beginner step the trees are written at) SEED=1
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { cities, pack } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { writeWholeTree, type TreeTurn, type Sentence } from '@/lib/app-tree';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';
import { seedOf } from '@/lib/dialogue/pieces';
import { isStation } from '@/lib/content-api';

type Tree = { country: string; id: string; city: string; place: string; header: string; turns: TreeTurn[]; windDown: TreeTurn };
type Entry = { id: string; name: string; definition: string; learner: string; examples: { character: string; quote: string }[] };
type Discovery = { faults: Entry[]; gold: Entry[] };

const [cmd, folder] = [process.argv[2], process.argv[3]];
if (!folder || !['gen', 'discover'].includes(cmd)) throw new Error('usage: genius-headers.mts gen|discover <folder>');
mkdirSync(folder, { recursive: true });

async function pool<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (next < items.length) { const i = next++; out[i] = await fn(items[i]); } }));
  return out;
}

if (cmd === 'gen') {
  const N = Number(process.env.N ?? 10), STEP = Number(process.env.STEP ?? 3), SEED = process.env.SEED ?? '1';
  // Every character a learner can meet (shown city, shown place), in a fixed shuffled order, so a run is repeatable and
  // spread across cities. Round 1 drew from hidden ones too: 8 of its 10 Italian characters were never shown (Josh: "Many
  // characters are not active"). Not the station's ticket seller: stations have no conversation (Josh: "Ticket sellers
  // aren't playable in stations")
  const all = cities.filter((c) => !c.hidden).flatMap((c) => c.places.filter((p) => !p.hidden && !isStation(p.id)).map((p) => ({ city: c, place: p, ch: characterForVisit(c.id, p.id) }))).filter((x) => x.ch && x.ch.origin === 'generated');
  const picked = all.sort((a, b) => seedOf(`${SEED}|${a.ch!.id}`) - seedOf(`${SEED}|${b.ch!.id}`)).slice(0, N);
  console.log(`${pack.id}: ${picked.length} of ${all.length} characters, step ${STEP}`);
  const trees = await pool(picked, 5, async ({ city, place, ch }) => {
    const t = await writeWholeTree(ch!, STEP);
    process.stdout.write('.');
    return { country: pack.id, id: ch!.id, city: city.name, place: place.name, ...t } as Tree;
  });
  console.log('');
  writeFileSync(join(folder, `trees-${pack.id}.json`), JSON.stringify(trees, null, 1));
  console.log(`→ ${join(folder, `trees-${pack.id}.json`)}`);
} else {
  const trees: Tree[] = readdirSync(folder).filter((f) => /^trees-.*\.json$/.test(f)).flatMap((f) => JSON.parse(readFileSync(join(folder, f), 'utf8')));
  const say = (ss: Sentence[]) => ss.map((s) => `${s.text} (${s.en})`).join(' ');
  // A tree as read: the trunk with both forks at every turn, then the wind-down
  const show = (t: Tree) => `## ${t.id} (${t.country})\nHEADER: ${t.header}\n${[...t.turns, t.windDown].map((turn, i) => `${i === t.turns.length ? 'WIND-DOWN' : `TURN ${i + 1}`}: ${say(turn.say)}${turn.answers.map((a, k) => `\n  ${'AB'[k] ?? k}) ${a.text} (${a.en}) → ${say(a.reply)}`).join('')}`).join('\n')}`;

  const BRIEF = `You're the evil genius behind a voice-first language-learning game. Learners visit people in places in Italy or Mexico and talk with them: the character speaks, the learner answers by voice. The goal is that the learner learns the country, its language and its culture, by talking with real people about real things; and that the visits feel right: alive, natural, worth coming back to.

Each character is given to the model that writes its visits as a header and nothing more: name, age, role, the place (its name, kind and neighbourhood) and a few traits. Below, each character's header, and one whole visit written from it (a Beginner visit at step 3 of 6: each turn, two answers the learner could say, with the character's reply to each, then back to the trunk; the visit's prompt and level are the same for every character, so differences between visits come from the headers).

Decide, yourself, what in a header makes its visits worse and what makes them better:
- faults: something in a header (or missing from it) that pulls its visits toward something a learner would find dull, repetitive, confusing, stereotyped or thin (one prop the talk circles, a role with nothing to tell, traits the character announces instead of living, a place kind that pulls toward a sale, and whatever else you see).
- gold: something in a header that makes its visits alive, specific and worth coming back to.

Judge the header through its visit: name the header's feature, and show it in the visit. For each entry: a short id (F1… or G1…), a name, a definition of the header feature precise enough that someone else could check it in a header and visit they've never seen, what it does to the learner's visits, and two to four examples (character id and an exact quote from its header or its visit). Don't pad, don't merge different things, don't split one thing.`;

  const entrySchema = {
    type: 'object', additionalProperties: false, required: ['id', 'name', 'definition', 'learner', 'examples'],
    properties: {
      id: { type: 'string' }, name: { type: 'string' }, definition: { type: 'string' }, learner: { type: 'string' },
      examples: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['character', 'quote'], properties: { character: { type: 'string' }, quote: { type: 'string' } } } },
    },
  };
  const discoverySchema = { type: 'object', additionalProperties: false, required: ['faults', 'gold'], properties: { faults: { type: 'array', items: entrySchema }, gold: { type: 'array', items: entrySchema } } };
  const gradeSchema = {
    type: 'object', additionalProperties: false, required: ['checks'],
    properties: { checks: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'has', 'quote'], properties: { id: { type: 'string' }, has: { type: 'boolean' }, quote: { type: 'string' } } } } },
  };
  async function ask<T>(label: string, content: string, schema: object, maxTokens: number): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try {
        const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: maxTokens, messages: [{ role: 'user', content }], output_config: { format: { type: 'json_schema', schema } } } as Parameters<typeof anthropic.messages.create>[0], { timeout: 600_000 }) as Parameters<typeof logUsage>[1] & Parameters<typeof replyText>[0];
        logUsage(label, res);
        return JSON.parse(replyText(res)) as T;
      } catch (err) {
        if (attempt >= 2) throw err;
        console.error(`${label}: retry after ${(err as Error).message}`);
      }
    }
  }

  const t0 = Date.now();
  console.log(`${trees.length} headers; ID with ${CLAUDE_MODEL}`);
  const d = await ask<Discovery>('genius-headers-id', `${BRIEF}\n\n# The characters\n\n${trees.map(show).join('\n\n')}`, discoverySchema, 32000);
  writeFileSync(join(folder, 'discovery.json'), JSON.stringify(d, null, 1));
  console.log(`ID: ${d.faults.length} faults, ${d.gold.length} gold`);
  const defs = [...d.faults, ...d.gold].map((e) => `${e.id} ${e.name}: ${e.definition}`).join('\n');
  const grades = await pool(trees, 6, async (t) => {
    const g = await ask<{ checks: { id: string; has: boolean; quote: string }[] }>('genius-headers-grade', `Below is one character's header from a language-learning game, and one visit written from it. And a list of header features, faults (F) and good ones (G), each with its definition. For every entry, say whether this header has it (judged through its visit, by the definition alone; don't stretch it), and quote the header or visit line that shows it (empty when it doesn't).\n\n# The list\n${defs}\n\n# The character\n${show(t)}`, gradeSchema, 3000);
    process.stdout.write('.');
    return { id: t.id, checks: g.checks };
  });
  console.log('');
  writeFileSync(join(folder, 'grades.json'), JSON.stringify(grades, null, 1));
  const block = (e: Entry) => {
    const hits = grades.filter((g) => g.checks.find((c) => c.id === e.id)?.has);
    return `### ${e.id}. ${e.name}\n**${hits.length} of ${trees.length} headers.** ${e.definition}\n*In the visits:* ${e.learner}\n*Genius's examples:*\n${e.examples.map((x) => `  - ${x.character}: "${x.quote}"`).join('\n')}\n*Grader:* ${hits.map((h) => h.id).join(', ') || 'none'}\n`;
  };
  const n = (e: Entry) => grades.filter((g) => g.checks.find((c) => c.id === e.id)?.has).length;
  const page = `# Header discovery\n\n${trees.length} characters (${[...new Set(trees.map((t) => t.country))].map((c) => `${c} ${trees.filter((t) => t.country === c).length}`).join(', ')}), one App Tree visit each; ID and grade by ${CLAUDE_MODEL}, separate calls.\n\n## Faults\n\n${[...d.faults].sort((a, b) => n(b) - n(a)).map(block).join('\n')}\n## Gold\n\n${[...d.gold].sort((a, b) => n(b) - n(a)).map(block).join('\n')}\n## The headers\n\n${trees.map((t) => `- **${t.id}** (${t.country}, ${t.city}, ${t.place}): ${t.header}`).join('\n')}\n`;
  writeFileSync(join(folder, 'page.md'), page);
  console.log(`→ ${join(folder, 'page.md')} (${Math.round((Date.now() - t0) / 1000)} s)`);
}
