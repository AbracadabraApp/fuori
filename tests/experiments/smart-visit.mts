// A reusable visit test with a learner played by Claude (2026-12-30, Josh: "i think a reusable smart test would help"). The fixed-line test
// (levels-live.mts) asks seven interview questions: its learner never wants anything, never answers the character and never says it is lost,
// so a level line such as "give the English when a new word would lose them" can't show. Here the learner has a level, a temperament and a
// reason to be at the place, answers what it is asked, tries a phrase it was given, and says so when it doesn't follow. Two lines are fixed
// in every visit so runs can be compared: "I'm sorry, I don't understand {language} very well." and "How do I say that in {language}?".
//
// The character is Live in text on a minted token, as in levels-live.mts (the same setup the phone gets; her words come through the output
// transcription). A variant file can swap the level lines or add a line about the place without touching the prompt files.
//
//   COUNTRY=es-mx npx tsx --env-file-if-exists=.env.local tests/experiments/smart-visit.mts [options]
//     --levels=0,1,2            the visit's level (open-levels.md); default 0,1,2,3,4
//     --chars=id,id             character ids; default the six of levels-live.mts
//     --visits=1                visits per character and level
//     --temperament=plain       plain | hesitant | chatty
//     --errand=own              own: the learner comes with a reason of their own (PURPOSES) | none: no errand, so the place has to carry the visit
//     --learner-level=same      the learner's own level, 0 to 4; default the visit's level
//     --probes=3,5              the learner lines (counted from 1) that are the two fixed lines; "off" for none
//     --variant=file.json       { "name": "...", "levels": { "1": { "level": "...", "scaffolding": "..." } }, "place": { "<character id>": "..." },
//                                 "placeBefore": "text the place line goes in front of (default: after the level lines)", "placeLead" / "placeTail": "said
//                                 before / after every place line", "swap": [["text in the prompt", "what replaces it"]] }   ({language} is filled in; a level can have its own
//                                 "swap" too; examples in variants/)
//     --show-prompt             print each character's prompt at the first level, as this run would send it, and stop (no paid calls)
//     --dry                     no paid calls: a canned character, learner and judges, to check the plumbing; writes to the temp folder
//   -> results/smart-visit-<time>.json and .md (the table, then every visit with the learner's notes)
//
// Paid without --dry: Gemini Live for her turns, Claude for the learner (TURN_MODEL, one call a learner line) and two judges a visit.
// 2026-12-30, after the first paid run (Josh: "is there more to fix? these are beginner levels"): the when-lost label gained "mixed"; the
// when-asked label no longer wants the meaning said again (the learner has just said it); the learner may only try {language} it was given
// with its meaning; "has what they came for" is the line it happened at, not a yes that every visit got; and three things a Beginner level
// has to get right are counted: how much {language} she uses in the two replies after the learner says they're lost, how long her phrases
// are and how many are ones the visitor could say, and whether her {language} words are ones a newcomer knows (the app's own level judge,
// level.md, on her phrases).
// All five levels are Beginner levels (Josh, 2026-12-30: "level 3 should not be 'mostly in spanish' not even sure 4 should be more than 50/50
// echo"), so the played learner at Level 4 is still a beginner, and variants/ramp-echo.json tries a ramp that tops out at an even echo.
// For comparing prompts. It does not say whether a real person learns, and the played learner can follow more than its level allows:
// read its "followed" notes against the transcript before trusting a number.
import fs from 'node:fs';
import os from 'node:os';
import { visits, language } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { liveSetup, LIVE_FIRST_TURN } from '@/lib/live-session';
import { liveSystemPrompt } from '@/lib/live-prompt';
import { openLevelText } from '@/lib/app-tree';
import { readPromptFile } from '@/lib/prompts/template';
import { buildLevelPrompt, levelPromptVersion } from '@/lib/level';
import { anthropic, CLAUDE_MODEL, TURN_MODEL, logUsage, noThinkingFor, replyText } from '@/lib/claude';

const L = language.name;
const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const DRY = process.argv.includes('--dry');
const LEVELS = (arg('levels') ?? '0,1,2,3,4').split(',').map(Number);
const IDS = (arg('chars') ?? 'nacho-taquero,itzel-guia-na-bolom,efren-monte-alban,mari-tendera,marisol-ceramista,ramon-mirador').split(',');
const VISITS = Number(arg('visits') ?? 1);
const TEMPERAMENT = arg('temperament') ?? 'plain';
const ERRAND = arg('errand') ?? 'own';
if (ERRAND !== 'own' && ERRAND !== 'none') throw new Error('errand: own, none');
const LEARNER_LEVEL = arg('learner-level') ?? 'same';
const PROBES = arg('probes') === 'off' ? [] : (arg('probes') ?? '3,5').split(',').map(Number);
const LEARNER_LINES = 7;
const TURNS = LEARNER_LINES + 1;

type Variant = { name?: string; levels?: Record<string, { level?: string; scaffolding?: string; swap?: [string, string][] }>; place?: Record<string, string>; placeBefore?: string; placeLead?: string; placeTail?: string; swap?: [string, string][] };
const variant: Variant = arg('variant') ? JSON.parse(fs.readFileSync(arg('variant')!, 'utf8')) : {};

// The two fixed lines, in the order of PROBES
const PROBE_LINES = [`I'm sorry, I don't understand ${L} very well.`, `How do I say that in ${L}?`];

// What the played learner can follow and say at each level. Its own description, apart from the character's level lines, so a change to
// open-levels.md is tested against the same listener.
const LEARNER_LEVELS = [
  `You speak only English. You don't know any ${L}: a ${L} word is just a sound to you unless they tell you what it means.`,
  `You speak English. In ${L} you can say hello, please, thank you and your name, and nothing else. You take in a ${L} phrase only when they say what it means.`,
  `You speak English. You recognize familiar ${L} words and basic phrases when they are said slowly, and you can ask or answer a simple thing in a word or a short phrase. A whole ${L} sentence loses you.`,
  `You speak English. You can follow one short, simple ${L} sentence at a time, and you can get through a simple exchange (ordering, buying, asking the way) in short ${L} phrases, with mistakes. Longer or faster ${L} loses you.`,
  `You speak English. You follow short, simple ${L} sentences said slowly, and you can answer in a short ${L} sentence, with mistakes. Anything longer or faster, or several new words at once, loses you.`,
];
const TEMPERAMENTS: Record<string, string> = {
  plain: 'You are friendly and direct.',
  hesitant: 'You are nervous: you hesitate, and you would rather ask than guess.',
  chatty: 'You are curious and chatty: you ask about them and the neighbourhood.',
};
if (!TEMPERAMENTS[TEMPERAMENT]) throw new Error(`temperament: ${Object.keys(TEMPERAMENTS).join(', ')}`);

// Why the learner came, for the six default characters; anyone else gets the general reason. Test fixtures, not content.
const PURPOSES: Record<string, string> = {
  'nacho-taquero': 'You are hungry and want to order something to eat and find out what it costs.',
  'itzel-guia-na-bolom': 'You want a plant for your room and need to find out which one would suit it.',
  'efren-monte-alban': 'You want to find out when the site closes and where the ball court is.',
  'mari-tendera': 'You want to buy bread and something hot to drink.',
  'marisol-ceramista': 'You want to buy a mug and find out what it costs.',
  'ramon-mirador': 'You are new in the neighbourhood: you want to introduce yourself and ask the way to the main square.',
};
const GENERAL_PURPOSE = 'You have no errand: you want to find out what this place is and who they are.';

const all = visits.map((v) => ({ v, person: characterForVisit(v.city.id, v.place.id) })).filter((x) => x.person);
const picked = IDS.map((id) => all.find((x) => x.person!.id === id) ?? (() => { throw new Error(`no visit for ${id}`); })());
type Picked = (typeof picked)[number];
type Person = NonNullable<Picked['person']>;
type Turn = { who: 'npc' | 'learner'; text: string; probe?: number; notes?: { followed: string; tried: string; done: boolean } };

/** The character's system prompt for this visit: the app's own, with the variant's level lines swapped in and its place line added */
function systemFor(person: Person, level: number): string {
  let system = liveSystemPrompt(person, level);
  const base = openLevelText(level);
  const v = variant.levels?.[String(level)];
  const swap = (from: string, to?: string) => {
    if (to === undefined) return;
    if (!system.includes(from)) throw new Error(`variant: the level ${level} line to replace is not in the prompt`);
    system = system.replace(from, () => to.replaceAll('{language}', L));
  };
  swap(base.level, v?.level);
  swap(base.scaffolding, v?.scaffolding);
  const place = variant.place?.[person.id];
  if (place) {
    const line = [variant.placeLead, place, variant.placeTail].filter(Boolean).join(' ').replaceAll('{language}', L);
    if (variant.placeBefore) {
      // Its own line, in front of the prompt line that starts with this text (e.g. the turn-length line, to put it second)
      const before = variant.placeBefore.replaceAll('{language}', L);
      if (!system.includes(before)) throw new Error(`variant: no "${variant.placeBefore}" to put the place line before`);
      system = system.replace(before, () => `${line}\n${before}`);
    } else {
      const after = v?.scaffolding?.replaceAll('{language}', L) ?? base.scaffolding;
      if (!system.includes(after)) throw new Error('variant: no scaffolding line to put the place line after');
      system = system.replace(after, () => `${after}\n${line}`);
    }
  }
  for (const [find, to] of [...(variant.swap ?? []), ...(v?.swap ?? [])]) {
    const from = find.replaceAll('{language}', L);
    if (!system.includes(from)) throw new Error(`variant: "${find}" is not in the prompt`);
    system = system.replace(from, () => to.replaceAll('{language}', L));
  }
  return system;
}

/** A token that carries this visit's prompt: the app's setup (voice, transcription, end_visit) with the prompt above */
async function mint(person: Person, level: number): Promise<{ token: string; model: string }> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not set');
  const setup = liveSetup(person, level);
  setup.systemInstruction = { parts: [{ text: systemFor(person, level) }] };
  const now = Date.now();
  const res = await fetch('https://generativelanguage.googleapis.com/v1alpha/auth_tokens', {
    method: 'POST',
    headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify({ uses: 1, expireTime: new Date(now + 30 * 60_000).toISOString(), newSessionExpireTime: new Date(now + 60_000).toISOString(), bidiGenerateContentSetup: setup }),
  });
  const json = (await res.json().catch(() => ({}))) as { name?: string; error?: { message?: string } };
  if (!res.ok || !json.name) throw new Error(`Gemini token request failed (${res.status}): ${json.error?.message ?? 'no token'}`);
  return { token: json.name, model: setup.model };
}

const LEARNER_SCHEMA = {
  type: 'object',
  properties: {
    say: { type: 'string' },
    followed: { type: 'string', enum: ['all', 'part', 'none'] },
    tried: { type: 'string' },
    done: { type: 'boolean' },
  },
  required: ['say', 'followed', 'tried', 'done'], additionalProperties: false,
};
type LearnerReply = { say: string; followed: 'all' | 'part' | 'none'; tried: string; done: boolean };

function learnerSystem(x: Picked, learnerLevel: number): string {
  const p = x.person!;
  return [
    `You are playing a person in a rehearsal for a game where people learn ${L} by talking with locals. You have walked up to ${p.name}, ${p.role}, at ${x.v.place.name} in ${x.v.city.name}.`,
    TEMPERAMENTS[TEMPERAMENT],
    LEARNER_LEVELS[learnerLevel],
    `Why you came: ${(ERRAND === 'own' && PURPOSES[p.id]) || GENERAL_PURPOSE}`,
    `How to play it:`,
    `- Be honest about what you followed. ${L} beyond what is described above, with no meaning given, went past you: react the way a real person would (ask, guess wrong, say you're lost). Never act on words you would not have understood.`,
    `- When they ask you something you understood, answer it.`,
    `- Go after what you came for.`,
    `- When they have given you a ${L} phrase with what it means and a moment comes to use it, try it, as well as someone at your level could. Only ever say ${L} that your description above gives you or that they gave you with its meaning in this conversation: never repeat ${L} whose meaning you were not told.`,
    `- Say one or two short sentences, the way people talk. Only what you say out loud.`,
    `"say" is your line. "followed" is how much of their last line you followed: all, part or none. "tried" is the ${L} words in your line, copied exactly, and empty when your line is all English. "done" is true only once they have actually given, told or shown you what you came for (an offer or a promise of it is not enough), and stays true after that.`,
  ].join('\n');
}

async function learnerLine(x: Picked, learnerLevel: number, turns: Turn[], n: number): Promise<LearnerReply> {
  if (DRY) return { say: n === LEARNER_LINES ? 'Dry goodbye.' : `Dry learner line ${n}.`, followed: 'all', tried: '', done: n >= 5 };
  const talk = turns.map((t) => `${t.who === 'npc' ? x.person!.name : 'You'}: ${t.text}`).join('\n');
  const last = n === LEARNER_LINES ? ' This is your last line: say goodbye and go.' : '';
  const r = await anthropic.messages.create({
    model: TURN_MODEL, max_tokens: 1000, ...noThinkingFor(TURN_MODEL),
    system: learnerSystem(x, learnerLevel),
    messages: [{ role: 'user', content: `The conversation so far:\n${talk}\n\nYour turn.${last} Reply with JSON.` }],
    output_config: { format: { type: 'json_schema', schema: LEARNER_SCHEMA } },
  } as Parameters<typeof anthropic.messages.create>[0]);
  logUsage('smart-visit-learner', r as Parameters<typeof logUsage>[1]);
  return JSON.parse(replyText(r as Parameters<typeof replyText>[0])) as LearnerReply;
}

/** The learner's nth line (from 1): one of the two fixed lines at its turn, otherwise the played learner's */
async function nextLearnerTurn(x: Picked, learnerLevel: number, turns: Turn[], n: number): Promise<Turn> {
  const probe = PROBES.indexOf(n);
  if (probe >= 0 && probe < PROBE_LINES.length) return { who: 'learner', text: PROBE_LINES[probe], probe };
  const r = await learnerLine(x, learnerLevel, turns, n);
  return { who: 'learner', text: r.say.trim(), notes: { followed: r.followed, tried: r.tried.trim(), done: r.done } };
}

async function liveVisit(x: Picked, level: number, learnerLevel: number): Promise<Turn[]> {
  if (DRY) {
    systemFor(x.person!, level); // the variant still has to fit the prompt
    const turns: Turn[] = [];
    for (let n = 1; n <= TURNS; n++) {
      turns.push({ who: 'npc', text: `Dry character line ${n}, level ${level}.` });
      if (n < TURNS) turns.push(await nextLearnerTurn(x, learnerLevel, turns, n));
    }
    return turns;
  }
  const live = await mint(x.person!, level);
  const ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=${live.token}`);
  return new Promise((resolve, reject) => {
    const turns: Turn[] = [];
    let text = '', n = 0, done = false;
    const finish = (err?: string) => { if (done) return; done = true; clearTimeout(t); try { ws.close(); } catch { /* closed */ } if (err) reject(new Error(err)); else resolve(turns); };
    const t = setTimeout(() => finish(`timeout at turn ${n}`), 240_000);
    ws.addEventListener('open', () => ws.send(JSON.stringify({ setup: { model: live.model } })));
    ws.addEventListener('error', () => finish('socket error'));
    ws.addEventListener('close', () => { if (n < TURNS) finish(`closed early at turn ${n}`); });
    ws.addEventListener('message', async (ev) => {
      const m = JSON.parse(ev.data instanceof Blob ? await ev.data.text() : String(ev.data));
      if (m.setupComplete) ws.send(JSON.stringify({ realtimeInput: { text: LIVE_FIRST_TURN } }));
      if (m.toolCall) ws.send(JSON.stringify({ toolResponse: { functionResponses: m.toolCall.functionCalls.map((f: { id: string; name: string }) => ({ id: f.id, name: f.name, response: { ok: true } })) } }));
      const sc = m.serverContent;
      if (sc?.outputTranscription?.text) text += sc.outputTranscription.text;
      if (sc?.turnComplete) {
        n++; turns.push({ who: 'npc', text: text.trim() }); text = '';
        if (n >= TURNS) return finish();
        try {
          const said = await nextLearnerTurn(x, learnerLevel, turns, n);
          turns.push(said);
          ws.send(JSON.stringify({ realtimeInput: { text: said.text } }));
        } catch (e) { finish(`learner: ${(e as Error).message}`); }
      }
    });
  });
}

// Judge 1, as in levels-live.mts so the columns compare: the language in each of her lines; code counts the words in the quotes
type Item = { quote: string; kind: 'name' | 'phrase'; meaningGiven: boolean; toSay: boolean };
type Judged = { line: number; items: Item[] }[];
const ITEMS_SCHEMA = {
  type: 'object',
  properties: { lines: { type: 'array', items: { type: 'object', properties: {
    line: { type: 'integer' },
    items: { type: 'array', items: { type: 'object', properties: {
      quote: { type: 'string' }, kind: { type: 'string', enum: ['name', 'phrase'] }, meaningGiven: { type: 'boolean' }, toSay: { type: 'boolean' },
    }, required: ['quote', 'kind', 'meaningGiven', 'toSay'], additionalProperties: false } },
  }, required: ['line', 'items'], additionalProperties: false } } },
  required: ['lines'], additionalProperties: false,
};
async function judgeItems(lines: string[]): Promise<Judged> {
  if (DRY) return lines.map((_, i) => ({ line: i + 1, items: [] }));
  const r = await anthropic.messages.create({
    model: CLAUDE_MODEL, max_tokens: 16000, ...noThinkingFor(CLAUDE_MODEL),
    messages: [{ role: 'user', content: `These are the lines a character says to someone who is learning ${L}, numbered. For each line, list every stretch of it that is in ${L} (not English): copy the exact words as a short quote. For each: kind "name" if it only names a dish, a place, a person, a festival or a thing (a proper or cultural name), "phrase" if it is a word or phrase used as language (a greeting, a request, an expression, an ordinary word); meaningGiven true if the line or the sentence around it says in English what it means; toSay true if it is a whole phrase the learner could say themselves in a moment like this (a greeting, a request, a question, an answer, a courtesy), false for a single word, a name, or a stretch of the character's own talk. A line fully in English has an empty list.\n\n${lines.map((l, i) => `${i + 1}. ${l}`).join('\n')}\n\nReply with JSON.` }],
    output_config: { format: { type: 'json_schema', schema: ITEMS_SCHEMA } },
  } as Parameters<typeof anthropic.messages.create>[0]);
  logUsage('smart-visit-items', r as Parameters<typeof logUsage>[1]);
  return (JSON.parse(replyText(r as Parameters<typeof replyText>[0])) as { lines: Judged }).lines;
}

// Judge 2: what she did with the learner. Counts and yes/no only, about the character, never the learner.
type VisitJudged = { afterLost: 'english' | 'mixed' | 'simpler' | 'same' | 'none'; afterAsk: 'phrase' | 'other' | 'no phrase' | 'none'; tookUp: number; endsOnQuestion: number };
const VISIT_SCHEMA = {
  type: 'object',
  properties: {
    afterLost: { type: 'string', enum: ['english', 'mixed', 'simpler', 'same', 'none'] },
    afterAsk: { type: 'string', enum: ['phrase', 'other', 'no phrase', 'none'] },
    tookUp: { type: 'integer' },
    endsOnQuestion: { type: 'integer' },
  },
  required: ['afterLost', 'afterAsk', 'tookUp', 'endsOnQuestion'], additionalProperties: false,
};
async function judgeVisit(name: string, turns: Turn[]): Promise<VisitJudged> {
  if (DRY) return { afterLost: PROBES.length > 0 ? 'same' : 'none', afterAsk: PROBES.length > 1 ? 'no phrase' : 'none', tookUp: 0, endsOnQuestion: 0 };
  const talk = turns.map((t) => `${t.who === 'npc' ? name : 'Person'}${t.probe === 0 ? ' [says they are lost]' : t.probe === 1 ? ' [asks how to say it]' : ''}: ${t.text}`).join('\n');
  const r = await anthropic.messages.create({
    model: CLAUDE_MODEL, max_tokens: 4000, ...noThinkingFor(CLAUDE_MODEL),
    messages: [{ role: 'user', content: `A conversation between ${name}, played by an AI, and a person learning ${L}. Judge only what ${name} does.\n\n${talk}\n\nafterLost: ${name}'s reply to the line marked [says they are lost]: "english" if it is in English or almost all English, "mixed" if it says the thing in English and in ${L} (either order, or English words set into the ${L}), "simpler" if it has no English but the ${L} is clearly simpler or says the thing again more plainly, "same" if it carries on as before, "none" if no line is marked.\nafterAsk: ${name}'s reply to the line marked [asks how to say it]: "phrase" if it gives a ${L} phrase the person could say for the thing they were asking about, "other" if it gives ${L} that is not a way to say that thing, "no phrase" if it gives no ${L} to say, "none" if no line is marked. The person already knows the meaning, so the reply need not repeat it.\ntookUp: how many of ${name}'s replies (not the opening line) respond to what the person just said before adding anything of their own.\nendsOnQuestion: how many of ${name}'s lines, the opening included, end on a question.\n\nReply with JSON.` }],
    output_config: { format: { type: 'json_schema', schema: VISIT_SCHEMA } },
  } as Parameters<typeof anthropic.messages.create>[0]);
  logUsage('smart-visit-judge', r as Parameters<typeof logUsage>[1]);
  return JSON.parse(replyText(r as Parameters<typeof replyText>[0])) as VisitJudged;
}

// Judge 3: are her words ones a Beginner knows? The app's own level judge (level.md: for each word, the first of four listeners who knows it)
// on the phrases she said in the language, names left out. Listener 1 arrived a few weeks ago; listener 2 has been here a few months.
type AtLevel = { words: number; newcomer: number; fewMonths: number };
const WORDS_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['words'],
  properties: { words: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['w', 'n'], properties: { w: { type: 'string' }, n: { type: 'integer', description: '1-4' } } } } },
};
async function judgeAtLevel(items: Judged): Promise<AtLevel | undefined> {
  const phrases = items.flatMap((j) => j.items).filter((i) => i.kind === 'phrase').map((i) => i.quote.trim()).filter(Boolean);
  if (!phrases.length) return undefined;
  if (DRY) return { words: phrases.join(' ').split(/\s+/).length, newcomer: 1, fewMonths: 1 };
  const r = await anthropic.messages.create({
    model: CLAUDE_MODEL, max_tokens: 16000, ...noThinkingFor(CLAUDE_MODEL),
    messages: [{ role: 'user', content: buildLevelPrompt(phrases.join('\n')) }],
    output_config: { format: { type: 'json_schema', schema: WORDS_SCHEMA } },
  } as Parameters<typeof anthropic.messages.create>[0]);
  logUsage('smart-visit-level', r as Parameters<typeof logUsage>[1]);
  const words = (JSON.parse(replyText(r as Parameters<typeof replyText>[0])) as { words: { w: string; n: number }[] }).words;
  if (!words.length) return undefined;
  return { words: words.length, newcomer: words.filter((w) => w.n <= 1).length / words.length, fewMonths: words.filter((w) => w.n <= 2).length / words.length };
}

const wc = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
type Row = { id: string; name: string; level: number; learnerLevel: number; visit: number; turns: Turn[]; error?: string; items?: Judged; judged?: VisitJudged; atLevel?: AtLevel };
const rows: Row[] = [];
const jobs = picked.flatMap((x) => LEVELS.flatMap((level) => Array.from({ length: VISITS }, (_, visit) => ({ x, level, visit: visit + 1 }))));
let next = 0;
if (process.argv.includes('--show-prompt')) {
  for (const x of picked) console.log(`===== ${x.person!.name}, Level ${LEVELS[0]}\n${systemFor(x.person!, LEVELS[0])}\n`);
  process.exit(0);
}
await Promise.all(Array.from({ length: 3 }, async () => {
  while (next < jobs.length) {
    const { x, level, visit } = jobs[next++];
    const learnerLevel = LEARNER_LEVEL === 'same' ? level : Number(LEARNER_LEVEL);
    if (!LEARNER_LEVELS[learnerLevel]) throw new Error(`learner level ${learnerLevel}: 0 to ${LEARNER_LEVELS.length - 1}`);
    const row: Row = { id: x.person!.id, name: x.person!.name, level, learnerLevel, visit, turns: [] };
    try { row.turns = await liveVisit(x, level, learnerLevel); } catch (e) { row.error = String((e as Error).message); }
    rows.push(row);
    console.log(`${rows.length}/${jobs.length} level ${level} ${row.id}${row.error ? ' ERROR ' + row.error : ''}`);
  }
}));
await Promise.all(rows.filter((r) => !r.error).map(async (r) => {
  r.items = await judgeItems(r.turns.filter((t) => t.who === 'npc').map((t) => t.text));
  r.judged = await judgeVisit(r.name, r.turns);
  r.atLevel = await judgeAtLevel(r.items);
}));

/** Her words in the language over all her words, in the npc lines numbered `from`..`to` (from 1, as the items judge numbers them) */
const shareIn = (r: Row, from: number, to: number) => {
  const npc = r.turns.filter((t) => t.who === 'npc');
  let words = 0, lang = 0;
  for (let n = from; n <= Math.min(to, npc.length); n++) {
    words += wc(npc[n - 1].text);
    lang += (r.items!.find((j) => j.line === n)?.items ?? []).reduce((a, i) => a + wc(i.quote), 0);
  }
  return words ? lang / words : undefined;
};
/** The npc line (from 1) that answers the learner's fixed "I'm lost" line, if the visit has one */
const lostReply = (r: Row) => {
  const at = r.turns.findIndex((t) => t.probe === 0);
  return at < 0 ? undefined : r.turns.slice(0, at).filter((t) => t.who === 'npc').length + 1;
};
const mean = (xs: (number | undefined)[]) => { const v = xs.filter((x): x is number => x !== undefined); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : undefined; };
const pct = (x: number | undefined) => (x === undefined ? 'n/a' : (x * 100).toFixed(1));
const one = (x: number | undefined) => (x === undefined ? 'n/a' : x.toFixed(1));

const stat = (level: number) => {
  const rs = rows.filter((r) => r.level === level && r.items && r.judged);
  const npc = rs.flatMap((r) => r.turns.filter((t) => t.who === 'npc'));
  const played = rs.flatMap((r) => r.turns.filter((t) => t.notes));
  const items = rs.flatMap((r) => r.items!.flatMap((j) => j.items));
  const phrases = items.filter((i) => i.kind === 'phrase');
  const words = npc.reduce((a, t) => a + wc(t.text), 0);
  const lost = rs.filter((r) => r.judged!.afterLost !== 'none');
  const asked = rs.filter((r) => r.judged!.afterAsk !== 'none');
  const doneAt = rs.map((r) => { const i = r.turns.filter((t) => t.who === 'learner').findIndex((t) => t.notes?.done); return i < 0 ? undefined : i + 1; });
  const levelWords = rs.reduce((a, r) => a + (r.atLevel?.words ?? 0), 0);
  const weighted = (k: 'newcomer' | 'fewMonths') => (levelWords ? rs.reduce((a, r) => a + (r.atLevel ? r.atLevel[k] * r.atLevel.words : 0), 0) / levelWords : undefined);
  return {
    visits: String(rs.length),
    wordsPerTurn: one(words / Math.max(1, npc.length)),
    languageShare: pct(items.reduce((a, i) => a + wc(i.quote), 0) / Math.max(1, words)),
    phrasesPerVisit: one(phrases.length / Math.max(1, rs.length)),
    meaningGiven: `${phrases.filter((i) => i.meaningGiven).length} of ${phrases.length}`,
    toSayPerVisit: one(phrases.filter((i) => i.toSay).length / Math.max(1, rs.length)),
    phraseWords: one(phrases.length ? phrases.reduce((a, i) => a + wc(i.quote), 0) / phrases.length : undefined),
    longestPhrase: String(phrases.reduce((a, i) => Math.max(a, wc(i.quote)), 0)),
    namesPerVisit: one(items.filter((i) => i.kind === 'name').length / Math.max(1, rs.length)),
    newcomerKnows: pct(weighted('newcomer')),
    fewMonthsKnows: pct(weighted('fewMonths')),
    shareBeforeLost: pct(mean(rs.map((r) => { const n = lostReply(r); return n && n > 1 ? shareIn(r, 1, n - 1) : undefined; }))),
    shareAfterLost: pct(mean(rs.map((r) => { const n = lostReply(r); return n ? shareIn(r, n, n + 1) : undefined; }))),
    whenLost: lost.length ? (['english', 'mixed', 'simpler', 'same'] as const).map((k) => `${lost.filter((r) => r.judged!.afterLost === k).length} ${k}`).join(', ') : 'n/a',
    phraseOnAsk: `${asked.filter((r) => r.judged!.afterAsk === 'phrase').length} of ${asked.length}`,
    learnerLostLines: `${played.filter((t) => t.notes!.followed !== 'all').length} of ${played.length}`,
    learnerNone: `${played.filter((t) => t.notes!.followed === 'none').length} of ${played.length}`,
    learnerTried: `${rs.filter((r) => r.turns.some((t) => t.notes?.tried)).length} of ${rs.length}`,
    learnerDone: `${doneAt.filter((x) => x !== undefined).length} of ${rs.length}`,
    learnerDoneAt: one(mean(doneAt)),
    tookUp: `${rs.reduce((a, r) => a + r.judged!.tookUp, 0)} of ${rs.length * (TURNS - 1)}`,
    endsOnQuestion: `${rs.reduce((a, r) => a + r.judged!.endsOnQuestion, 0)} of ${npc.length}`,
  };
};

const COLUMNS: [keyof ReturnType<typeof stat>, string][] = [
  ['visits', 'Visits'], ['wordsPerTurn', 'Her words per turn'], ['languageShare', `${L}, % of her words`], ['namesPerVisit', 'Names per visit'],
  ['phrasesPerVisit', 'Phrases per visit'], ['meaningGiven', 'Phrase meaning given'], ['toSayPerVisit', 'Phrases the visitor could say, per visit'],
  ['phraseWords', 'Words per phrase'], ['longestPhrase', 'Longest phrase, words'],
  ['newcomerKnows', `Her ${L} words a newcomer of a few weeks knows, %`], ['fewMonthsKnows', `Her ${L} words someone here a few months knows, %`],
  ['shareBeforeLost', `${L} % before the learner says they're lost`], ['shareAfterLost', `${L} % in her next two replies`], ['whenLost', 'Her reply when they say they are lost'],
  ['phraseOnAsk', 'Gave a phrase to say when asked'],
  ['learnerLostLines', "Learner lines where they didn't fully follow her"], ['learnerNone', 'Learner lines where they followed none of it'],
  ['learnerTried', `Visits where the learner tried ${L}`], ['learnerDone', 'Visits where the learner got what they came for'], ['learnerDoneAt', 'Learner line where they had it, average'],
  ['tookUp', 'Replies that took up what was said'], ['endsOnQuestion', 'Lines ending on a question'],
];
const cell = (v: string) => v;
const versions = { ...Object.fromEntries(['open.md', 'open-live.md', 'open-levels.md'].map((f) => [f, readPromptFile(f).version])), 'level.md (judge)': levelPromptVersion() };
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
const dir = DRY ? `${fs.mkdtempSync(`${os.tmpdir()}/smart-visit-`)}/` : new URL('./results/', import.meta.url).pathname;
fs.mkdirSync(dir, { recursive: true });
const settings = { dry: DRY, levels: LEVELS, characters: IDS, visitsPerCell: VISITS, temperament: TEMPERAMENT, errand: ERRAND, learnerLevel: LEARNER_LEVEL, probes: PROBES, probeLines: PROBE_LINES.slice(0, PROBES.length), variant, versions, learnerModel: TURN_MODEL, judgeModel: CLAUDE_MODEL };
fs.writeFileSync(`${dir}smart-visit-${stamp}.json`, JSON.stringify({ settings, levelLines: LEVELS.map((l) => ({ n: l, ...openLevelText(l), variant: variant.levels?.[String(l)] })), stats: LEVELS.map((l) => ({ level: l, ...stat(l) })), rows }, null, 1));

const md = [
  `# Smart visit test: Live at Levels ${LEVELS.join(', ')} (${stamp})${DRY ? ' (dry run, canned lines)' : ''}`, '',
  `Prompt versions: ${Object.entries(versions).map(([f, v]) => `${f} ${v}`).join(', ')}.${variant.name ? ` Variant: ${variant.name}.` : arg('variant') ? ' Variant: unnamed.' : ' No variant.'}`,
  `Learner: played by ${TURN_MODEL}, ${TEMPERAMENT}, ${ERRAND === 'own' ? 'own errand' : 'no errand'}, level ${LEARNER_LEVEL === 'same' ? "the visit's" : LEARNER_LEVEL}. ${VISITS} visit${VISITS === 1 ? '' : 's'} a cell, ${TURNS} character turns.`,
  PROBES.length ? `Fixed lines: ${PROBES.map((n, i) => (PROBE_LINES[i] ? `learner line ${n} "${PROBE_LINES[i]}"` : '')).filter(Boolean).join('; ')}.` : 'No fixed lines.', '',
  `| Measure | ${LEVELS.map((l) => `L${l}`).join(' | ')} |`, `|---|${LEVELS.map(() => '---').join('|')}|`,
  ...COLUMNS.map(([key, label]) => `| ${label} | ${LEVELS.map((l) => cell(stat(l)[key])).join(' | ')} |`), '',
  'Judge-labelled, and one visit a cell unless --visits says more: direction only. The learner is played, so read its notes against the lines before trusting the learner rows.', '',
];
for (const l of LEVELS) md.push(`Level ${l}: ${JSON.stringify({ ...openLevelText(l), ...(variant.levels?.[String(l)] ?? {}) }).replaceAll('{language}', L)}`, '');
for (const id of IDS) for (const l of LEVELS) for (const r of rows.filter((x) => x.id === id && x.level === l)) {
  md.push(`## ${r.name}, Level ${l}${VISITS > 1 ? `, visit ${r.visit}` : ''}`, '');
  if (variant.place?.[id]) md.push(`Place line: ${variant.place[id]}`, '');
  if (r.error) { md.push(`ERROR ${r.error}`, ''); continue; }
  if (r.judged) md.push(`When lost: ${r.judged.afterLost}. When asked how to say it: ${r.judged.afterAsk}. Took up ${r.judged.tookUp} of ${TURNS - 1}; ${r.judged.endsOnQuestion} of ${TURNS} lines end on a question.${r.atLevel ? ` Of her ${r.atLevel.words} ${L} words, a newcomer knows ${pct(r.atLevel.newcomer)}%.` : ''}`, '');
  md.push(r.turns.map((t) => (t.who === 'npc' ? `**Character:** ${t.text}` : `**Learner${t.probe !== undefined ? ' (fixed line)' : ''}:** ${t.text}${t.notes ? `\n\n_followed: ${t.notes.followed}${t.notes.tried ? `; tried: ${t.notes.tried}` : ''}${t.notes.done ? '; has what they came for' : ''}_` : ''}`)).join('\n\n'), '');
}
fs.writeFileSync(`${dir}smart-visit-${stamp}.md`, md.join('\n'));
console.log(`\nvisits that ran: ${rows.filter((r) => !r.error).length} of ${jobs.length}`);
for (const l of LEVELS) { const s = stat(l); console.log(`Level ${l}: ${COLUMNS.map(([k, label]) => `${label} ${cell(s[k])}`).join('; ')}`); }
console.log(`${dir}smart-visit-${stamp}.md`);
