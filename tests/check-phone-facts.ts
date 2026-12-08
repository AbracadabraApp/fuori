import assert from 'node:assert/strict';
import { phoneFacts, turnIdFact } from '@/lib/phone-facts';

const req = (h: Record<string, string>) => new Request('http://x/v1/turn', { headers: h });

assert.deepEqual(turnIdFact(req({})), {}, 'no header, no fact');
assert.deepEqual(turnIdFact(req({ 'x-fuori-turn': '6530afa9-3' })), { turnId: '6530afa9-3' });
assert.deepEqual(turnIdFact(req({ 'x-fuori-turn': 'new-0' })), { turnId: 'new-0' });
assert.deepEqual(turnIdFact(req({ 'x-fuori-turn': 'a b"x"' })), {}, 'a malformed id is left out of the log');
assert.deepEqual(phoneFacts(req({ 'x-fuori-turn': 'abc-2', 'x-fuori-last-wait': '2380', 'x-fuori-last-voice': 'fallback' })), { turnId: 'abc-2', lastWaitMs: 2380, lastVoice: 'fallback' });
assert.deepEqual(phoneFacts(req({ 'x-fuori-last-wait': 'soon', 'x-fuori-last-voice': 'robot' })), {}, 'wait and voice must be a number and one of two words');
assert.deepEqual(phoneFacts(req({ 'x-fuori-last-wait': '-5' })), {});
assert.deepEqual(phoneFacts(req({ 'x-fuori-last-wait': '0' })), { lastWaitMs: 0 }, 'zero is a wait');
console.log('OK: the phone\'s turn id, last wait and last voice reach the log only when well formed');
