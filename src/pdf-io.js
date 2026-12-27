import { AnnotationMode, PermissionFlag } from './vendor/pdf.min.mjs';
const $ = (id) => document.getElementById(id);
export function download(data, name, type = 'application/pdf') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = name.replace(/[\\/\x00-\x1f]/g, '_');
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
export async function digest(data) {
  const bytes = await crypto.subtle.digest('SHA-256', data);
  return (
    'pdf:' + Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, '0')).join('')
  );
}
export function documentActions({
  doc,
  title,
  source,
  generation,
  local,
  edit,
  bus,
  viewer,
  notify,
  closePanels,
  bytes,
}) {
  const base = title.replace(/\.pdf$/i, '');
  let dirty = false,
    busy = false;
  const changed = () => {
    dirty = true;
  };
  if (!local) doc.annotationStorage.onSetModified = changed;
  $('pages').addEventListener('input', changed, true);
  $('pages').addEventListener('change', changed, true);
  bus.on('editingstateschanged', (e) => {
    if (e.details.hasSomethingToUndo) dirty = true;
  });
  window.addEventListener('beforeunload', (e) => {
    if (!local && dirty) {
      e.preventDefault();
      e.returnValue = true;
    }
  });
  let refreshDetails;
  Jot.onChange(() => {
    if ($('details').open) refreshDetails?.();
  });
  function details(title, entries, drive = false) {
    refreshDetails = $(
      drive ? 'drive' : title === Jot.t('Belge özellikleri') ? 'properties' : 'shortcuts',
    ).onclick;
    $('detailTitle').textContent = title;
    $('fields').replaceChildren();
    for (const [key, value] of entries)
      if (value) $('fields').append(Cizi.el('dt', '', key), Cizi.el('dd', '', String(value)));
    $('driveOpen').hidden = !drive;
    if (!$('details').open) $('details').showModal();
  }
  $('okay').onclick = () => $('details').close();
  $('properties').onclick = async () => {
    const { info } = await doc.getMetadata();
    const v = (await doc.getPage(viewer.currentPageNumber)).getViewport({ scale: 25.4 / 72 });
    details(Jot.t('Belge özellikleri'), [
      [Jot.t('Dosya'), title],
      [Jot.t('Boyut'), Jot.number(bytes) + Jot.t(' bayt')],
      [Jot.t('Başlık'), info.Title],
      [Jot.t('Yazar'), info.Author],
      [Jot.t('Konu'), info.Subject],
      [Jot.t('Uygulama'), info.Creator],
      [Jot.t('Üretici'), info.Producer],
      ['PDF', info.PDFFormatVersion],
      [Jot.t('Sayfa sayısı'), doc.numPages],
      [Jot.t('Geçerli sayfa'), Math.round(v.width) + ' × ' + Math.round(v.height) + ' mm'],
      [Jot.t('Güvenlik'), info.EncryptFilterName || Jot.t('Şifresiz')],
    ]);
  };
  $('shortcuts').onclick = () =>
    details(Jot.t('Kısayollar'), [
      ['⌘ / Ctrl + F', Jot.t('Belgede bul')],
      ['Enter / ⇧ Enter', Jot.t('Sonraki / önceki eşleşme')],
      ['⌘ / Ctrl + S', Jot.t('Değişikliklerle indir')],
      ['⌘ / Ctrl + P', Jot.t('Yazdır')],
      ['⌘ / Ctrl + +, −, 0', Jot.t('Yaklaştır, uzaklaştır, gerçek boyut')],
      ['Ctrl + [ / ]', Jot.t('Döndür')],
      ['Home / End', Jot.t('İlk / son sayfa')],
      ['⌘ / Ctrl + Alt + G', Jot.t('Sayfaya git')],
      ['⌘ / Ctrl + B, I', Jot.t('Metin aracında kalın, italik')],
      ['H', Jot.t('El aracını aç veya kapat')],
      ['⌘ / Ctrl + Z', Jot.t('Geri al · ⇧ ile yinele')],
      ['Esc', Jot.t('Araçtan çık')],
      ['F7', Jot.t('Chrome imleçle tarama')],
      [Jot.t('Okuma'), Jot.t('Seç ve yaz. Enter ile kişisel notu kaydet.')],
    ]);
  $('drive').onclick = () =>
    details(
      Jot.t('Drive’a kaydet'),
      [
        ['1', Jot.t('İndir menüsünden istediğin PDF kopyasını indir.')],
        ['2', Jot.t('Drive’ı açıp indirdiğin dosyayı sürükle.')],
        [Jot.t('Gizlilik'), Jot.t('theJOT! belgeni otomatik olarak yüklemez.')],
      ],
      true,
    );
  $('driveOpen').onclick = () =>
    window.open('https://drive.google.com/', '_blank', 'noopener,noreferrer');
  $('saveMenu').onclick = () => queueMicrotask(() => $('download').click());
  $('original').onclick = async () => download(await doc.getData(), base + '.pdf');
  $('save').onclick = async () => {
    if (busy) return;
    busy = true;
    closePanels();
    edit.commit();
    try {
      const data = await doc.saveDocument();
      if (!data?.length) throw Error();
      // The byte key links a local copy to the same reading notes. No private data in the file.
      if (source)
        await Cizi.request('copyKey', { source, generation, legacy: await digest(data) }).catch(
          () => notify(Jot.t('Kopya notlarla eşleştirilemedi.')),
        );
      download(data, base + Jot.t(' – düzenlenmiş.pdf'));
      dirty = false;
      local?.exported();
    } catch {
      notify(Jot.t('Değişiklikler kaydedilemedi. Belgeyi açık tutun.'));
    } finally {
      busy = false;
    }
  };
  const paper = $('paper'),
    progress = $('progress');
  let task,
    canceled,
    urls = [];
  function clear() {
    for (const url of urls) URL.revokeObjectURL(url);
    urls = [];
    paper.replaceChildren();
    paper.hidden = true;
    progress.hidden = true;
    document.getElementById('pageSize')?.remove();
    busy = false;
  }
  progress.querySelector('button').onclick = () => {
    canceled = true;
    task?.cancel();
  };
  window.addEventListener('afterprint', clear);
  $('printMenu').onclick = $('print').onclick = async () => {
    if (busy) return;
    busy = true;
    canceled = false;
    closePanels();
    edit.commit();
    try {
      const rights = await doc.getPermissions();
      if (
        rights &&
        !rights.includes(PermissionFlag.PRINT) &&
        !rights.includes(PermissionFlag.PRINT_HIGH_QUALITY)
      ) {
        notify(Jot.t('Bu belgenin yazdırma izni yok.'));
        clear();
        return;
      }
      progress.hidden = false;
      const storage = doc.annotationStorage.print;
      const layers = await viewer.optionalContentConfigPromise;
      const printLayers = await doc.getOptionalContentConfig({ intent: 'print' });
      if (!layers.hasInitialVisibility)
        for (const [key, g] of layers) printLayers.setVisibility(key, g.visible, false);
      const style = document.createElement('style');
      style.id = 'pageSize';
      document.head.append(style);
      // Print an isolated sequence of PDF canvases. No reader DOM, CSS highlights or notes.
      for (let n = 1; n <= doc.numPages; n++) {
        progress.firstElementChild.textContent =
          Jot.t('Yazdırma hazırlanıyor · ') + n + ' / ' + doc.numPages;
        const page = await doc.getPage(n);
        if (canceled) break;
        const rotation = (page.rotate + viewer.pagesRotation) % 360;
        const size = page.getViewport({ scale: 1, rotation });
        const scale = Math.min(2.1, Math.sqrt(10000000 / (size.width * size.height)));
        const viewport = page.getViewport({ scale, rotation });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        task = page.render({
          canvas,
          viewport,
          intent: 'print',
          annotationMode: AnnotationMode.ENABLE_STORAGE,
          printAnnotationStorage: storage,
          optionalContentConfigPromise: Promise.resolve(printLayers),
        });
        await task.promise;
        task = null;
        const blob = await new Promise((resolve) => canvas.toBlob(resolve));
        canvas.width = canvas.height = 0;
        if (!blob) throw Error();
        const img = new Image();
        img.src = URL.createObjectURL(blob);
        urls.push(img.src);
        const rule = 'sheet' + n;
        style.sheet.insertRule(
          '@page ' + rule + ' {size:' + size.width + 'pt ' + size.height + 'pt;margin:0}',
        );
        const sheet = document.createElement('div');
        sheet.style.page = rule;
        sheet.style.height = Math.max(1, size.height - 1) + 'pt';
        sheet.append(img);
        paper.append(sheet);
        await img.decode();
      }
      if (canceled) return clear();
      progress.hidden = true;
      paper.hidden = false;
      window.print();
    } catch (e) {
      if (!canceled) {
        console.warn('Print', e.message);
        notify(Jot.t('Yazdırma hazırlanamadı.'));
      }
      clear();
    }
  };
}
