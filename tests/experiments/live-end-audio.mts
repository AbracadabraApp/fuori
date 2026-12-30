// How to deliver production's Wind down and Close to Live while the learner speaks by voice (2026-12-29, for the turn limit). Spoken learner lines
// (macOS `say`, 16 kHz PCM, streamed at real time then 1.5 s of silence), the note sent as text when the first transcription of the learner's 7th (Wind down)
// or 8th (Close) line arrives, the way the phone would know. Counts her turns between one learner line and the next (more than one = a turn nobody asked for)
// and whether end_visit fires. Half size on purpose. Lines: /private/tmp/claude-501/learner-audio/l1..l8.wav.
//   COUNTRY=es-mx npx tsx --env-file-if-exists=.env.local tests/experiments/live-end-audio.mts [N]
import fs from 'node:fs';
import { cities } from '@/content';
import { characterForPlace } from '@/lib/characters/for-place';
import { mintLiveToken } from '@/lib/live-session';

const N = Number(process.argv[2] ?? 5);
// MODE: X = the note as text when the learner's 7th/8th line is first heard (cuts her reply); Y = a standalone text right after her 7th/8th turn; Z = clientContent with turnComplete false (context, no turn) right after it
const MODE = process.env.MODE ?? 'Z';
const dlg = fs.readFileSync(new URL('../../content/es-mx/prompts/dialogue.md', import.meta.url).pathname, 'utf8');
const note = (h: string) => dlg.match(new RegExp(`## ${h}\\n\\n\`\`\`\\n([\\s\\S]*?)\\n\`\`\``))![1].trim();
const WIND_DOWN = note('Wind down'), CLOSE = note('Close');
const all = cities.flatMap((c) => c.places.map((p) => characterForPlace(c, p)).filter(Boolean));
const people = Array.from({ length: N }, (_, i) => all[Math.floor((i * all.length) / N) + 1]!);
const pcm = (n: number) => fs.readFileSync(`/private/tmp/claude-501/learner-audio/l${n}.wav`).subarray(44);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const CHUNK = 3200; // 100 ms of 16 kHz 16-bit mono

async function run(person: NonNullable<(typeof all)[number]>) {
  const live = await mintLiveToken(person, 0);
  const ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=${live.token}`);
  let text = '', herTurns = 0, endedAt: number | null = null, line = 0, noteSent = false, heard = '';
  const turnsText: string[] = []; const turnAfterLine: Record<number, number> = {}; let linePrior = 0;
  const t0 = Date.now(); const trace = (s: string) => { if (process.env.TRACE) console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s ${person.name.split(' ')[0]} ${s}`); };
  const send = (o: unknown) => { const k = JSON.stringify(o); ws.send(k); };
  await new Promise<void>((res, rej) => { ws.addEventListener('open', () => { send({ setup: { model: live.model } }); }); ws.addEventListener('error', () => rej(new Error('socket'))); ws.addEventListener('message', async (ev) => {
    const m = JSON.parse(ev.data instanceof Blob ? await ev.data.text() : String(ev.data));
    if (m.setupComplete) { send({ realtimeInput: { text: live.firstTurn } }); res(); }
    const sc = m.serverContent;
    if (sc?.interrupted) trace('INTERRUPTED');
    if (sc?.inputTranscription?.text) {
      heard += sc.inputTranscription.text; trace(`line ${line} heard: ${sc.inputTranscription.text}`);
      // the first transcription of the learner's 7th or 8th line: the phone's moment to send the note
      if (MODE === 'X' && !noteSent && (line === 7 || line === 8)) { noteSent = true; send({ realtimeInput: { text: line === 7 ? WIND_DOWN : CLOSE } }); }
    }
    if (sc?.outputTranscription?.text) text += sc.outputTranscription.text;
    if (m.toolCall) { trace('TOOL CALL end_visit'); endedAt = herTurns + 1; send({ toolResponse: { functionResponses: m.toolCall.functionCalls.map((f: { id: string; name: string }) => ({ id: f.id, name: f.name, response: { ok: true } })) } }); }
    if (sc?.turnComplete) { trace(`turn ${herTurns + 1} complete: ${text.trim().slice(0, 140)}`); herTurns++;
      if (MODE !== 'X' && (herTurns === 7 || herTurns === 8)) { const n = herTurns === 7 ? WIND_DOWN : CLOSE; trace('>> NOTE SENT'); send(MODE === 'Y' ? { realtimeInput: { text: n } } : { clientContent: { turns: [{ role: 'user', parts: [{ text: n }] }], turnComplete: false } }); } turnsText.push(text.trim()); text = ''; }
  }); setTimeout(() => rej(new Error('no setup')), 20_000); });
  const waitTurns = async (atLeast: number, ms: number) => { const t0 = Date.now(); while (herTurns < atLeast && Date.now() - t0 < ms) await sleep(100); };
  await waitTurns(1, 30_000);
  for (let n = 1; n <= 8 && endedAt === null; n++) {
    line = n; noteSent = false; linePrior = herTurns;
    const audio = pcm(n);
    for (let i = 0; i < audio.length; i += CHUNK) { send({ realtimeInput: { audio: { data: audio.subarray(i, i + CHUNK).toString('base64'), mimeType: 'audio/pcm;rate=16000' } } }); await sleep(100); }
    for (let i = 0; i < 15; i++) { send({ realtimeInput: { audio: { data: Buffer.alloc(CHUNK).toString('base64'), mimeType: 'audio/pcm;rate=16000' } } }); await sleep(100); }
    await waitTurns(linePrior + 1, 40_000);
    await sleep(2500); // would she speak again unasked?
    turnAfterLine[n] = herTurns - linePrior;
  }
  try { ws.close(); } catch { /* closed */ }
  return { name: person.name, endedAt, turnAfterLine, last: turnsText.slice(-3) };
}
const results = await Promise.all(people.map((p) => run(p).catch((e) => ({ name: p.name, endedAt: null, turnAfterLine: {}, last: [String(e)] }))));
for (const r of results) {
  console.log(`\n=== ${r.name}: end_visit on her turn ${r.endedAt ?? 'never'}; her turns after each learner line: ${JSON.stringify(r.turnAfterLine)}`);
  r.last.forEach((t, i) => console.log(`  ...${i - r.last.length + 1}: ${String(t).slice(0, 260)}`));
}
console.log(`\nend_visit in ${results.filter((r) => r.endedAt).length} of ${results.length}; lines 7-8 with more than one turn: ${results.filter((r) => (r.turnAfterLine as Record<number, number>)[7] > 1 || (r.turnAfterLine as Record<number, number>)[8] > 1).length}`);
process.exit(0);
