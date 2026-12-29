# Horizon AI Signal

See which writing reads like it came from an AI, and which pictures say they did: on search results, on any page, or in something you paste or drop in. It works on your device and explains why.

## What it does

- **Any page.** Click the toolbar button for a rating, the reasons, and highlighted sentences. The number shows on the button. Or right-click some selected text.
- **Search results.** A small rating under results on Google, DuckDuckGo and Brave, and on Bing, Yahoo, Ecosia, Startpage, Kagi and Qwant if you allow those. A result only shows a few words, so it says something only when they're a clear giveaway, and otherwise offers to read the whole page.
- **Documents.** Paste text, or drop in a Word, OpenDocument, text or web file. You see which sentences and which parts read most like AI, and can copy a short report.
- **Pictures.** Right-click a picture, or drop one in. It reads the label AI tools put inside the file: Content Credentials, the news agencies' label, China's label, and settings Stable Diffusion tools leave behind.
- **Every article, if you like.** A small pill you can drag anywhere.
- **Your call.** Trust a site, mark it as AI, or stop rating it. Fade results above a rating you choose.

## How good is it?

Set to Balanced, it caught 88 in 100 AI-written articles and wrongly flagged fewer than 1 in 100 by people. At half a page it's 78 caught and 4 wrongly flagged. On the few words of a search result it catches only 24 in 100, which is why it offers to read the page. It's a hint, never proof. [All the numbers, and how it works](https://github.com/RishvanthAmsaraj/Horizon/blob/main/docs/AI-SIGNAL.md).

For pictures, finding no label proves nothing: most sites strip them.

## Install (development)

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Click **Load unpacked** and select this folder.

Most files here are copied from `../horizon-tab` by `node tools/editions.mjs`. Edit them there. `manifest.json`, `options.*`, this file and `PRIVACY.md` belong to this folder.

## License

[MIT](LICENSE). The typeface is a trimmed copy of GitHub's Mona Sans under the [SIL Open Font License](assets/horizon-sans-LICENSE.txt).
