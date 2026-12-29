# Privacy Policy: Horizon Tab (full edition)

**Last updated:** December 2026

Horizon runs on your computer. It has no accounts, no analytics, no ads and no server, so nothing about you is collected by the developer.

## What's kept, and where

| What | Where |
| --- | --- |
| Your page and its layouts, settings, your own CSS, quick links, countdowns and cities, your own search sources, sites you've trusted or hidden in AI Signal | Your browser's own sync storage, so they follow you to your other computers if browser sync is on |
| Wallpapers and how they sit, the glass made from them, font files you add, notes, to-dos, recent searches (off by default), the last forecast, up to twelve earlier versions of your page and settings to go back to, and the last few things that went wrong | This computer only |
| A Google Safe Browsing key, if you add one | Your browser's sync storage |
| A key to your own Gemini, Claude or OpenAI, if you add one | This computer only. It's never synced, and it's in no backup and no report. "Remove the key" and "Reset everything" both delete it. |

Removing the extension deletes all of it.

## What gets sent, to whom, and when

**Always on**

| Feature | Goes to | What's sent |
| --- | --- | --- |
| Weather | `api.open-meteo.com` | The coordinates of one place. Until you pick one, that's the main city of your computer's time zone, looked up in a list that comes with Horizon. Take the weather off the page and nothing is sent. |
| Icons for quick links | `google.com/s2/favicons` | The site name of each link. Upload your own picture or use an emoji to avoid it. |
| A search, question or link you open | The site you picked | What you typed, the same as typing it on that site. |

**Only if you turn it on or use it**

| Feature | Goes to | What's sent |
| --- | --- | --- |
| Air quality, when you open the weather or keep the forecast on the page | `air-quality-api.open-meteo.com` | The same coordinates. |
| Searching for a place | `geocoding-api.open-meteo.com` | The name you type. |
| "Use my exact spot" | Your browser's location service | Your browser asks you first. Horizon rounds the coordinates to two decimals, about a kilometer, before using them, and keeps them on this computer. |
| Web suggestions | `duckduckgo.com` | What you type in the search box, while you type it. |
| Dictation and voice mode | Depends on the browser | Horizon asks for on-device listening first. If that isn't available, your browser sends the sound to its own speech service (Google's, in Chrome) while the microphone is on. Set Voice, Listening to "This device" to rule that out. Horizon never records or keeps audio. |
| Your own AI in voice mode | The one you've added a key for: Google (`generativelanguage.googleapis.com`), Anthropic (`api.anthropic.com`) or OpenAI (`api.openai.com`) | Your key, what you asked, what was said before it in the same conversation, your computer's date and time, and the list of things voice mode can do. Nothing else about you or your page. About once a week it also asks which models your key may use. What they do with it is between you and them, like anything else you do with that account. |
| Answers out loud, in Gemini's or OpenAI's voice | The same company | Your key and the words being read. That includes the weather and sums, when voice mode says those out loud. |
| Answers out loud, in one of your browser's natural voices | Depends on the voice | Some natural voices, like Edge's, are made online. Then the browser sends the words to its maker. Switch off Voice, "Answer out loud" to rule that out. |
| "Fill it in for me" | The AI chat you picked | Your question. It's held in memory for up to a minute under a one-time code, and only that chat's page can collect it. |
| Read the page behind a result | The page in that search result | An ordinary visit, without your cookies or logins. |
| Checking a picture on a web page | The site the picture is on | A request for that picture, without your cookies or logins. If the site only gives its pictures to its own pages, the page you're on asks for it again, the way it did when it first showed it. |
| Safe Browsing | `safebrowsing.googleapis.com` | The site name of pages you rate. Only with your own key. |

## What never leaves your computer

- Everything AI Signal reads. Text, documents and pictures are judged on your device.
- Your wallpapers and fonts, and what Horizon works out from them.
- Your notes and to-dos.
- The report under Settings, Backup. It's only copied to your clipboard when you press the button. It lists your settings, not your links, notes or searches.
- Questions you ask the on-device model.

## Permissions

| Permission | Why |
| --- | --- |
| `storage` | Saves your settings. |
| `scripting`, `activeTab` | Rates the page you're on when you click the toolbar button. |
| `tts` | Finds out whether Chrome has a natural voice to lend, and reads answers out loud with it. |
| `contextMenus` | "Check this for AI writing" when you right-click selected text, and "Check this picture for an AI label" on a picture. |
| All sites (optional) | Asked for only when you turn on reading pages behind results, or rating every article. |
| Bing, Yahoo, Ecosia, Startpage, Kagi, Qwant (optional) | Asked for only when you turn on ratings for more search engines. |
| Gemini, Copilot, DeepSeek, ChatGPT, Claude, Grok (optional) | Asked for only when you turn on "Fill it in for me". |
| DuckDuckGo (optional) | Asked for only when you turn on web suggestions. |
| Most visited sites (optional) | Asked for only when you press "Add my most visited". |

## AI Signal is a hint, never proof

It sometimes flags careful human writing and misses edited AI writing. See `docs/AI-SIGNAL.md` in the repository for how often.

## Contact

Questions: open an issue on the project's repository.
