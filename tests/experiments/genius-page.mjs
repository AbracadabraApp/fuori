// The genius loop's page (2026-11-29): every round's change, kept or dropped, with the counts, the final prompt and its visits.
//   node tests/experiments/genius-page.mjs tests/experiments/results/genius-loop-<stamp>.json > page.html
import { readFileSync } from 'node:fs';
const rounds = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const kept = rounds.filter((r) => r.kept);
const best = kept.at(-1);
const levels = [1, 3, 6];
const countRow = (r) => `<tr class="${r.round === 0 ? '' : r.kept ? 'kept' : 'dropped'}"><td>${r.round === 0 ? 'Start' : `Round ${r.round}`}</td><td>${r.round === 0 ? '' : r.kept ? '<span class="pill k">Kept</span>' : '<span class="pill d">Dropped</span>'}</td><td class="num">${r.counts.learnerQs} of ${r.counts.questions}</td><td class="num">${r.counts.yesNo}</td><td class="num">${r.counts.choice ?? '–'}</td><td class="num">${r.counts.levelScore} of ${r.counts.levelMax}</td><td class="num">${r.counts.cutoffs}</td>${r.counts.quiz !== undefined ? `<td class="num">${r.counts.quiz} of ${r.counts.forks}</td><td class="num">${r.counts.level1Words}</td><td class="num">${r.counts.format}</td><td class="num">${r.counts.reintro + r.counts.askedKnown}</td><td class="num">${r.counts.noGoodbye + r.counts.short}</td>` : ''}<td class="num">${r.counts.medianSeconds}s / ${r.counts.maxSeconds}s</td></tr>`;
const roundCard = (r) => r.round === 0 ? '' : `<article class="round ${r.kept ? 'kept' : 'dropped'}"><header><h3>Round ${r.round}</h3>${r.kept ? '<span class="pill k">Kept</span>' : '<span class="pill d">Dropped</span>'}</header>
${r.note ? `<p class="note">${esc(r.note)}</p>` : ''}
${r.change ? `<p><span class="label">Change</span> ${esc(r.change)}</p><p><span class="label">Why</span> ${esc(r.why)}</p><p><span class="label">Expected</span> ${esc(r.expect)}</p>` : ''}
${r.better ? `<p><span class="label">Counts</span> better: ${esc(r.better.join(', ') || 'none')}; worse: ${esc(r.worse.join(', ') || 'none')}</p>` : ''}
${(r.added ?? []).length ? `<div class="diff"><p class="label">Sentences added</p>${r.added.map((s) => `<p class="add">${esc(s)}</p>`).join('')}</div>` : ''}
${(r.removed ?? []).length ? `<div class="diff"><p class="label">Sentences removed</p>${r.removed.map((s) => `<p class="rem">${esc(s)}</p>`).join('')}</div>` : ''}
</article>`;
const perLevel = (c) => Object.entries(c.perLevel).map(([n, b]) => `<tr><td>${esc(n)}</td>${levels.map((l) => `<td class="num">${b[l]?.sentence ?? '–'} / ${b[l]?.answer ?? '–'}</td>`).join('')}</tr>`).join('');
const unbrace = (l) => l.replace(/\{([^{}|]*)\|([^{}]*)\}/g, (_m, a, b) => `${a.trim()} — ${b.trim()}`).replace(/\*/g, '');
const visitHtml = (v) => `<article class="visit"><h4>${esc(v.name)} · level ${v.level}${v.returning ? ' · return visit' : ''}</h4><p class="meta">${Math.round(v.ms / 1000)} s · ${v.outTokens} tokens${v.stop === 'max_tokens' ? ' · cut off' : ''}${v.said ? ' · as heard at this step' : ''}</p>${v.returning ? `<p class="x">${esc(v.meeting)}</p>` : ''}${esc(v.said ? v.said.split('\n').map((l) => /^\s*\**(A|B)\**\s*:/.test(l) ? unbrace(l) : l).join('\n') : v.text).split('\n').filter((l) => l.trim()).map((l) => { const m = l.match(/^\s*\**(RA|RB|C|A|B)\**\s*[:.)]/); const cls = m ? ({ C: 'c', A: 'a', B: 'a', RA: 'r', RB: 'r' })[m[1]] : 'x'; return `<p class="${cls}">${l}</p>`; }).join('')}</article>`;
const start = rounds[0];
console.log(`<title>Genius Loop</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Literata:opsz,wght@7..72,400;7..72,600&family=IBM+Plex+Sans+Condensed:wght@500;600&display=swap">
<style>
/* Layout: summary table, then the rounds as a column of cards, then the final prompt and its nine visits in a grid. */
:root { --bg:#f3f5ef; --surface:#fff; --fg:#1f2620; --muted:#5d685f; --line:#d5dccf; --keep:#2f6b5a; --keep-bg:#e3efe8; --drop:#8a4b2a; --drop-bg:#f6e8df; --c:#1f2620; --a:#5c4a8a; --r:#4d5b50;
  --serif:"Literata",Georgia,serif; --label:"IBM Plex Sans Condensed","Arial Narrow",sans-serif; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --bg:#161b17; --surface:#1f2621; --fg:#e4e9e1; --muted:#9aa69c; --line:#334037; --keep:#7cc2ab; --keep-bg:#1f3a30; --drop:#e9a27c; --drop-bg:#3d2a20; --c:#e4e9e1; --a:#c4b3ec; --r:#b3c0b6; color-scheme: dark } }
:root[data-theme="dark"] { --bg:#161b17; --surface:#1f2621; --fg:#e4e9e1; --muted:#9aa69c; --line:#334037; --keep:#7cc2ab; --keep-bg:#1f3a30; --drop:#e9a27c; --drop-bg:#3d2a20; --c:#e4e9e1; --a:#c4b3ec; --r:#b3c0b6; color-scheme: dark }
body { background:var(--bg); color:var(--fg); font:16px/1.55 var(--serif); }
.wrap { max-width:1180px; margin:0 auto; padding-inline:16px; padding-block:28px 64px; display:grid; gap:32px; }
h1 { font-size:1.9rem; margin:0; text-wrap:balance; } h2 { font-size:1.3rem; margin:0 0 10px; } h3 { margin:0; font-size:1.05rem; } h4 { margin:0; font-size:1rem; }
.lede { color:var(--muted); max-width:70ch; margin:6px 0 0; }
.label, th { font-family:var(--label); text-transform:uppercase; letter-spacing:.06em; font-size:.76rem; color:var(--muted); }
.tablewrap { overflow-x:auto; background:var(--surface); border:1px solid var(--line); border-radius:6px; }
table { border-collapse:collapse; width:100%; font-variant-numeric:tabular-nums; }
th, td { padding:8px 12px; text-align:left; border-bottom:1px solid var(--line); vertical-align:top; } tr:last-child td { border-bottom:0; }
.num { white-space:nowrap; }
.pill { font-family:var(--label); font-size:.74rem; text-transform:uppercase; letter-spacing:.05em; padding:2px 8px; border-radius:99px; }
.pill.k { color:var(--keep); background:var(--keep-bg); } .pill.d { color:var(--drop); background:var(--drop-bg); }
.rounds { display:grid; gap:14px; }
.round { background:var(--surface); border:1px solid var(--line); border-radius:6px; padding:14px 16px; display:grid; gap:8px; }
.round header { display:flex; gap:10px; align-items:center; }
.round p { margin:0; max-width:80ch; } .note { color:var(--drop); }
.diff { display:grid; gap:4px; } .add { border-left:3px solid var(--keep); padding-left:10px; } .rem { border-left:3px solid var(--drop); padding-left:10px; color:var(--muted); text-decoration:line-through; }
pre { white-space:pre-wrap; font:inherit; background:var(--surface); border:1px solid var(--line); border-radius:6px; padding:14px 16px; margin:0; max-width:80ch; }
.visits { display:grid; grid-template-columns:repeat(auto-fill, minmax(320px, 1fr)); gap:14px; }
.visit { min-width:0; background:var(--surface); border:1px solid var(--line); border-radius:6px; padding:14px 16px; display:grid; gap:6px; align-content:start; }
.visit p { margin:0; font-size:.92rem; } .meta { color:var(--muted); font-family:var(--label); font-size:.78rem; }
.visit .a { color:var(--a); padding-left:12px; } .visit .r { color:var(--r); padding-left:12px; font-size:.88rem; } .visit .x { color:var(--muted); font-size:.85rem; }
</style>
<div class="wrap">
<header><h1>Genius Loop</h1><p class="lede">App Tree’s prompt rewritten by a model, round by round, against nine visits each time (Padre Augusto and Matteo in Lucca, Abel in Zacatecas, each at levels 1, 3 and 6). A rewrite is kept when the counts improve and none gets worse. Goals: questions about the place and the character’s world, not the learner’s life; dialogue that fits the level. Counted by code, roughly, for direction.</p></header>
<section><h2>Rounds</h2><div class="tablewrap"><table><thead><tr><th></th><th></th><th>Questions about the learner</th><th>Yes/no</th><th>Choice questions (X or Y)</th><th>Level fit</th><th>Cut off</th>${rounds[0].counts.quiz !== undefined ? '<th>Quiz forks</th><th>Level 1 words a turn</th><th>Format faults</th><th>Memory faults</th><th>Ending faults</th>' : ''}<th>Time a visit, median / longest</th></tr></thead><tbody>${rounds.map(countRow).join('')}</tbody></table></div>
<p class="lede">Level fit: a point for each character whose average sentence length, and whose average answer length, rises from level 1 to 3 to 6. Counts are the corrected ones (the run’s yes/no check misread “perché” with an accent). Choice questions weren’t one of the loop’s goals, which is how they crept in.</p></section>
<section class="rounds"><h2>What each round changed</h2>${rounds.map(roundCard).join('') || '<p>No rounds.</p>'}</section>
<section><h2>The prompt now (${best.round === 0 ? 'the start: nothing kept' : `round ${best.round}`})</h2><pre>${esc(best.prompt)}</pre></section>
<section><h2>Sentence / answer words by level</h2><div class="tablewrap"><table><thead><tr><th></th><th>Start: L1</th><th>L3</th><th>L6</th></tr></thead><tbody>${perLevel(start.counts)}</tbody></table></div>
${best.round ? `<div class="tablewrap" style="margin-top:10px"><table><thead><tr><th></th><th>Round ${best.round}: L1</th><th>L3</th><th>L6</th></tr></thead><tbody>${perLevel(best.counts)}</tbody></table></div>` : ''}</section>
<section><h2>Its nine visits</h2><div class="visits">${best.visits.map(visitHtml).join('')}</div></section>
<section><h2>The start’s nine visits</h2><div class="visits">${start.visits.map(visitHtml).join('')}</div></section>
</div>`);
