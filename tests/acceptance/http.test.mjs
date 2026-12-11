import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assertContentPage,
  assertHtmlResponse,
  get,
  liveSkipReason,
  localAssetUrls,
  siteUrl,
} from './harness.mjs';

const responses = new Map();
function responseFor(route) {
  if (!responses.has(route)) responses.set(route, get(siteUrl(route)));
  return responses.get(route);
}

async function htmlFor(route) {
  return assertHtmlResponse(await responseFor(route), 200, route);
}

const live = { skip: liveSkipReason };

test('HTTP: anonymous landing is Spanish HTML with a named navigational sample link', live, async () => {
  assertContentPage(await htmlFor('/'), 'landing', siteUrl('/').href);
});

test('HTTP: anonymous UT 1 GET returns the lesson, not a login, redirect, or certification claim', live, async () => {
  const route = '/curso/ut-01/';
  assertContentPage(await htmlFor(route), 'sample', siteUrl(route).href);
});

test('HTTP: a referenced local static asset is delivered, not an HTML fallback', live, async () => {
  const urls = [
    ...localAssetUrls(await htmlFor('/'), siteUrl('/').href),
    ...localAssetUrls(await htmlFor('/curso/ut-01/'), siteUrl('/curso/ut-01/').href),
  ];
  assert.ok(urls.length > 0, 'the served pages must reference a local static asset');
  const response = await get(urls[0]);
  assert.equal(response.status, 200, `static asset ${urls[0].pathname}: expected HTTP 200 without redirects`);
  assert.ok(response.body.length > 0, 'static asset response must be nonempty');
  assert.ok(response.headers['content-type']?.trim(), 'static asset must have a content type');
  assert.doesNotMatch(response.headers['content-type'], /(?:text\/html|application\/xhtml\+xml)/i, 'static asset must not be HTML');
  assert.doesNotMatch(response.body.subarray(0, 512).toString('utf8'), /<!doctype\s+html|<html\b/i, 'static asset body must not be an HTML fallback');
});

test('HTTP: an unknown route returns custom Spanish HTML with HTTP 404, not a 200 fallback', live, async () => {
  const route = '/__per-acceptance-missing-route-8f1492__/';
  const html = assertHtmlResponse(await responseFor(route), 404, route);
  assertContentPage(html, '404', siteUrl(route).href);
});
