// A look (2026-11-25): the square or street each church place stands on, one Claude call, saved to a JSON file.
//   COUNTRY=es-mx npx tsx --env-file=.env.local tests/experiments/church-squares.mts <out.json>
import { writeFileSync } from 'fs';
import { cities } from '@/content';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';

const KINDS = ['church', 'chiesa'];
const list = cities.flatMap((c) => c.places.filter((p) => KINDS.includes(p.kind)).map((p) => ({ id: p.id, city: c.name, name: p.name })));
const res = await anthropic.messages.create({
  model: CLAUDE_MODEL,
  max_tokens: 4000,
  messages: [{ role: 'user', content: `For each church below, give the real square or street it stands on, as a short phrase starting with "on" (for example "on the Piazza Ducale" or "on Via del Duomo"). Answer with a JSON object only, id -> phrase, in the language of the place name.\n${JSON.stringify(list)}` }],
});
logUsage('church-squares', res);
const text = replyText(res);
const json = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
writeFileSync(process.argv[2], JSON.stringify(json, null, 2));
console.log(Object.keys(json).length, 'of', list.length);
