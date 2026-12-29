# How AI Signal works, and how often it's right

AI Signal reads a piece of English writing and estimates how much it's like text from an AI chat, from 0 to 100. It also reads the labels AI tools put inside pictures. It runs on your computer, scores a page in under a millisecond, needs no model download, and everything it uses is in two readable files: [`score.js`](../horizon-tab/aiscan/score.js) for writing and [`picture.js`](../horizon-tab/aiscan/picture.js) for pictures.

It gives a hint, never proof. Please don't use it to accuse someone.

## What it looks for in writing

**1. Leftovers.** Things that get pasted along with a chat's answer: hidden source codes, "Certainly! Here's a polished version", a blank like `[Your Name]`, a link that says it came from ChatGPT, or "As an AI language model" in 18 languages. These are rare, but close to certain. In 46,317 pieces of human writing they never fired once.

**2. Patterns.** How words are strung together once the topic is taken out. Only the 500 most common English words are kept; every other word becomes just its shape. What's left ("the ____ of ____, and") is counted in runs of one to three, and each kind of run carries a small weight learned from the examples below. All the weights together take 8 KB.

**3. Habits.** 157 simple counts, unchanged since version 3:

- **Rhythm:** how long sentences are and how much their lengths vary.
- **Punctuation:** brackets, dashes, colons, question marks, trailing dots.
- **Shapes:** endings like ", making it…", and "it's not this, it's that".
- **Everyday words:** how often about 110 ordinary words turn up.
- **Stock phrases:** 79 phrases that turned up at least twice as often in AI writing.

Short texts are pulled toward the average, so three sentences can't look extreme by luck. Long pages are judged in stretches of about 330 words and averaged. Where something was published can only lower a score (news sites and universities have editors). A cheap-looking address never raises it.

## How often it's right

Set to **Balanced**, measured with the file that ships, on 2,162 texts kept out of training:

| How much there is to read | AI writing caught | People wrongly flagged |
| --- | --- | --- |
| A search result's few words (about 35) | 24% | 1.4% |
| A paragraph (80 words) | 62% | 2.7% |
| Half a page (160 words) | 78% | 3.7% |
| A page (320 words) | 86% | 4.3% |
| A full article (480 words or more) | 88% | 0.6% |

These are averages over nine kinds of human writing and eleven kinds of AI writing. "Only obvious" and "Suspicious" move the line: at 160 words, 66% caught with 1.5% wrongly flagged, or 86% caught with 7.8%.

Version 3 caught 16, 55, 69, 77 and 81%, with 1.0, 2.5, 3.0, 4.3 and 0.5% wrongly flagged. So version 4 catches more at every length, and at half a page it also flags slightly more people.

**It depends a lot on the kind of writing.** At 160 words:

| | AI writing caught | People wrongly flagged |
| --- | --- | --- |
| Arguments and debates | 97% | |
| Reviews | 96% | 0% |
| Short stories | 95% | |
| Answers to questions | 90% | |
| School essays | 89% | 6% |
| News | 78% | 0% |
| Creative writing | 74% | 7% |
| Research summaries | 70% | 7% |
| Encyclopedia articles | 63% | 5% |
| Reddit posts | 55% | 5% |
| How-to instructions | 46% | 0% |
| Web articles | | 4% |

**The hard cases**

| | Result |
| --- | --- |
| Newest AI models, left out of training (160 words) | 87% caught |
| Kinds of AI writing left out of training (160 words) | 9 to 89% caught: how-to instructions 9%, news 61%, stories 78%, essays 89% |
| Everyday questions answered by Claude for this test (24 texts) | 54% caught at 80 words, 46% at 160 |
| Letters, email, essays and speeches from collections it never met | 0 to 2.5% wrongly flagged |
| Kinds of human writing left out of training (160 words) | 0 to 19% wrongly flagged: web articles 19%, the other five kinds under 5% |
| People writing in their second language (four collections) | 0 to 9.4% wrongly flagged |
| University student papers | 0.8 to 2.8% wrongly flagged |
| AI text run through a "humanizer" | 10% caught in a few words, 35% at 80 words, 69% at 160, 74% at 320 |

Two things to take from that table. It's much better at the kinds of writing it has seen, so expect less from it on anything unusual. And the 9.4% is real: at paragraph length, one of the four groups of language learners was flagged almost one time in ten.

## Pictures

Nobody can reliably tell an AI picture from a photo by its pixels, so AI Signal doesn't try. It reads what the file says about itself:

- **Content Credentials (C2PA)**, used by OpenAI, Google, Adobe, Microsoft and several camera makers
- **The IPTC "digital source type"**, the label news agencies use, also written by Midjourney and Meta
- **China's AIGC label**, required there since September 2025
- **Settings left behind** by Stable Diffusion tools, ComfyUI, InvokeAI and NovelAI, including what was asked for

It got 37 of 37 test pictures right, among them a real one from ChatGPT and a real one from Adobe Firefly. Two limits: most websites strip these labels when a picture is uploaded, so finding none proves nothing. And it reads the label but doesn't check its digital signature, so a label could be faked.

## What it can't do

- Prove anything about one text or one person.
- Catch AI writing that's been edited or carefully prompted to sound casual.
- Judge other languages (apart from leftovers), audio or video.

## Where the examples came from

About 13,700 texts for learning (7,300 by people, 6,400 by 112 versions of AI models), 2,200 for setting the scale, 2,162 for the main results and about 2,400 more for the hard cases. None of the text ships with Horizon, only the weights. The web articles by people are all from before AI chats existed, and so are the blog posts, news and book passages. The Odin Project's lessons are written by its volunteers. The rest was labeled by the people who collected it.

- [Ghostbuster](https://github.com/vivek3141/ghostbuster-data) (CC BY 3.0): student essays, news, creative writing, and the second-language, student and "humanized" collections used as hard cases
- [M4](https://github.com/mbzuai-nlp/M4): Wikipedia, Reddit, wikiHow, arXiv abstracts, peer reviews
- [18F](https://github.com/18F/18f.gsa.gov) and [Digital.gov](https://github.com/GSA/digitalgov.gov) (public domain): web articles
- [NLTK's data collection](https://github.com/nltk/nltk_data): the Brown Corpus, Reuters news and Australian Broadcasting Commission reports for learning; MASC (letters, email, essays) and European Parliament speeches only for testing
- [Kent C. Dodds's blog](https://github.com/kentcdodds/kentcdodds.com) up to 2021 and [The Odin Project](https://github.com/TheOdinProject/curriculum)'s lessons: blog posts and teaching material
- [AlpacaEval](https://github.com/tatsu-lab/alpaca_eval) (Apache 2.0), and Lech Mazur's [writing](https://github.com/lechmazur/writing) and [debate](https://github.com/lechmazur/debate) benchmarks: AI writing, 2023 to December 2026

## Why version 3 replaced version 2

Version 2 was a hand-made list of phrases like "delve into". Tested against 7,673 AI-written texts, it rated none of them "Likely AI", and on search snippets it did no better than a coin flip.
