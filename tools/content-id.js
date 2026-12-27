// Runs inside PDF.js's document worker, before rendering. Hash ordered page
// programs and their resource graphs, never the trailer, Info or object IDs.
async function contentId(manager, { BaseStream, Dict, Name, Ref }) {
  const enc = new TextEncoder();
  const digest = async (bytes) =>
    Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (x) =>
      x.toString(16).padStart(2, '0'),
    ).join('');
  const hash = (value) => digest(enc.encode(JSON.stringify(value)));
  const doc = manager.pdfDocument;
  const xref = doc.xref;
  const fail = () => {
    throw new Error('Incomplete PDF identity');
  };
  if (!doc.numPages || xref.getCatalogObj().get('AcroForm')?.has('XFA')) fail();
  const active = new Set(),
    memo = new Map();
  const resourceGroups = new Set([
    'Font',
    'XObject',
    'Pattern',
    'Shading',
    'ColorSpace',
    'ExtGState',
    'Properties',
  ]);
  async function visit(x, depth = 0, kind = '') {
    if (depth > 80) fail();
    if (x instanceof Ref) {
      const key = kind + ':' + x.toString();
      if (memo.has(key)) return memo.get(key);
      if (active.has(key)) fail();
      active.add(key);
      const target = xref.fetch(x);
      if (target == null) fail();
      const result = await visit(target, depth + 1, kind);
      active.delete(key);
      memo.set(key, result);
      return result;
    }
    if (x === null || ['string', 'boolean', 'number'].includes(typeof x)) return x;
    if (x instanceof Name) return ['name', x.name];
    if (Array.isArray(x)) {
      const parts = ['array'];
      for (const item of x) parts.push(await visit(item, depth + 1));
      return parts;
    }
    const stream = x instanceof BaseStream;
    const dict = stream ? x.dict : x;
    if (!(dict instanceof Dict)) fail();
    const out = [stream ? 'stream' : 'dict'];
    const encoded =
      stream &&
      dict.has('Filter') &&
      ![
        'FlateDecode',
        'Fl',
        'LZWDecode',
        'ASCIIHexDecode',
        'ASCII85Decode',
        'RunLengthDecode',
      ].includes(dict.get('Filter')?.name);
    for (const key of [...dict.getKeys()].sort()) {
      // Entries of a resource name table can have arbitrary names.
      if (
        kind !== 'table' &&
        ['Metadata', 'PieceInfo', 'LastModified', 'StructParent', 'StructParents'].includes(key)
      )
        continue;
      if (
        stream &&
        (key === 'Length' || (!encoded && ['Filter', 'DecodeParms', 'DL'].includes(key)))
      )
        continue;
      if (
        kind === 'annotation' &&
        [
          'P',
          'Parent',
          'Popup',
          'M',
          'CreationDate',
          'T',
          'NM',
          'Subj',
          'IRT',
          'ModDate',
          'Dest',
          'A',
          'AA',
        ].includes(key)
      )
        continue;
      const childKind =
        kind === 'resources' && resourceGroups.has(key)
          ? 'table'
          : key === 'Resources'
            ? 'resources'
            : '';
      out.push([key, await visit(dict.getRaw(key), depth + 1, childKind)]);
    }
    if (stream) {
      // Keep image codecs compressed. PDF.js resolves ordinary stream filters.
      const raw = encoded ? x.getOriginalStream() : x;
      if (!raw || dict.has('F')) fail();
      const pos = raw.pos;
      let bytes;
      try {
        raw.reset();
        if ('readBlock' in raw) {
          while (!raw.eof && raw.bufferLength <= 128 * 1024 * 1024) raw.readBlock();
          if (!raw.eof) fail();
        }
        bytes = raw.getBytes();
      } finally {
        raw.pos = pos;
      }
      if (!bytes || bytes.length > 128 * 1024 * 1024 || (!bytes.length && dict.get('Length') > 0))
        fail();
      out.push(await digest(bytes));
    }
    return ['object', await hash(out)];
  }
  const pages = ['cizi-pages-2'];
  for (let i = 0; i < doc.numPages; i++) {
    const p = await manager.getPage(i);
    if (!(p.pageDict instanceof Dict)) fail();
    const program = p.pageDict.getRaw('Contents');
    const annotations = [];
    for (const a of p.annotations) annotations.push(await visit(a, 0, 'annotation'));
    const row = [
      p.mediaBox,
      p.cropBox,
      p.rotate,
      p.userUnit,
      program === undefined ? null : await visit(program),
      await visit(p.resources, 0, 'resources'),
      p.pageDict.has('Group') ? await visit(p.pageDict.getRaw('Group')) : null,
      annotations,
    ];
    pages.push(await hash(row));
  }
  if (xref.getCatalogObj().has('OCProperties'))
    pages.push(await visit(xref.getCatalogObj().getRaw('OCProperties')));
  return hash(pages);
}
