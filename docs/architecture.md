# How theJOT! connects a note to its source

theJOT! is a [Manifest V3](../src/manifest.json) extension written in JavaScript, HTML and CSS. The service worker, library, web highlighter and PDF reader share a local IndexedDB database. There is no application server.

## Saving a card

1. [reader.js](../src/reader.js) captures the selection before the note field takes focus. The editor lives in a shadow tree. Selecting text alone writes nothing.
2. [service.js](../src/service.js) checks the sender, operation and card fields. Web and PDF cards carry anchors that identify the passage. Manual cards have no anchor or URL.
3. [store.js](../src/store.js) writes the card and its undo record in one transaction. A conflicting revision cancels the operation, including a bulk edit.
4. Other views receive a local change signal. Editing a note leaves the matching dictionary intact. Changing a phrase or color can trigger a repaint.

## Restoring a selection

[anchor.js](../src/anchor.js) maps text nodes to a string with normalized whitespace. It records the selected text, position and surrounding context. PDF anchors also identify the page.

If a passage moves, matching nearby text helps distinguish repeated occurrences. When the evidence is ambiguous, the extension can leave the highlight off the page while keeping the card in the library.

## Recognizing a phrase on another site

[auto.js](../src/auto.js) builds a trie from saved phrases. Matching works across inline elements within a block. It normalizes Unicode and whitespace, respects word boundaries and distinguishes Turkish dotted and dotless letters. It does not translate words or infer synonyms.

Explicit selections take priority. Longer phrases win overlapping automatic matches, with document order breaking length ties. Identical phrases use the newest card. The CSS Custom Highlight API paints ranges without wrapping page text. A match references the card ID and fetches the note on demand.

On dense pages, an IntersectionObserver limits painting to nearby blocks. When a page edits text in a matched block, the highlighter rechecks existing matches there. The preview stays open while the pointer is over the same card. Only configured dynamic sites receive periodic updates to discover new matches. Hidden tabs suspend observation. See [page access and privacy](privacy.md).

## Library and PDF reader

- [library.js](../src/library.js) searches card text, notes, titles and sources. It caches sort orders and renders results in batches. [menu.js](../src/menu.js) handles toolbar entry and current-page results.
- [pdf.js](../src/pdf.js) uses PDF.js to render each page and its text layer. [scan.js](../src/scan.js) runs Tesseract.js locally for image-only pages. [pdf-nav.js](../src/pdf-nav.js) restores reading position.
- [vault.js](../src/vault.js) keeps the original PDF separate from edits. The [identity helper](../tools/content-id.js) checks page content and resources, with an exact byte digest as fallback. Reflowing a file can break recognition.
- [pdf-edit.js](../src/pdf-edit.js) manages document edits. [pdf-io.js](../src/pdf-io.js) exports them without embedding personal cards. Review the [PDF.js worker patches](../tools/build-worker.mjs) when upgrading the dependency.

[Build and test](development.md) · [Safari port](safari.md)
