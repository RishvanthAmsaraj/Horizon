# Horizon 3.1.0

The clock is fixed, Horizon 1's look is back for anyone who misses it, the weather opens up in the middle of the screen, and a new tab arrives instead of just being there.

**Updating:** replace the files in the folder you already loaded and press reload. Everything carries over.

## Fixed

- **Clock digits no longer overlap.** With letters made of glass, old numbers could stay behind when the time changed. The whole time is now one picture that gets redrawn, so there's nothing to leave behind.
- **No more dark outline around the time and date.** Where the wallpaper calls for it there's a soft shade behind the words instead, only as strong as it has to be. You can choose how strong, or none, for the page or one piece. If you had 3.0's outline switched on, you now get the soft one.
- **Names and logos are centered** on the search choices, and so is a last row that isn't full. To the left, large, or just the logos are options.
- **The file type is a proper oval**, like the pills beside it.

## Horizon 1's look

- **The old font** is back, called "Original".
- **Outlines instead of filled shapes:** Settings, Look, "Buttons and choices". Works with any background, for the whole page or one piece. There's also a new background that is only an outline.
- **Whole looks:** Liquid glass, Frosted, Outlines, Horizon 1, Crystal and Solid. One press, then fine-tune.

## Weather that opens up

- Press the pill and it grows into the middle of the screen, then goes back into the pill when you're done. Change your mind halfway and it turns around. The forecast card opens the same way.
- Inside: now, what's coming in one sentence, the next 24 hours as a line, the week, wind, gusts, humidity, dew point, UV, rain, visibility, pressure, clouds, air quality, and where the sun is. Press a day to see that day by the hour.
- Color icons, or the thin ones. Leave out the parts you don't care about, or have it open beside the pill like before.

## A new tab arrives

- Your wallpaper comes into focus as it settles, and then everything on the page follows, one piece after another. Before, it just appeared.
- Six choices for the background and four for what's on it, with a "Play it again" button to try them. You can type right away; nothing waits for it.
- A computer that can't draw it smoothly gets through it four times as fast.

## A new light for listening

- **Voice mode** is a drop of colored light that moves with your voice: it swirls while it thinks and lights up like a sunrise when it has understood.
- **Dictation** is a ribbon of the same light along the search box, and your words come into focus as you say them.

## More to change

- **Clock:** seven ways to write the date, above or below the time, small capitals, large, small or no AM and PM, and four ways for a number to change.
- **Links:** white, see-through or no tiles, the space between them, and whether they grow under the mouse.
- **Any piece:** edge line, shadow underneath, how faded it is, hiding until you move the mouse, and for glass letters how clear or white they are.
- **Wallpaper:** drag to choose which part shows, and zoom in.
- **The words in the empty search box.**
- **Your own CSS**, for the page and what's on it. It can't reach Settings, so you can't lock yourself out, and it can't load anything from the web.
- **By voice:** "show the weather", "use the frosted look".

## Sturdier

- **Each piece looks after itself.** If one breaks, it says so and offers to try again, and the rest of the page carries on.
- **If the page can't start,** after seven seconds you get a search box that works, a way to try again, and a way to start with a plain page.
- **Going back:** Horizon keeps a copy from before every big change and from the end of each day. Settings, Backup.
- Glass that stops drawing is started again, and becomes blur if that doesn't help. The listening light has a plain version for when graphics fail, too. Both rest when there's nothing to do.
- **Copy a report** (Settings, Backup) puts what went wrong on your clipboard, so problems are easier to pass on. Nothing is sent.
- Also fixed: dictation could stay on after you left the tab, and on pages without a search box, the one that appears when you type stayed after Esc.

## Speed

Measured on a slow machine without a graphics card, against 3.0:

| | 3.0 | 3.1 |
| --- | --- | --- |
| First thing on screen, with a photo | 148 ms | 160 ms |
| First thing on screen, with a theme | 120 ms | 92 ms |
| Everything in place, with a photo | 494 ms | 474 ms |
| Everything in place, with a theme | 102 ms | 318 ms |
| Work before it's ready, with a photo | 62 ms | 64 ms |
| Memory, with a photo | 6.7 MB | 5.6 MB |
| Processor use when idle, with a photo | 1.0% | 1.0% |

With a theme, the difference is the entrance. "Is just there" (Settings, Look) skips it.

## The store editions

- **Horizon Tab** gets everything above. No new permissions.
- **AI Signal** gets matching colors and buttons. The detector is the same as in 3.0.

## Checked

Loaded as real extensions in Chromium. Everything on the 3.0 list again, plus the big weather in ten window sizes and wallpapers, 33 checks of the new options, 20 things broken on purpose, 14 runs of random clicking, typing and dragging (3,640 actions), a simulated day in one tab with weather, voice, dictation and settings opened 59 times, four different 3.0 pages updated in place, and 6,627 pieces of text measured for contrast, all of which met the standard (WCAG AA).

Not checked: Firefox beyond Mozilla's own linter, a real microphone, the live versions of the AI chats and search pages, Chrome's real on-device model, and a computer with a graphics card. With "None" behind small words on a very busy photo, some of them will still be hard to read; "Outline" is the lightest choice that holds up there.
