# Horizon 3.2.0

Voice is rebuilt. It happens inside the search box now, and the rest of the page stays where it is.

**Updating:** replace the files in the folder you already loaded and press reload. Everything carries over.

## Dictation

- **Click the microphone and the search box turns into your voice:** threads of light that run along it as you talk. They never leave the box, open or closed.
- **Your words gather in a small pane just above it.** New ones fade in, corrected ones change in place, and the pane grows with your sentence.
- **Press the check, and they drop into the box,** straight to where they'll stand, while the light runs back into the microphone. Pressing the box itself works too.
- Esc or the cross leaves the box as it was. Start typing, and you're typing: what you'd said so far stays.
- You can dictate into the middle of something you've already typed. Go on to something else on the page and dictation ends, with your words kept.

## Voice mode

- **Hold the microphone, or press Alt+V, and the search box opens to talk to you.** No other screen. The microphone fills with color while you hold it, so you can tell a press from a hold.
- What you say, what it's about to do and the answer all show in the box. Only what the open box covers steps aside, the way it does for the search options.
- The examples can be pressed. So can "Go", if you don't want to wait for it.
- Answers from Chrome's built-in model appear in the box too. Long ones scroll.
- Press the microphone again to say something else. Esc, the cross, Alt+V, typing, or a click anywhere else closes it.

## Easier on your computer

The light used to be a 3D effect, with the whole window softened behind it. Now it's a small drawing the size of the search box, and it only runs while you talk. Measured on a slow machine without a graphics card, where anything at all that moves takes about 15%:

| | 3.1 | 3.2 |
| --- | --- | --- |
| Voice mode, first time: longest wait for a frame as it opens | 100 ms | 33 ms |
| Voice mode: processor use while it listens | 59% | 29% |
| Dictation: processor use while it listens | 79% | 31% |

## Also better

- The microphone listens sooner. It gets ready when your mouse comes near, and shows your words before it shows how loud they are.
- You can call it off while the browser is still asking for the microphone.
- A search box with "None" or "Outline" behind it gets a soft pane while it's open, so you can read what's in it on a busy picture.
- Accent colors go by each piece's own letters, so a button never ends up light on light.
- Pieces the open search box covered come back once it's out of their way, not while it's still on top of them.
- "Make the clock bigger" says so when there's no clock on the page. Before, nothing happened.
- Settings, Wallpaper opens without a hitch.
- If you had a page without a search box, the one that comes when you type has its proper text size.

## The store editions

- **Horizon Tab** gets everything above. No new permissions.
- **AI Signal** is the same as 3.1.0.

## Checked

Loaded as real extensions in Chromium. Everything on the 3.1 list again, on the finished download, plus:

- The new voice, 90 checks in each of eight window sizes and layouts, and with a spoken sentence played into the microphone.
- Every main animation, frame by frame, in six layouts and sizes. Nothing jumps, and nothing moves that has no part in it. The big weather is the heaviest: up to 67 ms for its first frames on that slow machine.
- Every word shown while you talk, measured for contrast on 14 backgrounds in seven looks.
- Voice from everywhere else: a page without a search box, narrow windows, Settings, the big weather, while arranging, and with less motion.
- Random clicking, typing, dragging and talking, eight times over. It found an old error when you hide a piece twice in a row, fixed here.
- Updating a customized page from 3.0 and from 3.1.

Not checked: a real person talking and Chrome's real speech recognition (a stand-in did the understanding), Chrome's real on-device model, the live versions of the AI chats and search pages, Firefox beyond Mozilla's own linter, and a computer with a graphics card.
