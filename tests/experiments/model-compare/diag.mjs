import fs from 'node:fs';
const here = new URL('.', import.meta.url).pathname;
const env = fs.readFileSync(here + '../../../.env.local', 'utf8');
const key = (env.match(/^ANTHROPIC_API_KEY=(.*)$/m)?.[1] ?? '').trim().replace(/^["']|["']$/g, '');
console.log('key present:', !!key, 'length:', key.length, 'looks like sk-ant:', key.startsWith('sk-ant-'), 'has whitespace:', /\s/.test(key));
const res = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST',
  headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
  body: JSON.stringify({ model: 'claude-sonnet-5-5', max_tokens: 5, messages: [{ role: 'user', content: 'hi' }] }) });
console.log('status', res.status);
for (const h of ['server','via','content-type','request-id','x-should-retry','cf-ray']) console.log(h + ':', res.headers.get(h));
console.log('body:', (await res.text()).slice(0, 200));
