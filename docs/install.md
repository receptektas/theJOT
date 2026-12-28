# Install theJOT! in Chrome or Brave

Both desktop browsers use the same ZIP. Installation and updates are manual. For macOS Safari, use the [experimental Safari build](safari.md).

| Browser | Minimum version | Extensions page |
| --- | --- | --- |
| Chrome | 151 | `chrome://extensions` |
| Brave | Chromium 151 (check `brave://version`) | `brave://extensions` |

The extension reads selectable text on sites you allow and can store copies of PDFs you open. Review [permissions and local storage](privacy.md) before installing. Managed browsers may restrict Developer mode.

## First installation

1. Download [theJOT-1.10.2-chromium.zip](https://github.com/receptektas/theJOT/releases/download/v1.10.2/theJOT-1.10.2-chromium.zip) and [SHA256SUMS](https://github.com/receptektas/theJOT/releases/download/v1.10.2/SHA256SUMS). Compare the ZIP’s SHA-256 with its entry. On macOS, run `shasum -a 256 theJOT-1.10.2-chromium.zip`. Stop if the values differ.
2. Extract the ZIP to a permanent folder. Check that `manifest.json` is directly inside it.
3. Open the extensions page above. Enable **Developer mode**, click **Load unpacked** and select that folder.
4. Pin theJOT! to the toolbar and reload any open articles.

**Quick check** — Double-click a word in an article, type a note and press **Enter**. Reload and hover over the word. Click the toolbar icon, then **theJOT!** to open your library.

**PDFs in Brave** — Direct links and embedded PDFs can open in read-only mode. To save notes, download the file and use **Open PDF** in the library. [Read the PDF guide](guide.md#read-a-document).

## Keep your library when updating

1. [Back up your cards and PDFs](guide.md#back-up-and-restore). Save open work and close theJOT! tabs.
2. Keep a copy of the old files. Replace the contents of the **same folder** in the **same browser profile**. Changing the path can change the extension ID. Removing the extension can erase its local data.
3. Click **Reload** on the existing extension. Confirm the ID, version, a familiar card and a saved PDF. Refresh open web pages.

## Troubleshooting

- **Missing manifest** — Select the extracted folder containing `manifest.json`. GitHub’s source archives require a [build](development.md).
- **No selection bar** — Try ordinary text outside a form. Check site access and [highlight settings](guide.md#where-highlights-appear). Browser settings and store pages restrict extensions.
- **Matches missing in a feed** — Add the exact hostname to **Dynamic sites** for content that appears after page load.

[Chrome installation help](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked) · [Brave extension help](https://support.brave.app/hc/en-us/articles/360017909112-How-can-I-add-extensions-to-Brave)
