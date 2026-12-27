#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
dest="${JOT_STAGE:-build/chromium}/vendor"
pdf=node_modules/pdfjs-dist
mkdir -p "$dest/web" "$dest/fonts"
cp "$pdf"/build/pdf.min.mjs "$pdf"/build/pdf.worker.min.mjs "$pdf"/LICENSE "$dest/"
cp -R "$pdf"/cmaps "$pdf"/standard_fonts "$pdf"/iccs "$dest/"
mkdir -p "$dest/wasm"
cp "$pdf"/wasm/LICENSE* "$pdf"/wasm/{jbig2,openjpeg,qcms_bg}.wasm "$dest/wasm/"
cp -R "$pdf"/web/images "$pdf"/web/pdf_viewer.css "$pdf"/web/pdf_viewer.mjs "$dest/web/"
for font in plus-jakarta-sans source-sans-3
do
  src=node_modules/@fontsource-variable/$font
  cp "$src"/files/*-latin*-wght-normal.woff2 "$dest/fonts/"
  cp "$src"/LICENSE "$dest/fonts/$font-LICENSE.txt"
done
node tools/build-worker.mjs
# Chrome 151+ supports SIMD. Keep recognition local and load it only for image pages.
ocr="$dest/ocr"
mkdir -p "$ocr"
cp node_modules/tesseract.js/dist/{tesseract.esm.min.js,worker.min.js,*.LICENSE.txt} "$ocr/"
cp node_modules/tesseract.js/LICENSE.md "$ocr/"
cp node_modules/tesseract.js-core/{LICENSE,tesseract-core-simd-lstm.wasm.js} "$ocr/"
for lang in tur eng; do
  cp "node_modules/@tesseract.js-data/$lang/4.0.0_best_int/$lang.traineddata.gz" "$ocr/"
  cp "node_modules/@tesseract.js-data/$lang/package.json" "$ocr/$lang-package.json"
done
