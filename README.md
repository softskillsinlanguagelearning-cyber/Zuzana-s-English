# Zuzana's English

A daily 10-minute English app for Zuzana (A2 → B1, maturita, May 2027). It's made to be dyslexia-friendly: big Lexend letters, a calm cream background, a sound button everywhere, and mostly tapping instead of typing.

## Every day (18 December 2026 – 9 May 2027)

Each lesson is named by its date, not a number. She can work ahead or catch up, and nothing is locked. The steps are always in the same order:

1. 🧺 **Sort a chunk of words** (until all 68 chunks are done): a group of up to 30 English words on one screen. She reads them and says what they mean, and taps only the ones she **doesn't** know (once = 🟧 don't know, twice = 🟨 half know). Untouched words are ticked off as known and never studied. The ⭐ chunks from the real maturita tests come first. In the lesson with the teacher, she can sort many chunks at once on the **🧺 Roztřídit slova** page (Home or Slova).
2. 🔁 **Review, English → Czech**: her last 3 new words every day, plus any words that are due (boxes after 1, 2, 4, 7, 14 and 30 days). She sees and hears the English word and first **says (🎤) or writes** what it means in Czech. Accents and endings don't matter. After two misses, or "I don't know", she gets 3 Czech options. Picking it from the options only brings the word back tomorrow.
3. 🌱 **One new word a day**: from the words she marked as unknown, trap words and maturita words first. Very simple sentences, with verbs in blue, things in orange and describing words in green (*to play* / *a play*). Then a "which kind of word is it?" question and building the word from letter tiles (Czech → English, so she can write it).
4. 📘 **Grammar of the week**: a short rule in Czech, then 🎯 *Shoot the wrong ones* (exam part 9) or ✏️ *One-word gap* (part 10). Week 1 is a recap (present simple, present continuous, past simple in statements, questions and negatives), then the future and irregular verbs, then the order from "Maturita test vocabulary A2 and B1". The future and irregular verbs keep coming back every week.
5. One listening/spelling game: 🔢 numbers, prices, times, years and dates (she types them, as in the exam; every other day), 🔤 spelled letters, or ⛄ *Save the snowman*.
6. 🔗 **Link the words** (as in the PAPE app): 3 sentences from the grammar of the week. She taps where the words join in fast speech (*pick‿it‿up*), then says the sentence three times.
7. One more game: 📖 read & answer, 🎧 listen true/false, 👯 *Same meaning?* (two sentences, same or different: synonyms, rewordings from real tests, trap words), 👂 *Small words* (I'd = I would or I had? can / can't, want / won't, gonna), 🧩 *Who fits?* (part 8), or 🃏 memory pairs.
8. 🏁 **Finish**: lots of praise and a **📓 notebook list** of today's tricky words and numbers to copy by hand.
## Her word boxes (Slova page)

- 🌳 **Umím**: known, not practised.
- 🌱 **Učím se**: the words she practises now, **never more than 10**. One new word a day comes in from 🟧 while there is room. A word she gets right in the review on **3 different days** moves to 🌳 by itself and makes room.
- 🟨 **Trochu znám**: half known; 1–2 of them come back in the review now and then. They don't count towards the 10.
- 🟧 **Neznám**: all the other unknown words, waiting their turn.

She can tap any word on the Slova page and move it to another box. After each move, **↩ Vrátit zpět** puts it back where it came from.
Mistakes (misspelt words, numbers, grammar sentences) are saved and come back in later games until she gets them right twice.

**Spelling rule:** a small slip that is still clearly the right word counts as right, and she sees the exact spelling. A slip that makes a different real word (*want* / *won't*, *than* / *then*) counts as wrong.

## Files

| File | What it is |
| --- | --- |
| `index.html`, `styles.css` | The page and its look |
| `core.js` | Dates, saved progress, the sorting chunks, spelling check, voice |
| `games.js` | All the games |
| `app.js` | Home, lesson, calendar, cards, games, words, settings |
| `vocab.js` | All 1,327 words from the two Word lists. Made by `tools/build-zuzana-vocab.ps1`, so don't edit it by hand |
| `daywords.js`, `daywords2.js` | The ~215 daily words with their simple sentences |
| `grammar.js` | The grammar for each week (week 1 starts on 18 Dec) |
| `readings.js` | Reading texts by level, plus the *Who fits?* tasks |
| `exam.js` | From "Maturita test vocabulary A2 and B1": test words, trap words, *Same meaning?* pairs, *Small words* sentences |
| `zuzana.webp`, `logo.svg`, icons | Pictures (the forest icons are drawn by `tools/make-zuzana-icons.ps1`) |

Progress is saved only in the browser on her device. **Nastavení → Stáhnout zálohu** moves it to another device.

All the content (grammar with answers, daily words, readings, games) is in a Word document for worksheets: run `tools/make-zuzana-content-doc.ps1`. It saves *Zuzana's English - content of the app.docx* in `D:\Materials\2027\Zuzana's English`.
