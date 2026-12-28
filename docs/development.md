# Build and test theJOT!

Use Node.js 24.4+, npm, Bash and Python 3.9+ from the repository root. The build uses a Unix shell. The desktop release was tested on macOS.

## Build for Chrome and Brave

```sh
npm ci --ignore-scripts
npm run build
npm run check
```

The build copies the extension, PDF reader, OCR models, fonts and notices into a staging directory. It verifies the manifest, scripts and assets before replacing `build/chromium/`. Load that directory in a [separate browser profile](install.md). For macOS WebKit, see the [Safari build](safari.md).

## Test in a disposable profile

```sh
npx playwright install chromium
npm test
```

On Linux, use `npx playwright install --with-deps chromium`. To use an existing Chrome for Testing or Brave installation, set `BROWSER_PATH` to its executable. Run as a normal user with the sandbox enabled.

- [Browser tests](../tests/browser.mjs) cover web highlights, cross-site notes, dynamic pages, exclusions, manual cards, PDF selection and reopening, export and restore. Set `EXPECT_STREAM_LIMIT=1` only for Brave’s read-only direct and embedded PDF views. The file picker must still support saving.
- [Transaction tests](../tests/atomic.mjs) check concurrent edits, bulk changes, rollback, undo and redo.

### Optional checks

- Run `node tests/ocr.mjs` for an offline English and Turkish scan. The test uses macOS reference fonts.
- Run `node tests/measure.mjs` to time library search and web highlighting with generated cards.
- For interface changes, repeat the [sample workflow](examples.md) with the keyboard, both themes and PDF zoom. For storage changes, restart the test profile and check the saved notes.

## Package a release

`npm run package` rebuilds the extension and verifies every entry in `build/theJOT-1.11.0-chromium.zip`. Use the same toolchain to reproduce the ZIP. Compression library versions can affect the digest.

Keep the manifest, package and lockfile versions aligned. When updating dependencies, review [third-party notices](../THIRD_PARTY_NOTICES.md) and [PDF.js patches](../tools/build-worker.mjs). Check exported Turkish text and test the packaged assets offline.

[Architecture and source map](architecture.md) · [Contributing](../CONTRIBUTING.md)
