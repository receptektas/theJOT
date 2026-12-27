import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const out = process.env.JOT_STAGE || 'build/chromium';
const require = createRequire(import.meta.url);
const pkg = require.resolve('pdfjs-dist/build/pdf.worker.mjs');
const base = readFileSync(pkg, 'utf8');
const marker = '    handler.on("GetPage",';
if (!base.includes(marker) || !base.includes('6.5.438')) throw Error('Unexpected PDF.js version');
const body = readFileSync(new URL('content-id.js', import.meta.url), 'utf8');
const hook =
  '    // theJOT!: local page-content identity handler\n    handler.on("CiziContent", () => contentId(pdfManager, {BaseStream,Dict,Name,Ref}));\n';
// Keep FreeText /Contents in Unicode. Add the six missing Turkish glyph names
// to a local Type 1 encoding for the PDF appearance, including the print path.
const start = base.indexOf('class FreeTextAnnotation extends');
const end = base.indexOf('class LineAnnotation extends', start);
const region = base.slice(start, end);
const before = 'if (baseFontRef) {';
const encoding = 'baseFont.setIfName("Encoding", "WinAnsiEncoding");';
if (!region.includes(before) || !region.includes(encoding)) throw Error('FreeText changed');
const patched = region
  .replace(
    before,
    `const turkish = /[ĞğİıŞş]/u.test(value);
    if (baseFontRef && !turkish) {`,
  )
  .replace(
    encoding,
    `if (turkish) {
      const enc = new Dict(xref);
      enc.setIfName("BaseEncoding", "WinAnsiEncoding");
      enc.set("Differences", [127,Name.get("Gbreve"),129,Name.get("gbreve"),141,Name.get("Idotaccent"),143,Name.get("dotlessi"),144,Name.get("Scedilla"),157,Name.get("scedilla")]);
      baseFont.set("Encoding",enc);
    } else baseFont.setIfName("Encoding","WinAnsiEncoding");`,
  );
// Use PDF standard faces for editable FreeText, including the print appearance.
// Keep changes confined to the pinned classes, fail the build on an upstream change.
const faces = [
  'Helvetica',
  'Helvetica-Bold',
  'Helvetica-Oblique',
  'Helvetica-BoldOblique',
  'Times-Roman',
  'Times-Bold',
  'Times-Italic',
  'Times-BoldItalic',
  'Courier',
  'Courier-Bold',
  'Courier-Oblique',
  'Courier-BoldOblique',
];
function transform(input, patches) {
  for (const [from, to] of patches) {
    if (!input.includes(from)) throw Error('PDF.js 6.5.438: ' + from);
    input = input.replaceAll(from, to);
  }
  return input;
}
const appearance = transform(patched, [
  [
    'this.data.hasOwnCanvas =',
    'const style = params.dict.get("JotStyle");\n    this.data.jotStyle = Number.isInteger(style) && style >= 0 && style < 12 ? style : 0;\n    this.data.hasOwnCanvas =',
  ],
  [
    'freetext.setIfNumber("Rotate", rotation);',
    'freetext.setIfNumber("Rotate", rotation);\n    freetext.setIfNumber("JotStyle", annotation.jotStyle);',
  ],
  ['if (baseFontRef && !turkish)', 'if (baseFontRef && !turkish && !annotation.jotStyle)'],
  [
    'baseFont.setIfName("BaseFont", "Helvetica");',
    'baseFont.setIfName("BaseFont", ' +
      JSON.stringify(faces) +
      '[annotation.jotStyle >>> 0] || "Helvetica");',
  ],
]);
const client = readFileSync(require.resolve('pdfjs-dist/build/pdf.mjs'), 'utf8');
const first = client.indexOf('class FreeTextEditor extends AnnotationEditor');
const last = client.indexOf('class DrawingOptions', first);
const editor = transform(client.slice(first, last), [
  [
    'this.#fontSize = params.fontSize',
    'this.jotStyle = this._uiManager.jotStyle || 0;\n    this.#fontSize = params.fontSize',
  ],
  ['initialData = data = {', 'initialData = data = {\n        jotStyle: data.data.jotStyle,'],
  [
    'editor.#fontSize = data.fontSize;',
    'editor.#fontSize = data.fontSize;\n    editor.jotStyle = data.jotStyle || 0;',
  ],
  ['fontSize: this.#fontSize,', 'fontSize: this.#fontSize, jotStyle: this.jotStyle,'],
  [
    'return this.hasEditedComment || this._hasBeenMoved',
    'return serialized.jotStyle !== this._initialData.jotStyle || this.hasEditedComment || this._hasBeenMoved',
  ],
  [
    '    style.color = this.color;',
    '    style.color = this.color;\n    this._uiManager.jotAppearance?.(style, this.jotStyle);',
  ],
  [
    '  #updateFontSize(fontSize) {',
    `  setJotStyle(next) {
    const previous = this.jotStyle;
    if (previous === next || !this.editorDiv) return;
    const apply = value => {
      this.jotStyle = value;
      this._uiManager.jotAppearance(this.editorDiv.style, value);
      this.#setEditorDimensions();
    };
    this.addCommands({cmd:()=>apply(next),undo:()=>apply(previous),mustExec:true});
  }
  #updateFontSize(fontSize) {`,
  ],
]);
writeFileSync(
  out + '/vendor/pdf.min.mjs',
  '// Modified by theJOT! for FreeText styling.\n' + client.slice(0, first) + '// theJOT! FreeText typography\n' + editor + client.slice(last),
);
const worker = base.slice(0, start) + appearance + base.slice(end);
writeFileSync(
  out + '/vendor/pdf.worker.min.mjs',
  '// Modified by theJOT! for document identity and FreeText styling.\n' + worker.replace(marker, hook + marker) +
    '\n// Modified for theJOT! 1.5 · document identity and Turkish FreeText\n' +
    body,
);
