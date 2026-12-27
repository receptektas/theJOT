import assert from 'node:assert/strict';
import { readFileSync, readdirSync, lstatSync } from 'node:fs';
import { join, relative } from 'node:path';
import { execFileSync } from 'node:child_process';

const folder = process.argv[2] || 'build/chromium';
const read = (name) => readFileSync(join(folder, name));
const manifest = JSON.parse(read('manifest.json'));
assert.equal(manifest.version, JSON.parse(readFileSync('package.json')).version);
assert.equal(manifest.manifest_version, 3);
assert.deepEqual([...manifest.permissions].sort(), ['storage', 'unlimitedStorage']);
assert.equal(manifest.host_permissions, undefined);
assert.equal(manifest.key, undefined);
assert.deepEqual(manifest.content_scripts[0].matches, ['https://*/*', 'http://*/*']);
const expected = [
  manifest.action.default_popup,
  manifest.options_page,
  manifest.background.service_worker,
  ...Object.values(manifest.icons),
  ...manifest.content_scripts.flatMap((s) => [...s.css, ...s.js]),
  manifest.mime_types_handler['application/pdf'].handler_url,
  'LICENSE',
  'THIRD_PARTY_NOTICES.md',
  'vendor/ocr/eng.traineddata.gz',
  'vendor/ocr/tur.traineddata.gz',
  'vendor/pdf.worker.min.mjs',
  'vendor/pdf.min.mjs',
];
for (const name of [
  'LICENSE',
  'THIRD_PARTY_NOTICES.md',
  ...readdirSync('licenses').map((n) => join('licenses', n)),
]) {
  assert(read(name).equals(readFileSync(name)), 'Outdated notices: ' + name);
}
for (const name of expected) assert(read(name).length, name);
for (const name of readdirSync(folder, { recursive: true })) {
  assert(!lstatSync(join(folder, name)).isSymbolicLink(), name);
  assert(!/(^|[\\/])\.|[.](?:log|sqlite|pem|zip)$/i.test(name), name);
  if (name.endsWith('.js') && !name.startsWith('vendor')) {
    execFileSync(process.execPath, ['--check', join(folder, name)]);
  }
  if (name.endsWith('.html')) {
    for (const [, asset] of read(name)
      .toString()
      .matchAll(/(?:src|href)="([^"]+)"/g)) {
      if (!asset.startsWith('#')) assert(read(asset).length, asset);
    }
  }
}
for (const file of readdirSync('src', { recursive: true })) {
  const path = join('src', file);
  if (lstatSync(path).isFile() && !file.endsWith('.DS_Store')) {
    assert(read(file).equals(readFileSync(path)), 'Outdated build: ' + relative('src', path));
  }
}
console.log('Checked manifest, permissions, code, static assets and source parity.');
