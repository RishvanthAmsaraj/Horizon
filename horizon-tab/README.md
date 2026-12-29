# Horizon Tab: the full edition

A new tab page you can take apart and put back together your way, readable on any wallpaper, with search, AI chats, stores, voice, weather, and an on-device detector for AI writing and AI pictures. No build step, no dependencies.

See the [main README](../README.md) for everything it does, and `PRIVACY.md` here for what's stored and sent.

## Install

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select this folder.
3. Open a new tab.

**Updating?** Replace the files in the folder you already loaded, then press the reload arrow on Horizon's card. Your page and settings stay.

**Firefox:** open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on**, and select `manifest.json`.

## Finding your way around

| File | What's in it |
| --- | --- |
| `tab.js` | Starts the page, and brings it in once everything on it is drawn; its first lines list what loads when |
| `boot.js`, `rescue.js` | Paints the last look instantly, before anything else loads; and what you get if the page can't start |
| `js/pieces.js` | The page as a list of pieces: drawing them, placing them, fitting smaller windows, and what each one needs behind it |
| `js/clock.js`, `js/links.js`, `js/weather.js`, `js/search.js`, `js/cards.js` | The pieces themselves |
| `js/grow.js`, `js/weather-view.js` | A pill that opens into the middle of the screen and goes back, and the big weather inside it |
| `js/arrange.js`, `js/places.js` | Moving, resizing, hiding, undoing; snapping and free spots |
| `js/options.js`, `js/controls.js` | What each piece can change about itself, and the switches and sliders it's shown with |
| `js/layouts.js` | The six ready layouts, the whole looks, and saving your own |
| `js/look.js` | Measures the wallpaper and works out the colors |
| `js/glass.js`, `js/lens.js`, `js/letters.js` | Liquid glass: asking for a pane and keeping it for the next tab, drawing it off the main thread, and letters made of it |
| `js/fonts.js` | Typefaces: Horizon's, your computer's, and files you add |
| `js/sources.js` | Tables of engines, chats, stores and `!shortcuts` |
| `js/settings.js` | The settings, mostly one table |
| `js/voice.js`, `js/intents.js`, `js/wave.js` | Listening, turning a sentence into something to do, and the wave the search box turns into |
| `js/ai.js`, `js/aloud.js`, `js/keys.js` | Your own Gemini, Claude or OpenAI; reading out loud, in natural voices only; and the settings for both |
| `js/zones.js` | Each time zone's main city, so the weather starts near you without asking |
| `js/store.js` | Every setting's default, saving and syncing, copies to go back to, and bringing older versions along |
| `js/own.js` | Your own CSS, kept to the page |
| `aiscan/score.js`, `aiscan/picture.js` | The AI-writing scorer, and the picture labels |
| `aiscan/background.js` | Toolbar button, right-click menu, hand-off to AI chats |

## License

[MIT](LICENSE)
