import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = fileURLToPath(new URL('../', import.meta.url));

test('native Gen3 config publishes the existing static Astro build', async () => {
  const config = JSON.parse(await readFile(resolve(root, 'amplify.jsonc'), 'utf8'));

  assert.equal(config.name, 'per-online-course');
  assert.equal(config.deploy.install, 'npm ci');
  assert.equal(config.deploy.build, 'npm run build');
  assert.equal(config.deploy.output_directory, 'dist');

  const output = resolve(root, config.deploy.output_directory);
  for (const page of ['index.html', 'curso/ut-01/index.html', '404.html']) {
    await access(resolve(output, page));
  }
});
