/**
 * App Tree (docs/app-tree-plan.md; B67): a Beginner's visit written ahead as a trunk with forks, the trial engine
 * beside production. On only when the app's hidden switch sends `x-fuori-engine: tree` (app/v1/turn).
 *
 * One streamed call writes the whole visit: seven trunk turns, each ending on a question with two answers and the
 * character's reply to each. Each trunk turn is used the moment its JSON closes, so the opening waits only for the
 * first turn (about 2.7 s, docs/prompt-trials.md → Genius loop), and later turns are written before they're needed.
 * When the learner says one of the two answers back, the reply and the next trunk turn go out together. Anything
 * else (their own words, a question, help, leaving) goes to one call that rewrites the rest of the visit from there.
 *
 * Each character turn comes back as production's raw reply (a braced line `{language | English}`, its English, the
 * answers, done), so lib/conversation/take-turn.ts says it at the learner's step and saves it as it does every turn.
 * The visit is kept in memory by learner and character (one visit at a time each); a server restart loses it, and the
 * next turn then rewrites the rest from the transcript.
 */
import { anthropic, TURN_MODEL, logUsage, noThinkingFor } from '@/lib/claude';
import type Anthropic from '@anthropic-ai/sdk';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { language, pack, cities } from '@/content';
import { readPromptFile, fill } from '@/lib/prompts/template';
import { loadTemplate, relationshipLine, personLine, type RememberedLearner } from '@/lib/prompts/build-turn-prompt';
import { withDialogueRules, helpNote, heardNote } from '@/lib/dialogue/rules';
import { saidWhich } from '@/lib/dialogue/heard';
import type { CharacterSheet, Gender, Turn } from '@/lib/types';
import { withToday } from '@/lib/today';
import { cityIdFor } from '@/lib/weather';

/** Trunk turns in a visit, the wind-down included: production's Beginner wind-down answers the 7th reply and the close the 8th (lib/dialogue/ending.ts) */
export const TREE_TURNS = 7;

export interface Sentence { text: string; en: string }
export interface TreeAnswer { text: string; en: string; reply: Sentence[] }
export interface TreeTurn { say: Sentence[]; answers: TreeAnswer[] }

// B71's empty trees (2026-12-01: turn 1 whole, every later field an empty string, 2 of 20 visits): a string must hold
// something other than spaces. The API takes a pattern (a minLength of 1 came back as " "); and a trunk turn says at
// least one sentence (minItems above 1 is refused)
const FILLED = '\\S';
const sentence = {
  type: 'object',
  properties: {
    text: { type: 'string', pattern: FILLED, description: 'One sentence in the language, with the phrase most worth catching in *asterisks*' },
    en: { type: 'string', pattern: FILLED, description: 'Its English, with the same phrase in *asterisks*' },
  },
  required: ['text', 'en'],
  additionalProperties: false,
} as const;

const turnSchema = {
  type: 'object',
  properties: {
    say: { type: 'array', items: sentence, description: 'The character\'s turn, sentence by sentence, ending on its question (a goodbye has none)' },
    answers: {
      type: 'array',
      description: 'Two things the learner could say, each with the character\'s reply; none on a goodbye that ends the visit',
      items: {
        type: 'object',
        properties: {
          text: { type: 'string', description: 'What they can say, in the language' },
          en: { type: 'string', description: 'Its English' },
          reply: { type: 'array', items: sentence, description: 'The character\'s reply to this answer, before the trunk goes on' },
        },
        required: ['text', 'en', 'reply'],
        additionalProperties: false,
      },
    },
  },
  required: ['say', 'answers'],
  additionalProperties: false,
} as const;

// The wind-down is its own field after the turns (2026-11-30): asked for in words, a rewritten visit ran on and ended
// on a question; as structure, every visit ends on it.
// Fixed fields (Josh, 2026-11-30: "the fixed-field tree format"; "Just complete"): about one tree in five came back as a
// first turn whose answers had no replies and nothing after it (B71). Structured outputs can't require an array's length,
// so the turns are named fields t1…tn, each with answers a and b, each answer with its reply's first sentence required:
// a tree can't end early. toTurns turns them back into TreeTurns.
// The candidate (2026-12-01b): the reply is one sentence, and `more` stays required but told to stay empty (removing it
// left 8 of 60 trees empty after turn 1; kept and described so, 0 of 24, and filled 0 of 288). 30c and 30a keep theirs
const oneSentence = (a: typeof fixedAnswer) => ({
  ...a,
  properties: {
    ...a.properties,
    reply: { ...a.properties.reply, description: 'The character\'s reply to this answer: one sentence; a short expression before it is fine' },
    more: { ...a.properties.more, description: 'Leave empty: the reply is one sentence' },
  },
});
const fixedAnswer = {
  type: 'object',
  properties: {
    // No pattern on an answer: FILLED here made 24 of 240 answers come back marked ("Hay *flores blancas*."; 0–2 of 672
    // without it), and a no-asterisk pattern is refused ("Grammar compilation timed out"), 2026-12-01. An empty tree is
    // still blocked by the sentences' FILLED and a turn's minItems; a blank answer is caught by treeProblems
    text: { type: 'string', description: 'What they can say, in the language' },
    en: { type: 'string', description: 'Its English' },
    reply: { ...sentence, description: 'The first sentence of the character\'s reply to this answer, before the trunk goes on' },
    more: { type: 'array', items: sentence, description: 'The rest of that reply, if any' },
  },
  required: ['text', 'en', 'reply', 'more'],
  additionalProperties: false,
} as const;

// B76 at its source (Josh, 2026-12-01: "Go - but at source"): a trunk turn is its lead sentences, then its question in
// a field of its own, so the question never shares a sentence item and its English isn't said twice at Beginner levels
// 1 and 3. The question is required and can't be blank, which also keeps a turn from being empty (B71)
// A prompt whose turns may end on an offer (Tree 13, Josh, 2026-12-02: "make format change"): when it's the learner's
// turn to ask, a required field named question won over the prompt and came out as "What do you want to know about…?"
// (Miguel, 4 of 6 turns). For those prompts the field is `ending`: a question, or a statement (2026-12-02q: "hands them the turn" was said aloud, so the words are gone)
const fixedTurnWith = (answer: object, offer = false) => {
  const last = offer ? 'ending' : 'question';
  return {
    type: 'object',
    properties: {
      lead: { type: 'array', items: sentence, description: offer ? 'The character\'s turn before its last sentence, sentence by sentence' : 'The character\'s turn before its question, sentence by sentence' },
      [last]: offer
        ? { ...sentence, description: 'The sentence the turn ends on, alone, in the language, with its English: a question; or, in a turn where the character asks nothing, a statement, with no question in it' }
        : { ...sentence, description: 'The question the turn ends on, alone: one sentence in the language, with its English' },
      answers: { type: 'object', description: 'Two things the learner could say, each with the character\'s reply', properties: { a: answer, b: answer }, required: ['a', 'b'], additionalProperties: false },
    },
    required: ['lead', last, 'answers'],
    additionalProperties: false,
  };
};

const schemas = new Map<string, object>();
/** The tree's schema for `n` trunk turns before the wind-down (the opening's, or a rewrite's `left`); `oneSentenceReply`
 *  for the current prompt (2026-12-01b); `offer` for a prompt whose turns may end on an offer (endsOnOffer) */
export function treeSchema(n: number, oneSentenceReply = false, offer = false): object {
  const key = `${n}:${oneSentenceReply}:${offer}`;
  if (!schemas.has(key)) {
    const keys = Array.from({ length: n }, (_, i) => `t${i + 1}`);
    schemas.set(key, {
      type: 'object',
      properties: {
        hard: { type: 'boolean', description: 'True when their last line asked for help, said they did not understand, or said it is hard' },
        // One definition the fields refer to: six copies inline made a grammar the API refuses as too large
        turns: { type: 'object', description: `The visit's ${n} turns before the wind-down, in order`, properties: Object.fromEntries(keys.map((k) => [k, { $ref: '#/$defs/turn' }])), required: keys, additionalProperties: false },
        windDown: { ...turnSchema, description: 'The last turn: winds down and invites them back; its two answers are goodbyes and the reply to each is a short, warm goodbye that ends the visit. When they are leaving now, a short goodbye with no answers' },
      },
      required: ['hard', 'turns', 'windDown'],
      additionalProperties: false,
      $defs: { turn: fixedTurnWith(oneSentenceReply ? oneSentence(fixedAnswer) : fixedAnswer, offer) },
    });
  }
  return schemas.get(key)!;
}

type FixedAnswer = { text: string; en: string; reply?: Sentence; more?: Sentence[] };
/** A turn as written (fixed answers a and b, or the wind-down's list) as a TreeTurn */
export function toTurn(raw: { say?: Sentence[]; lead?: Sentence[]; question?: Sentence; ending?: Sentence; answers: TreeAnswer[] | { a?: FixedAnswer; b?: FixedAnswer } }): TreeTurn {
  // A turn written as lead and question (tests/experiments/length-level.mts, B76) is said as one list, the question last
  const last = raw.question ?? raw.ending;
  const say = raw.say ?? [...(raw.lead ?? []), ...(last ? [last] : [])];
  if (Array.isArray(raw.answers)) return { say, answers: raw.answers };
  return { say, answers: [raw.answers.a, raw.answers.b].filter((x): x is FixedAnswer => !!x).map((x) => ({ text: x.text, en: x.en, reply: [...(x.reply ? [x.reply] : []), ...(x.more ?? [])] })) };
}
/** The turns field as written (t1…tn, or a list) as TreeTurns in order */
export function toTurns(turns: unknown): TreeTurn[] {
  if (Array.isArray(turns)) return turns.map(toTurn);
  const byKey = (turns ?? {}) as Record<string, Parameters<typeof toTurn>[0]>;
  return Object.keys(byKey).sort((x, y) => Number(x.slice(1)) - Number(y.slice(1))).map((k) => toTurn(byKey[k]));
}

/** Where the turns open in a streamed snapshot: `"turns": [` (a list) or `"turns": {` (fixed fields t1…tn); -1 before */
function turnsOpen(snapshot: string): number {
  const m = /"turns"\s*:\s*([[{])/.exec(snapshot);
  return m ? m.index + m[0].length - 1 : -1;
}

/**
 * The trunk turns whose JSON has closed in a streamed snapshot of `{"hard":…,"turns":[{…},{…`: a scan for each object
 * that closes at the depth of the turns array, outside strings. Partial objects are left for the next snapshot.
 */
export function closedTurns(snapshot: string): TreeTurn[] {
  const open = turnsOpen(snapshot);
  if (open < 0) return [];
  const out: TreeTurn[] = [];
  let depth = 0, inString = false, escaped = false, start = -1;
  for (let i = open + 1; i < snapshot.length; i++) {
    const ch = snapshot[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{' || ch === '[') {
      if (depth === 0 && ch === '{') start = i;
      depth++;
    } else if (ch === '}' || ch === ']') {
      if (depth === 0) break; // the turns array closed
      depth--;
      if (depth === 0 && ch === '}' && start >= 0) {
        try { out.push(toTurn(JSON.parse(snapshot.slice(start, i + 1)))); } catch { /* not a whole turn yet */ }
        start = -1;
      }
    }
  }
  return out;
}

/**
 * The sentences of trunk turn `index` (counting from the start of the turns array) whose JSON has closed, while that
 * turn is still being written: the early voice starts on the first one, as production's does (2026-11-30, Josh:
 * "Streaming fix is needed"; the opening had waited for its whole first turn, about 4-7 s)
 */
export function sayWritten(snapshot: string, index: number): Sentence[] {
  const open = turnsOpen(snapshot);
  if (open < 0) return [];
  let depth = 0, inString = false, escaped = false, turn = -1, sayAt = -1, sayDepth = -1, start = -1, questionAt = -1, qStart = -1;
  const out: Sentence[] = [];
  for (let i = open + 1; i < snapshot.length; i++) {
    const ch = snapshot[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      if (turn === index && depth === 1 && sayAt < 0 && (snapshot.startsWith('"say"', i) || snapshot.startsWith('"lead"', i))) sayAt = i;
      // The question field (B76): one sentence object after the lead
      if (turn === index && depth === 1 && (snapshot.startsWith('"question"', i) || snapshot.startsWith('"ending"', i))) questionAt = i;
    } else if (ch === '{' || ch === '[') {
      if (depth === 0 && ch === '{') turn++;
      if (turn === index && questionAt >= 0 && qStart < 0 && depth === 1 && ch === '{') qStart = i;
      else if (turn === index && sayAt >= 0 && sayDepth < 0 && ch === '[') sayDepth = depth + 1;
      else if (turn === index && sayDepth >= 0 && depth === sayDepth && ch === '{') start = i;
      depth++;
    } else if (ch === '}' || ch === ']') {
      if (depth === 0) break;
      depth--;
      if (turn === index && sayDepth >= 0 && depth === sayDepth && ch === '}' && start >= 0) {
        try { out.push(JSON.parse(snapshot.slice(start, i + 1)) as Sentence); } catch { /* not whole yet */ }
        start = -1;
      }
      if (turn === index && qStart >= 0 && depth === 1 && ch === '}') {
        try { out.push(JSON.parse(snapshot.slice(qStart, i + 1)) as Sentence); } catch { /* not whole yet */ }
        return out; // the lead and its question are complete
      }
      // A turn written as one say list is complete when the list closes; one with a lead goes on to its question
      if (turn === index && sayDepth >= 0 && depth === sayDepth - 1 && ch === ']' && questionAt < 0 && !snapshot.startsWith('"lead"', sayAt)) return out;
      if (depth === 0 && turn >= index) return out;
    }
  }
  return out;
}

/** Sentences as production's braced line, `{text | en}` each, so the step's setting can say them (lib/dialogue/pieces.ts) */
export const braced = (ss: Sentence[]) => ss.filter((s) => s.text.trim()).map((s) => `{${s.text.trim()} | ${s.en.trim()}}`).join(' ');

interface Visit {
  /** Trunk turns in the order served: turns[k] is the character's turn k (k = character turns before it) */
  turns: TreeTurn[];
  /** Resolves when the call writing turns from `from` has written turn k, or has ended (then undefined) */
  wait: (k: number) => Promise<TreeTurn | undefined>;
  hard?: boolean;
  /** The call's whole tree came back short (B71): fewer turns than asked for, or an answer with no reply. The visit is
   *  then rewritten from the next turn instead of served from the tree */
  short?: boolean;
}
const visits = new Map<string, Visit>();
/** Visits kept at once: the oldest go first (a Map keeps insertion order). Not dropped at the close: replies are written
 *  ahead for both goodbye answers, and the second would otherwise find no tree and pay for a rewrite */
const MAX_VISITS = 500;
function keep(key: string, visit: Visit) {
  visits.delete(key);
  visits.set(key, visit);
  while (visits.size > MAX_VISITS) visits.delete(visits.keys().next().value!);
}
const keyOf = (learnerId: string | null, characterId: string) => `${learnerId ?? 'local'}:${characterId}`;

/** Drop every kept visit (tests) */
export function clearTreeVisits(): void { visits.clear(); }

/** The App Tree prompt file for a name from the app's prompt picker (x-fuori-engine: tree:<name>): app-tree-<name>.md, or
 *  app-tree.md (the current one) for no name. Undefined for a name with no file, so the route can refuse it (Josh,
 *  2026-11-30: "replace 30a in production (as long as 30a is saved) with 30b (behind the prompt picker)") */
export function treePromptFile(name?: string): string | undefined {
  if (!name) return 'app-tree.md';
  if (!/^[a-z0-9-]+$/.test(name)) return undefined;
  const file = `app-tree-${name}.md`;
  return existsSync(join(process.cwd(), 'content', pack.id, 'prompts', file)) ? file : undefined;
}

/** The prompt file an ordinary Intermediate or Advanced visit plays when the picker is on a tree prompt: intermediate-<name>.md
 *  (Josh, 2026-12-03: "an intermediate level that works and sounds like 13"), the production prompt with that tree's way of
 *  talking, one call per turn, no tree. Undefined when the picked prompt has none, so those visits still stop with the
 *  App Tree error rather than playing production unannounced */
/** The prompt file for the open Beginner dialogue (x-fuori-engine: open, or open:<level>): open.md. Undefined when the country has none */
export function openPromptFile(): string | undefined {
  return existsSync(join(process.cwd(), 'content', pack.id, 'prompts', 'open.md')) ? 'open.md' : undefined;
}

/** The highest level open-levels.md defines */
export const OPEN_LEVELS = 4;

/** The level of an `open` or `open:<level>` header: 0 for none; undefined when it isn't a level open-levels.md has */
export function openLevelFrom(header: string): number | undefined {
  const named = header.slice('open'.length).replace(/^:/, '');
  if (named === '') return 0;
  const n = Number(named);
  return Number.isInteger(n) && n >= 0 && n <= OPEN_LEVELS ? n : undefined;
}

/** The open Beginner dialogue's `{level}` (what the learner follows and what is new to them) and `{scaffolding}` (how the character
 *  helps) for a level: the blocks "Level <n>: learner" and "Level <n>: scaffolding" of open-levels.md */
export function openLevelText(level = 0): { level: string; scaffolding: string } {
  const f = readPromptFile('open-levels.md');
  const say = (text: string) => fill(text, { language: language.name });
  return { level: say(f.block(`Level ${level}: learner`)), scaffolding: say(f.block(`Level ${level}: scaffolding`)) };
}

/** What plays when the app sends no x-fuori-engine (Josh, 2026-12-10); the header `production` plays production */
export const DEFAULT_ENGINE = 'tree:13';

export function upperPromptFile(treeFile?: string): string | undefined {
  const name = /^app-tree-([a-z0-9-]+)\.md$/.exec(treeFile ?? '')?.[1];
  if (!name) return undefined;
  const file = `intermediate-${name}.md`;
  return existsSync(join(process.cwd(), 'content', pack.id, 'prompts', file)) ? file : undefined;
}

/** Prompts played with the header's traits: 30a was (30b dropped them, B72), so the picker plays it as it was */
const WITH_TRAITS = new Set(['app-tree-30a.md']);
export const playsTraits = (file: string) => WITH_TRAITS.has(file);

function systemPrompt(file = 'app-tree.md'): string {
  const f = readPromptFile(file);
  return withDialogueRules(fill(f.block('System'), { country: language.card.country, language: language.name }));
}

/** Prompts whose turns may end on an offer instead of a question, when it's the learner's turn to ask */
const OFFERS = new Set(['app-tree-13.md']);
export const endsOnOffer = (file: string) => OFFERS.has(file);
/** The schema a prompt file's visit is written to, for `n` trunk turns before the wind-down */
export const schemaFor = (file: string, n: number) => treeSchema(n, writesOneSentenceReply(file), endsOnOffer(file));

/** Whether a prompt file writes the one-sentence reply (its System has the level's {after}): the candidate, not 30c or 30a */
export const writesOneSentenceReply = (file: string) => readPromptFile(file).block('System').includes('{after}');

// Josh's length table (2026-12-01): sentences heard after an answer, the reply and the question included: Beginner
// levels 1–2: 3; 3–4: 4; 5–6: 5. A one-sentence reply, then the rest, then the question
const COUNT = ['', 'one short sentence', 'two short sentences', 'three short sentences', 'four short sentences'];
const block = (file: string, name: string) => { try { return readPromptFile(file).block(name); } catch { return ''; } };

/** The system prompt for one visit: the file's, with the level's lengths, and the place's line where it has one (a
 *  church for clergy and sacristans, `parish` in the city file; an Italian bar). Files without them are unchanged */
export function systemFor(file: string, step: number, character: CharacterSheet): string {
  const f = readPromptFile(file);
  const rest = step <= 2 ? 1 : step <= 4 ? 2 : 3;
  const system = fill(f.block('System'), { country: language.card.country, language: language.name, after: COUNT[rest], first: COUNT[rest + 1] });
  const kind = cities.flatMap((c) => c.places).find((p) => p.id === character.placeId)?.kind ?? '';
  const place = character.parish ? block(file, 'Place: church') : kind === 'bar' ? block(file, 'Place: bar') : '';
  return withDialogueRules([system, place].filter(Boolean).join('\n\n'));
}

export function appTreeVersion(step: number, file = 'app-tree.md'): string {
  return `app-tree-${readPromptFile(file).version}/s${step}`;
}

/** The first message: who the character is, what they know of the learner (production's lines), the level. No traits
 *  (B72, 2026-11-30: "hums while she talks" was voiced as "mmm" all visit; production never sends them either) */
/** The setting with its city named after the place and neighbourhood ("La Sapienza (university), San Lorenzo, Roma"; Josh,
 *  2026-12-02: "I'd bulk change all headers this way"): the header had only the place, so "Terminal ADO (bus terminal),
 *  Centro" was a terminal in no city, and the role was the only thing in it to talk about */
export const inCity = (setting: string, city: string) => (!city || setting.includes(city) ? setting : setting ? setting.replace(/^(.*?)(?=[.!?](\s|$)|$)/, `$1, ${city}`) : city);

function opening(character: CharacterSheet, memory: RememberedLearner | undefined, addressedAs: Gender | undefined, step: number, now: Date, traits = false): string {
  // The day and the city's weather, as production's header has them (lib/today.ts; Josh, 2026-12-02: "ok")
  // Traits only for experiments that ask for them (the creator loop's sketch); the engine never sends them (B72)
  const header = `${character.name}, ${character.age}, ${character.role}. ${withToday(inCity(character.appearance?.setting ?? '', character.city), now, cityIdFor(character), character.id, true)}${traits && character.personality.traits.length ? ` ${character.personality.traits.join(', ')}.` : ''}`;
  return [header, relationshipLine(loadTemplate(), memory, now), personLine(addressedAs), `Level ${step}.`].filter(Boolean).join('\n\n');
}

/** The visit so far as the model reads it when rewriting the rest. When answers were offered and what was heard is
 *  neither, the two answers and the note production's turn gets (dialogue.md → Heard: other) follow their line: the
 *  rewrite saw only the garbled words and answered them ("Ah, I think you said it has meat and rice", B79) */
export function soFar(transcript: Turn[], learnerSaid: string, offered: string[] = []): string {
  const lines = transcript.map((t) => (t.who === 'npc' ? `You: ${t.translation ? `${t.transcript} (${t.translation})` : t.transcript}` : `They: ${t.transcript}`));
  const answers = offered.length ? `\n(The answers you offered: ${offered.map((a) => `"${a}"`).join(' / ')})` : '';
  return `${lines.join('\n')}${answers}\nThey: ${learnerSaid}${offered.length && learnerSaid ? `\n${heardNote('other')}` : ''}`;
}

/** Start one streamed call; each trunk turn is put at `base + i` in the visit's turns as its JSON closes */
/** What's wrong with a whole tree the model returned (B71: a visit of one turn whose answers had no replies, in trial
 *  runs): fewer trunk turns than `expect`, an answer with no reply, a turn with no answers. Empty when it's whole */
/** A trunk turn ends on its question. One that doesn't is broken: 2026-12-01, a tree with the blank-text pattern came
 *  back with turns 3–6 written as "x" (1 of 100 visits), which got past "can't be blank" */
const endsOnQuestion = (t: TreeTurn) => /\?["'»”’)*]*$/.test(t.say[t.say.length - 1]?.text.trim() ?? '');
/** Where an offer may end the turn there's no question mark to look for: the last sentence is more than the "x" filler */
const endsWhole = (t: TreeTurn, offer: boolean) => (offer ? (t.say[t.say.length - 1]?.text.trim().length ?? 0) > 3 : endsOnQuestion(t));

export function treeProblems(whole: { turns: TreeTurn[]; windDown?: TreeTurn }, expect: number, offer = false): string[] {
  const out: string[] = [];
  // A rewrite for a learner who's leaving writes no turns, only a goodbye with no answers: that's whole
  if (!whole.turns.length && whole.windDown && !whole.windDown.answers.length) return out;
  if (whole.turns.length < expect) out.push(`${whole.turns.length} of ${expect} turns`);
  whole.turns.forEach((t, i) => {
    if (!t.say.some((x) => x.text.trim())) out.push(`turn ${i + 1} says nothing`);
    else if (!endsWhole(t, offer)) out.push(`turn ${i + 1} doesn't end on its question`);
    if (!t.answers.length) out.push(`turn ${i + 1} has no answers`);
    t.answers.forEach((a, k) => { if (!a.reply.some((x) => x.text.trim())) out.push(`turn ${i + 1}, answer ${k + 1} has no reply`); });
  });
  if (!whole.windDown?.say.length) out.push('no wind-down');
  return out;
}

/** The written first turn as the model reads it when completing a tree that broke after it: what was said, the two
 *  answers offered and the reply written to each */
export function firstTurnAsWritten(t: TreeTurn): string {
  const said = (ss: Sentence[]) => ss.map((x) => `${x.text} (${x.en})`).join(' ');
  return [`You: ${said(t.say)}`, ...t.answers.map((a, i) => `${'AB'[i]}) They: ${a.text} (${a.en}) — You: ${said(a.reply)}`)].join('\n');
}

/** Whether a prompt file can complete a broken tree (its Complete block); 30a, kept as it was, can't */
const canComplete = (file: string) => { try { return !!readPromptFile(file).block('Complete'); } catch { return false; } };

function write(visit: Visit, base: number, user: string, setHard: boolean, onSay?: (ss: Sentence[]) => void, expect = 0, file = 'app-tree.md', first?: string, system = systemPrompt(file)): Promise<void> {
  const waiting = new Map<number, ((t: TreeTurn | undefined) => void)[]>();
  let ended = false;
  // A turn that closes saying nothing, or not ending on its question (B71), isn't served; neither is anything after it
  let broken = false;
  let completing = false;
  const settle = () => {
    for (const [k, fns] of waiting) if (visit.turns[k] || ended) { fns.forEach((f) => f(visit.turns[k])); waiting.delete(k); }
  };
  visit.wait = (k) => (visit.turns[k] || ended ? Promise.resolve(visit.turns[k]) : new Promise((resolve) => waiting.set(k, [...(waiting.get(k) ?? []), resolve])));
  const stream = anthropic.messages.stream({
    model: TURN_MODEL,
    max_tokens: 8000,
    temperature: 1.0,
    ...noThinkingFor(TURN_MODEL),
    system,
    messages: [{ role: 'user', content: user }],
    output_config: { format: { type: 'json_schema', schema: schemaFor(file, expect) } },
  } as Parameters<typeof anthropic.messages.stream>[0], { timeout: 120_000 });
  let seen = 0, said = 0;
  stream.on('text', (_d, snapshot) => {
    // The awaited turn (the first this call writes), sentence by sentence, until it's whole
    if (onSay && !visit.turns[base]) { const ss = sayWritten(snapshot, 0); if (ss.length > said) { said = ss.length; onSay(ss); } }
    const closed = closedTurns(snapshot);
    for (; !broken && seen < closed.length; seen++) {
      if (!closed[seen].say.some((x) => x.text.trim()) || !endsWhole(closed[seen], endsOnOffer(file))) { broken = true; break; }
      visit.turns[base + seen] = closed[seen];
    }
    if (setHard && visit.hard === undefined) { const m = snapshot.match(/"hard"\s*:\s*(true|false)/); if (m) visit.hard = m[1] === 'true'; }
    settle();
  });
  return stream.finalMessage().then((res) => {
    logUsage('app-tree', res);
    const raw = JSON.parse(res.content.filter((b) => b.type === 'text').map((b) => (b as { text: string }).text).join('')) as { turns: unknown; windDown?: TreeTurn };
    const whole = { turns: toTurns(raw.turns), windDown: raw.windDown };
    const problems = treeProblems(whole, expect, endsOnOffer(file));
    if (!broken) {
      whole.turns.forEach((t, i) => { visit.turns[base + i] ??= t; });
      if (whole.windDown) visit.turns[base + whole.turns.length] = whole.windDown;
    }
    if (!problems.length) return;
    // B71: logged, not hidden. An opening whose first turn is whole is completed now, while that turn is still being
    // said, so the learner doesn't wait for a rewrite when they answer (Josh, 2026-12-01: "belt and suspenders").
    // Otherwise a short tree isn't served past what's already gone out, and the next turn rewrites the rest
    console.log(JSON.stringify({ level: 'warn', event: 'app-tree-short', base, problems }));
    const t0 = visit.turns[0];
    if (base === 0 && first && t0 && t0.answers.length && t0.answers.every((a) => a.reply.some((x) => x.text.trim())) && canComplete(file)) {
      completing = true;
      visit.turns.length = 1;
      const left = TREE_TURNS - 2;
      const done = write(visit, 1, `${first}\n\nYour first turn, as written:\n${firstTurnAsWritten(t0)}\n\n${fill(readPromptFile(file).block('Complete'), { left: String(left) })}`, false, undefined, left, file, undefined, system);
      done.catch(() => { visit.short = true; });
      return;
    }
    visit.short = true;
  }).finally(() => {
    // Waiting for a turn the completion is writing: wait on it instead (write gave visit.wait to the completion)
    if (completing) { for (const [k, fns] of waiting) fns.forEach((f) => visit.wait(k).then(f)); waiting.clear(); return; }
    ended = true; settle();
  });
}

/** A whole visit's tree in one call, as the engine writes an opening (same system unless one is given, first message and schema), for
 * experiments that read what a header or a prompt produces without playing it (tests/experiments/genius-headers.mts) */
export async function writeWholeTree(character: CharacterSheet, step: number, memory?: RememberedLearner, now = new Date(), system = systemFor('app-tree.md', step, character), traits = false, turns = TREE_TURNS - 1, schema = treeSchema(turns, writesOneSentenceReply('app-tree.md'))): Promise<{ header: string; turns: TreeTurn[]; windDown: TreeTurn }> {
  const user = opening(character, memory, undefined, step, now, traits);
  const res = await anthropic.messages.create({
    model: TURN_MODEL,
    max_tokens: 8000,
    temperature: 1.0,
    ...noThinkingFor(TURN_MODEL),
    // Cached: an experiment writes many visits on one system (the creator loop's ten a round)
    system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: user }],
    output_config: { format: { type: 'json_schema', schema } },
  } as Parameters<typeof anthropic.messages.create>[0], { timeout: 300_000 }) as Anthropic.Message;
  logUsage('app-tree-experiment', res);
  const raw = JSON.parse(res.content.filter((b) => b.type === 'text').map((b) => (b as { text: string }).text).join('')) as { turns: unknown; windDown: TreeTurn };
  return { header: user.split('\n\n')[0], turns: toTurns(raw.turns), windDown: raw.windDown };
}

export interface TreeReply { line: string; en: string; answers: { text: string; en: string }[]; done: boolean; hard?: boolean; chips: { text: string; word: string; en: string }[];
  /** For the turn's log line only (docs/benchmarks.md → Reading the logs): how the reply came about, and how many answers the last turn offered */
  how?: 'opening' | 'said-back' | 'rewrite:visit-lost' | 'rewrite:no-match' | 'rewrite:short' | 'rewrite:empty-reply'; offered?: number }

/** Word chips for a tree's turn (Josh, 2026-12-07: "I'd start with all starred phases. Let's just experiment"): the phrase each
 *  sentence stars, whole, with the words starred in its English. No dictionary form, so the chip prints the phrase as
 *  said. A phrase that is its own English (a name, "pizza") makes no chip */
export function starredChips(ss: Sentence[]): { text: string; word: string; en: string }[] {
  const star = (s: string) => /\*([^*]+)\*/.exec(s)?.[1].trim() ?? '';
  return ss
    .map((s) => ({ text: star(s.text), en: star(s.en) }))
    .filter((c) => c.text && c.en && c.text.toLowerCase() !== c.en.toLowerCase())
    .map((c) => ({ text: c.text, word: c.text, en: c.en }));
}

const reply = (ss: Sentence[], next: TreeTurn | undefined, hard?: boolean): TreeReply => {
  const all = [...ss, ...(next?.say ?? [])];
  return { line: braced(all), en: all.map((s) => s.en.replace(/\*/g, '').trim()).join(' '), answers: (next?.answers ?? []).map((a) => ({ text: a.text, en: a.en })), done: !next || !next.answers.length, ...(hard ? { hard } : {}), chips: starredChips(all) };
};

/**
 * The character's next turn from the tree: the opening when the transcript is empty, the reply to an answer said back,
 * or a rewrite of the rest when they said something else. Errors from the call are thrown, as runTurn's are.
 */
export async function treeTurn(p: {
  learnerId: string | null;
  character: CharacterSheet;
  transcript: Turn[];
  learnerSaid?: string;
  memory?: RememberedLearner;
  addressedAs?: Gender;
  /** The learner's Beginner step, 1 to 6 */
  step: number;
  now?: Date;
  /** The opening's (or a rewrite's) first sentences as they're written, for the early voice */
  onSay?: (line: string) => void;
  /** The prompt file (treePromptFile); the current app-tree.md when not given */
  file?: string;
}): Promise<TreeReply> {
  const file = p.file ?? 'app-tree.md';
  const key = keyOf(p.learnerId, p.character.id);
  const now = p.now ?? new Date();
  const first = opening(p.character, p.memory, p.addressedAs, p.step, now, playsTraits(file));
  if (!p.transcript.length) {
    const visit: Visit = { turns: [], wait: async () => undefined };
    keep(key, visit);
    const system = systemFor(file, p.step, p.character);
    const writing = write(visit, 0, first, false, p.onSay && ((ss) => p.onSay!(braced(ss))), TREE_TURNS - 1, file, first, system);
    writing.catch(() => undefined);
    const t0 = await visit.wait(0);
    if (!t0) { await writing; throw new Error('The tree ended before its first turn'); }
    return { ...reply([], t0), how: 'opening', offered: 0 };
  }
  const k = p.transcript.filter((t) => t.who === 'npc').length; // the character's turn being written now
  const said = p.learnerSaid ?? '';
  const visit = visits.get(key);
  const offered = visit?.turns[k - 1]?.answers ?? [];
  const picked = said ? saidWhich(said, offered.map((a) => a.text)) : -1;
  // Said back (or plainly nearer one answer than the other, B79), and the tree is whole with a reply to that answer (B71); otherwise it's rewritten from here, below
  if (visit && picked >= 0 && !visit.short && offered[picked].reply.some((x) => x.text.trim())) {
    const answer = offered[picked];
    // The tree's own end is its wind-down (a field of its own): the reply to one of its answers is the close
    const next = await visit.wait(k);
    return { ...reply(answer.reply, next), how: 'said-back', offered: offered.length };
  }
  // Off the tree (or the tree was lost): rewrite the rest of the visit from here
  const left = Math.max(0, TREE_TURNS - 1 - k); // turns before the wind-down
  const help = p.transcript.some((t) => t.who === 'npc' && t.hard) ? `\n\n${helpNote()}` : '';
  const cont = fill(readPromptFile(file).block('Continue'), { said, left: String(left), language: language.name });
  const next: Visit = { turns: visit?.turns.slice(0, k) ?? [], wait: async () => undefined };
  keep(key, next);
  const writing = write(next, k, `${first}\n\nThe visit so far:\n${soFar(p.transcript, said, offered.map((a) => a.text))}\n\n${cont}${help}`, true, p.onSay && ((ss) => p.onSay!(braced(ss))), left, file, undefined, systemFor(file, p.step, p.character));
  writing.catch(() => undefined);
  const t = await next.wait(k);
  if (!t) { await writing; throw new Error('The rewrite ended before its first turn'); }
  // Why the rewrite, for the log: the learner's words matched no offered answer, the visit was gone from memory (a restart, another instance), it was a short one, or the matched answer had no reply
  const why = !visit ? 'visit-lost' : picked < 0 ? 'no-match' : visit.short ? 'short' : 'empty-reply';
  return { ...reply([], t, next.hard), done: !t.answers.length, how: `rewrite:${why}` as const, offered: offered.length };
}
