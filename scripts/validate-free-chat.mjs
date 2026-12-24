// Offline contract tests. Never send requests to the provider or require a real key.
import assert from 'node:assert/strict';
import { onRequestPost } from '../functions/api/chat.js';

const model = 'glm-4.7-flash';
const messages = [{ role: 'user', content: 'test' }];
const events = 'data: {"choices":[{"delta":{"content":"OK"}}]}\n\ndata: [DONE]\n\n';
const calls = [];
async function post(input, key = 'fixture') {
  const request = new Request('https://1-design-lab.com/api/chat', {
    method: 'POST', body: JSON.stringify(input)
  });
  return onRequestPost({ request, env: { GLM_KEY: key } });
}

const originalFetch = globalThis.fetch;
try {
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options, body: JSON.parse(options.body) });
    return new Response(events);
  };
  for (const input of [
    null, { messages: [null] }, { messages: [{ role: 'user', content: [] }] },
    { messages, model: 'glm-5.3' }, { messages, model: 'unlisted-model' }
  ]) assert.equal((await post(input)).status, 400);
  assert.equal((await post({ messages }, '')).status, 503);
  assert.equal((await post({ messages: [{ role: 'user', content: 'a'.repeat(8001) }] })).status, 413);
  assert.equal(calls.length, 0);

  for (const requested of [undefined, 'glm-4-flash', model]) {
    const response = await post({
      model: requested,
      messages: [{ ...messages[0], tool_calls: ['ignore'] }],
      tools: [{ type: 'web_search' }], max_tokens: 10000
    }, ' GLM_KEY="Bearer fixture" ');
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('X-Requested-Model'), model);
    assert.equal(await response.text(), events);
    const { url, options, body } = calls.at(-1);
    assert.equal(url, 'https://open.bigmodel.cn/api/paas/v4/chat/completions');
    assert.equal(options.headers.Authorization, 'Bearer fixture');
    assert.equal(options.redirect, 'manual');
    assert.deepEqual(body, {
      model, messages, temperature: 0.7, thinking: { type: 'disabled' }, max_tokens: 800, stream: true
    });
  }
  assert.equal(calls.length, 3);

  globalThis.fetch = async () => Response.json({ error: { code: '1000', message: 'private' } }, { status: 401 });
  const error = await post({ messages, model });
  assert.equal(error.status, 424);
  assert.deepEqual(await error.json(), { error: 'model_unavailable', status: 401, code: '1000' });
  globalThis.fetch = async () => { throw Error('network'); };
  assert.equal((await post({ messages, model })).status, 424);
  console.log('Free model, input restrictions, stream and failure handling passed offline.');
} finally {
  globalThis.fetch = originalFetch;
}
