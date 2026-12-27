// Local experiment, independent of CI thresholds. Uses an empty temporary profile.
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const ext = resolve('build/chromium');
const executablePath = process.env.BROWSER_PATH;
const c = await chromium.launchPersistentContext('', {
  ...(executablePath ? { executablePath } : { channel: 'chromium' }),
  headless: true,
  chromiumSandbox: true,
  ignoreDefaultArgs: ['--disable-extensions'],
  args: ['--test-type=browser', '--disable-extensions-except=' + ext, '--load-extension=' + ext],
  viewport: { width: 1200, height: 800 },
});
try {
  const sw = c.serviceWorkers()[0] || (await c.waitForEvent('serviceworker'));
  const page = await c.newPage();
  await page.goto(new URL('library.html', sw.url()).href);
  await page.evaluate(async () => {
    const marks = Array.from({ length: 5000 }, (_, i) => {
      const created = Date.now() - i * 1000;
      return {
        text: 'Flight ' + i,
        note: 'Observation ' + i,
        created,
        updated: created,
        id: crypto.randomUUID(),
        source: 'manual',
        url: '',
        title: '',
        parts: [],
        color: 'blue',
      };
    });
    await Cizi.request('restore', { backup: { format: 'cizi-1', marks } });
  });
  await page.reload();
  await page.locator('.card').first().waitFor();
  const search = await page.evaluate(async () => {
    const input = document.getElementById('search');
    const change = (value) => {
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const timings = [];
    for (let i = 0; i < 9; i++) {
      const value = 'Flight ' + (4360 + i);
      const t = performance.now();
      change(value);
      for (;;) {
        await new Promise(requestAnimationFrame);
        const cards = document.querySelectorAll('.card');
        if (cards.length === 1 && cards[0].textContent.includes(value)) break;
        if (performance.now() - t > 5000) throw Error('search timeout');
      }
      await new Promise(requestAnimationFrame);
      timings.push(performance.now() - t);
      change('');
      await new Promise((r) => setTimeout(r, 160));
    }
    return timings;
  });
  const article = await c.newPage();
  await article.route('https://flight.test/**', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: Array.from(
        { length: 150 },
        (_, i) =>
          '<p>' +
          [0, 1, 2, 3].map((j) => 'Flight ' + (i * 4 + j)).join(', ') +
          ' crossed the bay.</p>',
      ).join(''),
    }),
  );
  const paint = [];
  for (let i = 0; i < 9; i++) {
    await article.goto('https://flight.test/route/' + i);
    const sample = await article.evaluate(async () => {
      while (CSS.highlights.get('cizi-auto-blue')?.size !== 600) {
        if (performance.now() > 10000) throw Error('expected 600 matches');
        await new Promise(requestAnimationFrame);
      }
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      return performance.now();
    });
    paint.push(sample);
  }
  const summarize = (values) => {
    assert.equal(values.length, 9);
    return {
      ms: values.map((v) => +v.toFixed(2)),
      median: +values.toSorted((a, b) => a - b)[4].toFixed(2),
    };
  };
  console.log(
    JSON.stringify(
      { engine: c.browser().version(), search: summarize(search), navigation: summarize(paint) },
      null,
      2,
    ),
  );
} finally {
  await c.close();
}
