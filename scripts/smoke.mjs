import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';

// Start the real compiled server on an ephemeral loopback port.
// Keep CI independent of external providers and existing SQLite files.
const server = spawn(process.execPath, ['outputs/Offset/server.mjs', '--memory', '--port=0'], {
  stdio: ['ignore', 'pipe', 'inherit'],
});
const done = once(server, 'exit');
const timeout = setTimeout(() => server.kill(), 15000);
try {
  const lines = createInterface({ input: server.stdout });
  const [line] = await Promise.race([
    once(lines, 'line'),
    done.then(() => {
      throw Error('Server exited before startup');
    }),
  ]);
  const base = line.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];
  assert.ok(base);
  for (const path of [
    '?lang=en',
    'app.css',
    'app.js',
    'menu.webp',
    'favicon.svg',
    'flags/jp.svg',
    'fonts/onest-latin-wght-normal.woff2',
  ]) {
    const response = await fetch(base + path);
    assert.equal(response.status, 200, path);
    assert.ok((await response.arrayBuffer()).byteLength > 0, path);
  }
  const badRequest = await fetch(base + 'api/data?part=scores&id=0&kind=best');
  assert.equal(badRequest.status, 400);
  assert.match(badRequest.headers.get('cache-control') || '', /no-store/);
  const privateFile = await fetch(base + 'schema.sql');
  assert.equal(privateFile.status, 404);
  console.log('Browser bundle, static assets and API validation passed.');
} finally {
  clearTimeout(timeout);
  server.kill();
  await done;
}
