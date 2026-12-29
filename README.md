# Horizon

A new tab page you can take apart and put back together your way. Private, readable on any wallpaper, and with an on-device detector for AI writing and AI pictures. Your horizon, your way.

## Preview

The search box opens into AI chat, the weather pill opens into a full forecast, and everything on the page can be rearranged:

![The home page](https://raw.githubusercontent.com/RishvanthAmsaraj/Horizon/main/webstore/screenshots-new/HorizonTab-1-home-preview.jpg)

![The search box, opened into AI chat](https://raw.githubusercontent.com/RishvanthAmsaraj/Horizon/main/webstore/screenshots-new/HorizonTab-2-ai-chat-drawer-preview.jpg)

![Settings](https://raw.githubusercontent.com/RishvanthAmsaraj/Horizon/main/webstore/screenshots-new/HorizonTab-3-settings-preview.jpg)

![Voice mode, answering from your own AI](https://raw.githubusercontent.com/RishvanthAmsaraj/Horizon/main/webstore/screenshots-new/HorizonTab-4-voice-preview.jpg)

## Download

**Want the full version? [Download the zip](https://github.com/RishvanthAmsaraj/Horizon/raw/main/dist/horizon-tab-full-3.3.0.zip).**

Unzip it, open `chrome://extensions` in Chrome, turn on **Developer mode**, click **Load unpacked**, and select the unzipped folder. That's the whole install.

**Updating?** Replace the files inside the folder you already loaded, then press the reload arrow on Horizon's card. Your page, settings, links and wallpapers come along. (Loading a new folder works too, but Chrome treats it as a different extension, so it starts fresh.)

If Chrome adds a bar along the bottom of new tabs, right-click it and choose to hide the footer.

Prefer a one-click install from the store?

- [Horizon Tab](https://chromewebstore.google.com/detail/horizon-tab/gkhmbjhhpbeihhnobhkocagfabojfjoa): the new tab page
- [Horizon AI Signal](https://chromewebstore.google.com/detail/horizon-ai-signal/njolionpcojhnogoinllcmamnjcbkdgg): the detector

All files are also on the [Releases page](https://github.com/RishvanthAmsaraj/Horizon/releases).

## The three editions

The Chrome Web Store's single-purpose policy doesn't allow one extension to change both the new tab page *and* the search experience. So Horizon ships in three forms:

| Folder | Where | What's inside |
| --- | --- | --- |
| `horizon-tab` | Load unpacked (Chromium, Firefox) | The **full edition**: everything, together. |
| `horizon-tab-store` | Chrome Web Store, "Horizon Tab" | New tab page only. Searches use your browser's own engine through the Chrome Search API. |
| `horizon-ai-signal` | Chrome Web Store, "Horizon AI Signal" | The detector only, with its own settings page. |

`horizon-tab` is the one to edit. The other two are made from it with `node tools/editions.mjs`.

## What the full edition does

**The page is made of pieces.** Clock, date, greeting, search, links, weather, forecast, calendar, world clock, notes, to-dos, countdown, focus timer, the name of your search engine, and your own words. Show the ones you want. Hold any of them (or right-click, or press the four arrows) to start arranging:

- **Drag** a piece anywhere. It lines up with the middle, the margins and its neighbors; hold Alt to place it freely. Corners stay corners on any screen size.
- **Click** one to change it: what it shows, what's behind it, and its letters.
- **Behind it:** nothing, an outline, blur, liquid glass or solid. Each has its own tint, strength, edge, shadow and corners, so the clock can have blur while the search box has glass.
- **Whole looks** in one press: Liquid glass, Frosted, Outlines, Horizon 1, Crystal, Solid. Buttons and choices can be filled shapes or outlines.
- **Its letters:** 12 typefaces, any font on your computer, or a font file. Weight, size, color, alignment, and letters made of glass.
- **Six ready layouts**, plus any you save yourself. Undo and redo for everything, and copies from before every big change to go back to.
- **Your own CSS**, if that still isn't enough.

**Readable on anything.** Horizon measures your wallpaper and gives each piece just enough behind it for its own spot. Text is white, and only turns near-black on bright, plain pictures. There's no gray text.

**One search box.** Click it and it opens into everything you can do, and you choose which parts of it you see:

- 9 search engines, with news, image and video tabs, filters (exact, Reddit, academic, past month, any file type) and a switch that leaves out AI answers.
- 10 AI chats, plus Chrome's built-in model for answers that never leave your computer. Ask several at once, pick a way to ask ("Explain simply", "Pros and cons"), or save your own.
- 14 stores, `!shortcuts` like `!yt lofi beats`, and your own custom engines, chats and stores.
- Sums, unit conversions and world time as you type.

**Weather anywhere on Earth.** It starts near you by going by your computer's time zone, without asking for your location. Search for any place in any language, paste coordinates, or use your exact spot. °F, °C and wind units follow the country. Press the pill and it opens into the middle of the screen: what's coming in one sentence, the next 24 hours, the week, rain, wind, UV, air quality, and where the sun is. Close it and it goes back into the pill.

**Voice, in the search box.** Click the microphone and the box turns into your voice. Your words gather just above it and drop in when you're done. Hold the microphone, or press Alt+V, and the box opens for hands-free voice mode: "ask Claude how tides work", "add the calendar", "make the clock bigger", "use the frosted look", "show the weather", "remind me to email my professor".

**Your own AI, if you want one.** Add a key from your own Gemini, Claude or OpenAI account (Settings, Voice), and voice mode answers any question right there in the search box. It remembers what you were talking about, understands what you want done in your own words, and with Gemini or OpenAI it answers in a natural voice. Answers are only ever read out loud by a voice that sounds like a person. Without one, they stay on the screen.

**Your scenery.** Eight themes, six built-in wallpapers, as many of your own as you like, rotation, and a resting screen: just the time, large, over your softened wallpaper. A new tab comes into focus as it opens. Or let it rise, fade in, open from the horizon, or just be there.

**Made to keep going.** If one piece breaks, the rest carries on. If the page can't start at all, you still get a search box that works and a way back.

**AI Signal.** Rates how much writing reads like AI, on search results, on any page (click the toolbar button), or on text and documents you give it. It explains why and highlights the sentences. It also reads the labels AI tools put inside pictures. See [how it works and how often it's right](docs/AI-SIGNAL.md).

### Install (from source)

1. Clone the repo, or download and unzip it.
2. **Chrome, Edge, Brave:** open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, and select `horizon-tab/`. Needs version 116 or newer.
3. **Firefox:** open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on**, and select `horizon-tab/manifest.json`. Needs version 128 or newer. Voice and on-device answers aren't available there, because Firefox doesn't have them.

### Keyboard

| Key | What it does |
| --- | --- |
| Start typing, `/` or `Ctrl+K` | Search |
| `Enter`, `Ctrl+Enter` | Go, go in a new tab |
| `Shift+Enter` | Ask your AI instead |
| `Alt+1`, `Alt+2`, `Alt+3` | Web, AI chat, shop |
| `Alt+V` | Voice mode |
| `?` | Settings |

While arranging: `Tab` goes from piece to piece, the arrow keys move it (`Shift` for bigger steps), `+` and `-` change its size, `Enter` opens its options, `Delete` hides it, `Ctrl+Z` undoes, and `Esc` finishes.

On a brand-new tab your browser keeps the cursor in its own address bar, so click the page once first. Or turn on **Settings, Search, Start with the cursor in the search box**.

## Why the split exists

Google's single-purpose policy (our violation was "Red Argon") requires an extension to do one narrow thing. A new tab page that also rewires search results is two things, so:

1. The new-tab edition uses the **Chrome Search API**, which respects your selected search engine instead of overriding it.
2. **AI Signal** ships as its own extension, because scoring search results is a separate purpose from a new tab page.

The full edition keeps both together, which is perfectly fine outside the store.

## Privacy

Local-first. No accounts, no analytics, no tracking. Anything that needs a permission or sends something somewhere is off until you turn it on, and says so where you turn it on. Two things are on from the start: the weather, which asks Open-Meteo for the forecast of one place, and the icons of your links, which come from Google's icon service. See `PRIVACY.md` in each folder.

## Contributing

Bug reports, ideas, and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). The main typeface, Horizon Sans, is a trimmed copy of GitHub's Mona Sans under the [SIL Open Font License](horizon-tab/assets/horizon-sans-LICENSE.txt). The other six are trimmed copies of open fonts under the same license; their names and authors are in [fonts/LICENSE.txt](horizon-tab/assets/fonts/LICENSE.txt).

Weather data by [Open-Meteo.com](https://open-meteo.com/), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
