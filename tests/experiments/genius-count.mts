// The genius loop's counts (2026-11-30), shared by genius-loop.mts and genius-recount.mts. Rough by design: a look for direction.
export const LEVELS = [1, 3, 6];
export type Visit = { country: string; city: string; place: string; level: number; name: string; header: string; here: string; text: string; stop: string; outTokens: number; ms: number; returning?: boolean };
const strip = (s: string) => s.replace(/\{([^{}|]*)\|[^{}]*\}/g, '$1').replace(/[{}]/g, '').replace(/\[[^\]]*\]|\([^)]*\)/g, ' ').replace(/\*+/g, '').replace(/\s+/g, ' ').trim();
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
const OPEN_IT = /(^|[,:¿]\s*|\b(di|in|a|da|per|con|su)\s+|\b(e|ed|allora|dimmi|ma|tu|lei)\s+)(che cosa|cosa|che|chi|come|dove|quando|perché|qual[ei]?|qual è|quant[oaie])(?=[\s,?'’]|$)|\b(cosa|chi|dove|quando|perché|qual[ei]?|quant[oaie]|come mai)(?=[\s,?'’]|$)/i;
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

const content = (s: string) => strip(s).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').split(/[^\p{L}]+/u).filter((w) => w.length > 3);
// A quiz: both answers only say back what the character's line just told them (Josh's "Dora questions")
function isQuiz(line: string, a: string, b: string) {
  const said = new Set(content(line));
  const share = (x: string) => { const ws = content(x); return ws.length ? ws.filter((w) => said.has(w)).length / ws.length : 0; };
  return share(a) >= 0.6 && share(b) >= 0.6;
}
// The mix's format (scaffolding.md → Level: sentences): every sentence {language | English}, one phrase marked in each
function formatFaults(who: string, text: string) {
  const outside = text.replace(/\{[^{}]*\}/g, '').replace(/[\s.,!?¡¿"“”«»'’:;—-]/g, '');
  const braced = text.match(/\{[^{}]*\}/g) ?? [];
  if (outside.length > 3 || !braced.length) return 1;
  if (braced.some((b) => !b.includes('|'))) return 1;
  if (who !== 'A' && who !== 'B' && !/\*[^*|{}]+\*[^|]*\|[^}]*\*[^*]+\*/.test(text)) return 1;
  return 0;
}
export function countVisits(visits: Visit[]) {
  let quiz = 0, forks = 0, format = 0, reintro = 0, askedKnown = 0, noGoodbye = 0, short = 0;
  const quizEx: string[] = [], reintroEx: string[] = [];
  const l1Words: number[] = [];
  let learnerQs = 0, yesNo = 0, eitherOr = 0, choice = 0, questions = 0, cutoffs = 0, unparsed = 0;
  const openings: string[] = [];
  const learnerEx: string[] = [], yesNoEx: string[] = [];
  const perLevel: Record<string, Record<number, { sentence: number; answer: number }>> = {};
  for (const v of visits) {
    if (v.stop === 'max_tokens') cutoffs++;
    const ls = lines(v.text);
    if (!ls.some((l) => l.who === 'C')) unparsed++;
    for (const l of ls) format += formatFaults(l.who, l.text);
    const trunk = ls.filter((l) => l.who === 'C');
    if (trunk.length < 7) short++;
    if (trunk.length && /\?\s*[})"”»]*\s*$/.test(strip(trunk.at(-1)!.text))) noGoodbye++;
    if (v.level === 1) for (const t of trunk) l1Words.push(words(t.text));
    for (let i = 0; i < ls.length; i++) {
      if (ls[i].who !== 'C' || !questionsIn(ls[i].text).length) continue;
      let j = i + 1; const fork: Record<string, string> = {};
      for (; j < ls.length && ls[j].who !== 'C'; j++) fork[ls[j].who] ??= ls[j].text;
      if (fork.A && fork.B) { forks++; if (isQuiz(ls[i].text, fork.A, fork.B)) { quiz++; quizEx.push(`${v.name} L${v.level}: ${questionsIn(ls[i].text).at(-1)} → ${strip(fork.A)} / ${strip(fork.B)}`); } }
    }
    if (v.returning && trunk[0]) {
      const first = strip(trunk.slice(0, 2).map((t) => t.text).join(' '));
      const given = v.name.split(' ')[0];
      if (new RegExp(`\\b(soy|sono|me llamo|mi chiamo|io sono)\\s+(${given}|padre ${given}|el padre|il parroco)`, 'i').test(first)) { reintro++; reintroEx.push(`${v.name} L${v.level}: ${first.slice(0, 90)}`); }
      for (const t of ls.filter((l) => l.who === 'C')) for (const q of questionsIn(t.text)) if (/c[oó]mo te llamas|come ti chiami|come si chiama lei|c[oó]mo se llama usted/i.test(q)) askedKnown++;
    }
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
  const level1Words = Math.round(avg(l1Words));
  return { quiz, forks, quizEx, format, reintro, reintroEx, askedKnown, noGoodbye, short, level1Words, longLevel1: level1Words > 20 ? 1 : 0, learnerQs, yesNo, eitherOr, choice, formula, formulaEx: formulaOpenings.map(([o, n]) => `${o} ×${n}`), answers: openings.length, questions, levelScore, levelMax: 2 * Object.keys(perLevel).length, cutoffs, unparsed, perLevel, medianSeconds: Math.round(ms[Math.floor(ms.length / 2)] / 1000), maxSeconds: Math.round(ms.at(-1)! / 1000), medianTokens: visits.map((v) => v.outTokens).sort((a, b) => a - b)[Math.floor(visits.length / 2)], learnerEx, yesNoEx };
}
export type Counts = ReturnType<typeof countVisits>;
export function compare(best: Counts, cand: Counts) {
  const better = [cand.quiz < best.quiz && 'quiz questions', cand.format < best.format && 'format faults', cand.reintro + cand.askedKnown < best.reintro + best.askedKnown && 'memory faults', cand.noGoodbye + cand.short < best.noGoodbye + best.short && 'ending faults', cand.level1Words < best.level1Words && best.level1Words > 20 && 'level 1 shorter', cand.learnerQs < best.learnerQs && 'questions about the learner', cand.yesNo < best.yesNo && 'yes/no', cand.cutoffs < best.cutoffs && 'cut-offs', cand.levelScore > best.levelScore && 'level fit', cand.choice < best.choice && 'choice questions', cand.formula < best.formula && 'answers built the same way'].filter(Boolean) as string[];
  const worse = [cand.quiz > best.quiz && 'quiz questions', cand.format > best.format && 'format faults', cand.reintro + cand.askedKnown > best.reintro + best.askedKnown && 'memory faults', cand.noGoodbye + cand.short > best.noGoodbye + best.short && 'ending faults', cand.longLevel1 > best.longLevel1 && 'level 1 too long', cand.learnerQs > best.learnerQs && 'questions about the learner', cand.yesNo > best.yesNo && 'yes/no', cand.cutoffs > best.cutoffs && 'cut-offs', cand.levelScore < best.levelScore && 'level fit', cand.choice > best.choice && 'choice questions', cand.formula > best.formula && 'answers built the same way', cand.unparsed > best.unparsed && 'visits code couldn\'t read'].filter(Boolean) as string[];
  return { kept: better.length > 0 && worse.length === 0, better, worse };
}
