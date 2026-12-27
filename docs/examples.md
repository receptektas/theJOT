# Try theJOT! as you read

[Install the extension](install.md) · [Download the 90-second demo](https://github.com/receptektas/theJOT/releases/download/v1.10.1/theJOT.mp4) · [Transcript and credits](transcript.md)

## The next morning

> The café was still quiet when Lina arrived. “We baked too many croissants,” the owner said. “Your first one is **on the house**.”

If you saved the phrase in the [README](../README.md#try-it-right-here), hover over the bold text. Your note should appear. Open **Cards** to find the original sentence’s source. If the highlight is missing, reload this page and check [web settings](guide.md#where-highlights-appear).

## One phrase across three sites

Set web highlights to **Enabled** and allow access to these sites.

1. In [Mark Twain’s *Luck* on VOA Learning English](https://learningenglish.voanews.com/a/a-23-2009-01-02-voa2-83143137/130309.html), select **find out**, type *öğrenmek* and click yellow.
2. Open [How Old Is the Sun? on NASA Space Place](https://spaceplace.nasa.gov/sun-age/en/). Hover over **find out**.
3. Look under **Before you start** on [GOV.UK’s visa page](https://www.gov.uk/check-uk-visa). The capital F in **Find out** still matches.

![The same yellow phrase and Turkish note on VOA Learning English, NASA Space Place and GOV.UK](media/three-sites.png)

All three highlights share one card. If an article changes, try the [local example](#local-example).

## Make a study prompt from a PDF

Download the [psychology handout](demo/study-notes.pdf). In the library, choose **Open PDF** and go to page 2. Select **active recall**, type *Quiz myself before rereading.* and click blue.

![A blue highlight and study prompt in the PDF reader](media/study-reader.png)

## Find a statistic using a word from your note

1. Download the [quarterly report](demo/quarterly-report.pdf) and open it in the reader. Search the PDF for **delays** to reach page 3.
2. Close the search bar. Select **18% of orders**, type *Ask the carrier about June delays.* and click red.
3. Wait for the saved-copy indicator. In **Cards**, search for **carrier**. Click the source on the result to return to the figure, even offline.

<img src="media/carrier.png" width="670" alt="A search for carrier finds the 18% of orders card and the link to page 3">

## Add a phrase you heard

In **Cards**, clear the search and choose **Add card**. Enter **follow up** with *takibini yapmak*, choose green and save. The source reads **Manual**.

Filter by blue to review the study prompt. Choose **All** to see the four cards together.

![A manual card, two PDF passages and a web highlight in Cards](media/one-library.png)

## Local example

<details>
<summary>Try cross-site highlighting with two sample articles on your computer</summary>

From the repository root, serve the [sample folder](demo/) with Python 3. The web highlighter needs HTTP or HTTPS.

```sh
python3 -m http.server 8091 --bind 127.0.0.1 --directory docs/demo
```

1. On [Flyways](http://127.0.0.1:8091/flyways.html), select **set off**, type *yola çıkmak* and click yellow.
2. On [Portside](http://localhost:8091/portside.html), hover over **set off**. Click the highlight, append `, ayrılmak` and press **Enter**.
3. Search **Cards** for **set off**. The card keeps its original source and now has both meanings.

The two hostnames point to your computer. Stop the server with **Ctrl+C**.

</details>
