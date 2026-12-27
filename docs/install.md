# Install theJOT! in Chrome or Brave

Use the same **`theJOT-1.10.1-chromium.zip`** for both desktop browsers. It contains the unpacked extension, including its PDF reader. No build tools or account are needed. [Safari uses a separate build](safari.md).

This is a manual installation for evaluating trusted code in Developer mode. It receives no automatic updates. If you're trying it for the first time, use a separate browser profile. There is no Chrome Web Store listing for this release.

| Desktop browser | Version | Type this in the address bar |
| --- | --- | --- |
| Google Chrome | 151 or newer | `chrome://extensions` |
| Brave | Check for Chromium 151 or newer at `brave://version` | `brave://extensions` |

The version threshold comes from the [PDF stream handler](https://developer.chrome.com/docs/extensions/reference/api/mimeHandler). Use an up-to-date browser. Other Chromium builds may differ.

## First installation

1. From [release 1.10.1](https://github.com/receptektas/theJOT/releases/tag/v1.10.1), download [theJOT-1.10.1-chromium.zip](https://github.com/receptektas/theJOT/releases/download/v1.10.1/theJOT-1.10.1-chromium.zip) and [SHA256SUMS](https://github.com/receptektas/theJOT/releases/download/v1.10.1/SHA256SUMS). The automatic source archives require a [build](development.md). Compare its SHA-256 with the release checksum. On macOS, run `shasum -a 256 theJOT-1.10.1-chromium.zip` in the download folder. If they differ, stop.
2. Extract the archive into an empty folder named `theJOT` in a location you can keep. Open that folder and check that **`manifest.json`** is directly inside it.
3. Open your browser's extensions page using the address above. Turn on **Developer mode** and choose **Load unpacked**. Select the folder containing `manifest.json`.
4. Check that **theJOT! 1.10.1** is enabled. Open the browser's extensions menu and pin theJOT! for easy access. Reload any web pages you already had open.

The extension runs on ordinary HTTP and HTTPS pages to read selections and find text you have saved. It can also open PDFs, including embedded documents, and keeps local copies in the browser profile. Review these capabilities before installing. Managed browsers may restrict Developer mode or site access.

## Try it

Double-click a word in a web article, type a note and press **Enter**. Reload the article, then hover over the word. Click the toolbar icon and select the **theJOT! logo** to find the same note in your library. Selecting text alone saves nothing. To try recall without a demo server, save a common phrase on one public article, then find it in another. Leave **Enabled** on. Hover to read your note.

## Work with PDFs

**In Brave, use the library's Open PDF button for highlights and notes.** In Brave 1.101.68, direct PDF links, embedded PDFs and local files opened by URL displayed the document but blocked the reader's access to storage. Personal highlights and saved copies were unavailable in those views. For online documents, download a copy you are allowed to keep and open it through the library. You can leave your privacy settings in place.

To test a local document, choose **Open PDF** in the library and select a file. You can reopen the saved copy from **Documents**. If a PDF link downloads or another viewer handles it, use **Open PDF** on the downloaded file. A site's own canvas reader may never send the browser a PDF stream.

## Update and keep your library

1. In the library, choose **Back up cards → Download backup**. Keep the JSON private. It contains notes, source URLs and short excerpts. It excludes PDF files, document edits, preferences and undo history. Keep your original files and use **Download with edits** for any edited PDFs you need to keep.
2. Save open work. Note your current extension ID and folder on the extensions page. Close theJOT! tabs, then replace the contents of the **same folder** with the extracted new files. Keep the previous code separately until you've checked the update.
3. On the extensions page, press **Reload** on the existing theJOT! entry. Check the version, ID, a familiar card and a saved document. Refresh web tabs.

**Keep the original entry installed.** Removing the extension can erase its local data. Loading a different path can create a different extension ID. Each browser and profile has its own library.

To move cards to another profile, use **Back up cards → Add from backup**. This adds missing IDs and leaves existing ones alone. Reopen the same PDF to reconnect its cards. A JSON backup alone cannot recreate your document library.

## If something looks wrong

- **No selection bar.** Try ordinary article text outside a form. Check the toolbar menu's web mode, pause status, site exclusions and the browser's site access. Browser settings and other protected pages do not run the extension.
- **No highlights in new content.** The initial web scan runs on page load. Add the specific hostname to **Dynamic sites** in web settings for changing pages.
- **No manifest found.** Choose the extracted extension folder. A source archive, its parent folder or a ZIP file will not load directly.

## What was checked

The unpacked ZIP was tested on macOS in isolated profiles. Both browsers passed web selection, cross-site note previews and edits, dynamic pages, exclusions, manual cards and a JSON backup and restore.

| PDF workflow | Chrome for Testing 159 | Brave 1.101.68 |
| --- | --- | --- |
| Library → Open PDF | Highlight, zoom and reopen with notes | Highlight, zoom and reopen with notes |
| PDF link, embedded PDF or local file URL | Renders with the note bar | Renders with personal highlights disabled |

The default Playwright browser (Chrome for Testing 161) also passed the automated suite. An additional offline test recognized text from a synthetic English and Turkish image-only PDF and saved a selected word with a note on both tested Chromium 159 browsers and the Playwright browser.

The standard Google Chrome 159 extensions page and its **Load unpacked** control were checked separately. Automated tests loaded the folder at browser startup. They did not exercise the native folder chooser or a store install.

See [Chrome's local installation guide](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked) and [Brave's extension management guide](https://support.brave.app/hc/en-us/articles/360017909112-How-can-I-add-extensions-to-Brave).
