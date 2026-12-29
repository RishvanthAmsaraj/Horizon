# Horizon 2.0.0

The biggest update so far, across all three editions. Settings, links, custom sources and your background carry over from 1.x.

## Readable on anything

- **Horizon looks at your wallpaper.** Each part of the page gets just enough glass, shading or blur for its own spot. Behind the clock it uses nothing on a calm picture, a soft blur on a busy one, and a glass card when that isn't enough.
- **White text, no gray.** It turns near-black only on bright, plain pictures and light themes, or when you say so.
- **Bigger.** The smallest text went from 9.6 to 14 pixels.
- Measured on 12 deliberately difficult wallpapers: 26% of the words met the standard for readable text (WCAG AA) before, all of them do now.

## New look

- The search box opens into a glass panel with everything in it. Until then, the options stay out of the way.
- Eight themes, six built-in wallpapers (five are drawn on the spot, so they add no size), as many of your own as you like, blur, dim, and rotation.
- Show the name of what you're searching up top instead of the clock, or with it, or your own words, or nothing.
- Six clock faces, two layouts, link sizes, accent colors, and a setting for how much moves.
- Settings show changes live, without covering the page, and can be searched.

## Search

- Ecosia and four more AI chats (Google AI, Copilot, Mistral, Duck.ai). Ecosia starts hidden; turn it on in settings.
- Sums, units, world time, your links and `!shortcuts` as you type. Web suggestions and recent searches are there too, off until you turn them on.
- "Start with the cursor in the search box", for typing straight into Horizon on a new tab. Off by default, because it makes Horizon's address show in the address bar.
- **File** finds any type, not just PDF.
- "No AI answers" now works on DuckDuckGo and Brave, where it did nothing. On Bing it used to turn on strict SafeSearch by mistake.

## AI chats

- Ask several at once, save your own ways to ask, or use the model built into Chrome, which answers in the page and works offline.
- "Fill it in for me" covers Copilot, and can press send on ChatGPT, Claude and Grok too.
- **Security fix:** the old hand-off read your question from the address, so any website could make a link that typed, or even sent, something in your AI account. It now uses a one-time code only that chat's page can trade in, once, within a minute.

## Voice

- Click the microphone to dictate. Hold it, or press Alt+V, for hands-free voice mode.
- It listens on your device when the browser can.

## AI Signal 3

- A trained scorer in place of the phrase list, which rated none of 7,673 AI-written texts "Likely AI" when tested. The new one catches 81% of full articles and wrongly flags 0.5% by people. All the numbers are in `docs/AI-SIGNAL.md`.
- Reads the page behind a search result when you ask.
- The toolbar button rates the page you're on, with reasons and highlighted sentences. Right-click works on selected text. Neither needs access to all your sites.
- Works on DuckDuckGo again. Changing a setting updates the ratings, which it didn't before.
- Trust, mark or hide a site, and undo it later.

## Links, weather, notes

- Drag links into order, undo a removal, add your most visited, choose a size. If an icon can't load you see the first letter, not a broken picture.
- Click the weather for the next hours and days.
- Notes and a to-do list.

## Under the hood

- **Settings no longer stop saving.** Browser sync refuses anything over 8 KB, and past about 25 links every change was silently lost. Large settings are now split up.
- The greeting said "Good night" at 8 in the evening and "Good evening" at noon. It doesn't now.
- Idle work dropped from constant to almost none: the drifting lights update 14 times a second, not 60, and rest when you do.
- With a photo wallpaper, the page does about 1/15 of the work before it's ready.
- Split into small files that load when needed. Still no build step and no dependencies.
- The other two editions are now made from this one with `node tools/editions.mjs`, so they can't drift apart.

## The store editions

- **Horizon Tab** gets the new look, wallpapers, notes, forecast, voice typing and settings. It still searches only through the browser's own engine, tiles are still plain links, and it needs no new permission.
- **AI Signal** gets the new detector and a redesigned page. New permissions: `activeTab` and `contextMenus`. Neither shows a warning.

## Checked

Loaded as real extensions in Chromium: 130 voice, sum and address checks, 362 generated links, an in-place upgrade from 1.15.1, eight window sizes, more than 70 combinations of theme, wallpaper and options measured for contrast, hand-off to look-alike chat pages (including replayed codes, crafted links and the wrong site), and look-alike result pages for Google, DuckDuckGo and Brave.

Not checked: Firefox beyond Mozilla's own linter, a real microphone, Chrome's real on-device model, and the live versions of the AI chats and search pages.
