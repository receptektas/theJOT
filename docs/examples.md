# Try theJOT! with four cards

[Watch the silent demo](media/theJOT.mp4) · [Read the transcript](transcript.md) · [Install the extension](install.md)

Start in a spare browser profile. The film uses four saved cards, 236 additional examples and simulated dates. You only need the first four for these exercises.

## 1. Save a word on one site and see it on two others

Choose **Enabled** in the toolbar and allow the extension to run on the three sites.

1. Open [Mark Twain’s *Luck* on VOA Learning English](https://learningenglish.voanews.com/a/a-23-2009-01-02-voa2-83143137/130309.html). Select **find out**, type *öğrenmek* and click yellow.
2. Open [How Old Is the Sun? on NASA Space Place](https://spaceplace.nasa.gov/sun-age/en/). Look for the yellow phrase and hover to see *öğrenmek*.
3. Open [GOV.UK’s visa checker](https://www.gov.uk/check-uk-visa). Hover over the same phrase on the opening page. You can stop there without entering any information.

Check **Cards**. The two automatic matches refer to the original VOA card. The sites may change over time. For a repeatable local exercise, try the two short reads below.

## 2. Turn lecture notes into a study prompt

Download the [three-page psychology handout](demo/study-notes.pdf). In the library, choose **Open PDF** and select the file. Open the thumbnail panel and choose page 2. Select **active recall**, type *Quiz myself before rereading.* and click blue.

![The study handout open at the highlighted passage in the PDF reader](media/study-reader.png)

## 3. Follow up on a report

1. Open the [three-page quarterly report](demo/quarterly-report.pdf) through **Open PDF**. In the reader, search for **delays**. The result takes you to page 3.
2. Close the search bar. Select **18% of orders**, type *Ask the carrier about June delays.* and click red.
3. Return to **Cards** and search for **carrier**. This word is in your note. Click the source on the result to reopen the report on page 3.

![A library search for carrier finds the delivery note and its PDF source](media/carrier.png)

![The delivery report in the PDF reader with the meeting reminder above the red highlight](media/delays.png)

Once the reader confirms a saved copy, you can reopen each file offline from **Documents**. Personal cards stay in your library. They are never embedded in the PDF. For document edits and backups, see the [PDF guide](guide.md#read-a-document).

## 4. Save a phrase you heard

In **Cards**, clear the search and choose **Add card**. Enter **follow up** with *takibini yapmak*, choose green and save. The card has a **Manual** source. Try the blue filter to review your study prompt, then choose **All** to see all four cards.

![Manual card for a phrase from a meeting](media/add-card.png)

## Separate examples · Two short reads and a field survey

These fictional pieces are independent of the film. The [sample folder](demo/) includes both articles, their illustrations and the survey PDF.

### See a note cross sites

Ordinary file tabs do not run the web highlighter. Serve just the sample folder from the repository root with Python 3. Stop the server with Ctrl+C.

```sh
python3 -m http.server 8091 --bind 127.0.0.1 --directory docs/demo
```

1. Open [Flyways on 127.0.0.1](http://127.0.0.1:8091/flyways.html). Drag over **set off**, type **yola çıkmak**, then click yellow. This is the only step that creates a web card.
2. Open [Portside on localhost](http://localhost:8091/portside.html). These two hostnames point to your computer. The phrase in the log should already be highlighted. Hover, then click and append **, ayrılmak**. Press Enter.
3. Open **Cards** and search for **set off**. The first source should still be attached to the updated note. Try **Source pages only** to compare what appears on the two pages.

![The second article after editing the note, showing both Turkish meanings](media/updated.png)

### Plan a return visit

Save [Cliff census](demo/census.pdf) and use **Open PDF**. Select **roosting ledge**, type **Check at dawn.** and save. Zoom, reopen it in **Documents** and click the highlight. The card stays linked to the PDF. This note has no scheduled alert.

![The real reader with a field observation selected and a short reminder in the note field](media/reader.png)

### Give the colors a job

Try yellow for vocabulary, red for open questions, green for definitions and blue for methods. Add **estuary** with **Where a river meets the sea.** as a manual green card. A software team member might instead keep **idempotent** with **What happens if the client retries?** in red. Keep the meanings that suit you.

![Color groups with a mix of web, manual and PDF cards](media/groups.png)

The local exercise screenshots use reserved test domains and additional illustrative cards. Your source labels and dates will reflect your session.
