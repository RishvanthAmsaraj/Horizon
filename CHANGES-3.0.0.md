# Horizon 3.0.0

The page is now made of pieces. Pick what shows, put it where you want, and give each one its own look.

**Updating:** replace the files in the folder you already loaded and press reload. Everything carries over from 2.0 and 1.x, and your page looks the way you left it until you change it.

## Take it apart

- **16 pieces:** clock, date, greeting, engine name, your own words, weather, forecast, search, links, note, to-do, calendar, world clock, countdown, focus timer, and the buttons. Each can be on or off. Clocks, dates, links, words, world clocks and countdowns can be there more than once: a second clock for another city, a separate shelf of school links.
- **Move anything.** Hold a piece, right-click, or press the four arrows. Pieces line up with the middle, the margins and each other. Everything works from the keyboard too, with undo and redo.
- **It keeps its shape.** What you put in a corner stays in the corner on every screen. In a smaller window the page shrinks together, and in a very small one it becomes a single column.
- **Six ready layouts:** Centered, Living room, Just search, Corner, Side by side, Dashboard. Save up to twelve of your own.
- **Parts of pieces too:** hide the date under the clock, the names under the links, or whole rows of the search box.

## Give each one its own look

- **Behind it: nothing, blur, liquid glass or solid.** Blur on the clock and not on the search is two clicks.
- **Tint any of them**, with colors taken from your wallpaper or your own, and choose how strong. Also how clear, how frosted, how much the edges bend, and how round.
- **Fonts:** 11 to choose from, any font on your computer by name, or a font file. For the whole page or one piece, with weight, size, color and alignment.
- **Letters made of glass**, for the clock and big words.
- Set one look for everything, then change only what should be different.

## Real glass

- The rim bends what's behind it and catches light from the top left, on every pane, menu and button, by one set of rules. Menus grow out of the button you pressed.
- Panes are drawn away from the main thread and kept, so moving things stays smooth. When a pane can't be drawn, plain blur takes its place.
- Text over it is measured, not guessed. On 12 deliberately difficult wallpapers, eight themes, seven tints and every layout, it all met the standard for readable text (WCAG AA). "None" is the exception: there, words get an outline and the better of white or black, which can't save small text on newsprint.

## Weather, anywhere

- Starts near you by going by your computer's time zone, without asking for your location. 1.x and 2.0 started everyone in State College, Pennsylvania.
- Find any place in any language, paste coordinates, or use your exact spot.
- °F or °C, and mph, km/h or m/s, follow the country the weather is for.
- Chance of rain, UV, air quality, sunrise and sunset, in the place's own time.

## AI Signal 4

- Catches more at every length: 78 in 100 at half a page (69 before), 88 in 100 full articles (81 before). It wrongly flags 4 in 100 people at half a page, up from 3.
- Spots **leftovers** from a chat, like hidden source codes or "As an AI language model", in 18 languages.
- **Pictures:** right-click one to read the AI label inside it.
- **Documents:** drop in Word, OpenDocument, text or web files, see which parts read most like AI, and copy a report.
- The rating shows on the toolbar button. Ratings on Bing, Yahoo, Ecosia, Startpage, Kagi and Qwant, if you allow them.
- All the numbers, good and bad, are in `docs/AI-SIGNAL.md`.

## Also new

- **Resting screen:** just the time, large, over your softened wallpaper, after as long as you like.
- **Voice** can rearrange the page: "add the calendar", "make the clock bigger", "switch to the dashboard layout".
- A one-time hint shows how to rearrange the page.
- The weather's source, Open-Meteo, is now credited, as its license asks.
- Fixed: opening search in a very small window left most of it below the edge.

## Speed

Measured on a slow machine without a graphics card, against 2.0:

| | 2.0 | 3.0 |
| --- | --- | --- |
| New tab appears, with a photo | 148 ms | 136 ms |
| New tab appears, with a theme | 112 ms | 132 ms |
| Work before it's ready, with a photo | 31 ms | 58 ms |
| Processor use when idle, with a photo | 4.9% | 0.9% |
| Pictures drawn while search opens (half a second) | 19 | 32 |
| Pictures drawn while settings open | 16 | 31 |

Dragging a piece runs at 60 pictures a second. Memory is about the same, 7 to 9 MB.

## The store editions

- **Horizon Tab** gets everything above except AI Signal and the engine name. No new permissions.
- **AI Signal** gets the new detector, pictures and documents. No new permissions that show a warning.

## Checked

Loaded as real extensions in Chromium: 114 checks of moving, resizing and undoing with a real mouse and keyboard, 336 of the arranging tools at seven window sizes, six layouts at 14 window sizes, windows down to 320 pixels wide, 16 time zones, upgrades from 1.15 and from six different 2.0 setups, about 9,000 pieces of text measured for contrast, and everything on the 2.0 list again.

Not checked: Firefox beyond Mozilla's own linter, a real microphone, Chrome's real on-device model, the live versions of the AI chats and search pages, and a computer with a graphics card.
