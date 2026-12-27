// Real Playwright WebKit keyboard and rendering tests. Browser API transport is
// simulated here. verify.swift covers the actual extension APIs separately.
import { webkit } from 'playwright';
import { readFile } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import assert from 'node:assert/strict';

const folder = resolve(process.argv[2] || 'build/safari/extension');
const manifest = JSON.parse(await readFile(resolve(folder, 'manifest.json')));
const base = 'http://127.0.0.1:30111';
const browser = await webkit.launch();
const page = await browser.newPage();
page.setDefaultTimeout(7500);
const errors = [];
page.on('pageerror', (err) => {
  errors.push(err.message);
  console.error(err.message);
});
const mock = () => {
  const state = { sites: ['127.0.0.1'], intervals: { '127.0.0.1': 2 } };
  const noListener = { addListener() {} };
  globalThis.browser = {
    storage: { local: { get: async () => state }, onChanged: noListener },
    runtime: {
      id: 'testing',
      getURL: (path) => location.origin + '/ext/' + path,
      onMessage: noListener,
      onConnect: noListener,
      sendMessage: async (m) => ({ ok: true, value: await window.deliver(m) }),
    },
  };
};
await page.addInitScript(mock);
const rows = [];
await page.exposeFunction('deliver', (m) => {
  switch (m.op) {
    case 'list':
      return { rows: rows.filter((r) => r.source === m.source), color: 'yellow' };
    case 'terms':
      return rows.map((r) => [r.text, r.color, r.id]);
    case 'match':
      return rows.find((r) => r.id === m.id);
    case 'add': {
      const r = { ...m.record, source: m.source, id: crypto.randomUUID(), updated: 1 };
      rows.push(r);
      return r;
    }
    case 'cached':
    case 'documents':
      return null;
    default:
      throw Error(m.op);
  }
});
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
};
await page.route('**/*', async (route) => {
  const url = new URL(route.request().url());
  if (url.origin !== base) return route.abort();
  if (url.pathname.startsWith('/ext/')) {
    const file = resolve(folder, decodeURIComponent(url.pathname.slice(5)));
    if (!file.startsWith(folder + sep)) return route.abort();
    try {
      return await route.fulfill({
        contentType: types[extname(file)] || 'application/octet-stream',
        body: await readFile(file),
      });
    } catch {
      return route.fulfill({ status: 404, body: '' });
    }
  }
  const scripts = manifest.content_scripts[0].js
    .map((s) => '<script src="/ext/' + s + '"></script>')
    .join('');
  return route.fulfill({
    contentType: 'text/html; charset=utf-8',
    body:
      '<!doctype html><title>Lab</title><link rel="stylesheet" href="/ext/marks.css">' +
      scripts +
      '<style>body{font:26px/2 sans-serif;padding:100px}</style><p>A <b>limpet</b> lives here.</p>',
  });
});
const bar = page.locator('[data-cizi-ui]:popover-open');
try {
  console.log('WebKit', browser.version());
  await page.goto(base + '/tide');
  await page.locator('b').dblclick();
  await bar.waitFor();
  await page.keyboard.type('sea snail');
  await page.keyboard.press('Enter');
  await bar.waitFor({ state: 'hidden' });
  assert.equal(rows[0]?.note, 'sea snail');
  assert.equal(rows[0]?.text, 'limpet');
  await page.reload();
  await page.waitForFunction(() => CSS.highlights.has('cizi-yellow'));
  console.log('PASS web selection, first key, note, Enter and reload');
  await page.goto(base + '/rocks');
  await page.waitForFunction(() => CSS.highlights.has('cizi-auto-yellow'));
  await page.mouse.move(5, 5);
  await page.locator('b').hover();
  await bar.waitFor();
  await page.mouse.move(5, 5);
  await bar.waitFor({ state: 'hidden' });
  await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<p>Another limpet</p>'));
  await page.waitForFunction(() => CSS.highlights.get('cizi-auto-yellow')?.size === 2);
  console.log('PASS automatic matching, hover, dynamic insertion');

  const bytes = await readFile(resolve(import.meta.dirname, '../../docs/demo/census.pdf'));
  await page.goto(base + '/ext/pdf.html');
  await page.locator('#choose').waitFor();
  await page
    .locator('#file')
    .setInputFiles({ name: 'census.pdf', mimeType: 'application/pdf', buffer: bytes });
  const word = page.locator('.textLayer span').filter({ hasText: 'Estuary' }).first();
  await word.waitFor();
  const box = await word.boundingBox();
  await page.mouse.dblclick(box.x + 12, box.y + box.height / 2);
  await bar.waitFor();
  await page.keyboard.type('river mouth');
  await page.keyboard.press('Enter');
  await bar.waitFor({ state: 'hidden' });
  assert.equal(rows[1]?.text, 'Estuary');
  assert.equal(rows[1]?.note, 'river mouth');
  await page.reload();
  await word.waitFor();
  await page.waitForFunction(() => CSS.highlights.has('cizi-yellow'));
  assert.deepEqual(errors, []);
  console.log('PASS PDF paint, selection, keyboard save, reload and restored mark');
} finally {
  await browser.close();
}
