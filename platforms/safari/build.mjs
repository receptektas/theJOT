// Produce a macOS development build from the already assembled Chromium tree.
// No Safari preferences, signing identities or developer accounts are accessed.
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';

const root = resolve(import.meta.dirname, '../..');
const input = join(root, 'build/chromium');
const out = join(root, 'build/safari');
const extension = join(out, 'extension');
const read = (path) => readFileSync(path, 'utf8');
const manifest = JSON.parse(read(join(input, 'manifest.json')));
assert.equal(manifest.version, JSON.parse(read(join(root, 'package.json'))).version);
assert.equal(manifest.manifest_version, 3);
assert(manifest.mime_types_handler?.['application/pdf']);
assert(existsSync(join(input, 'vendor/pdf.worker.min.mjs')), 'Run npm run build first');
const run = (cmd, args, cwd = root) => execFileSync(cmd, args, { stdio: 'inherit', cwd });
const marker = join(out, '.generated');
if (existsSync(out)) {
  assert(existsSync(marker), 'Unrecognized build/safari directory. Move it before building.');
  rmSync(out, { recursive: true });
}
mkdirSync(out, { recursive: true });
writeFileSync(marker, 'Generated files only. Make changes in src or platforms/safari.\n');
cpSync(input, extension, { recursive: true, filter: (file) => !file.endsWith('/.DS_Store') });
function edit(file, update) {
  const original = read(file);
  const value = update(original);
  assert.notEqual(original, value, 'Expected a platform adaptation in ' + file);
  writeFileSync(file, value);
}

// Safari uses its native PDF viewer. The library's local file picker and
// the full PDF.js workspace remain available, without an interception permission.
delete manifest.mime_types_handler;
delete manifest.minimum_chrome_version;
manifest.content_security_policy.extension_pages =
  manifest.content_security_policy.extension_pages.replace(' stream:', '');
writeFileSync(join(extension, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
for (const name of readdirSync(extension).filter((n) => n.endsWith('.js'))) {
  const path = join(extension, name);
  let value = read(path).replaceAll('chrome.', 'browser.');
  // Use the extension's real origin, including under a WKWebExtensionController.
  value = value.replaceAll(
    "location.protocol === 'chrome-extension:'",
    "location.href.startsWith(browser.runtime.getURL(''))",
  );
  writeFileSync(path, value);
}
for (const file of ['library.html', 'library.js', 'i18n.js'])
  edit(join(extension, file), (s) => s.replaceAll('Chrome', 'Safari'));
edit(join(extension, 'pdf-io.js'), (s) => s.replace(/^ *\['F7'.*\n/m, ''));
edit(join(extension, 'pdf.js'), (s) =>
  s
    .replace(/^const api = .*\n/m, '')
    .replace(
      'const stream = await api?.getStreamInfo().catch(() => null);',
      'const stream = null; // Open local files from the Safari library.',
    ),
);
// WebKit's ephemeral IndexedDB can abort a transaction containing a Blob.
// Store the original byte view directly, accepting both representations on read.
edit(join(extension, 'vault.js'), (s) =>
  s
    .replace('const [meta, blob]', 'const [meta, stored]')
    .replace(
      '    if (!meta || !blob',
      "    const blob = stored instanceof Uint8Array ? new Blob([stored], { type: 'application/pdf' }) : stored;\n    if (!meta || !blob",
    )
    .replace(
      "const blob = expected ? null : new Blob([await doc.getData()], { type: 'application/pdf' });",
      'const data = expected ? null : await doc.getData();',
    )
    .replace('blob?.size !== bytes', 'data?.byteLength !== bytes')
    .replace('f.add(blob, source)', 'f.add(data, source)'),
);
edit(join(extension, 'reader.js'), (s) =>
  s
    .replace(
      'if (/^https?:$/.test(location.protocol))',
      "if (/^https?:$/.test(location.protocol) && !location.href.startsWith(browser.runtime.getURL('')))",
    )
    .replace(
      "navigation?.addEventListener('currententrychange', syncMode);",
      "globalThis.navigation?.addEventListener('currententrychange', syncMode);",
    ),
);
// Avoid relying on a query for privileged tab URLs or requesting full tabs access.
edit(join(extension, 'service.js'), (s) =>
  s.replace(
    /  const \[tab\] = await browser\.tabs\.query[\s\S]*?else await browser\.tabs\.create/,
    '  await browser.tabs.create',
  ),
);
for (const file of readdirSync(extension).filter((n) => n.endsWith('.js'))) {
  assert(!/chrome-extension:|\bchrome\./.test(read(join(extension, file))), file);
}
if (process.argv.includes('--extension-only')) process.exit(0);

const appName = 'theJOT';
const bundle = 'local.thejot.theJOT';
const project = join(out, 'project', appName);
const product = join(out, 'product');
const version = manifest.version;
const app = join(product, appName + '.app');
const plugIn = join(app, 'Contents/PlugIns/theJOT Extension.appex');
run('xcrun', [
  'safari-web-extension-packager',
  extension,
  '--project-location',
  join(out, 'project'),
  '--app-name',
  appName,
  '--bundle-identifier',
  bundle,
  '--macos-only',
  '--swift',
  '--copy-resources',
  '--no-open',
  '--no-prompt',
]);

// The stock Xcode template includes local author stamps and an example native
// message echo. The extension uses no native messaging.
for (const name of ['ViewController.swift', 'AppDelegate.swift']) {
  const file = join(project, appName, name);
  writeFileSync(
    file,
    read(file)
      .replace(/^\/\/.*\n/gm, '')
      .trimStart(),
  );
}
writeFileSync(
  join(project, 'theJOT Extension/SafariWebExtensionHandler.swift'),
  `import SafariServices

final class SafariWebExtensionHandler: NSObject, NSExtensionRequestHandling {
    func beginRequest(with context: NSExtensionContext) {
        context.completeRequest(returningItems: [], completionHandler: nil)
    }
}
`,
);
const projectFile = join(project, 'theJOT.xcodeproj/project.xcproj');
edit(projectFile, (s) =>
  s
    .replace(/"MARKETING_VERSION": "[^"]+"/g, '"MARKETING_VERSION": "' + version + '"')
    .replace(/"MACOSX_DEPLOYMENT_TARGET": "[^"]+"/g, '"MACOSX_DEPLOYMENT_TARGET": "27.0"'),
);
assert(read(projectFile).includes('"PRODUCT_BUNDLE_IDENTIFIER": "' + bundle + '"'));
assert(read(projectFile).includes('"PRODUCT_BUNDLE_IDENTIFIER": "' + bundle + '.Extension"'));
assert(read(join(project, 'theJOT/ViewController.swift')).includes('"' + bundle + '.Extension"'));

run(
  'xcodebuild',
  [
    '-quiet',
    '-project',
    'theJOT.xcodeproj',
    '-scheme',
    appName,
    '-configuration',
    'Release',
    '-destination',
    'generic/platform=macOS',
    '-derivedDataPath',
    join(out, 'DerivedData'),
    'CODE_SIGNING_ALLOWED=NO',
    'CODE_SIGNING_REQUIRED=NO',
    'DEVELOPMENT_TEAM=',
    'ARCHS=arm64',
    'ONLY_ACTIVE_ARCH=NO',
    'CONFIGURATION_BUILD_DIR=' + product,
    'MARKETING_VERSION=' + version,
    'INFOPLIST_KEY_CFBundleDisplayName=theJOT!',
    'build',
  ],
  project,
);
for (const [path, id] of [
  [app, bundle],
  [plugIn, bundle + '.Extension'],
]) {
  // Linker debug records can contain absolute source paths.
  run('xcrun', [
    'strip',
    '-S',
    join(path, 'Contents/MacOS', path === app ? appName : 'theJOT Extension'),
  ]);
  const plist = join(path, 'Contents/Info.plist');
  for (const [key, value] of [
    ['CFBundleIdentifier', id],
    ['CFBundleShortVersionString', version],
  ]) {
    assert.equal(
      execFileSync('plutil', ['-extract', key, 'raw', plist], { encoding: 'utf8' }).trim(),
      value,
    );
  }
}
const resources = join(plugIn, 'Contents/Resources');
for (const name of readdirSync(extension, { recursive: true, withFileTypes: true })) {
  if (!name.isFile()) continue;
  const relative = join(name.parentPath.slice(extension.length), name.name);
  assert(
    readFileSync(join(extension, relative)).equals(readFileSync(join(resources, relative))),
    relative,
  );
}
console.log('Verified native and extension versions and all bundled resources.');
if (process.argv.includes('--app-only')) process.exit(0);
const stage = join(out, 'theJOT-Safari');
mkdirSync(stage);
cpSync(extension, join(stage, 'Temporary Extension'), { recursive: true });
cpSync(app, join(stage, appName + '.app'), { recursive: true, verbatimSymlinks: true });
// Both the standalone extension and the .appex contain the complete notices.
for (const file of ['LICENSE', 'THIRD_PARTY_NOTICES.md', 'licenses']) {
  assert(existsSync(join(extension, file)), 'Missing license material: ' + file);
}
cpSync(join(root, 'docs/safari.md'), join(stage, 'START-HERE.md'));
run('python3', [
  join(import.meta.dirname, 'package.py'),
  stage,
  join(out, 'theJOT-' + version + '-safari-development.zip'),
]);
