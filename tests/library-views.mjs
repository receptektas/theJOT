import assert from 'node:assert/strict';

// Only synthetic data. Local midnight distinguishes the save day from UTC
// in profiles with a nonzero offset. Updating a note must not move its card.
export async function libraryViews(page) {
  await page.bringToFront();
  const click = (selector) => page.locator(selector).click();
  const group = async (key) => {
    await click('#group');
    await click('#groupMenu [data-group="' + key + '"]');
  };
  const color = (key) => click('#filters [data-color="' + key + '"]');
  const titles = () => page.locator('.groupName').allTextContents();
  const words = () => page.locator('.card .word').allTextContents();
  const origin = 'https://lessons.example';
  const folder = origin + '/course';
  const pdf = 'pdf:v2:' + 'a'.repeat(64);
  const check = (key) => page.locator('#sourceOptions input[value="' + key + '"]');
  const expand = (key) =>
    page
      .locator('#sourceOptions .sourceRow')
      .filter({ has: page.locator('input[value="' + key + '"]') })
      .locator('button')
      .click();
  await page.evaluate(
    async ({ folder, pdf }) => {
      const pages = [
        ['Bay', 'yellow', folder, '2024-12-31T23:58'],
        ['Anchor', 'red', folder + '/one', '2025-01-01T00:01'],
        ['Wing', 'green', folder + '/one?view=2', '2025-01-01T00:02'],
        ['Marsh', 'blue', folder + 's', '2025-02-03T10:00'],
        ['Harbor', 'red', pdf, '2025-02-03T11:00'],
        ['Bay', 'yellow', 'manual', '2025-02-04T10:00'],
        ['Reef', 'yellow', 'https://lessons.example.org/course', '2026-01-01T00:01'],
      ];
      const marks = pages.map(([text, color, source, date]) => ({
        id: crypto.randomUUID(),
        text,
        color,
        source,
        created: new Date(date).getTime(),
        updated: new Date('2026-01-02T12:00').getTime(),
        note: 'Coastal review ' + text,
        title: source === pdf ? 'Lab.pdf' : source === 'manual' ? '' : 'Field guide',
        url: source.startsWith('https') ? source : '',
        parts:
          source === 'manual'
            ? []
            : [
                {
                  page: source === pdf ? 1 : 0,
                  start: 0,
                  count: 1,
                  exact: text,
                  before: '',
                  after: '',
                },
              ],
      }));
      await Cizi.request('restore', { backup: { format: 'cizi-1', marks } });
    },
    { folder, pdf },
  );
  await page.locator('#search').fill('Coastal review');
  await page.waitForFunction(() => document.querySelectorAll('.card').length === 7);
  await group('year');
  assert.deepEqual(await titles(), ['2026', '2025', '2024']);
  await page.selectOption('#sort', 'old');
  assert.deepEqual(await titles(), ['2024', '2025', '2026']);
  await group('month');
  assert.deepEqual(await titles(), [
    'December 2024',
    'January 2025',
    'February 2025',
    'January 2026',
  ]);
  await group('day');
  assert.equal((await titles()).length, 5);
  assert.equal((await titles())[1], 'January 1, 2025');
  await page.selectOption('#sort', 'az');
  await group('color');
  await color('yellow');
  await color('red');
  assert.deepEqual(await titles(), ['Yellow', 'Red']);
  assert.deepEqual(await words(), ['Bay', 'Bay', 'Reef', 'Anchor', 'Harbor']);
  await color('yellow');
  assert.deepEqual(await words(), ['Anchor', 'Harbor']);
  await color('red');
  assert.equal((await words()).length, 7);
  await color('blue');
  await color('all');
  assert.equal((await words()).length, 7);
  await group('source');
  assert.equal((await titles()).length, 4);
  await color('red');
  await color('yellow');
  await click('#sourceFilter');
  await expand('tree:' + origin);
  await check('tree:' + folder).check();
  await check(pdf).check();
  assert.equal(await page.locator('#applySources').innerText(), 'Show 3 cards');
  await click('#applySources');
  assert.deepEqual(await titles(), ['Lab.pdf', 'lessons.example/course']);
  assert.deepEqual(await words(), ['Harbor', 'Anchor', 'Bay']);
  await page.selectOption('#sort', 'za');
  assert.deepEqual(await words(), ['Bay', 'Anchor', 'Harbor']);
  await click('#results section:first-child .groupPick');
  await click('#results section:first-child button[aria-expanded]');
  await page.reload();
  await page.locator('.group-title').first().waitFor();
  assert.equal(await page.locator('#filters [aria-pressed="true"]').count(), 2);
  assert.equal(await page.locator('#sourceCount').innerText(), '2');
  assert.equal(await page.locator('.folded').count(), 1);
  assert.equal(await page.locator('#selectedCount').innerText(), '2 selected');
  await click('#foldAll');
  await click('#foldAll');
  assert.equal(await page.locator('.pick input:checked').count(), 2);
  await click('#sourceFilter');
  await click('#clearSources');
  await page.keyboard.press('Escape');
  assert.equal((await words()).length, 3);
  await click('#sourceFilter');
  await click('#clearSources');
  await page.locator('#sourceQuery').fill(folder);
  await check(folder).check();
  await page.locator('#sourceQuery').fill('manual');
  await check('manual').check();
  await click('#applySources');
  assert.deepEqual(await words(), ['Bay', 'Bay']);
  assert.equal(await page.locator('.pick input:checked').count(), 1);
  await click('#selectAll');
  assert.equal(await page.locator('.pick input:checked').count(), 2);
  await click('#unselect');
  await click('#sourceFilter');
  await click('#clearSources');
  await check('tree:' + origin).check();
  await page.locator('#sourceQuery').fill(folder + '/one');
  await check(folder + '/one').uncheck();
  await click('#applySources');
  await color('all');
  assert.deepEqual((await words()).sort(), ['Bay', 'Marsh', 'Wing']);
  await group('none');
  assert.deepEqual(await titles(), []);
  await click('#clearFilters');
  assert.equal(await page.locator('#sourceCount').isVisible(), false);
  await page.locator('#group').focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#groupLabel').innerText(), 'Color');
  console.log(
    'PASS date and source groups, link boundaries, multiple filters, selection, reload and keyboard navigation',
  );
}
