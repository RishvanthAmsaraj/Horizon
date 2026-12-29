# Horizon 3.3.0

New tabs open smoothly, and the robot voice is gone.

**Updating:** replace the files in the folder you already loaded and press reload. Everything carries over.

## Opening a tab

The animation itself was fine. It just ran while the page was still being put together: the wallpaper was being opened (twice), and the glass made and dropped in piece by piece, all in the same half second. So most of its frames never made it to the screen.

- **Everything is drawn first, out of sight, and then it all comes in at once.** Until it stands still, nothing else on the page is allowed to do anything.
- **Finished glass is kept for the next tab.** Most tabs don't have to make any now. When there is something to make, it takes a fraction of the time, because only the part of the wallpaper behind each piece is worked on.
- If every tab gets another wallpaper, the next one's glass is made ahead, while nothing is going on.
- The weather shows what it knew last from the first moment, instead of "Getting the weather".
- A computer that still can't keep up gets a short, simple fade after a couple of tabs, and another try at the real thing later.

Measured on a slow machine without a graphics card, with a 4K wallpaper in a 2560 by 1440 window. 48 frames is a perfect 0.8 seconds:

| | 3.2 | 3.3 |
| --- | --- | --- |
| Frames you see while the page comes in | 9 to 22 | 48 to 50 |
| Longest wait for one | 136 to 273 ms | 20 ms |
| Frames, on a computer 4 times slower | 8 to 23 | 44 to 49 |

It's lighter afterwards too. Most pieces with glass behind them used to be five layers each for the graphics chip to put together, for every frame that anything on the page moved. Now they're one.

## Voice

- **Nothing robotic speaks any more.** Answers are only read out loud by a voice that sounds natural. Without one they stay on the screen.
- **Your own AI: Gemini, Claude or OpenAI,** with a key from your own account (Settings, Voice, "Your own AI"). Ask anything in voice mode and the answer appears right in the search box, as it's being written.
- **Gemini and OpenAI answer in their own natural voices,** 22 to choose from, and the wave in the box moves with them. When they've finished, it's your turn again. Press the microphone to interrupt.
- **Claude writes, but has no voice of its own.** Add a Gemini or OpenAI key as well and Claude's answers are read in that voice.
- **It also gets things done.** "Could you make that clock a tiny bit larger for me?" works now. So does "do I need an umbrella in Tokyo tomorrow?", which it can't know, so it searches for it.
- "Open GitHub", "search YouTube for…" and sums still happen on your computer, without asking anyone.
- **Some browsers have a natural voice for free.** Microsoft Edge does, and a Mac can. Chrome has them for its Reading mode, and lends them out once you've opened that (⋮, More tools), until you quit it. Horizon uses them when they're there.
- Your key stays on this computer. It isn't synced, and it's in no backup and no report. Horizon has no server: your question goes straight to the company the key is from, and they may bill you for it.

## Also better

- The clock's numbers have a little more room, so the zeros of 7:00 and 10:00 no longer touch.
- If every tab gets another wallpaper and you delete the one that was next, the next tab no longer comes up empty.
- A new tab always opens at the right scale for its window. After using a small window, a big one could open shrunken, or with everything in one column.
- Icons on glass are sharper on screens set to 125%.

## The store editions

- **Horizon Tab** gets the smooth opening, and stays quiet unless your browser has a natural voice. Your own AI is in the full edition only. No new permissions.
- **AI Signal** is the same as 3.2.0.

The full edition has one new permission, `tts`, for Chrome's own natural voices. Chrome doesn't ask you anything for it.

## Checked

Loaded as real extensions in Chromium. Everything on the 3.2 list again, on the finished download, plus:

- Opening a tab, frame by frame: every layout and every way of arriving, with a 4K wallpaper, a blurred one and none, with eight other tabs open, on slower computers, and the very first tab, when no glass has been kept yet. Once it stands still, the page looks the same as in 3.2, compared picture by picture in 15 setups (before the clock got its extra room).
- Wallpapers that change with every tab, one that was deleted while it was next in line, kept glass that's damaged or missing, and windows that change size from one tab to the next.
- Your own AI, 133 checks: adding and removing keys, wrong ones, questions, follow-ups, interrupting, getting things done on the page, and what it says when you're out of credit, over your limit or offline. The key turns up in no sync, backup or report.
- Every kind of voice: Gemini's, OpenAI's, the browser's own, Chrome's Reading mode, and none at all.
- Updating a customized page from 3.0, 3.1 and 3.2.

Not checked:

- **The real Gemini, Claude and OpenAI.** There was no key to try them with. Stand-ins built from each company's documentation did the answering and the talking.
- The real voices in Edge and Chrome's Reading mode (stand-ins too), a real person talking, Chrome's real speech recognition and on-device model, the live versions of the AI chats and search pages, Firefox beyond Mozilla's own linter, and a computer with a graphics card.
