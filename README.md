# Zuzana's English

A daily 10-minute English app for Zuzana (A2 → B1, maturita, May 2027). It's made to be dyslexia-friendly: big Lexend letters, a calm cream background, a sound button everywhere, and mostly tapping instead of typing.

## Every day (18 December 2026 – 9 May 2027)

Each lesson is named by its date, not a number. She can work ahead or catch up, and nothing is locked. The steps are always in the same order:

1. 🔍 **Word check**: 8 words from the A2/B1 lists. She sees the Czech word and first has to **say it (🎤) or write it** in English. After two misses, or if she taps "I don't know", she gets 3 options.
   - She says or writes it → she knows it, so it's ticked off and never studied.
   - She only recognises it among the options → it goes into her review words and keeps coming back.
   - She still doesn't know it → it goes on her waiting list (one new word a day comes from there).
2. 🔁 **Review**: her last 3 new words every day, plus any words that are due (boxes after 1, 2, 4, 7, 14 and 30 days). The same order applies: say or write first, then options. Picking it from the options only brings the word back tomorrow.
3. 🌱 **One new word a day**, in very simple sentences. Verbs are blue, things are orange and describing words are green (*to play* / *a play*). Then a quick "which kind of word is it?" question and building the word from letter tiles.
4. 📘 **Grammar of the week**: a short rule in Czech, then 🎯 *Shoot the wrong ones* (exam part 9) or ✏️ *One-word gap* (part 10).
5. One listening/spelling game: 🔢 numbers, prices, times, years and dates (she types them, as in the exam), 🔤 spelled letters, or ⛄ *Save the snowman* (hangman with her own misspelt words).
6. One reading/listening game: 📖 read & answer, 🎧 listen and decide true/false, 👂 hear English and pick the Czech meaning, 🃏 memory pairs, or 🧩 *Who fits?* (part 8). Readings level up on their own (levels 1–6).
7. 🏁 **Finish**: lots of praise and a **📓 notebook list** of today's tricky words and numbers to copy by hand.

Mistakes (misspelt words, numbers, grammar sentences) are saved and come back in later games until she gets them right twice.

**Spelling rule:** a small slip that is still clearly the right word counts as right, and she sees the exact spelling. A slip that makes a different real word (*want* / *won't*, *than* / *then*) counts as wrong.

## Files

| File | What it is |
| --- | --- |
| `index.html`, `styles.css` | The page and its look |
| `core.js` | Dates, saved progress, the word-check order, spelling check, voice |
| `games.js` | All the games |
| `app.js` | Home, lesson, calendar, cards, games, words, settings |
| `vocab.js` | All 1,327 words from the two Word lists. Made by `tools/build-zuzana-vocab.ps1`, so don't edit it by hand |
| `daywords.js`, `daywords2.js` | The ~215 daily words with their simple sentences |
| `grammar.js` | The grammar for each week (week 1 starts on 18 Dec) |
| `readings.js` | Reading texts by level, plus the *Who fits?* tasks |
| `zuzana.webp`, `logo.svg`, icons | Pictures (the forest icons are drawn by `tools/make-zuzana-icons.ps1`) |

Progress is saved only in the browser on her device. **Nastavení → Stáhnout zálohu** moves it to another device.
