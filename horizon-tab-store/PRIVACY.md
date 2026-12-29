# Horizon Tab: Privacy

**Last updated:** December 2026

Horizon Tab is a new tab page. It has no accounts, no analytics, no ads and no server, so nothing about you is collected by the developer.

## Searches

Searches go through your browser's own default search engine, using the Chrome Search API. Horizon never picks an engine for you. Tiles and quick links are ordinary links.

## What's kept, and where

- **Your browser's sync storage:** your page and its layouts, settings, your own CSS, quick links, countdowns and cities, so they follow you to your other computers if browser sync is on.
- **This computer only:** wallpapers and how they sit, the glass made from them, font files you add, notes, to-dos, recent searches (off by default), the last forecast, up to twelve earlier versions of your page and settings to go back to, and the last few things that went wrong. A report of those is copied to your clipboard only when you press the button for it, and is never sent.

Removing the extension deletes all of it.

## What gets sent, to whom, and when

- **Weather:** the coordinates of one place go to `api.open-meteo.com`. Until you pick one, that's the main city of your computer's time zone, looked up in a list that comes with Horizon. Opening the weather, or keeping the forecast on the page, sends the same coordinates to `air-quality-api.open-meteo.com`. If you search for a place, the name you type goes to `geocoding-api.open-meteo.com`. If you press "Use my exact spot", your browser asks you first; Horizon rounds the coordinates to two decimals, about a kilometer, before using them, and keeps them on this computer. Take the weather off the page and none of this is sent.
- **Icons for quick links:** the site name of each link goes to Google's icon service (`google.com/s2/favicons`). Upload your own picture or use an emoji to avoid it.
- **Voice typing (only while the microphone is on):** Horizon asks for on-device listening first. If that isn't available, your browser sends the sound to its own speech service (Google's, in Chrome). Set Voice, Listening to "This device" to rule that out. Horizon never records or keeps audio.
- **Answers out loud (only if your browser has a natural voice):** some of those voices, like Edge's, are made online. Then the browser sends the words to its maker. Switch off Voice, "Answer out loud" to rule that out.

## What Horizon does not do

- No analytics, no tracking, no ads, no affiliate links.
- Nothing is added to other websites.
- No remote code. Everything runs from the files inside the extension.
- No reading of your history, bookmarks or open tabs.

Questions: open an issue on the GitHub repository.
