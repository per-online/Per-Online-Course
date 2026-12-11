import test from 'node:test';
import {
  assertContentPage,
  assertDiskAsset,
  diskOrigin,
  localAssetUrls,
  readArtifact,
} from './harness.mjs';

const landing = () => readArtifact(['index.html']);
const sample = () => readArtifact(['curso/ut-01/index.html', 'curso/ut-01.html']);

test('artifact: Spanish landing offers a named link to the public UT 1 sample', async () => {
  assertContentPage(await landing(), 'landing', `${diskOrigin}/`);
});

test('artifact: UT 1 contains public nautical teaching and an illustrative, non-official disclaimer', async () => {
  assertContentPage(await sample(), 'sample', `${diskOrigin}/curso/ut-01/`);
});

test('artifact: a custom Spanish not-found document exists (HTTP status is tested separately)', async () => {
  const html = await readArtifact(['404.html', '404/index.html']);
  assertContentPage(html, '404', `${diskOrigin}/404.html`);
});

test('artifact: a content page references a nonempty local static asset within DIST_DIR', async () => {
  const urls = [
    ...localAssetUrls(await landing(), `${diskOrigin}/`),
    ...localAssetUrls(await sample(), `${diskOrigin}/curso/ut-01/`),
  ];
  await assertDiskAsset(urls);
});
