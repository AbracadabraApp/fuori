// Can the phone send text mid-visit on a minted token? (2026-12-29, todo 10.) Mirrors LiveVisit.swift: constrained endpoint with the token,
// setup {model}, first turn as realtimeInput.text; then a learner line plus an app note as text after her first turn. Reads her output
// transcript and any end_visit call. One visit, a few cents. COUNTRY=es-mx npx tsx --env-file-if-exists=.env.local tests/experiments/live-token-text.mts
import { cities } from '@/content';
import { characterForPlace } from '@/lib/characters/for-place';
import { mintLiveToken } from '@/lib/live-session';

// node args: [note text] [which character, by index in the city's places that have one]
const city = cities.find((c) => c.id === 'cdmx') ?? cities[0];
const withPerson = city.places.filter((p) => characterForPlace(city, p));
const place = withPerson[Number(process.argv[3] ?? 0)];
const person = characterForPlace(city, place)!;
const live = await mintLiveToken(person, 0);
const ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=${live.token}`);
const log = (s: string) => console.log(s);
let text = '', turn = 0, sentNote = false;
const note = process.argv[2] ?? 'the visit is almost over. Wrap it up now with a short, warm goodbye and invite them back for a specific reason.';
const NOTE = `I'll have a taco, thanks.\n\n(Note from the app: ${note})`;
const AFTER = ['Okay, sure.'];
const done = new Promise<void>((resolve) => {
  const t = setTimeout(() => { log('TIMEOUT'); ws.close(); resolve(); }, 60_000);
  ws.addEventListener('open', () => { ws.send(JSON.stringify({ setup: { model: live.model } })); log(`character: ${person.name}`); });
  ws.addEventListener('close', (e) => { log(`closed ${e.code} ${e.reason}`); clearTimeout(t); resolve(); });
  ws.addEventListener('error', () => log('socket error'));
  ws.addEventListener('message', async (ev) => {
    const raw = ev.data instanceof Blob ? await ev.data.text() : String(ev.data);
    const m = JSON.parse(raw);
    if (m.setupComplete) { log('setupComplete; sending first turn'); ws.send(JSON.stringify({ realtimeInput: { text: live.firstTurn } })); }
    const sc = m.serverContent;
    if (sc?.outputTranscription?.text) text += sc.outputTranscription.text;
    if (m.toolCall) { log(`TOOL CALL: ${JSON.stringify(m.toolCall.functionCalls?.map((f: { name: string }) => f.name))}`); ws.send(JSON.stringify({ toolResponse: { functionResponses: m.toolCall.functionCalls.map((f: { id: string; name: string }) => ({ id: f.id, name: f.name, response: { ok: true } })) } })); }
    if (sc?.turnComplete) {
      turn++; log(`TURN ${turn}: ${text.trim()}`); text = '';
      if (!sentNote) { sentNote = true; log('sending learner line + app note as text'); ws.send(JSON.stringify({ realtimeInput: { text: NOTE } })); }
      else if (AFTER.length) { const said = AFTER.shift()!; log(`sending: ${said}`); ws.send(JSON.stringify({ realtimeInput: { text: said } })); }
      else { ws.close(); clearTimeout(t); resolve(); }
    }
    if (m.error || m.goAway) log(`SERVER: ${JSON.stringify(m).slice(0, 300)}`);
  });
});
await done;
process.exit(0);
