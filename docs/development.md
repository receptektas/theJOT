# Build and change theJOT!

Use **Node.js 24.4+**, npm, Bash and Python 3.9+. Use a macOS or Linux shell. Start at the repository root. Windows users can build in a compatible Unix environment and load the extracted directory in a desktop browser. Windows and Linux have not been qualified as release targets here.

```sh
npm ci --ignore-scripts
npm run build
npm run check
```

The first step downloads locked dependencies. The build copies first-party files, selected fonts, the PDF reader, local OCR components and notices to a staging directory. It checks the staged manifest, script syntax, asset paths and file parity before replacing **build/chromium**. The source directory alone cannot run. Use a fresh profile with [Load unpacked](install.md). Do not use a daily installation as your development output.

## Test in a disposable profile

```sh
npx playwright install chromium
npm test
node tests/ocr.mjs
node tests/measure.mjs
npm run package
```

On Linux runners, use `npx playwright install --with-deps chromium` to install system libraries too. For an installed Chrome for Testing or Brave executable, set `BROWSER_PATH` to its absolute executable path instead of installing Chromium. Only for Brave builds with read-only PDF streams, set `EXPECT_STREAM_LIMIT=1` to accept the verified Open PDF warning for direct and embedded responses. PDF storage through the picker is always required. Run as a normal user with the browser sandbox enabled. Branded stable Chrome can limit command-line extension loading. Use its extensions screen for manual installation.

- [Browser checks](../tests/browser.mjs) use a loopback server and generated documents. They cover cross-site notes, dynamic changes, exclusions, manual entry, PDF selection and reopening, rendering of direct and embedded PDF responses, card export and restore. A rendered PDF alone says nothing about access to storage. See [Brave limits](install.md).
- [Transactions](../tests/atomic.mjs) race two library tabs, exercise stale and missing targets over six batch sizes and verify undo/redo on exact rows.
- [Offline OCR](../tests/ocr.mjs) generates an image-only survey, disconnects the test browser context, recognizes a bilingual sample and checks a saved card. Use macOS for the reference fonts.
- [Measurements](performance.md) run separately. Timing is never a pass/fail gate.
- For UI changes, repeat the [sample workflow](examples.md) with the toolbar popup, keyboard, page reload, two color groups, both themes and PDF zoom. For persistence changes, close and relaunch a disposable profile before checking a saved note.

## Where to start

| Change | Entry points |
| --- | --- |
| Selection and hover | [reader.js](../src/reader.js), [marks.css](../src/marks.css) |
| Phrase matching | [auto.js](../src/auto.js), [anchor.js](../src/anchor.js) |
| Library and quick entry | [library.js](../src/library.js), [menu.js](../src/menu.js) and their HTML and CSS |
| Validation and storage | [service.js](../src/service.js), [store.js](../src/store.js), [vault.js](../src/vault.js) |
| Reader and OCR | [pdf.js](../src/pdf.js), [scan.js](../src/scan.js), [worker patches](../tools/build-worker.mjs) |
| Language | [i18n.js](../src/i18n.js), [reader localization](../src/locale/tr.ftl) |
| Safari | [Platform build and tests](safari.md) |

## Make a distribution archive

`npm run package` rebuilds the Chromium target and verifies every ZIP entry against the files on disk. It emits `build/theJOT-1.10.1-chromium.zip` for both Chrome and Brave. Entry order, timestamps and permissions are fixed. Compression library or dependency changes can change the digest. Compare two fresh builds on the same toolchain. Safari has [its own packaging steps](safari.md).

Keep versions in the manifest, package and lockfile aligned. When upgrading a dependency, review [third-party notices](../THIRD_PARTY_NOTICES.md), update exact worker patch anchors, test text edits and Turkish glyphs in an exported PDF and recheck packaged assets offline. Keep generated files and browser profiles out of source control.

[Technical design](architecture.md) · [Contributing](../CONTRIBUTING.md)
