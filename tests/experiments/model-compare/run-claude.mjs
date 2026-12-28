// Same minimal Doña Chela prompt as the Gemini Live run (2026-12-23), sent to Claude as plain text turns.
// No Fuori code, no reply format. Reads ANTHROPIC_API_KEY from .env.local; never prints it.
//   NODE_USE_ENV_PROXY=1 node run-claude.mjs <run-name>
import fs from 'node:fs';
const here = new URL('.', import.meta.url).pathname;
const env = fs.readFileSync(here + '../../../.env.local', 'utf8');
const key = (env.match(/^ANTHROPIC_API_KEY=(.*)$/m)?.[1] ?? '').trim().replace(/^["']|["']$/g, '');
if (!key) { console.error('no ANTHROPIC_API_KEY in .env.local'); process.exit(1); }
const model = process.env.MODEL || 'claude-sonnet-5-5';
const system = fs.readFileSync(here + 'chela-prompt.txt', 'utf8').trim();
const lines = JSON.parse(fs.readFileSync(here + 'learner-lines.json', 'utf8'));
const name = process.argv[2] || 'run';
const messages = []; const out = []; let tin = 0, tout = 0;
for (const said of lines) {
  messages.push({ role: 'user', content: said });
  const t0 = Date.now();
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model, max_tokens: 400, system, messages }),
  });
  const j = await res.json();
  if (!res.ok) { console.error('API error', res.status, JSON.stringify(j).slice(0, 400)); process.exit(1); }
  const text = j.content.filter((c) => c.type === 'text').map((c) => c.text).join('').trim();
  tin += j.usage.input_tokens; tout += j.usage.output_tokens;
  messages.push({ role: 'assistant', content: text });
  out.push(`Learner: ${said}\nChela: ${text}\n(${Date.now() - t0} ms)`);
}
const report = `model: ${model}\ninput tokens: ${tin}, output tokens: ${tout}\n\n` + out.join('\n\n') + '\n';
fs.writeFileSync(here + `claude-${name}.txt`, report);
console.log(report);
