# theJOT! for Safari on macOS

**Experimental · Use sample data.** Safari removes temporary extensions when it quits or after 24 hours, whichever comes first. Treat saved notes and documents as temporary. The included development app is unsigned and has not been notarized.

## Install temporarily without Xcode

1. Download the [Safari development ZIP](https://github.com/receptektas/theJOT/releases/download/v1.10.2/theJOT-1.10.2-safari-development.zip). Run `shasum -a 256 theJOT-1.10.2-safari-development.zip` and compare the result with [SHA256SUMS](https://github.com/receptektas/theJOT/releases/download/v1.10.2/SHA256SUMS). Extract the ZIP only if they match.
2. Open **Safari → Settings → Developer**. If needed, enable developer features in **Advanced**.
3. Choose **Add Temporary Extension…** and select **theJOT-Safari → Temporary Extension**, the folder containing `manifest.json`. You can leave the app closed.
4. Under **Settings → Extensions → Temporary**, allow theJOT! on a test site and reload it.

[Apple’s testing guide](https://developer.apple.com/documentation/safariservices/running-your-safari-web-extension) · [Website permissions](https://developer.apple.com/documentation/safariservices/managing-safari-web-extension-permissions)

## What to expect

- Try highlighting a phrase on one permitted site and finding it on another.
- Safari handles PDF links and embedded files. To annotate a PDF in theJOT!, download it and choose **Open PDF** in the library.
- Before quitting, back up cards as JSON and download original and edited PDFs separately.

Automated checks cover the WebKit extension engine and simulated browser interactions. Installation, permissions, OCR, printing and persistence across restarts still need end-to-end testing in Safari. The development app targets Apple silicon Macs running macOS 27 or later.

## Build and test

From the source root, use Node.js 24.4+, npm, Python 3 and full Xcode with the macOS SDK. The build regenerates `build/safari/`. Keep source changes outside that directory.

```sh
npm ci --ignore-scripts
npm run build
node platforms/safari/build.mjs
xcrun swift platforms/safari/verify.swift
npx playwright install webkit
node platforms/safari/interactions.mjs
```

The build produces the temporary extension, Xcode project, app and development ZIP. For web resources alone, run `node platforms/safari/build.mjs --extension-only`. Both tests accept an extracted extension directory as their last argument.

The project uses development identifiers. A signed distribution requires registered identifiers, a signing team and upgrade testing. See Apple’s [packaging](https://developer.apple.com/documentation/safariservices/packaging-a-web-extension-for-safari) and [distribution](https://developer.apple.com/documentation/safariservices/distributing-your-safari-web-extension) guides.
