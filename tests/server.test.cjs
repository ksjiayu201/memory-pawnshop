'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs/promises');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { createInterface } = require('node:readline');
const { setTimeout: delay } = require('node:timers/promises');

test('剧情模式无需模型，游戏文件可读，模型文件和服务端代码不对外提供', { timeout: 15000 }, async (t) => {
  const runtime = await fs.mkdtemp(path.join(os.tmpdir(), 'pawnshop-empty-'));
  const child = spawn(process.execPath, [path.resolve(__dirname, '../server/serve.cjs'), '--no-open'], {
    env: { ...process.env, PAWNSHOP_RUNTIME: runtime },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  const output = createInterface({ input: child.stdout });
  const done = once(child, 'exit');
  t.after(async () => {
    output.close();
    if (child.exitCode === null) child.kill();
    await done;
    await fs.rmdir(runtime);
  });
  let base;
  for await (const line of output) {
    const match = line.match(/http:\/\/127\.0\.0\.1:\d+/);
    if (match) {
      base = match[0];
      break;
    }
  }
  assert.ok(base, '服务没有给出本地地址');
  const get = (p, options = {}) => fetch(base + p, { ...options, signal: AbortSignal.timeout(3000) });
  let state;
  for (let i = 0; i < 20; i++) {
    state = await (await get('/api/ready')).json();
    if (!state.loading) break;
    await delay(50);
  }
  assert.equal(state.shop, 1);
  assert.equal(state.ready, false);
  assert.equal(state.loading, false);
  const index = await get('/');
  assert.equal(index.status, 200);
  assert.match(await index.text(), /<title>记忆当铺/);
  assert.equal((await get('/server/serve.cjs')).status, 404);
  assert.equal((await get('/server/runtime/Qwen3-1.7B-Q4_K_M.gguf')).status, 404);
  assert.equal((await get('/assets/art/title.png', { method: 'HEAD' })).status, 200);
  const audio = await get('/assets/audio/rain.mp3', { headers: { Range: 'bytes=0-10' } });
  assert.equal(audio.status, 206);
  assert.equal((await audio.arrayBuffer()).byteLength, 11);
  const post = { method: 'POST', headers: { Origin: base, 'Content-Type': 'application/json' }, body: '{}' };
  for (const endpoint of ['/api/talk', '/api/guest']) {
    assert.equal((await get(endpoint, post)).status, 503);
    assert.equal(
      (await get(endpoint, { ...post, headers: { ...post.headers, Origin: 'https://example.org' } })).status,
      403,
    );
  }
});
