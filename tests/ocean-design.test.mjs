import assert from 'node:assert/strict';
import test from 'node:test';
import { normalize, parseHtml, readArtifact } from './acceptance/harness.mjs';

// Approved seam: built public pages. No prototype imports, private classes, or CSS filenames.
const origin = 'https://per-design.invalid';
const landing = () => readArtifact(['index.html']);
const lesson = () => readArtifact(['curso/ut-01/index.html', 'curso/ut-01.html']);

function text(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (['head', 'script', 'style', 'template', 'noscript'].includes(node.tag)) return '';
  for (let ancestor = node; ancestor; ancestor = ancestor.parent) {
    const attrs = ancestor.attrs;
    if ('hidden' in attrs || attrs['aria-hidden'] === 'true' ||
        /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*hidden)\s*(?:!important)?\s*(?:;|$)/i.test(attrs.style ?? '')) return '';
  }
  return (node.tag === 'img' ? node.attrs.alt ?? '' : node.children.map(text).join(' '))
    .replace(/\s+/g, ' ').trim();
}

function name(node, document) {
  const labels = node.attrs['aria-labelledby']?.split(/\s+/)
    .map(id => text(document.elements.find(element => element.attrs.id === id))).join(' ');
  return normalize(labels || node.attrs['aria-label'] || text(node));
}

function headings(document, tag) {
  return document.elements.filter(node => node.tag === tag).map(node => normalize(text(node))).join(' ');
}

function target(link, route) {
  return new URL(link.attrs.href, `${origin}${route}`);
}

function within(node, ancestor) {
  for (let current = node; current; current = current.parent) {
    if (current === ancestor) return true;
  }
  return false;
}

test('ocean landing introduces the first reading and offers a named start link to the real lesson', async () => {
  const document = parseHtml(await landing());
  assert.match(headings(document, 'h2'), /cuatro palabras\. una referencia comun\./,
    'landing must show the chosen first-reading introduction, not the old singladura cards');
  assert.match(headings(document, 'h2'), /paso a paso\. sin barreras de acceso\./);
  const start = document.elements.find(node => node.tag === 'a' && text(node) &&
    /empezar.*muestra.*ut\s*0?1/.test(name(node, document)));
  assert.ok(start, 'landing needs the named Empezar la muestra de UT 1 action');
  assert.equal(target(start, '/').href, `${origin}/curso/ut-01/`,
    'start action must open the actual public lesson, not a query-selected prototype');
  assert.ok((await lesson()).length > 0, 'the linked lesson artifact must exist');
});

test('focused reader teaches the chosen concepts and has a working in-page reading outline', async () => {
  const document = parseHtml(await lesson());
  const main = document.elements.find(node => node.tag === 'main' && text(node));
  assert.ok(main, 'lesson needs a readable main landmark');
  assert.match(headings(document, 'h1'), /^primero, ubicate\.$/,
    'lesson must use the chosen focused reader, not the old extract layout');
  assert.match(headings(document, 'h2'), /una referencia que no cambia/);
  assert.match(headings(document, 'h2'), /tres medidas para describirlo/);
  for (const term of ['proa', 'popa', 'babor', 'estribor', 'eslora', 'manga', 'calado']) {
    assert.match(normalize(text(main)), new RegExp(`\\b${term}\\b`), `reader must teach ${term}`);
  }
  const outline = document.elements.find(node => node.tag === 'nav' &&
    name(node, document) === 'en esta lectura');
  assert.ok(outline, 'reader needs an En esta lectura navigation landmark');
  for (const label of ['orientarse a bordo', 'forma y dimensiones']) {
    const link = document.elements.find(node => node.tag === 'a' && within(node, outline) &&
      text(node) && name(node, document).includes(label));
    assert.ok(link, `reading outline needs a named ${label} link`);
    const url = target(link, '/curso/ut-01/');
    assert.equal(`${url.origin}${url.pathname}${url.search}`, `${origin}/curso/ut-01/`);
    assert.ok(url.hash, `${label} must link to a reading section`);
    const section = document.elements.find(node => node.attrs.id === decodeURIComponent(url.hash.slice(1)));
    assert.ok(section && within(section, main) && text(section), `${label} must reach readable content in main`);
  }
});

test('reader has named home navigation to the actual landing page', async () => {
  const document = parseHtml(await lesson());
  const home = document.elements.find(node => node.tag === 'a' && text(node) &&
    /\binicio\b/.test(name(node, document)) && target(node, '/curso/ut-01/').href === `${origin}/`);
  assert.ok(home, 'reader needs a named Inicio link to / without a variant query');
  const destination = parseHtml(await landing());
  assert.ok(destination.elements.some(node => node.tag === 'main' && text(node)),
    'the home destination must be a readable landing artifact');
});

test('both production routes remain Spanish static pages without prototype comparison controls', async () => {
  for (const [route, html] of [['/', await landing()], ['/curso/ut-01/', await lesson()]]) {
    const document = parseHtml(html);
    assert.match(document.elements.find(node => node.tag === 'html')?.attrs.lang ?? '', /^es(?:-|$)/i);
    assert.doesNotMatch(html, /<form\b|<script\b/i, `${route} must not add forms or client scripts`);
    for (const node of document.elements) {
      assert.ok(!Object.keys(node.attrs).some(attribute => /^on[a-z]+$/i.test(attribute)),
        `${route} must not add inline client-script handlers`);
      if (node.tag === 'a' && node.attrs.href) {
        assert.ok(!target(node, route).searchParams.has('variant'), `${route} must not expose query-selected variants`);
        assert.doesNotMatch(node.attrs.href, /^\s*javascript:/i);
      }
      if (['nav', 'a', 'button', 'select', 'input'].includes(node.tag)) {
        assert.doesNotMatch(name(node, document),
          /\b(?:comparar|comparacion|variante)\b|\b(?:prototipo|propuesta)\s+(?:visual\s+)?[a-d]\b|^[a-d]\s*:/,
          `${route} must not expose design comparison controls`);
      }
    }
    const main = document.elements.find(node => node.tag === 'main' && text(node));
    assert.ok(main?.attrs.id, `${route} needs an addressable main landmark`);
    assert.ok(document.elements.some(node => node.tag === 'a' && text(node) &&
      /saltar.*contenido/.test(name(node, document)) && node.attrs.href === `#${main.attrs.id}`),
    `${route} needs a working skip link to main`);
  }
});
