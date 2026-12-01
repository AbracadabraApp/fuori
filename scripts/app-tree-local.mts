// App Tree through the real route (docs/app-tree-plan.md): a new device learner (a Beginner) plays one visit on a
// server with the tree switch's header, saying the first answer back each turn and one line of their own, then the
// saved conversation is read back: each turn's prompt version should be App Tree's.
//   npx tsx scripts/app-tree-local.mts --url=http://localhost:3200 [--place=city/place]
// The server needs a database (DATABASE_URL); the learner and the conversation are deleted afterwards.
import { Pool } from 'pg';
import { cities } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';

const arg = (n: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=').slice(1).join('=');
const base = (arg('url') ?? 'http://localhost:3200').replace(/\/$/, '');
const [cityId, placeId] = (arg('place') ?? '').split('/');
const city = cities.find((c) => c.id === cityId) ?? cities.find((c) => c.places.some((p) => characterForVisit(c.id, p.id)))!;
const place = city.places.find((p) => p.id === placeId) ?? city.places.find((p) => characterForVisit(city.id, p.id))!;

(async () => {
  const reg = (await (await fetch(`${base}/v1/auth/device`, { method: 'POST' })).json()) as { learnerId: string; token: string };
  const headers: Record<string, string> = { Authorization: `Bearer ${reg.token}`, 'Content-Type': 'application/json', 'x-fuori-engine': process.env.ENGINE ?? 'tree', ...(process.env.STEP ? { 'x-fuori-cluster': process.env.STEP } : {}) };
  let conversationId: string | undefined;
  let answers: string[] = [];
  const problems: string[] = [];
  const turn = async (learnerSaid?: string) => {
    const t0 = Date.now();
    const res = await fetch(`${base}/v1/turn`, { method: 'POST', headers: { ...headers, 'x-fuori-id': `app-tree-${Date.now()}` }, body: JSON.stringify({ cityId: city.id, placeId: place.id, conversationId, learnerSaid }) });
    type Reply = { line: string; done?: boolean; parts?: { text: string }[]; engine?: string; question?: { text: string; en: string } };
    const raw = (await res.json()) as Reply & { reply?: Reply; conversationId?: string };
    const body = { reply: raw.reply ?? (raw.line ? raw : undefined), conversationId: raw.conversationId };
    if (!res.ok || !body.reply) { problems.push(`turn ${res.status}: ${JSON.stringify(raw).slice(0, 300)}`); return undefined; }
    if (!learnerSaid) console.log(`(response fields: ${Object.keys(raw).join(', ')})`);
    conversationId = body.conversationId ?? conversationId;
    // The switch is accurate (Josh, 2026-11-30): every turn says App Tree played it
    // The app prints the question when the voice reaches it, found by its text in the line (CharacterBubble.questionStart)
    if (body.reply.question && !body.reply.line.includes(body.reply.question.text)) problems.push(`the question isn't in the line: "${body.reply.question.text}"`);
    if (process.env.SHOW_QUESTION) console.log(`      question: ${JSON.stringify(body.reply.question)}\n      line: ${body.reply.line}`);
    if (body.reply.engine !== 'tree') problems.push(`a turn said engine ${body.reply.engine}, not tree`);
    answers = (body.reply.parts ?? []).map((p) => p.text);
    console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s ${learnerSaid ? `[${learnerSaid}] ` : ''}→ ${body.reply.line.slice(0, 150)}${answers.length ? `\n      answers: ${answers.join(' | ')}` : ''}${body.reply.done ? '  (done)' : ''}`);
    return body.reply;
  };
  console.log(`${base} · ${city.name} · ${place.name}`);
  let r = await turn();
  if (r && answers.length) r = await turn(answers[0]);
  if (r) r = await turn('Sorry, what is that building behind you?');
  for (let i = 0; r && !r.done && i < 10; i++) {
    await new Promise((ok) => setTimeout(ok, 4000)); // the voice's time, so the tree is written as in play
    r = await turn(answers[0]);
  }
  if (r && !r.done) problems.push('the visit never reached its goodbye');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    if (conversationId) {
      const row = (await pool.query('SELECT prompt_version, turns FROM conversations WHERE id = $1', [conversationId])).rows[0];
      const npc = (row?.turns ?? []).filter((t: { who: string }) => t.who === 'npc').length;
      console.log(`saved: ${npc} character turns, prompt version ${row?.prompt_version}`);
      if (!/^app-tree-/.test(row?.prompt_version ?? '')) problems.push(`saved prompt version is ${row?.prompt_version}, not App Tree's`);
      if (npc < 3) problems.push(`only ${npc} character turns saved`);
    } else problems.push('no conversation id came back');
  } finally {
    await pool.query('DELETE FROM conversations WHERE learner_id = $1', [reg.learnerId]).catch(() => undefined);
    await pool.query('DELETE FROM character_memories WHERE learner_id = $1', [reg.learnerId]).catch(() => undefined);
    await pool.query('DELETE FROM learners WHERE id = $1', [reg.learnerId]).catch(() => undefined);
    await pool.end();
  }
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
  console.log('OK: App Tree through /v1/turn');
})().catch((err) => { console.error(err); process.exit(1); });
