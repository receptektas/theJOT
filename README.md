<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="src/icons/logo-dark.svg">
    <img src="src/icons/logo-light.svg" width="205" alt="theJOT!">
  </picture>
</p>

# Highlights that find you again

**theJOT! highlights saved phrases on other websites.** Hover to see your own words again. Search your notes to jump back to the right page of a PDF.

Available for **Chrome** and **Brave**, with an [experimental build for Safari on macOS](docs/safari.md). Your library stays in your browser profile.

**[Download for Chrome & Brave](https://github.com/receptektas/theJOT/releases/download/v1.10.1/theJOT-1.10.1-chromium.zip)** · [Installation guide](docs/install.md) · [All downloads](https://github.com/receptektas/theJOT/releases/tag/v1.10.1) · [Try the examples](docs/examples.md) · [Read the guide](docs/guide.md)

[![Watch theJOT! bring a word back across three sites and reopen a highlighted PDF from a library of 240 cards](docs/media/cover.png)](https://github.com/receptektas/theJOT/releases/download/v1.10.1/theJOT.mp4)

[Download the silent demo · 90 seconds](https://github.com/receptektas/theJOT/releases/download/v1.10.1/theJOT.mp4) · [Read the transcript](docs/transcript.md)

## One phrase, three websites

While reading Mark Twain’s *Luck* on VOA Learning English, you save **find out** with the Turkish meaning *öğrenmek*. Later, the same phrase is already yellow on NASA Space Place and GOV.UK. Hover to read your note. All three sites point to one card.

## Get back to the exact PDF page

Choose **Open PDF** in your library. In the [psychology lecture notes](docs/demo/study-notes.pdf), select **active recall** on page 2 and add *Quiz myself before rereading.* Your note stays on a personal card, separate from the PDF.

![The PDF reader showing the second page of the psychology notes with active recall highlighted](docs/media/study-reader.png)

In the [quarterly report](docs/demo/quarterly-report.pdf), highlight **18% of orders** on page 3. Write *Ask the carrier about June delays.* Days later, all you remember is **carrier**. Search for it in **Cards** and click the source to reopen the passage.

Open saved PDFs offline from **Documents**. Wait for the saved-copy indicator before closing a new document. For scanned pages, English and Turkish text recognition runs on your device.

## Review everything together

Heard **follow up** in a meeting? Choose **Add card** and type *takibini yapmak*. Manual cards sit beside your web and PDF highlights. Search across all three sources, group by color, sort by word or date, and check for duplicates.

![The card library with web highlights, PDF notes and a manual vocabulary card](docs/media/review-cards.png)

The demo uses Chrome for Testing. We saved four cards in the extension, added 236 sample cards and simulated the dates to show how a library grows.

## Start reading

[Version 1.10.1](https://github.com/receptektas/theJOT/releases/tag/v1.10.1) is a manual desktop release. Verify your download with [SHA256SUMS](https://github.com/receptektas/theJOT/releases/download/v1.10.1/SHA256SUMS). Extract the ZIP once, then use **Load unpacked** in your browser’s extensions page. If you have the source tree, [build the extension](docs/development.md) first.

| Browser | What to use |
| --- | --- |
| Chrome 151+ | [Installation guide](docs/install.md) |
| Brave on Chromium 151+ | [Chromium ZIP](https://github.com/receptektas/theJOT/releases/download/v1.10.1/theJOT-1.10.1-chromium.zip) · For PDF notes, use **Library → Open PDF** |
| Safari on macOS | [Development ZIP](https://github.com/receptektas/theJOT/releases/download/v1.10.1/theJOT-1.10.1-safari-development.zip) · [Experimental port and its limits](docs/safari.md) |

Double-click a word or drag over a phrase. Choose a color to save immediately, or type a note and press **Enter**. **Esc** cancels. If you prefer to see highlights only where you left them, choose **Source pages only**.

## Your notes stay in this browser profile

There’s no account or sync service. The extension needs access to ordinary web pages to find saved phrases. You can pause it on a page or exclude a site. **Back up cards before removing the extension.** Download important PDFs and their edits separately. [Storage, permissions and privacy](docs/privacy.md)

## Under the hood

The extension uses JavaScript, Manifest V3, CSS Custom Highlights and IndexedDB. A word trie finds multi-word phrases. Saved selections use surrounding text to recover their place after a page changes. PDF.js and Tesseract.js ship in the package.

[Architecture and algorithms](docs/architecture.md) · [Performance measurements](docs/performance.md) · [Build and test](docs/development.md) · [Release changes](CHANGELOG.md)

## Help improve a reading session

Found a sentence where the wrong words light up? A tiny made-up example is often enough to reproduce it. Suggestions, fixes and clearer instructions are welcome. [How to contribute](CONTRIBUTING.md)
