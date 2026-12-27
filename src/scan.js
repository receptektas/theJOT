// Supply a text layer only when the original page has no readable glyphs.
// PDF.js uses this same stream for text selection, search and accessibility.
export function enableScanText(doc, asset, notify) {
  const seen = new WeakSet(),
    jobs = new Map();
  let queue = Promise.resolve(),
    worker,
    idle,
    failed = false;
  async function scan(page) {
    if (failed) return;
    clearTimeout(idle);
    const canvas = document.createElement('canvas');
    try {
      const base = page.getViewport({ scale: 1, rotation: 0 });
      const scale = Math.min(3, 2200 / Math.max(base.width, base.height));
      const viewport = page.getViewport({ scale, rotation: 0 });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport, annotationMode: 0 }).promise;
      if (!worker) {
        const { default: T } = await import('./vendor/ocr/tesseract.esm.min.js');
        worker = await T.createWorker(['tur', 'eng'], 1, {
          workerPath: asset('ocr/worker.min.js'),
          corePath: asset('ocr/tesseract-core-simd-lstm.wasm.js'),
          langPath: asset('ocr'),
          cacheMethod: 'none',
          workerBlobURL: false,
          errorHandler: () => notify(Jot.t('Metin tanıma tamamlanamadı.')),
        });
      }
      const { data } = await worker.recognize(canvas, {}, { blocks: true, text: true });
      const items = [];
      for (const b of data.blocks || [])
        for (const p of b.paragraphs)
          for (const l of p.lines) {
            const { x0, y0, x1, y1 } = l.bbox;
            const [x, y] = viewport.convertToPdfPoint(x0, y1);
            const h = (y1 - y0) / viewport.scale;
            if (l.text.trim() && h > 0)
              items.push({
                str: l.text.trim(),
                dir: 'ltr',
                fontName: 'ocr',
                hasEOL: true,
                transform: [h, 0, 0, h, x, y],
                width: (x1 - x0) / viewport.scale,
                height: h,
              });
          }
      return {
        items,
        styles: {
          ocr: { fontFamily: 'sans-serif', vertical: false, ascent: 0.88, descent: -0.12 },
        },
        lang: null,
      };
    } catch (e) {
      failed = true;
      notify(Jot.t('Bu belgede otomatik metin tanıma kullanılamıyor.'));
      console.warn('OCR', e.message);
    } finally {
      canvas.width = canvas.height = 0;
      idle = setTimeout(() => {
        worker?.terminate();
        worker = null;
      }, 30000);
    }
  }
  const getPage = doc.getPage.bind(doc);
  doc.getPage = async (n) => {
    const page = await getPage(n);
    if (seen.has(page)) return page;
    seen.add(page);
    const stream = page.streamTextContent.bind(page);
    page.streamTextContent = (options) => {
      let text = false;
      return stream(options).pipeThrough(
        new TransformStream({
          transform(chunk, ctl) {
            text ||= chunk.items.some((i) => i.str?.trim());
            ctl.enqueue(chunk);
          },
          async flush(ctl) {
            if (text || failed) return;
            if (!jobs.has(n)) {
              queue = queue.then(() => scan(page));
              jobs.set(n, queue);
            }
            const chunk = await jobs.get(n);
            if (chunk?.items.length) ctl.enqueue(chunk);
          },
        }),
      );
    };
    return page;
  };
}
