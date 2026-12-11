import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

// Approved seam: generated public HTML and assets, not Astro implementation details.
const artifact = (path) => readFile(new URL(`../dist/${path}`, import.meta.url), 'utf8');

test('anonymous landing explains the Spanish public-theory prototype', async () => {
  const html = await artifact('index.html');

  assert.match(html, /<html[^>]*lang="es"/);
  const heading = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]
    .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() ?? '';
  assert.match(heading, /^Entiende el barco\.\s*Aprende con calma\.$/);
  assert.match(html, /11 unidades teóricas(?: del PER)? serán públicas/);
  assert.match(html, /muestra parcial|incompleto|no es un curso completo/i);
  assert.match(html, /no oficial|ni material oficial/i);
  assert.match(html, /href="#contenido"/);
  assert.match(html, /<main[^>]*id="contenido"/);
  assert.doesNotMatch(html, /<form\b|<script\b/i);
});
