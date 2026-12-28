// Exercise DOM updates in the same tab without reloading or moving the pointer.
// The caller has created a green manual card for "Transect".
import assert from 'node:assert/strict';

export async function liveText({ page, library, origin, preview, commit, ui }) {
  const address = origin + '/changing';
  await page.route(address, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><style>body {margin:80px;font:24px/2 sans-serif}h2,p{width:fit-content}</style>
        <h2>Transect</h2><p id="auto"><b>Transect</b> data</p>
        <p id="saved">Lagoon</p><p id="missing">Seagrass</p><p id="stream">Start</p>`,
    }),
  );
  await page.bringToFront();
  await page.goto(address);
  const heading = page.locator('h2');
  const bar = page.locator(ui);
  const green = 'cizi-auto-green';
  await page.waitForFunction((k) => CSS.highlights.get(k)?.size === 2, green);
  // A virtualized heading can keep the same Text object and replace its data.
  const painted = () =>
    page.evaluate((k) => {
      return [...(CSS.highlights.get(k) || [])].map((r) => {
        const live = new Range();
        live.setStart(r.startContainer, r.startOffset);
        live.setEnd(r.endContainer, r.endOffset);
        return live.toString();
      });
    }, green);
  await heading.evaluate((h) => (h.firstChild.data = 'Unrelated question'));
  assert.deepEqual(await painted(), ['Transect']);
  await heading.hover();
  await page.waitForTimeout(230);
  assert.equal(await bar.count(), 0);
  await page.locator('#auto b').evaluate((el) => el.firstChild.appendData('s'));
  assert.deepEqual(await painted(), []);
  // Discovery in newly added text remains opt-in.
  await heading.evaluate((h) => (h.firstChild.data = 'Transect'));
  assert.deepEqual(await painted(), []);
  console.log('PASS automatic ranges invalidated on text reuse and word boundary changes');

  await library.evaluate(() =>
    chrome.storage.local.set({ sites: ['127.0.0.1'], intervals: { '127.0.0.1': 2 } }),
  );
  await page.reload();
  await page.waitForFunction((k) => CSS.highlights.get(k)?.size === 2, green);
  const saved = page.locator('#saved');
  const missing = page.locator('#missing');
  await saved.dblclick();
  await commit(page, 'Still water');
  await missing.dblclick();
  await commit(page, 'Underwater meadow');
  await library.locator('.card').filter({ hasText: 'Underwater meadow' }).waitFor();
  await missing.evaluate((p) => p.remove());
  await page.waitForFunction(() => CSS.highlights.get('cizi-yellow')?.size === 1);
  // A missing source anchor causes the reader to retry while the feed updates.
  // Detect even a brief close and reopen, not just the final state.
  async function streamOver(target, note) {
    await preview(page, target, note);
    const closed = await bar.evaluate(async (host) => {
      let toggled = false;
      const onToggle = () => (toggled = true);
      host.addEventListener('beforetoggle', onToggle);
      const feed = document.querySelector('#stream').firstChild;
      for (let i = 0; i < 16; i++) {
        feed.appendData(' next');
        await new Promise((done) => setTimeout(done, 40));
      }
      host.removeEventListener('beforetoggle', onToggle);
      return toggled || !host.matches(':popover-open');
    });
    assert.equal(closed, false);
    for (let i = 0; i < 4; i++) {
      await target.evaluate((el) => el.replaceWith(el.cloneNode(true)));
      await page.waitForTimeout(90);
    }
    assert.equal(await bar.count(), 1, 'The same word was remounted beneath the pointer');
    await target.evaluate((el) => (el.textContent = 'Different text'));
    await bar.waitFor({ state: 'hidden', timeout: 1500 });
  }
  await streamOver(heading, 'Mark the sampling route.');
  await streamOver(saved, 'Still water');
  console.log(
    'PASS continuous automatic and source previews during streaming, remount and removal',
  );
}
