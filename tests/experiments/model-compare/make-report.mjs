// Builds report.md from report.template.md and the saved result files, so every number and transcript in it is read from the data.
//   node make-report.mjs
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const here = new URL('.', import.meta.url).pathname;
const R = (f) => JSON.parse(fs.readFileSync(here + 'results/' + f, 'utf8'));
const T = (f) => fs.readFileSync(here + f, 'utf8');
const newest = (re) => fs.readdirSync(here + 'results').filter((x) => re.test(x)).sort().pop();

const fMain = 'live-prompt-2026-12-24-05-15.json', fArms = 'live-prompt-2026-12-24-05-23.json';
const fAbc = newest(/^identity-2\d{3}-.*\.json$/), fDe1 = newest(/^identity-de-.*\.json$/), fDe2 = newest(/^identity-phrases-.*\.json$/), fSteer = newest(/^identity-steer-.*\.json$/), fOpen = newest(/^identity-open-.*\.json$/);

const analyze = (f) => execFileSync('node', [here + 'live-prompt-analyze.mjs', here + 'results/' + f], { encoding: 'utf8', timeout: 500_000 })
  .replace(/\n*transcripts for reading:.*\n?$/, '').replaceAll(here, '').trim();

// ---------- prompts ----------
const lp = JSON.parse(T('live-prompts.json'));
const prodI = lp.find((p) => p.id === 'lupe-quesadillera-intermediate').system;
const prodB = lp.find((p) => p.id === 'lupe-quesadillera-beginner').system;
const jsonBlock = prodI.match(/Respond with JSON:\n\{[^\n]*\}/)[0];
const A = T('identity-a-character-teaches.txt').trim(), B = T('identity-b-teacher-plays-character.txt').trim(), C = T('identity-c-character-with-teaching-job.txt').trim();
const steerSrc = T('identity-test-steer.mjs');
const notesF = steerSrc.match(/const NOTES = \{([\s\S]*?)\n\};/)[1].split('\n').map((l) => l.trim()).filter(Boolean)
  .map((l) => { const m = l.match(/^(\d+): "(.*)",?$/); return m ? `- After learner line ${Number(m[1]) + 1} (reply ${m[1]}): "${m[2].replace(/\\"/g, '"')}"` : null; }).filter(Boolean).join('\n');

// ---------- counting (the same patterns as run during the tests) ----------
const MEAN1 = /(significa|signica|means|decimos|se dice|en español|you say|usted dice|para decir|\bis (called|the)|are grasshoppers|\*[^*]+\*[^.]{0,20}\b(cheese|grasshopper|city)|, (the )?(city|cheese|grasshoppers?)\b|que significa)/i;
const ELIC1 = /(\bd[ií]g(a|alo|ame|an)\b|dígalo|repit|conmigo|puede decir|inténtelo|anímese|can you say|say it|a ver, (dí|dig))/i;
const MEAN2 = /(que significa|which means|that means|it means|significa|means|, que es \*|, that is)/i;
const EN2 = /\b(the|you|your|is|are|it|and|of|to|with|for|that|this|what|how|would|like|here|can|do|if|or|so|but|just|very|good|try|want|some|our|my|we)\b/gi;
const EN1 = /\b(the|you|is|it|can|my|that means|how much)\b/i;
const TU = /\b(te preocupes|quieres|puedes|tienes|dime|puedes decir)\b/i;
const median = (v) => { v = v.filter(Boolean).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : null; };

function tableAbc() {
  const runs = R(fAbc).filter((r) => r.turns);
  const rows = { all: {}, un: {}, eall: {}, eun: {}, en: {}, tu: {}, ms: {} };
  for (const a of 'ABC') {
    const rs = runs.filter((r) => r.arm === a);
    let m = 0, mu = 0, e = 0, eu = 0, en = 0, tu = 0; const ms = [];
    for (const r of rs) r.turns.forEach((t, i) => {
      ms.push(t.ms); if (EN1.test(t.text)) en++; if (TU.test(t.text)) tu++;
      if (i === 0) return;
      const asked = i === 4 || i === 6;
      if (MEAN1.test(t.text)) { m++; if (!asked) mu++; }
      if (ELIC1.test(t.text)) { e++; if (!asked) eu++; }
    });
    rows.all[a] = m; rows.un[a] = mu; rows.eall[a] = e; rows.eun[a] = eu; rows.en[a] = en; rows.tu[a] = tu; rows.ms[a] = median(ms);
  }
  const line = (label, o, suf = '') => `| ${label} | ${o.A}${suf} | ${o.B}${suf} | ${o.C}${suf} |`;
  return ['| Count by pattern (3 runs per arm; replies 1–9 = 27 per arm unless noted) | A | B | C |', '|---|---|---|---|',
    line('Replies giving a Spanish phrase with its meaning, all', rows.all), line('…of those, unasked (not replies 4 and 6)', rows.un),
    line('Replies getting the learner to say something in Spanish, all', rows.eall), line('…of those, unasked', rows.eun),
    line('Replies containing English words (of 30, replies 0–9)', rows.en), line('Replies with tú forms (of 30)', rows.tu), line('Median first audio, ms', rows.ms)].join('\n');
}
function tableDe() {
  const out = ['| Version | Arm | Replies with phrase + meaning (of 27) | Per visit | English share of words | Replies mentioning an earlier phrase |', '|---|---|---|---|---|---|'];
  for (const [label, f] of [['1 (word or phrase)', fDe1], ['2 (phrases only)', fDe2]]) {
    const runs = R(f).filter((r) => r.turns);
    for (const a of ['D', 'E']) {
      const rs = runs.filter((r) => r.arm === a).sort((x, y) => x.run - y.run); let m = 0, tot = 0, en = 0, words = 0, ret = 0; const per = [];
      for (const r of rs) { let p = 0; r.turns.forEach((t, i) => { if (i === 0) return; tot++; if (MEAN2.test(t.text)) { m++; p++; } words += t.text.split(/\s+/).length; en += (t.text.match(EN2) || []).length; if (/remember|se acuerda|earlier|antes|otra vez/i.test(t.text)) ret++; }); per.push(p); }
      out.push(`| ${label} | ${a} | ${m}/${tot} | ${per.join(', ')} | ${(100 * en / words).toFixed(0)}% | ${ret} |`);
    }
  }
  return out.join('\n');
}
function tableSteer() {
  const runs = R(fSteer).filter((r) => r.turns);
  const ES = /qué es esto/i, CC = /cuánto cuesta/i, MEAN = /(significa|signica|means|what is this|how much|se dice|you can say|puede decir|usted dice|diga|dice:)/i;
  const out = ['| Run | Reply 1 teaches ¿Qué es esto? | Reply 6 teaches ¿Cuánto cuesta? | Reply 8 asks what it was | Replies teaching on the 6 no-teach turns (2, 3, 4, 5, 7, 9) |', '|---|---|---|---|---|'];
  runs.forEach((r, k) => { const t = r.turns.map((x) => x.text);
    const stray = [2, 3, 4, 5, 7, 9].filter((i) => MEAN.test(t[i]) || ES.test(t[i]) || CC.test(t[i])).length;
    out.push(`| ${k + 1} | ${ES.test(t[1]) ? 'yes' : 'no'} | ${CC.test(t[6]) ? 'yes' : 'no'} | ${/(se acuerda|acuerdas|qué es|recuerda)/i.test(t[8]) ? 'yes' : 'no'} | ${stray} |`); });
  return out.join('\n');
}
function tableOpen() {
  const runs = R(fOpen).filter((r) => r.turns);
  const QE = /qué es esto/i, CC = /cuánto cuesta/i, MEAN = /(significa|means|what is this|how much)/i;
  const out = ['| Run | Replies containing ¿Qué es esto? | Replies containing ¿Cuánto cuesta? | Replies giving an English meaning |', '|---|---|---|---|'];
  runs.forEach((r, k) => { const t = r.turns.map((x) => x.text); const idx = (re) => t.map((x, i) => (re.test(x) ? i : -1)).filter((i) => i >= 0).join(', ') || 'none'; out.push(`| ${k + 1} | ${idx(QE)} | ${idx(CC)} | ${idx(MEAN)} |`); });
  return out.join('\n');
}

// ---------- transcripts ----------
const demote = (s) => s.replace(/^## /gm, '#### ');
const idTranscripts = (f, title) => `### ${title}\n\n` + demote(T('results/' + f.replace(/\.json$/, '.md')));
const trMain = demote(T('results/' + fMain.replace(/\.json$/, '.md'))), trArms = demote(T('results/' + fArms.replace(/\.json$/, '.md')));
const trId = [
  idTranscripts(fAbc, 'C.1 Arms A, B, C'),
  idTranscripts(fDe1, 'C.2 Arms D and E, version 1 (word or phrase)'),
  idTranscripts(fDe2, 'C.3 Arms D and E, version 2 (phrases only)'),
  idTranscripts(fSteer, 'C.4 Arm F (system prompt A plus per-turn notes written by code)'),
  idTranscripts(fOpen, 'C.5 Arm G (system prompt A plus one fact about the learner)'),
].join('\n\n---\n\n');

const fill = {
  ANALYZE_MAIN: analyze(fMain), ANALYZE_ARMS: analyze(fArms),
  PROMPT_PROD_INTERMEDIATE: prodI, PROMPT_PROD_BEGINNER: prodB, JSON_BLOCK: jsonBlock,
  PROMPT_A: A, PROMPT_B: B, PROMPT_C: C, NOTES_F: notesF,
  TABLE_ABC: tableAbc(), TABLE_DE: tableDe(), TABLE_STEER: tableSteer(), TABLE_OPEN: tableOpen(),
  TRANSCRIPTS_MAIN: trMain, TRANSCRIPTS_ARMS: trArms, TRANSCRIPTS_ID: trId,
};
let out = T('report.template.md');
for (const [k, v] of Object.entries(fill)) { if (!out.includes(`{{${k}}}`)) throw new Error('placeholder missing: ' + k); out = out.split(`{{${k}}}`).join(v); }
const left = out.match(/\{\{[A-Z_]+\}\}/g);
if (left) throw new Error('unfilled: ' + left.join(', '));
fs.writeFileSync(here + 'report.md', out);
console.log('report.md', (out.length / 1000).toFixed(0) + ' KB,', out.split('\n').length, 'lines; sources:', [fMain, fArms, fAbc, fDe1, fDe2, fSteer, fOpen].join(', '));
