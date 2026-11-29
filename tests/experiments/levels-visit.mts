// A look (2026-11-29, B67): plain visits. The model powers the dialogue in a language-learning app, knows the learner's
// level of six and the character's header (name, age, role, personality, place, day), nothing else: no braces, notes, mix.
// A second call plays a Beginner at that level. LEVELS=1,3,6 PLACES=6 TURNS=8 npx tsx --env-file=.env.local tests/experiments/levels-visit.mts
import { cities } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { withToday } from '@/lib/today';
import { language } from '@/content';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';

const levels = (process.env.LEVELS ?? '1,3,6').split(',').map(Number);
const turns = Number(process.env.TURNS ?? 8);
const want = ['church', 'chiesa', 'museum', 'museo', 'gallery', 'cafe', 'bar', 'market', 'mercato', 'park', 'bakery', 'panificio'];
const all = cities.filter((c) => !c.hidden).flatMap((c) => c.places.filter((p) => !p.hidden && p.characterId).map((p) => ({ city: c.id, place: p.id, kind: p.kind })));
const picked: typeof all = [];
const kinds = new Set<string>();
for (const k of [...want, ...all.map((a) => a.kind)]) { const p = all.find((a) => a.kind === k && !kinds.has(k)); if (p && picked.length < Number(process.env.PLACES ?? 6)) { picked.push(p); kinds.add(k); } }

const frame = (n: number) => `You are powering the dialogue in a language learning app about ${language.card.country}: its language, and its culture, food, traditions, history and the way people really live. The learner talks with a character in a place, in ${language.name}, with English where they need it. The app has six beginner levels, and this learner is on level ${n}.`;
async function say(system: string, messages: { role: 'user' | 'assistant'; content: string }[]) {
  const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: 500, system, messages });
  logUsage('levels-visit', res);
  return replyText(res).trim();
}
const jobs = picked.flatMap((p) => levels.map((n) => ({ ...p, n })));
const stats: Record<number, { turns: number; words: number; like: number; stock: number; visitor: number; q: number }> = {};
let j = 0;
async function worker() {
  while (j < jobs.length) {
    const job = jobs[j++];
    const ch = characterForVisit(job.city, job.place);
    if (!ch) continue;
    const header = `The character: ${ch.name}, ${ch.age}, ${ch.role}. ${withToday(ch.appearance?.setting ?? '', new Date(), job.city, ch.id)} ${ch.personality.traits.join(', ')}.`;
    const charSys = `${frame(job.n)}\n\n${header}\n\nWrite only what the character says next.`;
    const learnSys = `You are playing a learner in a language learning app about ${language.card.country}, on level ${job.n} of six beginner levels. You are talking with ${ch.name}, ${ch.role}. Answer as a real learner at that level could: in few words, sometimes in English, sometimes stuck or wrong. One short line, nothing else.`;
    const said: string[] = [], heard: string[] = [];
    try {
      for (let t = 0; t < turns; t++) {
        const cm = said.flatMap((l, i) => [{ role: 'assistant' as const, content: heard[i] }, { role: 'user' as const, content: l }]);
        const line = await say(charSys, [...(t === 0 ? [] : cm), ...(t === 0 ? [{ role: 'user' as const, content: '(The learner has just come in.)' }] : [])]);
        heard.push(line);
        const lm = heard.flatMap((l, i) => [{ role: 'user' as const, content: l }, ...(said[i] ? [{ role: 'assistant' as const, content: said[i] }] : [])]);
        if (t < turns - 1) said.push(await say(learnSys, lm));
      }
    } catch (e) { console.log(`ERROR ${job.place} L${job.n}: ${(e as Error).message}`); continue; }
    const s = (stats[job.n] ??= { turns: 0, words: 0, like: 0, stock: 0, visitor: 0, q: 0 });
    for (const l of heard) { s.turns++; s.words += l.split(/\s+/).length; if (/Le piace|Ti piace|¿Le gusta|¿Te gusta|Do you like/i.test(l)) s.like++; if (/candel|candle|veladora|\bvela|colore|colori|\bcolor\b|colores|fiori|flower/i.test(l)) s.stock++; if (/prima volta|primera vez|first time|new here|vacanza|holiday|visiting|di passaggio|de visita/i.test(l)) s.visitor++; if (l.includes('?')) s.q++; }
    console.log(`\n##### L${job.n} ${job.place} (${ch.name}, ${ch.role})`);
    heard.forEach((l, i) => { console.log(`  C: ${l.replace(/\n+/g, ' ')}`); if (said[i]) console.log(`  L: ${said[i]}`); });
  }
}
await Promise.all(Array.from({ length: 4 }, worker));
for (const n of levels) { const s = stats[n]; if (s) console.log(`level ${n}: ${s.turns} turns | words/turn ${Math.round(s.words / s.turns)} | with a question ${s.q} | do you like ${s.like} | candles/colours/flowers ${s.stock} | visitor ${s.visitor}`); }
