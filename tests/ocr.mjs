import { chromium } from 'playwright';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const dir = resolve('build/chromium');
const ctx = await chromium.launchPersistentContext('', {
  chromiumSandbox: true,
  headless: true,
  ...(process.env.BROWSER_PATH
    ? { executablePath: process.env.BROWSER_PATH }
    : { channel: 'chromium' }),
  ignoreDefaultArgs: ['--disable-extensions'],
  args: ['--test-type=browser', '--load-extension=' + dir, '--disable-extensions-except=' + dir],
});
ctx.setDefaultTimeout(20000);
try {
  const base = new URL(
    '.',
    (ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker'))).url(),
  ).href;
  const p = await ctx.newPage();
  await p.setContent(
    '<style>@page{size:1000px 600px;margin:0}body{margin:0}canvas{display:block}</style><canvas width=1000 height=600></canvas>',
  );
  await p.evaluate(() => {
    const c = document.querySelector('canvas').getContext('2d');
    c.fillStyle = 'white';
    c.fillRect(0, 0, 1000, 600);
    c.fillStyle = 'black';
    c.font = '48px Arial';
    c.fillText('Lighthouse observations', 70, 160);
    c.fillText('Kuşlar kıyıya döndü.', 70, 252);
    c.fillText('Count the returning birds.', 70, 380);
  });
  const scan = await p.pdf({ printBackground: true, preferCSSPageSize: true });
  await p.goto(base + 'pdf.html');
  await ctx.setOffline(true);
  await p
    .locator('#file')
    .setInputFiles({ name: 'survey-scan.pdf', mimeType: 'application/pdf', buffer: scan });
  const textLayer = p.locator('.textLayer').first();
  await textLayer.getByText('Lighthouse', { exact: false }).first().waitFor();
  const t = await textLayer.textContent();
  console.log(ctx.browser().version(), 'OCR', t.slice(0, 190));
  assert(t.includes('Lighthouse'));
  assert(t.includes('döndü'));
  await textLayer.getByText('Lighthouse', { exact: false }).first().dblclick();
  await p.locator('[data-cizi-ui]').waitFor();
  await p.keyboard.type('Kule');
  await p.keyboard.press('Enter');
  await p.locator('[data-cizi-ui]').waitFor({ state: 'hidden' });
  const lib = await ctx.newPage();
  await lib.goto(base + 'library.html');
  await lib.locator('.card').filter({ hasText: 'Kule' }).first().waitFor();
  console.log('PASS offline raster PDF, OCR and note');
} finally {
  await ctx.close();
}
