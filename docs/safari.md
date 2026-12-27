# theJOT! for Safari on macOS

**Development build · 1.10.1** · This ZIP is for testing. The Mac app has no developer signature or notarization. Use sample notes and documents. Safari removes temporary extensions after 24 hours or when you quit, whichever comes first. Treat their data as temporary too.

## Try it without Xcode

1. Under **Releases → v1.10.1 → Assets**, get the Safari development archive and **SHA256SUMS**. Check `theJOT-1.10.1-safari-development.zip` against the release checksum with `shasum -a 256 theJOT-1.10.1-safari-development.zip`. Extract the archive.
2. In a test environment, open **Safari → Settings → Developer**. If the tab is hidden, open **Advanced** and enable features for web developers.
3. Click **Add Temporary Extension…**. Review the authentication prompt. Select **theJOT-Safari → Temporary Extension**, the folder containing `manifest.json`. The outer ZIP contains other files, including a separate developer app.
4. In **Settings → Extensions**, check the **Temporary** list for **theJOT!**. Give it access to a test website you choose, then reload that page. Grant access only where you want the extension to read text, mark selections and look for saved phrases.

No app launch or signing account is needed for that temporary workflow. If managed settings prevent it, ask the administrator about test extensions. Keep macOS security protections in place. See [Apple’s Safari testing guide](https://developer.apple.com/documentation/safariservices/running-your-safari-web-extension) and [website permissions](https://developer.apple.com/documentation/safariservices/managing-safari-web-extension-permissions).

### Check the reading workflow

Double-click a word, type a note and press **Enter**. Reload and hover over it. Click the toolbar icon, then the **theJOT!** logo to open your library in a new tab. Open a second permitted article containing the same word to check automatic matches. For a changing page, add its hostname to **Dynamic sites** in web settings. Check that excluding its URL stops matching.

**PDFs** open in Safari’s native viewer by default. For a document you can keep locally, download it, then choose **Open PDF** in your theJOT! library. Look for the saved copy under **Documents**. Try selecting text, adding a note, changing zoom and reopening the document. This build does not intercept PDF links or embedded PDFs.

**Before updating** use **Back up cards → Download backup**. Store the JSON privately. It includes notes, URLs and excerpts. Keep your original PDFs and download copies with edits separately. Card backups exclude PDF files, annotations, preferences and history. The extension has no automatic updater. For changes in the same temporary folder, use Safari’s reload control. Installing another build can create separate storage. Test **Add from backup** with sample cards before relying on it.

## What has been verified

| Check | Scope |
| --- | --- |
| Xcode 27.3 on macOS 27.3 | Built a macOS 27+ Apple silicon Release app with an embedded Safari extension. Checked both bundle versions and compared all web resources byte for byte. |
| System WebKit extension engine | Loaded the real extension, background worker, library and popup document in an in-memory `WKWebExtensionController`. Checked card creation, note text, settings, reload, restore and duplicate prevention. Opened the sample PDF, verified identity, reopened it from IndexedDB and exercised archive, unarchive and deletion. |
| Playwright WebKit 27.2 | With simulated extension messaging and settings, exercised double-click, typing, Enter, reload, automatic matching, hover, dynamic insertion, PDF text rendering, selection and highlight restoration. |
| Still to verify in Safari | Temporary installation, toolbar and site permission flows, exclusions and navigation on live sites, OCR, printing, download prompts, editing across restarts and signed updates. No iPhone, iPad or Intel app testing. |

The automated tests run outside Safari’s own UI. They do not establish full Safari support. Keep important data in a tested browser installation.

## Rebuild and test locally

From the source root, use Node.js 24.4 or newer, npm, Python 3, and full Xcode 27.3 with the macOS SDK. The script targets Xcode’s current project format. It regenerates `build/safari` on every run. Keep your own changes in source control outside that directory.

```sh
npm ci --ignore-scripts
npm run build
node platforms/safari/build.mjs
xcrun swift platforms/safari/verify.swift
npx playwright install webkit
node platforms/safari/interactions.mjs
```

The Swift test uses a nonpersistent data store and the synthetic `docs/demo/census.pdf`. The interaction test intercepts local fixture requests. Both commands accept a path to an extracted **Temporary Extension** folder as a final argument. To prepare only web resources, use `node platforms/safari/build.mjs --extension-only`.

| Under `build/safari/` | Purpose |
| --- | --- |
| `extension/` | Temporary extension folder. |
| `project/theJOT/theJOT.xcodeproj` | Generated app and extension project for local Xcode work. |
| `product/theJOT.app` | Development app for Apple silicon, with the extension in `Contents/PlugIns/`. |
| `theJOT-1.10.1-safari-development.zip` | Testing package with this guide, extension folder and app. Both bundles include `LICENSE`, `THIRD_PARTY_NOTICES.md`, `licenses/` and vendor terms. |

The platform step copies the Chromium build and adapts the WebExtension namespace, extension origin checks, popup navigation, browser wording and PDF handling. It keeps the Manifest V3 service worker, local assets and site matches. It drops the Chromium PDF stream handler and stores PDF bytes as a typed array because a Blob write aborted in the in-memory WebKit store. Reopening still accepts a Blob. Native build IDs and compiled assets can vary between runs. Verify the checksum of the supplied artifact separately.

## Distribution gate

The generated project uses development identifiers. Before public distribution, choose registered bundle IDs for the app and extension, update the host’s extension identifier, set the signing team in Xcode and test a signed upgrade. For the Mac App Store, follow Apple’s review process. Outside the store, sign with Developer ID and notarize the app. The ZIP here has undergone neither process. See [Apple’s packaging guide](https://developer.apple.com/documentation/safariservices/packaging-a-web-extension-for-safari) and [distribution requirements](https://developer.apple.com/documentation/safariservices/distributing-your-safari-web-extension).
