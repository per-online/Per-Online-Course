import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

// Approved seam: generated public HTML and assets, not Astro implementation details.
const artifact = (path) => readFile(new URL(`../dist/${path}`, import.meta.url), 'utf8');

test('anonymous landing explains the Spanish public-theory prototype', async () => {
  const html = await artifact('index.html');

  assert.match(html, /<html[^>]*lang="es"/);
  assert.match(html, /<h1[^>]*>\s*Tu primera singladura/);
  assert.match(html, /11 unidades teóricas serán públicas/);
  assert.match(html, /no es un curso completo ni material oficial/);
  assert.match(html, /href="#contenido"/);
  assert.match(html, /<main[^>]*id="contenido"/);
  assert.doesNotMatch(html, /<form\b|<script\b/i);
});
