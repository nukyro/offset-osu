import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';

test('Documentation links resolve from the checkout, including five real screenshots', () => {
  const images = new Set<string>();
  for (const file of ['README.md', 'docs/development.md', 'THIRD_PARTY.md']) {
    const doc = readFileSync(file, 'utf8');
    for (const match of doc.matchAll(/(?:\]\(|src=")([^)"\s]+)/g)) {
      const url = match[1];
      if (/^(https?:|#)/.test(url)) continue;
      const path = resolve(dirname(file), url);
      assert.ok(existsSync(path), file + ' → ' + url);
      if (url.endsWith('.jpg')) {
        const bytes = readFileSync(path);
        assert.equal(bytes.readUInt16BE(0), 0xffd8);
        assert.equal(bytes.readUInt16BE(bytes.length - 2), 0xffd9);
        images.add(url);
      }
    }
  }
  assert.ok(images.size >= 5);
});
