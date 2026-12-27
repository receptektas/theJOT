import { chromium } from 'playwright';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const ext = resolve('build/chromium');
const executablePath = process.env.BROWSER_PATH;
const c = await chromium.launchPersistentContext('', {
  ...(executablePath ? { executablePath } : { channel: 'chromium' }),
  headless: true,
  chromiumSandbox: true,
  ignoreDefaultArgs: ['--disable-extensions'],
  args: ['--test-type=browser', '--disable-extensions-except=' + ext, '--load-extension=' + ext],
});
async function seed(p, count) {
  await p.evaluate(async (count) => {
    const marks = Array.from({ length: count }, (_, i) => {
      const created = Date.now() - i * 10000;
      return {
        text: 'Expedition ' + i,
        note: 'Ölçüm ' + i,
        created,
        updated: created,
        id: crypto.randomUUID(),
        source: 'manual',
        url: '',
        title: '',
        parts: [],
        color: 'yellow',
      };
    });
    await Cizi.request('restore', { backup: { format: 'cizi-1', marks } });
  }, count);
}
try {
  const base = new URL(
    '.',
    (c.serviceWorkers()[0] || (await c.waitForEvent('serviceworker'))).url(),
  ).href;
  const p = await c.newPage();
  const other = await c.newPage();
  await Promise.all([p, other].map((t) => t.goto(base + 'library.html')));
  await seed(p, 512);
  const request = (page, op, data) =>
    page.evaluate(([op, data]) => Cizi.request(op, data), [op, data]);
  const call = (op, data) => request(p, op, data);
  const snap = () => p.evaluate(() => Cizi.store.snapshot());
  const first = await snap();
  assert.deepEqual(first, await call('snapshot'));
  const last = first.rows.at(-1);
  const write = (page, note) =>
    request(page, 'edit', { id: last.id, source: last.source, updated: last.updated, note });
  const race = await Promise.allSettled([write(p, 'İlk sekme'), write(other, 'İkinci sekme')]);
  assert.equal(race.filter((r) => r.status === 'fulfilled').length, 1);
  const edited = await snap();
  assert.equal(edited.rows.at(-1).note, race.find((r) => r.status === 'fulfilled').value.note);
  for (const size of [3, 127, 128, 255, 256, 512]) {
    const targets = first.rows.slice(-size).map((r) => [r.id, r.updated]);
    await assert.rejects(call('bulk', { targets, erase: true }));
    assert.deepEqual(await snap(), edited);
    targets[size - 1] = [crypto.randomUUID(), last.updated];
    await assert.rejects(call('bulk', { targets, color: 'blue' }));
    assert.deepEqual(await snap(), edited);
  }
  const targets = edited.rows.map((r) => [r.id, r.updated]).reverse();
  assert.equal(await call('bulk', { targets, erase: true }), 512);
  const deleted = await snap();
  assert.equal(deleted.rows.length, 0);
  await call('undo', { key: deleted.history.past.key });
  const restored = await snap();
  assert.deepEqual(restored.rows, edited.rows);
  await call('redo', { key: restored.history.future.key });
  assert.equal((await snap()).rows.length, 0);
  await call('undo', { key: (await snap()).history.past.key });
  assert.deepEqual((await snap()).rows, edited.rows);
  console.log(
    'PASS concurrent saves, stale/missing last ID rollback across 6 bulk sizes, dense delete/undo/redo/undo exact rows and notes',
  );
} finally {
  await c.close();
}
