# Third-party notices

The components below keep their own licenses and copyright notices. The project [LICENSE](LICENSE) applies to theJOT! software and does not replace those terms. Keep these notices, the `licenses/` directory and the notices inside `vendor/` with redistributed packages.

Paths beginning with `vendor/` refer to files in the **built extension**. Source builds obtain them from the pinned packages. The source tree keeps the reader's own files in `src/`.

## PDF reader

[Mozilla PDF.js 6.5.438](https://github.com/mozilla/pdf.js/tree/v6.5.438) supplies the PDF engine, worker, viewer, styles and supporting resources. PDF.js is distributed under Apache License 2.0, reproduced in `vendor/LICENSE`. The bundled JavaScript carries the Mozilla Foundation notices. The flate stream implementation credits Glyph & Cog, LLC (1996–2003), and the MurmurHash3 implementation credits Opera Software ASA (2014).

The theJOT! build modifies `vendor/pdf.min.mjs` for editable text styling and `vendor/pdf.worker.min.mjs` for local document identification, Turkish glyphs and text appearance. Both files carry change notices. The build uses the upstream viewer and its supporting assets without these patches.

| Component | Attribution and terms |
| --- | --- |
| Localization | [Project Fluent](https://github.com/projectfluent/fluent.js) bundle 0.19.1, DOM 0.10.2 and cached-iterable 0.3.0, Apache 2.0. See the [Fluent notice](licenses/fluent.txt). |
| Reader strings and artwork | [Mozilla Public License 2.0](licenses/MPL-2.0.txt) covers the [English fallback messages](licenses/pdfjs-viewer-en-US.ftl) included in the viewer, the adapted Turkish messages in `locale/tr.ftl` and the MPL-marked SVGs in `vendor/web/images/`. The Turkish and SVG files are supplied in source form. The marked SVGs are `altText_spinner.svg`, `annotation-paperclip.svg`, `annotation-pushpin.svg` and `toolbarButton-editorStamp.svg`. |
| Brotli decoder | Google Inc. and the Brotli Authors, [MIT](licenses/brotli.txt). |
| Character maps | Adobe Systems Incorporated, 1990–2009. See `vendor/cmaps/LICENSE`. |
| Color profile | [Compact ICC Profiles](https://github.com/saucecontrol/Compact-ICC-Profiles/tree/bdd84663061bc4ae95ca70decff54f581e27f702), CGATS001Compat-v2-micro, CC0 1.0. See `vendor/iccs/LICENSE`. |
| WebAssembly decoders | JBIG2, OpenJPEG and qcms. The engine and PDF.js wrapper notices are separate. Keep `LICENSE_JBIG2`, `LICENSE_PDFJS_JBIG2`, `LICENSE_OPENJPEG`, `LICENSE_PDFJS_OPENJPEG`, `LICENSE_QCMS` and `LICENSE_PDFJS_QCMS` under `vendor/wasm/`. The upstream QuickJS notices are retained too. This package does not ship a QuickJS WASM module. |

### PDF fallback fonts

- **Foxit** Type 1 fonts come from PDFium. Original code copyright 2014 Foxit Software Inc. Copyright 2014 PDFium Authors. See `vendor/standard_fonts/LICENSE_FOXIT`.
- **Liberation Sans 1.07.4**, copyright 2007 Red Hat, Inc., is supplied as four unmodified TrueType fonts. The applicable terms are GPL version 2 with the Liberation font exceptions in `vendor/standard_fonts/LICENSE_LIBERATION`. The [corresponding font source](licenses/liberation-fonts-1.07.4.tar.gz) includes the FontForge sources, build scripts and license texts. See [Mozilla’s version notes](https://github.com/mozilla/pdf.js/blob/v6.5.438/external/standard_fonts/README.md) and the [original source archive listing](https://archive.debian.org/debian/pool/main/f/fonts-liberation/). Archive SHA-256 is `ad98b7498dc2992f7f0868f79b65ce4a720a3acdb63ab3f1f1cb6881117a5406`.

## Local text recognition

[Tesseract.js 7.0.0](https://github.com/naptha/tesseract.js/tree/v7.0.0) and [Tesseract.js Core 7.0.0](https://github.com/naptha/tesseract.js-core/tree/v7.0.0) ship under Apache 2.0. See `vendor/ocr/LICENSE.md` and `vendor/ocr/LICENSE`. The extension uses the upstream SIMD LSTM build with its [adapted Tesseract engine](https://github.com/naptha/tesseract.js-core/blob/v7.0.0/README.md).

- The [JavaScript notices](licenses/ocr-javascript.txt) cover base64-js, bmp-js, buffer, idb-keyval, ieee754, is-url, regenerator-runtime, wasm-feature-detect and zlibjs. The original bundle notices are also in `vendor/ocr/`.
- The [native component notices](licenses/ocr-native.txt) cover Leptonica, the Independent JPEG Group's software, GIFLIB, libpng, libtiff, libwebp, OpenLibm and zlib. This software is based in part on the work of the Independent JPEG Group.
- The [runtime notices](licenses/wasm-runtimes.txt) cover Emscripten, musl and LLVM runtime components used in WebAssembly builds.
- English and Turkish models come from [Tesseract.js language data](https://github.com/naptha/tessdata/tree/gh-pages/4.0.0_best_int), the integerized [Tessdata Best](https://github.com/tesseract-ocr/tessdata_best) set. The upstream model repositories use Apache 2.0. The npm packages `@tesseract.js-data/eng` and `@tesseract.js-data/tur` version 1.0.0 carry MIT metadata. Both original package manifests are in `vendor/ocr/`. See the [packaging notice](licenses/ocr-data.txt).

## Interface type and icons

The extension bundles Latin and Latin Extended WOFF2 files under the SIL Open Font License 1.1. It uses the files as distributed by Fontsource.

- **Plus Jakarta Sans** via `@fontsource-variable/plus-jakarta-sans` 5.3.1. Copyright 2020 [The Plus Jakarta Sans Project Authors](https://github.com/tokotype/PlusJakartaSans). See `vendor/fonts/plus-jakarta-sans-LICENSE.txt`.
- **Source Sans 3** via `@fontsource-variable/source-sans-3` 5.3.2. The font files identify © 2023 Adobe, with Reserved Font Name “Source”. See [Adobe’s font license](licenses/source-sans-3.txt) and `vendor/fonts/source-sans-3-LICENSE.txt`.

The inline interface icons include shapes shared with [Lucide](https://github.com/lucide-icons/lucide) and [Feather](https://github.com/feathericons/feather). Their [ISC and MIT notices](licenses/icons.txt) accompany the icon paths.
