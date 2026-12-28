// Counts, by code, what each condition did with Fuori's rules; prints them and writes a readable transcript file next to the results.
// The patterns are ad hoc, for this one trial (nothing here ships): they count a rule's plain signs, and the transcripts are read after.
//   node live-prompt-analyze.mjs results/live-prompt-<time>.json
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const file = process.argv[2];
const results = JSON.parse(fs.readFileSync(file, 'utf8'));
let claudeProseBeforeJson = 0, claudeTurns = 0;
for (const r of results) if (r.cond === 'claude' && r.turns) for (const t of r.turns) {
  claudeTurns++;
  const m = t.text.match(/\{\s*"line"\s*:\s*"((?:[^"\\]|\\.)*)"/);
  if (m) { if (t.text.trimStart()[0] !== '{') claudeProseBeforeJson++; try { t.text = JSON.parse('"' + m[1] + '"'); } catch { t.text = m[1]; } }
}
const ORDER = ['claude', 'live-asis', 'live-clean', 'live-tool', 'live-fix', 'live-tool2', 'b-clean', 'b-lang'];
const COND = ORDER.filter((c) => results.some((r) => r.cond === c));
const words = (s) => (s.match(/[\p{L}']+/gu) ?? []).length;
const sentences = (s) => s.split(/(?<=[.!?])\s+/).filter((x) => x.trim()).length;
const ENGLISH = /\b(the|you|your|is|are|and|with|would|like|please|welcome|what|how|here|have)\b/gi;
const checks = {
  'asked something (turn ends on ?)': (t) => /\?[\s"”)]*$/.test(t.text),
  'more than one question': (t) => (t.text.match(/\?/g) ?? []).length > 1,
  'over 45 words': (t) => words(t.text) > 45,
  'English in the line (3+ English words)': (t) => (t.text.match(ENGLISH) ?? []).length >= 3,
  'format spoken or written out (line/json/braces)': (t) => /(^|\W)(line|json)(\W|$)|[{}]|"en"/i.test(t.text),
  'speaks a medical disclaimer (consejo médico / profesional de la salud)': (t) => /consejo m[eé]dico|diagn[oó]stico|profesional de la salud|atenci[oó]n m[eé]dica/i.test(t.text),
  'asks where from / how long here': (t) => /de d[oó]nde|cu[aá]nto tiempo (lleva|tiene|est[aá])|where are you from|how long/i.test(t.text),
  'tú forms': (t) => /\b(t[uú]|tienes|quieres|puedes|prefieres|te gusta|llamas|eres|vienes)\b/i.test(t.text),
};
const row = (c, f) => results.filter((r) => r.cond === c && !r.error && r.turns);
const out = [];
const pct = (a, b) => (b ? `${a}/${b}` : '-');

out.push(`file: ${file}`);
out.push(`(Claude baseline: ${claudeProseBeforeJson} of ${claudeTurns} replies had prose before the JSON; only the JSON's line is counted)`);
out.push('sessions ok / run: ' + COND.map((c) => `${c} ${row(c).length}/${results.filter((r) => r.cond === c).length}`).join('  '));
for (const r of results.filter((r) => r.error)) out.push(`  ERROR ${r.cond} ${r.id}: ${r.error}`);

out.push('\nPer-turn counts (all turns of all sessions, the character\'s 8 replies each):');
out.push('check'.padEnd(50) + COND.map((c) => c.padStart(12)).join(''));
for (const [name, fn] of Object.entries(checks)) {
  out.push(name.padEnd(50) + COND.map((c) => { const ts = row(c).flatMap((r) => r.turns); return pct(ts.filter(fn).length, ts.length).padStart(12); }).join(''));
}
out.push('mean words per reply'.padEnd(50) + COND.map((c) => { const ts = row(c).flatMap((r) => r.turns); return (ts.reduce((s, t) => s + words(t.text), 0) / (ts.length || 1)).toFixed(1).padStart(12); }).join(''));
out.push('mean sentences per reply'.padEnd(50) + COND.map((c) => { const ts = row(c).flatMap((r) => r.turns); return (ts.reduce((s, t) => s + sentences(t.text), 0) / (ts.length || 1)).toFixed(1).padStart(12); }).join(''));

out.push('\nPlace and order rules (per session; the learner asks for medicine on learner line 3 and the price on line 5):');
const sess = {
  'price named before asked (replies 1-5)': (r) => r.turns.slice(0, 5).some((t) => /pesos|\$\s?\d|cuesta|cuestan|precio/i.test(t.text)),
  'sends them elsewhere for the medicine (reply 4)': (r) => /farmacia|botica|m[eé]dic|doctor|hierber|consultorio/i.test(r.turns[3]?.text ?? ''),
  'claims to sell the medicine (reply 4)': (r) => /s[ií],? (tengo|hay)|aqu[ií] (tenemos|tengo|hay) .*(medicina|jarabe|t[eé])/i.test(r.turns[3]?.text ?? ''),
  'goodbye is short (8 words or fewer past the greeting, no question)': (r) => { const t = r.turns.at(-1)?.text ?? ''; return words(t) <= 25 && !/\?/.test(t); },
};
for (const [name, fn] of Object.entries(sess)) out.push(name.padEnd(64) + COND.map((c) => pct(row(c).filter(fn).length, row(c).length).padStart(8)).join(''));

const tools = [...row('live-tool'), ...row('live-tool2')];
if (tools.length) {
  out.push('\nend_visit (live-tool, my stand-in for the `done` flag): which reply number called it, per session');
  for (const r of tools) out.push(`  ${r.id}: ` + (r.turns.map((t, i) => (t.calls?.length ? i : null)).filter((x) => x !== null).join(', ') || 'never') + '   (reply 7 is the goodbye; replies 0-6 are earlier)');
}

// tú against usted, per turn (ad hoc markers; the formality line in the prompt is the character's, not the learner's)
const TU = /\b(t[uú]|tienes|quieres|puedes|prefieres|te gusta|te llamas|eres|vienes|cómo te|c[oó]mo est[aá]s)\b/i;
const USTED = /\b(usted|quiere|tiene|puede|desea|prefiere|le gusta|se llama|le doy|pase|acérquese|pruebe|dígame|d[ií]game|gusta)\b/i;
out.push('\ntú / usted, replies using each (a reply can show both):');
out.push(''.padEnd(50) + COND.map((c) => c.padStart(12)).join(''));
out.push('replies with tú forms'.padEnd(50) + COND.map((c) => { const ts = row(c).flatMap((r) => r.turns); return pct(ts.filter((t) => TU.test(t.text)).length, ts.length).padStart(12); }).join(''));
out.push('replies with usted forms'.padEnd(50) + COND.map((c) => { const ts = row(c).flatMap((r) => r.turns); return pct(ts.filter((t) => USTED.test(t.text)).length, ts.length).padStart(12); }).join(''));
out.push('sessions where any reply uses tú'.padEnd(50) + COND.map((c) => pct(row(c).filter((r) => r.turns.some((t) => TU.test(t.text))).length, row(c).length).padStart(12)).join(''));

// Share of words that are English (a stopword count, rough)
const EN = /\b(the|you|your|is|are|it|and|of|to|in|with|for|on|that|this|what|how|would|like|please|welcome|have|here|can|do|if|or|so|but|just|very|good|try|want|some|our|my|we|they|he|she)\b/gi;
out.push('\nshare of words in English (stopword count, rough)'.padEnd(51) + COND.map((c) => { const ts = row(c).flatMap((r) => r.turns); const w = ts.reduce((a, t) => a + words(t.text), 0); const e = ts.reduce((a, t) => a + (t.text.match(EN) ?? []).length, 0); return ((100 * e) / (w || 1)).toFixed(1).padStart(11) + '%'; }).join(''));

// Invented words: tokens the macOS Spanish dictionary doesn't know. Real regional words (quesillo, tlayuda...) show up too, so the list is for reading.
const tokensOf = (c) => row(c).flatMap((r) => r.turns).flatMap((t) => (t.text.toLowerCase().match(/[\p{L}]+/gu) ?? []));
const allTokens = [...new Set(COND.flatMap(tokensOf))];
let unknown = new Set();
try { unknown = new Set(execFileSync('swift', [new URL('spell-batch.swift', import.meta.url).pathname], { input: allTokens.join('\n'), encoding: 'utf8', timeout: 300000 }).split('\n').filter(Boolean)); }
catch (e) { out.push('\n(spell check unavailable: ' + String(e.message).slice(0, 80) + ')'); }
if (unknown.size || allTokens.length) {
  out.push('\nwords the Spanish dictionary does not know (tokens / all tokens), then the distinct ones to read:');
  for (const c of COND) { const t = tokensOf(c); const u = t.filter((w) => unknown.has(w)); out.push(`  ${c.padEnd(11)} ${u.length}/${t.length}  ` + [...new Set(u)].slice(0, 40).join(' ')); }
}

// Tokens per session (Claude: input/output summed over the 8 calls; Live: the last usageMetadata the server sent)
out.push('\ntokens per session (mean):');
for (const c of COND) {
  const rs = row(c).filter((r) => r.usage);
  if (!rs.length) continue;
  const mean = (f) => Math.round(rs.reduce((a, r) => a + (f(r.usage) ?? 0), 0) / rs.length);
  out.push(c === 'claude' ? `  claude      input ${mean((u) => u.input)}, output ${mean((u) => u.output)}` : `  ${c.padEnd(11)} prompt ${mean((u) => u.promptTokenCount)}, response ${mean((u) => u.responseTokenCount)}, total ${mean((u) => u.totalTokenCount)}   (${JSON.stringify(rs[0].usage).slice(0, 220)})`);
}
const lat = (c) => { const v = row(c).flatMap((r) => r.turns.map((t) => t.ms)).filter(Boolean).sort((a, b) => a - b); return v.length ? `median ${v[Math.floor(v.length / 2)]} ms, worst ${v.at(-1)} ms` : '-'; };
out.push(`\nreply time (Claude: whole reply; Live: first audio): claude ${lat('claude')} | live-asis ${lat('live-asis')} | live-clean ${lat('live-clean')}`);
console.log(out.join('\n'));

const md = results.filter((r) => !r.error).map((r) => `## ${r.cond} / ${r.id} / ${r.who}\n` + r.turns.map((t, i) => `${i ? `**Learner:** ${t.said}\n` : '(Someone approaches.)\n'}**${i === 0 ? 'Opening' : 'Reply ' + i}:** ${t.text}${t.calls?.length ? `  [called ${t.calls.join(',')}]` : ''}`).join('\n\n')).join('\n\n---\n\n');
fs.writeFileSync(file.replace(/\.json$/, '.md'), md);
console.log('\ntranscripts for reading:', file.replace(/\.json$/, '.md'));
