// Exercise the packaged extension in a disposable profile with synthetic content.
// BROWSER_PATH may point to Brave or Chrome for Testing. No external test site is required.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { liveText } from './live-text.mjs';
import { libraryViews } from './library-views.mjs';

const unpacked = resolve(process.argv[2] || 'build/chromium');
const manifest = JSON.parse(await readFile(resolve(unpacked, 'manifest.json'), 'utf8'));
assert.equal(manifest.name, 'theJOT!');
const executablePath = process.env.BROWSER_PATH;
const context = await chromium.launchPersistentContext('', {
  ...(executablePath ? { executablePath } : { channel: 'chromium' }),
  chromiumSandbox: true,
  headless: true,
  timeout: 20000,
  ignoreDefaultArgs: ['--disable-extensions'],
  // On macOS, Brave's updater otherwise blocks repeated headless launches
  // with a native permission dialog. This switch is local to this test process.
  args: ['--test-type=browser', '--load-extension=' + unpacked],
});
context.setDefaultTimeout(10000);

let pdf;
const server = createServer((req, res) => {
  if (req.url === '/tide.pdf') {
    res.writeHead(200, { 'Content-Type': 'application/pdf' });
    res.end(pdf);
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(`<!doctype html><title>Tide pool study</title>
    <style>body { margin:80px; font:26px/2 sans-serif }</style>
    ${
      req.url === '/embed'
        ? '<iframe title="Report" src="/tide.pdf" width="900" height="580"></iframe>'
        : '<p>Observe a <b>limpet</b> at low tide.</p>'
    }
  `);
});

const ui = '[data-cizi-ui]:popover-open';
async function commit(page, note) {
  await page.locator(ui).waitFor();
  await page.keyboard.type(note);
  await page.keyboard.press('Enter');
  await page.locator(ui).waitFor({ state: 'hidden' });
}

async function preview(page, word, expected) {
  // A scan can finish after the first pointer movement, especially on
  // dynamic sites. Move back over the word until its note becomes visible.
  const bubble = page.locator(ui);
  for (let attempt = 0; attempt < 12; attempt++) {
    await page.mouse.move(5, 5);
    await word.hover();
    try {
      await bubble.waitFor({ timeout: 600 });
      break;
    } catch (error) {
      if (error.name !== 'TimeoutError' || attempt === 11) throw error;
    }
  }
  // A closed shadow root protects notes from the web page. Read what an
  // assistive tool would see instead of modifying the extension to expose it.
  const session = await context.newCDPSession(page);
  try {
    const tree = await session.send('Accessibility.getFullAXTree');
    assert(
      tree.nodes.some((node) => node.name?.value === expected),
      'Missing note preview',
    );
  } finally {
    await session.detach();
  }
}

async function checkPdfFrame(page, address, viewer) {
  await page.goto(address);
  const match = (frame) => frame.url() === viewer;
  const frame = page.frames().find(match) || (await page.waitForEvent('framenavigated', match));
  const text = frame.locator('.textLayer span').first();
  await text.waitFor();
  if (!(await frame.locator('#viewTools').isVisible())) {
    // Some browsers deny extension storage in an embedded viewer. Require
    // the visible error and report the distinction from a writable document.
    await frame.locator('#identityError').waitFor();
    assert.equal(process.env.EXPECT_STREAM_LIMIT, '1', 'Unexpected PDF storage failure');
    assert.match(await frame.locator('#identityError').innerText(), /Open PDF|PDF aç/);
    console.warn('LIMIT', new URL(address).pathname, 'is read-only for cards. Use Open PDF.');
    return;
  }
  await text.dblclick();
  await frame.locator(ui).waitFor();
  await page.keyboard.press('Escape');
  await frame.locator(ui).waitFor({ state: 'hidden' });
  console.log('PASS PDF note bar', new URL(address).pathname);
}

try {
  const worker =
    context.serviceWorkers().find((w) => w.url().endsWith('/background.js')) ||
    (await context.waitForEvent('serviceworker', (w) => w.url().endsWith('/background.js')));
  const base = new URL('.', worker.url()).href;
  const page = await context.newPage();
  const library = await context.newPage();
  await library.goto(base + 'library.html');
  const current = await library.evaluate(() => chrome.runtime.getManifest());
  assert.equal(current.version, manifest.version);
  assert.equal(current.name, manifest.name);
  console.log('Running', current.name, current.version, 'on Chromium', context.browser().version());

  await page.setContent(
    '<style>body { margin:90px; font:28px sans-serif }</style><p>Intertidal</p>',
  );
  pdf = await page.pdf();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  const second = 'http://localhost:' + server.address().port;
  const word = page.locator('b');
  const cards = library.locator('.card');
  await page.bringToFront();
  await page.goto(origin);
  await word.dblclick();
  await commit(page, 'Kıyı canlısı');
  await cards.filter({ hasText: 'Kıyı canlısı' }).waitFor();
  await page.reload();
  await preview(page, word, 'Kıyı canlısı');
  await page.goto(second + '/shore');
  await preview(page, word, 'Kıyı canlısı');
  await word.click();
  await page.waitForFunction(() => document.activeElement?.hasAttribute('data-cizi-ui'));
  await page.keyboard.press('ControlOrMeta+a');
  await commit(page, 'Kayaya tutunan canlı');
  await cards.filter({ hasText: 'Kayaya tutunan canlı' }).waitFor();
  assert.equal(await cards.count(), 1);
  console.log('PASS web selection, persistence, cross-site preview and editing the original card');

  await library.locator('#sites').click();
  await library.locator('#domain').fill('localhost');
  await library.locator('#seconds').fill('2');
  await library.locator('#domainForm button').click();
  await library.locator('#domainList').getByText('localhost').waitFor();
  await page.evaluate(() => {
    const p = document.createElement('p');
    const word = document.createElement('span');
    word.textContent = 'limpet';
    p.append(word);
    document.body.append(p);
  });
  await preview(page, page.locator('p span'), 'Kayaya tutunan canlı');
  await library.locator('#exceptionsTab').click();
  await library.locator('#url').fill(page.url());
  await library.locator('#saveRule').click();
  await library.locator('#rules .row').first().waitFor();
  await page.locator(ui).waitFor({ state: 'hidden' });
  await word.dblclick();
  assert.equal(await page.locator(ui).count(), 0);
  await library.locator('#domains [data-dismiss]').click();
  console.log('PASS dynamic text matching and page exclusion');

  await page.goto(base + current.action.default_popup);
  await page.locator('#add').click();
  await page.locator('#text').fill('Transect');
  await page.locator('#note').fill('Mark the sampling route.');
  await page.locator('#palette [data-color=green]').click();
  await page.locator('#save').click();
  await cards.filter({ hasText: 'Transect' }).waitFor();
  console.log('PASS manual card creation through the popup document');

  const viewer = base + 'pdf.html';
  await page.goto(viewer);
  await page.locator('#choose').waitFor();
  await page
    .locator('#file')
    .setInputFiles({ name: 'tide.pdf', mimeType: 'application/pdf', buffer: pdf });
  const textLayer = page.locator('.textLayer').getByText('Intertidal', { exact: true });
  await textLayer.dblclick();
  await commit(page, 'Between high tide and low tide');
  await cards.filter({ hasText: 'Intertidal' }).waitFor();
  const scale = await page.locator('#scale').inputValue();
  await page.locator('#in').click();
  await page.waitForFunction(
    (previous) => document.querySelector('#scale').value !== previous,
    scale,
  );
  await preview(page, textLayer, 'Between high tide and low tide');
  await library.locator('#docsTab').click();
  await library.locator('.docOpen').click();
  await preview(
    library,
    library.locator('.textLayer').getByText('Intertidal'),
    'Between high tide and low tide',
  );
  console.log('PASS local PDF import, selection, zoom, document library and saved copy');
  await checkPdfFrame(page, origin + '/tide.pdf', viewer);
  await checkPdfFrame(page, origin + '/embed', viewer);
  console.log('PASS online and embedded PDF rendering');

  await library.goto(base + 'library.html');
  await library.locator('#backup').click();
  const pending = library.waitForEvent('download');
  await library.locator('#export').click();
  const backup = await readFile(await (await pending).path());
  const { marks } = JSON.parse(backup);
  assert.equal(marks.length, 3);
  assert.equal(marks.find((row) => row.source === 'manual').text, 'Transect');
  assert.equal(marks.find((row) => row.source.startsWith('pdf:')).text, 'Intertidal');
  assert.equal(marks.find((row) => row.source === origin + '/').note, 'Kayaya tutunan canlı');
  // Restore one missing card and ensure the other two are skipped by ID.
  const manual = cards.filter({ hasText: 'Transect' });
  await manual.locator('.open').click();
  await library.locator('#remove').click();
  await library.locator('#yes').click();
  await manual.waitFor({ state: 'detached' });
  assert.equal(await cards.count(), 2);
  await library.locator('#backup').click();
  await library
    .locator('#json')
    .setInputFiles({ name: 'cards.json', mimeType: 'application/json', buffer: backup });
  await library.locator('#yes').click();
  await library.locator('#transfer').waitFor({ state: 'hidden' });
  await library.reload();
  await manual.waitFor();
  assert.equal(
    await manual.getAttribute('data-id'),
    marks.find((row) => row.source === 'manual').id,
  );
  assert.equal(await manual.getAttribute('data-color'), 'green');
  assert.equal(await manual.locator('.meaning').textContent(), 'Mark the sampling route.');
  assert.equal(await cards.count(), 3);
  console.log('PASS JSON export and duplicate-safe reimport');
  await liveText({ page, library, origin, preview, commit, ui });
  await libraryViews(library);
} finally {
  await context.close();
  server.close();
}
