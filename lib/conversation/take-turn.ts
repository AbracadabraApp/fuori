/**
 * One conversation turn, shared by /api/turn (web, cookie) and /v1/turn (app,
 * bearer token): load what the character remembers, run Magda's or the
 * character prompt, log the prompt version, and record the exchange (after
 * the reply goes out, when the caller allows it: saveAfterReply).
 * Framework-neutral: takes a learner id, not a request.
 */

import { runTurn } from '@/lib/turn';
import { promptVersion } from '@/lib/prompts/build-turn-prompt';
import { buildTutorPrompt, repliesSoFar } from '@/lib/prompts/build-tutor-prompt';
import { recordTurn, saveLater } from '@/lib/recording';
import { trialLevel } from '@/lib/conversation/level-trial';
import { loadCharacterMemory, loadMemoryAtStart, type CharacterMemory } from '@/lib/memory';
import { studyFileReady } from '@/lib/study-file';
import { loadAddressedAs } from '@/lib/learner-address';
import { tutor } from '@/content';
import { onboardingState } from '@/lib/onboarding';
import { runBeginnerTurn } from '@/lib/beginner';
import { assemblePieces, saySentences, englishOf, seedOf, SETTINGS } from '@/lib/dialogue/pieces';
import { closeNote, helpNote, windDownNote } from '@/lib/dialogue/rules';
import { endingTurn } from '@/lib/dialogue/ending';
import { idiomTurn, pickIdiom, recentIdioms, usedIdiom, idiomSaidNote, type Idiom } from '@/lib/idioms';
import { CLOSE_AT_INTERMEDIATE, CLUSTER_1, IDIOM, GOODBYE, CLOSE, pickSetup, setupLine, turnSteps, beginner2Version, type Setup, type TurnSteps, frameBrief, lineWithAnswers } from '@/lib/beginner-2';
import { pickShapes, noteOf, shapeIds } from '@/lib/shapes';
import { storedCluster } from '@/lib/level-up';
import { welcomeContent, welcomed, welcomeVersion, welcomeStep, welcomeBrief, learnerLines, addressAnswers, welcomeTurnFlags } from '@/lib/welcome';
import { lessonBrief, lessonVersion, type LessonTurn } from '@/lib/lesson';
import type { Gender } from '@/lib/types';
import type { CharacterSheet, Turn, TurnOutput } from '@/lib/types';
import type { Laps } from '@/lib/timing';
import { languageShare } from '@/lib/dialogue/share';
import { CLOSE_AT, CLUSTERS, chipsIn } from '@/lib/beginner-2';
import { learnerStep, countedConversations, countFrom, LEVEL_UP_AFTER } from '@/lib/level-up';
import { treeTurn, appTreeVersion, upperPromptFile, openLevelText } from '@/lib/app-tree';

export interface TakeTurnParams {
  /** null when there's no database (local runs): no memory, nothing recorded */
  learnerId: string | null;
  character: CharacterSheet;
  cityId: string;
  transcript: Turn[];
  learnerSaid?: string;
  conversationId?: string;
  /** Request id for log lines (x-fuori-id) */
  requestId?: string;
  /** Problems that mustn't block the reply (memory, recording) are reported here */
  onSoftError: (where: string, err: unknown) => void;
  /** Times each step: memory, claude, record */
  laps?: Laps;
  /**
   * Save a reply's exchange after the reply goes out, not before (saving took
   * up to 0.8 s). Only when the caller has already loaded conversationId as
   * this learner's (/v1/turn), since a bad id would start a new conversation
   * whose id the reply couldn't carry. Openings always save first: the reply
   * needs the new id.
   */
  saveAfterReply?: boolean;
  /**
   * A reply written ahead (an offered answer's reply, /v1/turn): don't save
   * yet. The result carries `commit`, which saves the exchange when the
   * learner says that answer, with what they actually said; never called for
   * an answer they didn't say. Needs saveAfterReply.
   */
  deferSave?: boolean;
  /** The reply written so far, on every streamed chunk (runTurn's onText) */
  onText?: (snapshot: string) => void;
  /** False once part of the reply was sent on (its first sentence): a stall then fails instead of retrying */
  canRetry?: () => boolean;
  /** The app can't use the mic (refused): in the welcome, she says once where to turn it on */
  micOff?: boolean;
  /** The app opened this conversation as the welcome (lib/welcome.ts); older apps never do, so a visit to her stays a visit */
  welcome?: boolean;
  /** A lesson's turn (lib/lesson.ts): Magda teaching or reviewing, or a practice dialogue */
  lesson?: LessonTurn;
  /** Called before the reply is written, with how this turn's line is put together from what the character writes
   *  (lib/dialogue/pieces.ts): the early voice reads the line as it streams and must say it the same way */
  onAssemble?: (assemble: (text: string, partial: boolean) => string) => void;
  /** The Beginner's cluster of the reply ladder from the app's header (lib/beginner-2.ts → clusterHeaderFrom); the learner's stored step otherwise (lib/level-up.ts) */
  beginnerCluster?: Setup[];
  /** The app's hidden switch (x-fuori-engine): 'tree' plays a Beginner's ordinary visit from App Tree (lib/app-tree.ts; docs/app-tree-plan.md) */
  engine?: 'tree' | 'open';
  /** The app's hidden Word chips switch (x-fuori-chips): a Beginner's ordinary reply also lists up to two words for the app to pop as they're spoken */
  chips?: boolean;
  /** The App Tree prompt file from the app's prompt picker (treePromptFile); the current one when not given */
  treePrompt?: string;
  /** The open Beginner dialogue's prompt file (openPromptFile) and level (openLevelFrom), when engine is 'open' */
  openPrompt?: string;
  openLevel?: number;
}

/** This turn as the game played it, for the app's debug panel: nothing here changes play */
export interface TurnDebug {
  /** The level the turn was played at */
  level: string;
  /** The Beginner step, 1 to 6; absent at other levels */
  step?: number;
  /** The Beginner turn type drawn (two answers, comment, idiom, goodbye, close…) */
  setup?: string;
  /** The shape note, when a signal fired (lib/shapes.ts) */
  shape?: string;
  /** The character's turn in the visit, from 1, and the turn the visit closes on */
  turn: number;
  closeAt?: number;
  /** The language's share of this line's words and of the visit's so far, 0 to 100 (rough: lib/dialogue/share.ts) */
  share: number | null;
  visitShare: number | null;
  /** Help was asked earlier in the visit, so it's kept easy (D12) */
  help: boolean;
  /** On a visit's first turn: visits counted toward the level-up offer, and how many it takes */
  levelUp?: { counted: number; after: number };
}

export interface TakeTurnResult {
  reply: TurnOutput;
  promptVersion: string;
  /** The recorded conversation's id; null when not recorded */
  conversationId: string | null;
  memory?: CharacterMemory;
  isTutor: boolean;
  /** What the app's debug panel shows for this turn (Josh, 2026-11-15: "instrument the debug panel") */
  debug?: TurnDebug;
  /** Only for a deferred save: saves the exchange (once), with the learner's own words when given, and what they waited for the reply (replyMs) when given */
  commit?: (learnerSaid?: string, replyMs?: number) => void;
  /** Only when the app's switch asked for App Tree (engine 'tree'): what played this turn, so the app can tell when it didn't */
  engine?: 'tree' | 'open' | 'production';
  /** Facts for the turn's log line (App Tree: how the reply came about; chips sent), read by `npm run profile:turns` */
  trace?: Record<string, string | number>;
}

export async function takeTurn(p: TakeTurnParams): Promise<TakeTurnResult> {
  const { learnerId, character, transcript, learnerSaid, conversationId } = p;
  const started = performance.now(); // the reply's server time, kept for the scorecard

  // What this character remembers about them (fills the prompt's
  // {relationship} line). Never blocks the reply: without it the character
  // just hasn't met them. Mid-conversation: what they remembered when it started.
  let memory: CharacterMemory | undefined;
  let addressedAs: Gender | undefined;
  if (learnerId) {
    try {
      // Magda: a study file still being rewritten after the last conversation is waited for
      if (character.id === tutor.id && !conversationId) await studyFileReady(learnerId);
      memory =
        (conversationId ? await loadMemoryAtStart(conversationId, learnerId) : null) ??
        (await loadCharacterMemory(learnerId, character.id));
    } catch (err) {
      p.onSoftError('memory load', err);
    }
    // Whether they're a woman or a man, which every character can see
    try {
      addressedAs = await loadAddressedAs(learnerId);
    } catch (err) {
      p.onSoftError('learner address', err);
    }
  }
  p.laps?.lap('memory');

  // Magda teaches with her own prompt: her memory is the study file, and she
  // gets one fact for pacing, how many replies the learner has made this lesson
  const isTutor = character.id === tutor.id;
  const tutorPrompt = isTutor
    ? buildTutorPrompt({ character, memory, replies: repliesSoFar(transcript, learnerSaid) })
    : undefined;

  // A level block for learners in the trial (off unless LEVEL_TRIAL is set); never Magda
  const level = tutorPrompt ? undefined : trialLevel(learnerId);

  // A Beginner is a learner whose level is Beginner, or who has no level yet: decided from the level alone (the old
  // Beginner's path and stages, and the app's Old/New switch, went 2026-11-15; Josh: "switch off"); never Magda
  let isBeginner = false;
  let learnerLevel: string | null | undefined;
  if (learnerId && !isTutor) {
    // Not caught (Josh, 2026-11-15: "Show an error… the app already offers a retry"): a failed read used to fall
    // through to the Intermediate prompt, so a Beginner silently played at the wrong level and the visit couldn't count
    // toward the level up. Now the turn fails as a server error, which the app offers to retry
    learnerLevel = (await onboardingState(learnerId)).level;
    isBeginner = learnerLevel === 'beginner' || learnerLevel === null;
  }
  // The welcome (lib/welcome.ts): its character, for a learner who hasn't finished it, plays it in the Beginner format
  let welcome = false;
  if (p.welcome && learnerId && !isTutor && character.id === welcomeContent()?.characterId) {
    try {
      welcome = !(await welcomed(learnerId));
    } catch (err) {
      p.onSoftError('welcome', err);
    }
  }
  // Every Beginner's ordinary visit plays the Beginner level of lib/beginner-2.ts (the cut-over, Josh 2026-11-12)
  const beginner = !welcome && isBeginner;
  // The learner's cluster: the app's header (Josh's Cluster stepper), else the learner's stored step (level up)
  let cluster = p.beginnerCluster ?? CLUSTER_1;
  if (!p.beginnerCluster && beginner && learnerId) {
    try {
      cluster = await storedCluster(learnerId);
    } catch (err) {
      p.onSoftError('learner step', err);
    }
  }
  const npcTurns = transcript.filter((t) => t.who === 'npc').length;
  // The open Beginner dialogue (x-fuori-engine: open; lib/app-tree.ts openPromptFile): an ordinary Beginner visit played as one call
  // per turn on open-<name>.md, no setups, no tapped answers (Josh, 2026-12-28)
  const openFile = beginner && !p.lesson && p.engine === 'open' ? p.openPrompt : undefined;
  // A Beginner's reply setup this turn (docs/beginner-2.md)
  const drawn = beginner && !p.lesson && !openFile
    ? pickSetup({ conversationId, turn: npcTurns, learnerId, characterId: character.id, learnerSaid }, cluster)
    : null;
  // An idiom, about one visit in three, in place of a turn that gives answers (D13; lib/idioms.ts): the character says it,
  // its words in English, and asks what it means; the learner's recent ones left out
  let idiom: Idiom | null = null;
  if (drawn && drawn.maxAnswers > 0 && ![GOODBYE.id, CLOSE.id].includes(drawn.id) && learnerId && idiomTurn(conversationId, npcTurns)) {
    try {
      idiom = pickIdiom(conversationId!, await recentIdioms(learnerId));
    } catch (err) {
      p.onSoftError('idioms', err);
    }
  }
  const setup = drawn && idiom ? { ...IDIOM, vars: { idiom: idiom.text, picture: idiom.picture, meaning: idiom.meaning } } : drawn;
  // The turn after an idiom: say whether they got it, and what it means
  const lastNpc = [...transcript].reverse().find((t) => t.who === 'npc');
  const idiomSaid = setup && lastNpc?.idiom ? idiomSaidNote(lastNpc.idiom) : undefined;
  // Beginner: the setup and step played, logged and saved with the turn; any level: the shape asked for
  let steps: TurnSteps | undefined;
  // An ordinary visit, at Beginner or above: a shape is picked per turn
  // (lib/shapes.ts; docs/dialogue-structure-reference.md § 11). The welcome, lessons and Magda: untouched
  const shaped = !isTutor && !p.lesson && !welcome && (setup !== null || !isBeginner);
  // A visit opens on the character's first ordinary turn: the intro was cut (Josh, 2026-11-13; docs/bugs.md B23) and its code removed 2026-11-15
  // No note unless they asked something: then it's answered first (lib/shapes.ts)
  const shapes = shaped ? pickShapes({ learnerSaid }) : [];
  // They asked for help or said it's hard earlier in this visit (a character turn saved with hard; D12): keep it easy from here on
  const helped = [transcript.some((t) => t.who === 'npc' && t.hard) ? helpNote() : undefined, idiomSaid].filter(Boolean).join(' ') || undefined;
  // An ordinary Intermediate or Advanced visit that has run long: the character closes it (Beginner: pickSetup → CLOSE)
  const ending = openFile ? endingTurn(npcTurns, true) : shaped && setup === null ? endingTurn(npcTurns, false) : null;
  const closing = ending === 'close';
  const endingNote = closing ? closeNote() : ending === 'wind-down' ? windDownNote() : undefined;
  const shape = shapes.length ? shapes : null;
  const shapeId = shapeIds(shapes);
  // How this turn's line is put together: at Beginner steps 1 to 3 by the step's setting, the same way for the early
  // voice and the whole line (the seed is the visit and the turn, so a turn is said one way however often it's read)
  const setting = setup ? SETTINGS[Math.max(0, CLUSTERS.indexOf(cluster))] : undefined;
  const turnSeed = seedOf(`${conversationId ?? `${learnerId ?? ''}:${character.id}`}:${npcTurns}`);
  const assemble = (text: string, partial: boolean) => (setting ? saySentences(text, setting, turnSeed, partial) : assemblePieces(text, partial));
  if (setup) p.onAssemble?.(assemble);
  // Set when App Tree plays this turn: the switch reports what really played (Josh, 2026-11-30: "The switch should be accurate or give an error")
  let treePlayed = false;
  const trace: Record<string, string | number> = {};
  // The picker's Intermediate: an ordinary Intermediate or Advanced visit on a tree prompt that has an intermediate-<name>.md
  // plays it, the production turn with that file (lib/app-tree.ts upperPromptFile); the switch reports 'tree' as it does for a Beginner's
  const upperFile = p.engine === 'tree' && shaped && setup === null && !beginner ? upperPromptFile(p.treePrompt) : undefined;
  if (upperFile) treePlayed = true;

  // A lesson (lib/lesson.ts): every part in the Beginner format with its brief, Magda included;
  // the Intermediate lessons in the speaking mode, the character prompt with its brief
  // A cultural lesson (part story) follows the learner's level: the Beginner format below Intermediate
  const lessonBriefed = p.lesson && learnerId ? await lessonBrief(p.lesson, learnerId, transcript, learnerSaid, undefined, p.lesson.part !== 'story' || isBeginner) : null;

  const reply: TurnOutput = lessonBriefed?.speaking
    ? // The Intermediate lessons (Josh, 2026-11-03): the character prompt with the lesson's brief, no answers to say back
      { ...(await runTurn({ character, transcript, learnerSaid, memory, addressedAs, brief: lessonBriefed.brief, laps: p.laps, onText: p.onText, canRetry: p.canRetry })), done: lessonBriefed.forcedDone }
    : lessonBriefed
    ? await (async () => {
        const r = await runBeginnerTurn({ character, transcript, learnerSaid, memory, addressedAs, laps: p.laps, onText: p.onText, canRetry: p.canRetry, stageText: lessonBriefed.brief, withDone: lessonBriefed.askDone });
        return { ...r, done: lessonBriefed.forcedDone || r.done === true };
      })()
    : welcome && learnerId
    ? await (async () => {
        // The step is counted, not left to her (lib/welcome.ts): the opening ends on the two buttons
        const step = welcomeStep(learnerLines(transcript, learnerSaid).length);
        const r = await runBeginnerTurn({ character, transcript, learnerSaid, memory, addressedAs, laps: p.laps, onText: p.onText, canRetry: p.canRetry, stageText: welcomeBrief(step, !!p.micOff), withDone: step === 'answers', maxAnswers: 0 });
        const parts = step === 'opening' ? [...r.parts, ...addressAnswers()] : r.parts;
        return { ...r, parts, done: step === 'answers' && r.done === true, ...welcomeTurnFlags(step) };
      })()
    : openFile
    ? // The open Beginner dialogue: production's turn with open.md at the level asked for, the line in English and the language together with its
      // glosses. With the Word chips switch, each gloss is a chip: the phrase the character gave, with what it means
      await (async () => {
        const text = openLevelText(p.openLevel ?? 0);
        const r = await runTurn({ character, transcript, learnerSaid, memory, addressedAs, promptFile: openFile, levelText: text.level, scaffoldingText: text.scaffolding, note: noteOf(null, endingNote), help: helped, glosses: true, withDone: true, laps: p.laps, onText: p.onText, canRetry: p.canRetry });
        if (p.chips && r.glosses?.length) r.chips = chipsIn(r.line, r.glosses.map((g) => ({ text: g.text, word: g.text, en: g.en })), r.glosses.length);
        return r;
      })()
    : beginner && setup && p.engine === 'tree'
    ? // App Tree, behind the hidden switch (lib/app-tree.ts): the visit written ahead as a trunk with forks. Its turn comes
      // back as production's raw reply, said at the step and saved like every other turn
      // Its first sentences go to the early voice as they're written, the way runTurn's stream does: a JSON line still open
      await treeTurn({ learnerId, character, transcript, learnerSaid, memory, addressedAs, file: p.treePrompt, step: Math.max(0, CLUSTERS.indexOf(cluster)) + 1, onSay: (line) => p.onText?.(JSON.stringify({ line: `${line} ` }).replace(/"\}$/, '')) }).then((r) => {
        treePlayed = true;
        p.onText?.(JSON.stringify({ line: r.line, en: r.en }));
        const treeSetup: Setup = { ...setup, id: r.done ? CLOSE.id : 'two-en', maxAnswers: r.answers.length, vars: undefined };
        const { chips: starred, how, offered, ...raw } = r;
        if (how) trace.treeHow = how;
        if (offered !== undefined) trace.treeOffered = offered;
        const out = lineWithAnswers({ ...raw, line: assemble(r.line, false), ...(setting ? { en: englishOf(r.line) } : {}) }, treeSetup, cluster);
        if (r.done) out.done = true;
        // Word chips (the hidden switch): every starred phrase the line says in the language, not production's two
        if (p.chips) out.chips = chipsIn(out.line, starred, starred.length);
        trace.chipsStarred = starred.length;
        steps = { ...turnSteps(out.parts, treeSetup, cluster, []) };
        return out;
      })
    : beginner && setup
    ? // A Beginner's ordinary visit, every step (cluster 1 2026-11-10s, all six 2026-11-14): the English frame on the Intermediate reply, one flowing line with the
      // level block as the brief, the path that made the list Josh judged (docs/archive/summary-and-mixed.md → Frame mix). Not the
      // parts format: there the character pulls the language out of the sentence into its own box (10q–10r). The two
      // answers to say back come with the line (2026-11-11a: the setup line on the newest message, the answers in the
      // reply) and go to the app as answer parts; her line stays the subtitle. The voice starts early, as at Intermediate
      await runTurn({ character, transcript, learnerSaid, memory, addressedAs, brief: frameBrief(cluster, p.chips), note: noteOf(shape, setupLine(setup)), answers: setup.maxAnswers > 0, chips: p.chips, help: helped, laps: p.laps, onText: p.onText, canRetry: p.canRetry, withDone: true }).then((r) => {
        // Step 1 writes the language as {piece | English} (docs/mix.md): the line as it's said, as the voice had it
        // Steps 1 to 3 write every sentence as {language | English} and the step's setting says how each is said
        // (docs/mix.md); the English is each sentence's own. The other steps: {piece | English} as written
        const out = lineWithAnswers({ ...r, line: assemble(r.line, false), ...(setting && /\{[^{}]*\|[^{}]*\}/.test(r.line) ? { en: englishOf(r.line) } : {}) }, setup, cluster);
        // The close (lib/beginner-2.ts CLOSE_AT): the character says goodbye, and the visit ends here whatever the reply says
        if (setup.id === 'close') out.done = true;
        steps = { ...turnSteps(out.parts, setup, cluster, []), ...(shapeId ? { shape: shapeId } : {}) };
        return out;
      })
    : await runTurn({
    character,
    transcript,
    learnerSaid,
    memory,
    addressedAs,
    system: tutorPrompt?.system,
    firstTurn: tutorPrompt?.firstTurn,
    ...(upperFile ? { promptFile: upperFile } : {}),
    level,
    // Intermediate: this turn's shape, when a signal fired (lib/shapes.ts); nothing otherwise
    // The visit's wind-down and close (lib/dialogue/ending.ts; the same words as Beginner's, Josh 2026-11-17)
    note: noteOf(shape, endingNote),
    help: helped,
    // An ordinary Intermediate or Advanced visit: what the character knows of their language (character.md → Learner: …)
    ...(shaped && setup === null && (learnerLevel === 'intermediate' || learnerLevel === 'advanced') ? { learnerLevel } : {}),
    laps: p.laps,
    onText: p.onText,
    canRetry: p.canRetry,
    // Their goodbye, said back, ends it (docs/beginner-scaffolding.md 11b)
    withDone: true,
    // Intermediate 13: the reply also lists the glosses for its line (docs/ideas.md → Glossing new words in her bubble)
    ...(upperFile ? { glosses: true } : {}),
  });
  if (closing) reply.done = true;
  // The idiom, saved on the turn only when it was said (the character may leave it out when it doesn't fit)
  if (idiom && usedIdiom(reply.line, idiom)) reply.idiom = idiom.text;
  if (shapeId && !steps) steps = { fixes: [], shape: shapeId };
  p.laps?.lap('claude');
  const replyMs = Math.round(performance.now() - started);

  // One line per turn so any reply can be traced to the prompt version that produced it
  const version = lessonBriefed && p.lesson
    ? lessonVersion(p.lesson.part, p.lesson.stepId)
    : tutorPrompt
    ? `magda-${tutorPrompt.version}`
    : welcome
    ? welcomeVersion()
    : openFile
    ? `${openFile.replace(/\.md$/, '')}-${promptVersion(undefined, openFile)}`
    : upperFile
    ? `${upperFile.replace(/\.md$/, '')}-${promptVersion(level, upperFile)}`
    : treePlayed
    ? appTreeVersion(Math.max(0, CLUSTERS.indexOf(cluster)) + 1, p.treePrompt)
    : setup
    ? beginner2Version(cluster)
    : promptVersion(level);
  console.log(
    JSON.stringify({
      level: 'info',
      event: 'turn',
      id: p.requestId,
      character: character.id,
      turn: transcript.length === 0 ? 'opening' : 'reply',
      promptVersion: version,
      // Beginner: this turn's rung of the reply ladder and its cluster (lib/beginner-2.ts)
      ...(setup ? { setup: setup.id } : {}),
      ...(steps ? { cluster: steps.cluster, fixes: steps.fixes } : {}),
      ...(steps?.shape ? { shape: steps.shape } : {}),
    })
  );

  // Save the exchange so conversations can be reviewed later. Never blocks the
  // reply: recording problems are reported and the conversation carries on.
  let savedId: string | null = null;
  let commit: ((said?: string) => void) | undefined;
  if (learnerId) {
    const save = (said = learnerSaid, ms = replyMs) =>
      recordTurn({
        learnerId,
        conversationId: conversationId ?? null,
        character,
        cityId: p.cityId,
        promptVersion: version,
        learnerSaid: transcript.length ? said : undefined,
        reply,
        replyMs: ms,
        memory,
        steps,
      }).catch((err) => {
        p.onSoftError('recording', err);
        return null;
      });
    if (conversationId && p.saveAfterReply && p.deferSave) {
      let committed = false;
      commit = (said?: string, ms?: number) => {
        if (committed) return;
        committed = true;
        void saveLater(conversationId, () => save(said ?? learnerSaid, ms ?? replyMs));
      };
      savedId = conversationId;
    } else if (conversationId && p.saveAfterReply) {
      // Readers of this conversation wait for it (lib/recording.ts → saveLater)
      void saveLater(conversationId, save);
      savedId = conversationId;
    } else {
      savedId = await save();
    }
  }
  p.laps?.lap('record');

  // The debug panel's facts for this turn: read from what was decided above, nothing is changed by it
  const ordinary = !isTutor && !p.lesson && !welcome;
  const debug: TurnDebug = {
    level: isTutor ? 'magda' : p.lesson ? 'lesson' : welcome ? 'welcome' : beginner ? 'beginner' : learnerLevel ?? 'none',
    ...(setup ? { step: Math.max(0, CLUSTERS.indexOf(cluster)) + 1, setup: setup.id } : {}),
    ...(shapeId ? { shape: shapeId } : {}),
    turn: npcTurns + 1,
    ...(setup ? { closeAt: CLOSE_AT + 1 } : ordinary && shaped ? { closeAt: CLOSE_AT_INTERMEDIATE + 1 } : {}),
    share: languageShare([{ line: reply.line, en: reply.en }]),
    visitShare: languageShare([...transcript.filter((t) => t.who === 'npc').map((t) => ({ line: t.transcript, en: t.translation ?? '' })), { line: reply.line, en: reply.en }]),
    help: Boolean(helped && transcript.some((t) => t.who === 'npc' && t.hard)),
  };
  if (learnerId && ordinary && transcript.length === 0) {
    try {
      debug.levelUp = { counted: await countedConversations(learnerId, countFrom(await learnerStep(learnerId))), after: LEVEL_UP_AFTER };
    } catch (err) {
      p.onSoftError('debug level up', err);
    }
  }

  if (p.chips) trace.chipsSent = reply.chips?.length ?? 0;
  return { reply, promptVersion: version, conversationId: savedId, memory, isTutor, debug, trace, ...(commit ? { commit } : {}), ...(p.engine ? { engine: openFile ? 'open' as const : treePlayed ? 'tree' as const : 'production' as const } : {}) };
}

