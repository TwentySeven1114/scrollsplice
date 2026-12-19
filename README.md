# ScrollSplice

**Turn overlapping screenshots into one clean scroll.** Cover sensitive details, save a long PNG or cut it into readable pages. The whole editor fits in one offline HTML file.

[**Try it now**](https://twentyseven1114.github.io/scrollsplice/#en) · [**Download the offline app**](https://github.com/TwentySeven1114/scrollsplice/releases/latest/download/ScrollSplice.html) · [中文说明](README.zh-CN.md) · [Benchmark](docs/benchmark.md)

[![ScrollSplice joins three travel screenshots into one continuous page](docs/hero-en.png)](https://twentyseven1114.github.io/scrollsplice/#en)

Click **Try these 3 screenshots** to see the matcher work without sharing a single photo. The example is a small illustrated trip journal, built into the app.

## Three ways to use it

- **Share a conversation.** Select your screenshots in reading order. Review the numbered joins, trim off the status bar and drag solid covers over names.
- **Make a long article readable on a phone.** Drop one tall image and export a ZIP. Choose a maximum aspect ratio of 3:4, 9:16 or 1:1. The splitter looks for quiet rows near each break.
- **Archive a thread.** Export a paginated A4 PDF. It contains rendered images, with any covers already applied. It has no searchable text layer.

## Open it anywhere

Use the [web app](https://twentyseven1114.github.io/scrollsplice/#en) or download [ScrollSplice.html](https://github.com/TwentySeven1114/scrollsplice/releases/latest/download/ScrollSplice.html) and open it in a modern browser. **Save offline** also downloads a clean copy without your screenshots. On phones that preview local HTML as text, use the web app.

There is no account, analytics code, backend or runtime package installation. Everything needed by the editor is inside that file. The hosted version fetches the page from GitHub Pages. Images are processed in the tab. Reloading or closing the page clears the editing session. For private material, open the downloaded file offline and check your exported pages before sharing.

## Get a good join

1. Capture from top to bottom. Leave about a third of the same content visible between shots. Keep the width and zoom fixed.
2. Select PNG, JPEG or WebP files. Drag them in or paste with Ctrl+V / ⌘V. Use **Reverse** if your photo picker puts the newest first.
3. Check each numbered seam. Unclear matches may keep both full images. Trim the two edges independently, or select **Stack** to keep all pixels vertically.
4. Finish cropping, then use **Cover**. On a phone, pause drawing to scroll. Undo and redo work for masks, edge edits and crops. Changing the source set resets these edits. Remove covers before reordering.
5. **Export** shows the size or page previews. Numbered guides are omitted from the file.

![Editor with the seam at the first station, source thumbnails and separate trim controls](docs/editor-en.png)

## How reliable is it?

We rendered chats and article cards in Chromium, took overlapping screenshots and compared the output with known scroll distances. On this controlled set, **54 of 54 offsets** matched exactly. **18 of 18** deliberately disjoint pairs kept both edges. Six of nine PNG exports were pixel-identical to a separate tall render. In the other three, the largest channel difference was one level out of 255. [Inspect the test setup and results](docs/benchmark.md).

Scrolling animation, floating widgets, repeated messages, uniform backgrounds and different zoom levels can defeat the matcher. Inspect seams, especially ones marked for review. Page breaks may cross text. Covers are manual. This tool does not identify sensitive content for you.

### Size limits

Up to 30 images, 32 MB per input. Images are normalized to the first width, capped at 2160 px. Each normalized image must be at least 32 px on each side and at most 16,000 px high and 16 megapixels. The project budget is 36 MP on narrow screens and 72 MP otherwise. Available browser memory may impose a lower ceiling.

Long PNG output is reduced if needed to stay under about 16 MP and 16,000 px high. Use paged export for the full working width, up to 300 pages. Transparent pixels are composited onto white. Use lossless PNG for text when possible.

## Build and verify

The only build step joins the local sources. Node.js 20+ is sufficient. A prebuilt copy is in [docs/index.html](docs/index.html).

```sh
node build.mjs
python -m pip install -r tests/requirements.txt
python -m playwright install chromium
python -m unittest discover -s tests -v
python tests/benchmark.py --strict
```

[Pixel matcher](src/match.js) · [ZIP and PDF writers](src/files.js) · [Browser checks](.github/workflows/browser.yml) · [MIT](LICENSE)

Found a tricky seam? A minimal fake example with the viewport width, expected overlap and observed result is especially helpful. Please keep personal screenshots out of public issues.
