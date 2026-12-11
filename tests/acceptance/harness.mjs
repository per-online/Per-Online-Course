import assert from 'node:assert/strict';
import { readFile, realpath, stat } from 'node:fs/promises';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repositoryRoot = fileURLToPath(new URL('../../', import.meta.url));
const artifactOrigin = 'https://per-acceptance.invalid';
const voidTags = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
const ignoredTags = new Set(['script', 'style', 'template', 'noscript', 'head']);

function decode(text) {
  const named = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
    aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú',
    ntilde: 'ñ', uuml: 'ü', iexcl: '¡', iquest: '¿',
  };
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, name) => {
    if (name.startsWith('#')) {
      const number = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : Number(name.slice(1));
      return number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : entity;
    }
    const value = named[name.toLowerCase()];
    return value && name[0] === name[0].toUpperCase() ? value.toUpperCase() : value ?? entity;
  });
}

export function normalize(text) {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

// Lightweight generated-HTML reader, not a browser DOM or HTML conformance validator.
export function parseHtml(html) {
  const root = { tag: '#document', attrs: {}, children: [], parent: null };
  const stack = [root];
  const elements = [];
  const tokens = html.match(/<!--[\s\S]*?-->|<![^>]*>|<\/?[a-z](?:"[^"]*"|'[^']*'|[^'">])*>|[^<]+|</gi) ?? [];
  let rawTag = null;
  for (const token of tokens) {
    if (rawTag && !new RegExp(`^<\\/${rawTag}\\s*>$`, 'i').test(token)) continue;
    if (/^<!--|^<!/.test(token)) continue;
    const closing = token.match(/^<\/([a-z][\w:-]*)/i);
    if (closing) {
      rawTag = null;
      const index = stack.findLastIndex(node => node.tag === closing[1].toLowerCase());
      if (index > 0) stack.length = index;
      continue;
    }
    const opening = token.match(/^<([a-z][\w:-]*)/i);
    if (!opening) {
      stack.at(-1).children.push(decode(token));
      continue;
    }
    const attrs = {};
    const attributeSource = token.slice(opening[0].length, token.endsWith('/>') ? -2 : -1);
    for (const match of attributeSource.matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) {
      attrs[match[1].toLowerCase()] = decode(match[2] ?? match[3] ?? match[4] ?? '');
    }
    const node = { tag: opening[1].toLowerCase(), attrs, children: [], parent: stack.at(-1) };
    node.parent.children.push(node);
    elements.push(node);
    if (!voidTags.has(node.tag)) {
      stack.push(node);
      if (['script', 'style'].includes(node.tag)) rawTag = node.tag;
    }
  }
  return { root, elements };
}

function isHidden(node) {
  for (let current = node; current; current = current.parent) {
    const { attrs } = current;
    if ('hidden' in attrs || attrs['aria-hidden']?.toLowerCase() === 'true') return true;
    if (/(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*(?:hidden|collapse))\s*(?:!important)?\s*(?:;|$)/i.test(attrs.style ?? '')) return true;
  }
  return false;
}

function textOf(node, includeHidden = false) {
  if (typeof node === 'string') return node;
  if (ignoredTags.has(node.tag) || (!includeHidden && isHidden(node))) return '';
  const content = node.tag === 'img' ? node.attrs.alt ?? '' : node.children.map(child => textOf(child, includeHidden)).join(' ');
  return content.replace(/\s+/g, ' ').trim();
}

function accessibleName(node, document) {
  const ids = node.attrs['aria-labelledby']?.trim().split(/\s+/);
  if (ids?.length) {
    const name = ids.map(id => {
      const label = document.elements.find(element => element.attrs.id === id);
      return label ? textOf(label, true) : '';
    }).join(' ').trim();
    if (name) return name;
  }
  return node.attrs['aria-label']?.trim() || textOf(node);
}

function documentBase(document, pageUrl) {
  const base = document.elements.find(node => node.tag === 'base' && node.attrs.href);
  return base ? new URL(base.attrs.href, pageUrl) : new URL(pageUrl);
}

export function assertContentPage(html, kind, pageUrl = `${artifactOrigin}/`) {
  const document = parseHtml(html);
  const htmlElement = document.elements.find(node => node.tag === 'html');
  assert.match(htmlElement?.attrs.lang ?? '', /^es(?:-|$)/i, `${kind}: document language must be Spanish`);
  const title = document.elements.find(node => node.tag === 'title');
  assert.ok(title && textOf(title).length > 0, `${kind}: meaningful document title is required`);
  const headings = document.elements.filter(node => node.tag === 'h1' && !isHidden(node));
  assert.ok(headings.some(node => textOf(node).length > 0), `${kind}: a readable H1 is required`);
  const text = normalize(textOf(document.root));

  if (kind === '404') {
    assert.match(text, /\b404\b|no\s+(?:se\s+)?(?:ha\s+)?encontrad[oa]|no\s+existe|no\s+esta\s+disponible|pagina\s+(?:desconocida|inexistente)/,
      '404: visible content must identify the missing page');
    return document;
  }

  const viewport = document.elements.find(node => node.tag === 'meta' && node.attrs.name?.toLowerCase() === 'viewport');
  assert.match(viewport?.attrs.content ?? '', /\bwidth\s*=\s*device-width\b/i,
    `${kind}: responsive viewport metadata is required; visual responsiveness still needs manual review`);
  for (const image of document.elements.filter(node => node.tag === 'img' && !isHidden(node))) {
    assert.ok('alt' in image.attrs, `${kind}: visible images need alt attributes (empty is valid for decoration)`);
  }
  assert.ok(!document.elements.some(node => node.tag === 'input' && node.attrs.type?.toLowerCase() === 'password'),
    `${kind}: a password gate is outside the public static spike`);

  if (kind === 'landing') {
    assert.match(text, /nautic|patron[^.!?]{0,60}recreo|\bper\b|embarcaci|navega/, 'landing: recognizable PER or nautical content is required');
    const base = documentBase(document, pageUrl);
    const sampleLinks = document.elements.filter(node => {
      if (node.tag !== 'a' || !node.attrs.href || isHidden(node)) return false;
      const target = new URL(node.attrs.href, base);
      return target.origin === new URL(pageUrl).origin && target.pathname.replace(/\/$/, '') === '/curso/ut-01';
    });
    assert.ok(sampleLinks.some(node => accessibleName(node, document).trim().length > 0),
      'landing: a real, accessibly named navigational link must lead to the public UT 1 sample');
  }

  if (kind === 'sample') {
    const headingText = normalize([textOf(title), ...headings.map(node => textOf(node))].join(' '));
    assert.match(headingText, /\but\s*0?1\b|\bunidad(?:\s+teorica)?\s*0?1\b|nomenclatura\s+nautica/,
      'sample: the page heading or title must identify UT 1 or nautical nomenclature');
    const terms = new Set(text.match(/\b(?:proa|popa|babor|estribor|casco|quilla|manga|eslora|timon|ancla|helice)\b/g) ?? []);
    assert.ok(terms.size >= 2, 'sample: readable UT 1 content must include multiple distinct nautical nomenclature terms');
    assert.match(text, /\b(?:muestra|ejemplo|ilustrativ[oa]s?|incomplet[oa]s?|demostracion|demostrativ[oa]s?|provisional|extracto|avance|fragmento|parcial)\b/,
      'sample: visible content must identify this as illustrative or incomplete');
    assert.match(text, /\bno\s+oficial(?:es)?\b|\bno\s+(?:certifica|acredita)[a-z]*\b|\bno\s+(?:(?:se|te|le)\s+)?(?:es|son|constituye[n]?|representa[n]?|equivale[n]?|sustituye[n]?|ofrece[n]?|otorga[n]?|emite[n]?|proporciona[n]?|garantiza[n]?|prepara[n]?|tiene[n]?|habilita[n]?|concede[n]?|reemplaza[n]?|permite[n]?|esta[n]?|sirve[n]?|considera[n]?|debe[n]?)\b[^.!?;]{0,100}\b(?:oficial(?:es)?|certific[a-z]*|acredit[a-z]*|examen(?:es)?)\b|\bsin\b[^.!?;]{0,80}\b(?:validez|valor|caracter|reconocimiento|certificacion|acreditacion)\b[^.!?;]{0,60}\b(?:oficial|examen|certificacion)\b/,
      'sample: explicitly disclaim official certification or exam validity in visible Spanish content');
  }
  return document;
}

export function localAssetUrls(html, pageUrl) {
  const document = parseHtml(html);
  const base = documentBase(document, pageUrl);
  const references = [];
  for (const node of document.elements) {
    const { tag, attrs } = node;
    if (['img', 'script', 'source', 'video', 'audio', 'track', 'embed', 'input'].includes(tag) && attrs.src) references.push(attrs.src);
    if (tag === 'video' && attrs.poster) references.push(attrs.poster);
    if (tag === 'object' && attrs.data) references.push(attrs.data);
    if (tag === 'link' && /(?:^|\s)(?:stylesheet|icon|apple-touch-icon|preload|manifest)(?:\s|$)/i.test(attrs.rel ?? '') && attrs.href) references.push(attrs.href);
    if (tag === 'a' && /\.(?:svg|png|jpe?g|webp|gif|ico|css|m?js|pdf|woff2?|mp[34]|webm|ogg|wav)(?:[?#]|$)/i.test(attrs.href ?? '')) references.push(attrs.href);
    if (['img', 'source'].includes(tag) && attrs.srcset && !attrs.srcset.includes('data:')) {
      references.push(...attrs.srcset.split(',').map(candidate => candidate.trim().split(/\s+/)[0]));
    }
  }
  const urls = references.filter(Boolean).map(reference => new URL(reference, base)).filter(url =>
    ['http:', 'https:'].includes(url.protocol) && url.origin === new URL(pageUrl).origin &&
    !url.username && !url.password && !/\.(?:html?)$/i.test(url.pathname) && !url.pathname.endsWith('/'));
  return [...new Map(urls.map(url => { url.hash = ''; return [url.href, url]; })).values()];
}

export async function readArtifact(relativePaths) {
  assert.notEqual(process.env.DIST_DIR, '', 'DIST_DIR must not be empty when supplied');
  const directory = path.resolve(process.env.DIST_DIR ?? path.join(repositoryRoot, 'dist'));
  const attempts = [];
  for (const relative of relativePaths) {
    try {
      const filename = path.join(directory, relative);
      const [root, resolved] = await Promise.all([realpath(directory), realpath(filename)]);
      assert.ok(resolved.startsWith(`${root}${path.sep}`), 'artifact must remain inside DIST_DIR');
      return await readFile(resolved, 'utf8');
    } catch (error) {
      attempts.push(`${relative}: ${error.message}`);
    }
  }
  assert.fail(`Missing/unreadable static build in ${directory}. Build it before artifact acceptance checks. ${attempts.join('; ')}`);
}

export async function assertDiskAsset(urls) {
  assert.ok(urls.length > 0, 'landing/sample must reference at least one local static asset');
  const directory = path.resolve(process.env.DIST_DIR ?? path.join(repositoryRoot, 'dist'));
  const root = await realpath(directory);
  const failures = [];
  for (const url of urls) {
    try {
      const resolved = await realpath(path.resolve(root, `.${decodeURIComponent(url.pathname)}`));
      assert.ok(resolved.startsWith(`${root}${path.sep}`), 'asset must remain inside DIST_DIR');
      const details = await stat(resolved);
      assert.ok(details.isFile() && details.size > 0, 'asset must be a nonempty file');
      const prefix = (await readFile(resolved)).subarray(0, 512).toString('utf8');
      assert.doesNotMatch(prefix, /<!doctype\s+html|<html\b/i, 'an HTML fallback is not a static asset');
      return;
    } catch (error) {
      failures.push(`${url.pathname}: ${error.message}`);
    }
  }
  assert.fail(`No referenced local static asset could be read: ${failures.join('; ')}`);
}

export const diskOrigin = artifactOrigin;
export const liveSkipReason = process.env.SITE_BASE_URL ? false : 'UNVERIFIED live HTTP: SITE_BASE_URL was not supplied';

export function siteUrl(pathname) {
  const base = new URL(process.env.SITE_BASE_URL);
  assert.ok(['http:', 'https:'].includes(base.protocol), 'SITE_BASE_URL must use HTTP(S)');
  assert.ok(!base.username && !base.password && !base.search && !base.hash && base.pathname === '/',
    'SITE_BASE_URL must be a root URL without credentials, query, or fragment');
  return new URL(pathname, base);
}

// No redirect following, cookie jar, authentication, build step, or server process.
export function get(url) {
  return new Promise((resolve, reject) => {
    const client = url.protocol === 'https:' ? https : http;
    const request = client.get(url, { headers: { Accept: '*/*' } }, response => {
      const chunks = [];
      let size = 0;
      response.on('data', chunk => {
        size += chunk.length;
        if (size > 4 * 1024 * 1024) response.destroy(new Error(`Response exceeds 4 MiB: ${url.pathname}`));
        else chunks.push(chunk);
      });
      response.on('error', reject);
      response.on('end', () => resolve({
        status: response.statusCode,
        headers: response.headers,
        body: Buffer.concat(chunks),
      }));
    });
    const deadline = setTimeout(() => request.destroy(new Error(`HTTP timeout after 10 seconds: ${url.pathname}`)), 10_000);
    request.on('close', () => clearTimeout(deadline));
    request.on('error', reject);
  });
}

export function assertHtmlResponse(response, status, route) {
  assert.equal(response.status, status, `${route}: expected HTTP ${status}, without redirects/authentication`);
  assert.match(response.headers['content-type'] ?? '', /^(?:text\/html|application\/xhtml\+xml)\b/i, `${route}: HTML content type required`);
  assert.ok(response.body.length > 0, `${route}: HTML body must not be empty`);
  return response.body.toString('utf8');
}
