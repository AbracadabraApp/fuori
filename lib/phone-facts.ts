/**
 * What the phone says about the turn it is in, for the request's log line (docs/benchmarks.md → Reading the logs; Josh,
 * 2026-12-08: "Why wait for turn id"). Headers the app adds (ios/FuoriKit/Sources/FuoriNetworking/TurnContext.swift):
 *   x-fuori-turn       one id on a turn's transcribe, turn and voice requests: the conversation's first 8 characters (or "new") and the
 *                      turn's number, "6530afa9-3"; logged as turnId on all of them
 *   x-fuori-last-wait  what the phone measured for the turn before: ms from the mic closing to the first sound of the voice; on the
 *                      turn route only; logged as lastWaitMs
 *   x-fuori-last-voice "hosted" or "fallback" (the phone's own voice stepped in); logged as lastVoice
 * Values are checked, not trusted: a header that isn't in the expected shape is left out of the log.
 */
const TURN_ID = /^[0-9a-z-]{1,40}$/i;

export function turnIdFact(request: Request): Record<string, string> {
  const id = request.headers.get('x-fuori-turn');
  return id && TURN_ID.test(id) ? { turnId: id } : {};
}

export function phoneFacts(request: Request): Record<string, string | number> {
  const out: Record<string, string | number> = { ...turnIdFact(request) };
  const wait = Number(request.headers.get('x-fuori-last-wait'));
  if (request.headers.get('x-fuori-last-wait') && Number.isInteger(wait) && wait >= 0 && wait < 10 * 60 * 1000) out.lastWaitMs = wait;
  const voice = request.headers.get('x-fuori-last-voice');
  if (voice === 'hosted' || voice === 'fallback') out.lastVoice = voice;
  return out;
}
