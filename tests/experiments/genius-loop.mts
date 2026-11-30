// The genius loop (2026-11-29, B67; designed with Josh: docs/prompt-trials.md → Genius loop). Each round App Tree writes nine
// visits (three characters × levels 1, 3, 6; genius-gen.mts), code counts them, and a model (the genius) rewrites the
// prompt; the rewrite is kept when the counts improve and none gets worse, else dropped. Five rounds, or stop after two
// dropped in a row. Every round is saved to tests/experiments/results/genius-loop-<stamp>.json, and a page is built.
//   PLAYED_FILE=played.json npx tsx --env-file=.env.local tests/experiments/genius-loop.mts
// Claude's choices on top of the agreed design: the format line in the first message (genius-gen.mts), the genius told to
// keep the trunk-and-fork shape and to leave the amount of English alone (the mix is its own layer, Josh 2026-11-29),
// level fit counted by sentence and answer length only (not English), thinking off for visits, 8000 tokens a visit.
import { execFile } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';

const STAMP = new Date().toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-');
const DIR = 'tests/experiments/results';
const WORK = `${DIR}/genius-loop-${STAMP}`;
mkdirSync(WORK, { recursive: true });
const ROUNDS = Number(process.env.ROUNDS ?? 5);
const CAP = 300;
const GROUPS = [
  { country: 'it', spec: ['lucca/duomo-san-martino', 'lucca/piazza-anfiteatro'] },
  { country: 'es-mx', spec: ['zacatecas/plaza-de-armas-zacatecas'] },
];
const LEVELS = [1, 3, 6];

const BASELINE = `You are the voice of a character in a language-learning app. The learner is learning about {country}: its language, and its culture, food, traditions, history and the way people really live. The learner is learning, not travelling. They aren't a tourist or a visitor, and the conversation is about the place and its culture.

Beginners climb six levels. At level 1 the learner knows almost no {language}. Each level asks a little more of them, and by level 6 they can hold a simple conversation in their own words.

The character has an interesting background and the learner is curious. Each takes turns and questions help the conversation flow. Avoid questions that could be answered with one word.

The learner and the character go back and forth, 6 to 8 turns. Write the visit as a trunk with forks. The trunk is the conversation. Each time the character asks a question, it forks: two things the learner could say, labeled A and B, and the character's reply to each. Then both return to the trunk, and the conversation goes on.

You'll be told which level this learner is on and who the character is. The character is the character.`;

type Visit = { country: string; city: string; place: string; level: number; name: string; header: string; here: string; text: string; stop: string; outTokens: number; ms: number };

function run(cmd: string, args: string[], env: Record<string, string>): Promise<void> {
  return new Promise((ok, fail) => execFile(cmd, args, { env: { ...process.env, ...env }, maxBuffer: 1 << 26 }, (e, _o, err) => (e ? fail(new Error(`${e.message}\n${err}`)) : ok())));
}

async function writeVisits(prompt: string, tag: string): Promise<Visit[]> {
  const pf = `${WORK}/${tag}-prompt.txt`;
  writeFileSync(pf, prompt);
  const parts = await Promise.all(GROUPS.map(async (g) => {
    const out = `${WORK}/${tag}-${g.country}.json`;
    const spec = g.spec.flatMap((s) => LEVELS.map((l) => `${s}:${l}`)).join(',');
    const args = ['tsx', '--env-file=.env.local', 'tests/experiments/genius-gen.mts'];
    const env = { COUNTRY: g.country, PROMPT_FILE: pf, SPEC: spec, OUT: out };
    try { await run('npx', args, env); } catch { await run('npx', args, env); }
    return JSON.parse(readFileSync(out, 'utf8')) as Visit[];
  }));
  return parts.flat();
}

// --- counting (rough by design: a look for direction, Josh 2026-11-16) ---
const strip = (s: string) => s.replace(/\[[^\]]*\]|\([^)]*\)/g, ' ').replace(/\*+/g, '').replace(/\s+/g, ' ').trim();
function lines(text: string) {
  const out: { who: string; text: string }[] = [];
  for (const raw of text.split('\n')) {
    const l = raw.replace(/\*\*/g, '').replace(/^\s*[-•]\s*/, '').trim();
    const m = l.match(/^(RA|RB|C|A|B)\s*[:.)]\s*(.+)$/);
    if (m) out.push({ who: m[1], text: m[2].replace(/^["“]|["”]$/g, '') });
  }
  return out;
}
const questionsIn = (s: string) => (strip(s).match(/¿?[^.!?¿]*\?/g) ?? []).map((q) => q.trim()).filter((q) => q.length > 3);
const OPEN_ES = /(qué|cuál|cuáles|cómo|dónde|cuándo|por qué|quién|quiénes|cuánt[oa]s?|adónde)/i;
const OPEN_IT = /(^|[,¿]\s*|\b(e|ed|allora|dimmi|ma|tu|lei)\s+)(che cosa|cosa|che|chi|come|dove|quando|perché|qual[ei]?|qual è|quant[oaie])(?=[\s,?'’]|$)|\b(cosa|chi|dove|quando|perché|qual[ei]?|quant[oaie]|come mai)(?=[\s,?'’]|$)/i;
const isOpen = (q: string) => OPEN_ES.test(q) || OPEN_IT.test(q);
const CHOICE = /prefieres|preferisci|scegli|escoges|eliges|: [^?]* o [^?]*\?| o [^?]*\?$/i;
const isEitherOr = (q: string) => / o [^?]*\?$/.test(q);
const ABOUT_LEARNER = new RegExp([
  String.raw`\b(tu|su|tus|sus)\s+(país|ciudad|casa|familia|trabajo|pueblo|nombre|vida|escuela|barrio)\b`, String.raw`\ben (tu|su) (país|ciudad|casa|pueblo|familia|barrio)\b`,
  String.raw`\bde dónde\b`, String.raw`\bdónde (vives|vive)\b`, String.raw`\bcómo te llamas\b`, String.raw`\bcómo se llama usted\b`, String.raw`\ba qué te dedicas\b`, String.raw`\ba qué se dedica\b`,
  String.raw`\bpor qué (estudias|aprendes|quieres aprender|quiere aprender|estudia|aprende)\b`,
  String.raw`\b(tuo|tua|tuoi|tue|suo|sua)\s+(paese|città|casa|famiglia|lavoro|nome|vita|quartiere)\b`, String.raw`\b(nel|nella) (tuo|tua|suo|sua)\b`,
  String.raw`\bdi dove\b`, String.raw`\bda dove (vieni|viene)\b`, String.raw`\bdove (vivi|abiti|abita|vive)\b`, String.raw`\bcome ti chiami\b`, String.raw`\bcome si chiama lei\b`,
  String.raw`\bche lavoro (fai|fa)\b`, String.raw`\b(che )?cosa fai nella vita\b`, String.raw`\bperché (studi|impari|vuoi imparare|studia|impara)\b`,
].join('|'), 'i');
const words = (s: string) => strip(s).split(/\s+/).filter(Boolean).length;
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const sentenceLen = (ss: string[]) => avg(ss.flatMap((s) => strip(s).split(/(?<=[.!?])\s+/)).filter((s) => s.length > 2).map(words));

function countVisits(visits: Visit[]) {
  let learnerQs = 0, yesNo = 0, eitherOr = 0, choice = 0, questions = 0, cutoffs = 0, unparsed = 0;
  const openings: string[] = [];
  const learnerEx: string[] = [], yesNoEx: string[] = [];
  const perLevel: Record<string, Record<number, { sentence: number; answer: number }>> = {};
  for (const v of visits) {
    if (v.stop === 'max_tokens') cutoffs++;
    const ls = lines(v.text);
    if (!ls.some((l) => l.who === 'C')) unparsed++;
    for (const l of ls.filter((l) => ['C', 'RA', 'RB'].includes(l.who))) {
      const qs = questionsIn(l.text);
      questions += qs.length;
      for (const q of qs) if (ABOUT_LEARNER.test(q)) { learnerQs++; learnerEx.push(`${v.name} L${v.level}: ${q}`); }
      const last = qs.at(-1);
      if (l.who === 'C' && last && CHOICE.test(last)) choice++;
      if (l.who === 'C' && last) {
        if (isEitherOr(last) && !isOpen(last)) eitherOr++;
        else if (!isOpen(last)) { yesNo++; yesNoEx.push(`${v.name} L${v.level}: ${last}`); }
      }
    }
    for (const l of ls.filter((l) => l.who === 'A' || l.who === 'B')) openings.push(strip(l.text).toLowerCase().split(/\s+/).slice(0, 2).join(' '));
    (perLevel[v.name] ??= {})[v.level] = { sentence: +sentenceLen(ls.filter((l) => l.who === 'C').map((l) => l.text)).toFixed(1), answer: +avg(ls.filter((l) => l.who === 'A' || l.who === 'B').map((l) => words(l.text))).toFixed(1) };
  }
  let levelScore = 0;
  for (const byLevel of Object.values(perLevel)) for (const k of ['sentence', 'answer'] as const) {
    const xs = LEVELS.map((l) => byLevel[l]?.[k] ?? 0);
    if (xs[0] < xs[1] && xs[1] < xs[2]) levelScore++;
  }
  const byOpening = openings.reduce((m, o) => m.set(o, (m.get(o) ?? 0) + 1), new Map<string, number>());
  const formulaOpenings = [...byOpening.entries()].filter(([o, n]) => n >= 3 && !/^(hasta|adiós|arrivederci|ciao|grazie|gracias|a presto)/.test(o)).sort((a, b) => b[1] - a[1]);
  const formula = formulaOpenings.reduce((a, [, n]) => a + n, 0);
  const ms = visits.map((v) => v.ms).sort((a, b) => a - b);
  return { learnerQs, yesNo, eitherOr, choice, formula, formulaEx: formulaOpenings.map(([o, n]) => `${o} ×${n}`), answers: openings.length, questions, levelScore, levelMax: 2 * Object.keys(perLevel).length, cutoffs, unparsed, perLevel, medianSeconds: Math.round(ms[Math.floor(ms.length / 2)] / 1000), maxSeconds: Math.round(ms.at(-1)! / 1000), medianTokens: visits.map((v) => v.outTokens).sort((a, b) => a - b)[Math.floor(visits.length / 2)], learnerEx, yesNoEx };
}
type Counts = ReturnType<typeof countVisits>;
function compare(best: Counts, cand: Counts) {
  const better = [cand.learnerQs < best.learnerQs && 'questions about the learner', cand.yesNo < best.yesNo && 'yes/no', cand.cutoffs < best.cutoffs && 'cut-offs', cand.levelScore > best.levelScore && 'level fit', cand.choice < best.choice && 'choice questions', cand.formula < best.formula && 'answers built the same way'].filter(Boolean) as string[];
  const worse = [cand.learnerQs > best.learnerQs && 'questions about the learner', cand.yesNo > best.yesNo && 'yes/no', cand.cutoffs > best.cutoffs && 'cut-offs', cand.levelScore < best.levelScore && 'level fit', cand.choice > best.choice && 'choice questions', cand.formula > best.formula && 'answers built the same way', cand.unparsed > best.unparsed && 'visits code couldn\'t read'].filter(Boolean) as string[];
  return { kept: better.length > 0 && worse.length === 0, better, worse };
}
const countsText = (c: Counts) => `Questions about the learner's own life: ${c.learnerQs} of ${c.questions} questions${c.learnerEx.length ? ` (${c.learnerEx.slice(0, 8).join(' | ')})` : ''}
Yes/no questions ending a trunk turn: ${c.yesNo}${c.yesNoEx.length ? ` (${c.yesNoEx.slice(0, 8).join(' | ')})` : ''}; either/or: ${c.eitherOr}
Level fit: ${c.levelScore} of ${c.levelMax} (a point for each character whose average sentence length, and whose average answer length, rises from level 1 to 3 to 6). By character and level, sentence words / answer words: ${Object.entries(c.perLevel).map(([n, b]) => `${n}: ${LEVELS.map((l) => `L${l} ${b[l]?.sentence}/${b[l]?.answer}`).join(', ')}`).join('; ')}
Choice questions ("X or Y?", "which do you prefer") ending a trunk turn: ${c.choice}
Answers that open the same way as two or more others: ${c.formula} of ${c.answers}${c.formulaEx.length ? ` (${c.formulaEx.slice(0, 8).join(', ')})` : ''}
Visits cut off at the token limit: ${c.cutoffs}; visits code couldn't read: ${c.unparsed}`;

// --- the genius ---
const BRIEF = `You're improving a prompt for a language-learning app. Learners learn about a country (Italy or Mexico): its language, and its culture, food, traditions, history and the way people really live. They talk with characters in real places. Beginners climb six levels; at level 1 they know almost none of the language, and by level 6 they can hold a simple conversation. Nearly every Beginner says one of the two answers offered, so each question forks into two answers, the character answers each, and the conversation goes on: the trunk-and-fork shape. Keep that shape. How much English the learner hears is handled elsewhere in the app; don't write about it.

The prompt is read by the model that writes a whole visit. It gets a header (the character's name, age, role, place and traits) and the level, nothing else. {country} and {language} in the prompt are filled in with the country's and language's names; keep them, and don't name a country or language yourself.

Goals:
1. The character's questions are about the place, the character's work and world, and the culture, not about the learner's own life (their country, city, home, family, job, name, or why they're learning).
2. The dialogue fits the level: simplest at level 1 (short sentences, short answers), fuller by level 6 (longer sentences, answers the learner could say in their own words).
3. Questions a learner can really answer, not ones answered with yes or no, and varied: not "X or Y?" or "which do you prefer?" again and again, and offered answers not all built the same way ("I think that…", "I imagine…").

Below: the current prompt; the counts for its nine visits (three characters, each at levels 1, 3 and 6) and what they mean; the nine visits; every earlier round (what changed, why, the counts, kept or dropped); the three characters' "here" lines, which say what each one's world holds (the visit model doesn't see them); a catalogue of problems the app's current prompt has met in play and the sentences it uses against them; and three real visits from the current app with a real learner, for how learners answer.

Rewrite the prompt to do better on the counts. You may change any sentence, and add or delete as many as you need. Rules: under ${CAP} words; plain sentences, no lists, headings or bullet points; no lists of words or phrases to ban or require; no lines copied from the visits. You may bring back a change an earlier round dropped, if you say why it should work now. Prefer a sentence from the catalogue that is known to work over a new one. Don't prescribe a kind of question for a level or for every turn: a fixed form becomes a stock pattern the visits repeat.

Return exactly: <prompt>the whole new prompt</prompt><change>what you changed, in one or two lines</change><why>why, from the visits and counts</why><expect>which counts should move, and which way</expect>`;

const catalogue = readFileSync('docs/dialogue-catalogue.md', 'utf8');
const played = process.env.PLAYED_FILE ? Object.entries(JSON.parse(readFileSync(process.env.PLAYED_FILE, 'utf8')) as Record<string, { turns: { who: string; text: string }[] }>).map(([place, c]) => `## ${place}\n${c.turns.map((t) => `${t.who === 'npc' ? 'Character' : 'Learner'}: ${t.text}`).join('\n')}`).join('\n\n') : '(none)';

type Round = { round: number; prompt: string; change?: string; why?: string; expect?: string; added?: string[]; removed?: string[]; counts: Counts; kept: boolean; better?: string[]; worse?: string[]; note?: string; visits: Visit[] };
const sentences = (p: string) => p.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
const tag = (s: string, t: string) => s.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`))?.[1].trim() ?? '';
function problems(p: string) {
  const out: string[] = [];
  const n = p.split(/\s+/).filter(Boolean).length;
  if (n > CAP) out.push(`${n} words, over ${CAP}`);
  if (/^\s*([-*•]|\d+[.)]|#)/m.test(p)) out.push('a list, heading or bullet');
  if (!p.includes('{country}') || !p.includes('{language}')) out.push('{country} or {language} missing');
  if (/\b(Italy|Italian|Mexico|Mexican|Spanish|Italia|México|italiano|español)\b/i.test(p)) out.push('names a country or language');
  return out;
}
async function genius(current: Round, history: Round[]) {
  const hist = history.slice(1).map((r) => `Round ${r.round}: ${r.kept ? 'KEPT' : 'DROPPED'}. Change: ${r.change}. Why: ${r.why}. Expected: ${r.expect}. Added: ${(r.added ?? []).join(' / ') || '-'}. Removed: ${(r.removed ?? []).join(' / ') || '-'}. Better: ${(r.better ?? []).join(', ') || '-'}; worse: ${(r.worse ?? []).join(', ') || '-'}.${r.note ? ` ${r.note}` : ''}\nCounts: ${countsText(r.counts)}`).join('\n\n') || '(none yet)';
  const visits = current.visits.map((v) => `## ${v.name}, level ${v.level}\n${v.text}`).join('\n\n');
  const here = [...new Map(current.visits.map((v) => [v.name, v.here])).entries()].map(([n, h]) => `${n}: ${h}`).join('\n');
  let content = `${BRIEF}\n\n# The current prompt\n${current.prompt}\n\n# Its counts\n${countsText(current.counts)}\n\n# Its nine visits\n${visits}\n\n# Earlier rounds\n${hist}\n\n# Here lines\n${here}\n\n# Catalogue\n${catalogue}\n\n# Three real visits with a real learner\n${played}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: 16000, messages: [{ role: 'user', content }] }, { timeout: 600_000 });
    logUsage('genius-loop', res);
    const text = replyText(res);
    const prompt = tag(text, 'prompt');
    const bad = prompt ? problems(prompt) : ['no <prompt>'];
    if (!bad.length) return { prompt, change: tag(text, 'change'), why: tag(text, 'why'), expect: tag(text, 'expect') };
    content += `\n\n# Your last answer broke the rules: ${bad.join('; ')}. Return it again within the rules.\n${text}`;
  }
  return undefined;
}

// --- the loop ---
const out = `${DIR}/genius-loop-${STAMP}.json`;
const history: Round[] = [];
const save = () => writeFileSync(out, JSON.stringify(history, null, 1));
console.log(`baseline: writing nine visits`);
const START = process.env.START_FILE ? readFileSync(process.env.START_FILE, 'utf8').trim() : BASELINE;
const v0 = await writeVisits(START, 'r0');
history.push({ round: 0, prompt: START, counts: countVisits(v0), kept: true, visits: v0 });
save();
let best = history[0], dropsInRow = 0;
console.log(`r0 ${countsText(best.counts).split('\n').join(' | ')}`);
for (let r = 1; r <= ROUNDS && dropsInRow < 2; r++) {
  const g = await genius(best, history);
  if (!g) { history.push({ round: r, prompt: best.prompt, counts: best.counts, kept: false, note: 'The genius broke the rules twice; nothing run.', visits: [] }); dropsInRow++; save(); continue; }
  const before = sentences(best.prompt), after = sentences(g.prompt);
  const vs = await writeVisits(g.prompt, `r${r}`);
  const counts = countVisits(vs);
  const cmp = compare(best.counts, counts);
  const round: Round = { round: r, ...g, added: after.filter((s) => !before.includes(s)), removed: before.filter((s) => !after.includes(s)), counts, ...cmp, visits: vs };
  history.push(round);
  save();
  console.log(`r${r} ${cmp.kept ? 'KEPT' : 'DROPPED'} (better: ${cmp.better.join(', ') || '-'}; worse: ${cmp.worse.join(', ') || '-'}) ${countsText(counts).split('\n').join(' | ')}`);
  if (cmp.kept) { best = round; dropsInRow = 0; } else dropsInRow++;
}
console.log(`done: ${out}; best is round ${best.round}`);
