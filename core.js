// Zuzana's English: shared helpers, saved progress, words and scheduling.
const START = "2026-12-18";
const END = "2027-05-09";
const $ = (s, e = document) => e.querySelector(s);
const $$ = (s, e = document) => [...e.querySelectorAll(s)];
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/* ---------- dates ---------- */
function ymd(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function todayStr() { return ymd(new Date()); }
function parseD(s) { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); }
function addDays(s, n) { const d = parseD(s); d.setDate(d.getDate() + n); return ymd(d); }
function dayNum(s) { const [y, m, d] = s.split("-").map(Number); return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(2026, 11, 18)) / 864e5); }
const DAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS_CZ = ["neděle", "pondělí", "úterý", "středa", "čtvrtek", "pátek", "sobota"];
const MONTHS_CZ = ["ledna", "února", "března", "dubna", "května", "června", "července", "srpna", "září", "října", "listopadu", "prosince"];
function dateEN(s) { const d = parseD(s); return DAYS_EN[d.getDay()] + " " + d.getDate() + " " + MONTHS_EN[d.getMonth()]; }
function dateCZ(s) { const d = parseD(s); return DAYS_CZ[d.getDay()] + " " + d.getDate() + ". " + MONTHS_CZ[d.getMonth()]; }
function lessonDates() { const out = []; for (let s = START; s <= END; s = addDays(s, 1)) out.push(s); return out; }
function weekOf(s) { return Math.max(0, Math.min(GRAMMAR.length - 1, Math.floor(dayNum(s) / 7))); }
function realDay() { return dayNum(todayStr()); }

/* ---------- saved progress ---------- */
const KEY = "zuzana-english-v1";
const S = Object.assign({
  words: {},        // key -> {st:'known'|'wait'|'learn', box, due, rc}
  checked: 0,       // how far the word check has got in CHECK_ORDER
  learned: [],      // keys of daily words, in order
  dayWord: {},      // date -> key
  done: {},         // date -> {stars}
  tricky: {},       // id -> {t:'spell'|'num'|'grammar'|'word', a, cz, say, n, ok}
  readLvl: 1, readStreak: 0, readSeen: [], fitSeen: [],
  log: {},          // date -> {miss:[keys], spell:[words], num:[answers]}
  rate: 0.85, sound: true, grammarSeen: {},
  sorted: {},       // sorting group id -> date it was sorted
  progress: {},     // date -> ids of the steps finished in a day she has not completed yet
  sameSeen: [], smallSeen: []
}, JSON.parse(localStorage.getItem(KEY) || "{}"));
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }
function logFor(date) { return S.log[date] || (S.log[date] = { miss: [], spell: [], num: [] }); }

/* ---------- words ---------- */
const WORDS = {};          // key -> {key, en, cz, lvl, topic, senses?}
const BY_EN = {};          // lower-case English -> key
VOCAB.forEach(v => { WORDS[v.id] = { key: v.id, en: v.en, cz: v.cz, lvl: v.lvl, topic: v.topic, forms: v.forms }; const k = v.en.toLowerCase(); if (!BY_EN[k]) BY_EN[k] = v.id; });
const DAY_KEYS = DAYWORDS.map(d => {
  const k = BY_EN[d.en.toLowerCase()] || ("x-" + slug(d.en));
  const base = WORDS[k] || { key: k, lvl: "B1", topic: "Extra" };
  WORDS[k] = Object.assign({}, base, { key: k, en: d.en, cz: d.cz, senses: d.senses });
  return k;
});
const SKIP_TOPICS = /everyday phrases|Giving opinions|Word building/i;
// every single English form -> key ("afraid / scared" gives afraid and scared), to find the maturita words in her lists
const ALT = {};
Object.values(WORDS).forEach(w => w.en.toLowerCase().split(/\s*\/\s*|,\s*/).forEach(p => { p = p.replace(/\(.*?\)/g, "").replace(/^to /, "").trim(); if (p && !ALT[p]) ALT[p] = w.key; }));
function findKey(en) { const e = en.toLowerCase(), b = e.replace(/\(.*?\)/g, "").replace(/^to /, "").trim(); return BY_EN[e] || ALT[b] || ALT[e] || null; }

/* ---------- sorting groups: big chunks of words she can tick off at once ---------- */
// first the words from the real maturita tests, then the rest of the A2 and B1 lists, topic by topic
const SORT_GROUPS = (() => {
  const used = new Set(), out = [];
  const add = (id, name, lvl, keys) => {
    keys = keys.filter(k => k && !used.has(k)); keys.forEach(k => used.add(k));
    const parts = Math.ceil(keys.length / 30);
    for (let p = 0; p < parts; p++) {
      const chunk = keys.slice(Math.round(p * keys.length / parts), Math.round((p + 1) * keys.length / parts));
      out.push({ id: id + (parts > 1 ? "-" + (p + 1) : ""), name: name + (parts > 1 ? " (" + (p + 1) + "/" + parts + ")" : ""), lvl, keys: chunk, exam: id.startsWith("t-") });
    }
  };
  const make = (en, cz, lvl, topic, ex) => {
    let k = findKey(en);
    if (!k) { k = "t-" + slug(en); WORDS[k] = WORDS[k] || { key: k, en, cz, lvl, topic }; }
    if (ex && !WORDS[k].senses) WORDS[k].ex = ex;
    return k;
  };
  TEST_GROUPS.forEach(g => {
    const keys = g.trap ? TRAPS.map(t => make(t[0], t[1], "B1", g.name, t[2]))
      : g.words.split("|").map(x => { const [en, cz] = x.split("="); return make(en, cz, g.lvl, g.name); });
    add(g.id, "⭐ " + g.name, g.lvl, keys);
  });
  add("days", "Slova s větami", "A2", DAY_KEYS.slice());
  ["A2", "B1"].forEach(l => {
    const topics = [];
    VOCAB.forEach(v => { if (v.lvl === l && !SKIP_TOPICS.test(v.topic) && !/…|\.\.\./.test(v.en) && !topics.includes(v.topic)) topics.push(v.topic); });
    topics.forEach(t => add(l + "-" + slug(t), t, l, VOCAB.filter(v => v.lvl === l && v.topic === t && !/…|\.\.\./.test(v.en)).map(v => v.id)));
  });
  return out;
})();
const SORT_KEYS = SORT_GROUPS.flatMap(g => g.keys);
// the order new words of the day come in: trap words and A2 test words in turn, then B1 test words, then the rest
const PRIORITY = (() => {
  const g = id => (SORT_GROUPS.filter(x => x.id === id || x.id.startsWith(id + "-")).flatMap(x => x.keys));
  const traps = g("t-traps"), a2 = ["t-time", "t-verbs", "t-people", "t-free", "t-describe"].flatMap(g), mix = [];
  for (let i = 0; i < Math.max(traps.length, a2.length); i++) { if (a2[i]) mix.push(a2[i]); if (traps[i]) mix.push(traps[i]); }
  return [...new Set(mix.concat(SORT_KEYS))];
})();
function sortedCount() { return SORT_GROUPS.filter(g => S.sorted[g.id]).length; }
function nextSortGroup() { return SORT_GROUPS.find(g => !S.sorted[g.id]) || null; }
// every word-form we know, for "is this a different real word?" in spelling checks
const REAL = new Set(["want", "won't", "wont", "than", "then", "were", "where", "we're", "there", "their", "they're", "quite", "quiet", "of", "off", "to", "too", "two", "its", "it's", "your", "you're", "form", "from", "live", "life", "leave", "sea", "see", "buy", "by", "here", "hear", "wear", "write", "right", "know", "now", "no", "new", "knew", "whole", "hole", "weather", "whether", "accept", "except", "lose", "loose", "dessert", "desert", "dairy", "diary", "advice", "advise", "lend", "land", "sit", "set", "sat", "bad", "bed", "man", "men", "an", "and", "in", "on", "at", "is", "as", "his", "has", "he's", "this", "these", "thing", "think", "three", "tree", "free", "through", "though", "thought", "taught", "walk", "work", "word", "world", "will", "well", "wall", "fill", "feel", "fell", "fall", "full", "fool", "food", "good", "god", "boat", "boot", "coat", "cot", "cat", "cut", "hat", "hot", "hut", "pen", "pan", "pin", "ten", "tin", "ton", "sun", "son", "won", "one", "for", "four", "fore", "meet", "meat", "week", "weak", "pair", "pear", "piece", "peace", "plane", "plain", "road", "rode", "sail", "sale", "tail", "tale", "wait", "weight", "way", "weigh", "which", "witch", "would", "wood", "flower", "flour", "hour", "our", "aunt", "ant", "berry", "bury", "cheap", "chip", "ship", "sheep", "shop", "chop", "leg", "lag", "bag", "big", "beg", "bug", "dog", "dig", "pig", "peg", "spring", "string"]);
Object.values(WORDS).forEach(w => w.en.toLowerCase().split(/[\s\/]+/).forEach(x => { if (/^[a-z']+$/.test(x)) REAL.add(x); }));

function wstate(k) { return S.words[k] || (S.words[k] = { st: "new", box: 0, due: 0 }); }
function knownCount() { return Object.values(S.words).filter(w => w.st === "known" || (w.st === "learn" && w.box >= 4)).length; }
function learningKeys() { return Object.keys(S.words).filter(k => S.words[k].st === "learn"); }
// "Učím se": the words she is practising now (not the half-known ones). Never more than LEARN_MAX at a time.
const LEARN_MAX = 10;
function practiceKeys() { return Object.keys(S.words).filter(k => S.words[k].st === "learn" && !S.words[k].half && WORDS[k]); }

// Leitner: box -> days until next time
const BOX_DAYS = [0, 1, 2, 4, 7, 14, 30];
// right in the review: one step up, at most once a day. Right on 3 different days = she knows it: it moves to "Umím"
// and makes room in "Učím se" for the next word. Returns true when the word has just moved to "Umím".
function rightAnswer(k) {
  const w = wstate(k); if (w.st !== "learn") return false;
  const today = realDay();
  if (w.lastOk === today) return false;
  w.lastOk = today; w.box = Math.min(6, (w.box || 1) + 1); w.due = today + BOX_DAYS[w.box];
  if (w.box >= 4) { w.st = "known"; delete w.half; save(); return true; }
  save(); return false;
}
function wrongAnswer(k, date) { const w = wstate(k); if (w.st === "known") { w.st = "wait"; } else if (w.st === "learn") { w.box = 1; w.due = realDay() + 1; } const L = logFor(date); if (!L.miss.includes(k)) L.miss.push(k); save(); }

/* daily word for a lesson date */
function dayWordFor(date) {
  if (S.dayWord[date]) return S.dayWord[date];
  if (practiceKeys().length >= LEARN_MAX) return null;   // "Učím se" is full: no new word until one is learned
  const taken = new Set(Object.values(S.dayWord));
  // words she marked "I don't know" when sorting, the most useful first; if she has sorted nothing yet, a word from the test lists
  let k = PRIORITY.find(x => !taken.has(x) && wstate(x).st === "wait" && (WORDS[x].senses || WORDS[x].ex))
       || PRIORITY.find(x => !taken.has(x) && wstate(x).st === "wait")
       || PRIORITY.find(x => !taken.has(x) && wstate(x).st === "new" && (WORDS[x].senses || WORDS[x].ex));
  if (!k) return null;
  S.dayWord[date] = k; save();
  return k;
}
// she only recognised it among the options: it joins her review words (not a "new word of the day")
function repeatWord(k) { const w = wstate(k); if (w.st !== "learn") { w.st = "learn"; w.box = 1; w.half = true; w.due = realDay() + 1; save(); } }
function startLearning(k) { const w = wstate(k); if (w.st !== "learn") { w.st = "learn"; w.box = 1; w.due = realDay() + 1; if (!S.learned.includes(k)) S.learned.push(k); save(); } }

/* distractors from the same topic */
function others(k, n, field) {
  const w = WORDS[k];
  const same = Object.values(WORDS).filter(x => x.key !== k && x.topic === w.topic && x[field] !== w[field]);
  const pool = same.length >= n ? same : same.concat(Object.values(WORDS).filter(x => x.key !== k && x.lvl === w.lvl));
  const out = [], used = new Set([w[field].toLowerCase()]);
  for (const x of shuffle(pool)) { const v = x[field].toLowerCase(); if (!used.has(v)) { used.add(v); out.push(x); } if (out.length >= n) break; }
  return out;
}

/* ---------- tricky ones (mistakes that come back) ---------- */
function addTricky(id, data, date) {
  const t = S.tricky[id] || (S.tricky[id] = Object.assign({ n: 0, ok: 0 }, data));
  t.n++; t.ok = 0;
  if (date) { const L = logFor(date); if (data.t === "spell" && !L.spell.includes(data.a)) L.spell.push(data.a); if (data.t === "num" && !L.num.includes(data.a)) L.num.push(data.a); }
  save();
}
function trickyRight(id) { const t = S.tricky[id]; if (!t) return false; t.ok++; if (t.ok >= 2) { delete S.tricky[id]; save(); return true; } save(); return false; }
function trickyOf(type) { return Object.entries(S.tricky).filter(([, t]) => t.t === type).map(([id, t]) => Object.assign({ id }, t)); }

/* ---------- speech ---------- */
const canSpeak = "speechSynthesis" in window;
let voiceEN = null, voiceCZ = null;
function pickVoices() { try { const v = speechSynthesis.getVoices(); voiceEN = v.find(x => x.lang === "en-GB" && /female|Libby|Sonia|Hazel|Serena|Kate/i.test(x.name)) || v.find(x => x.lang === "en-GB") || v.find(x => /^en/.test(x.lang)) || null; voiceCZ = v.find(x => /^cs/.test(x.lang)) || null; } catch (e) { } }
if (canSpeak) { pickVoices(); speechSynthesis.onvoiceschanged = pickVoices; }
function say(text, rate, lang) {
  if (!canSpeak) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    if (lang === "cs") { u.lang = "cs-CZ"; if (voiceCZ) u.voice = voiceCZ; } else { u.lang = "en-GB"; if (voiceEN) u.voice = voiceEN; }
    u.rate = rate || S.rate; speechSynthesis.speak(u);
  } catch (e) { }
}
function spellOut(w, slow) {
  const L = w.toUpperCase().replace(/[^A-Z]/g, "").split(""), parts = [];
  for (let i = 0; i < L.length; i++) { if (L[i + 1] === L[i]) { parts.push("double " + L[i]); i++; } else parts.push(L[i]); }
  return parts.join(slow ? ". ... " : ", ") + ".";
}
const SPK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
function speakBtn(text, cls, rate) { const b = el("button", "spk " + (cls || ""), SPK); b.type = "button"; b.setAttribute("aria-label", "Poslechnout"); b.onclick = e => { e.stopPropagation(); say(text, rate); }; return b; }

/* ---------- sounds ---------- */
let actx = null;
function tone(freqs, dur, type) {
  if (!S.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    let t = actx.currentTime;
    freqs.forEach(f => { const o = actx.createOscillator(), g = actx.createGain(); o.type = type || "sine"; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur + 0.05); t += dur * 0.7; });
  } catch (e) { }
}
const ding = () => tone([660, 880], 0.18);
const bloop = () => tone([330, 262], 0.2, "triangle");
const pop = () => tone([520], 0.08, "square");
const fanfare = () => tone([523, 659, 784, 1047], 0.2);

/* ---------- praise ---------- */
const PRAISE = ["Great job!", "Well done!", "Yes! 🌟", "Perfect!", "You've got it!", "Super!", "Brilliant!", "Exactly right!", "Nice one!", "You're amazing!"];
const SOFT = ["Almost! Here it is:", "No problem, look:", "Good try! The answer is:", "That's how we learn. It's:", "Nearly! Remember:"];
const HELLO = ["Welcome back, Zuzana! 🌿", "Hi Zuzana! So happy you're here! ☀️", "Zuzana is back! Let's grow your forest 🌳", "Hello, Zuzana! You're doing so well 💚", "Great to see you, Zuzana! 🌲"];
const DONE_MSG = ["You did it, Zuzana! 🎉", "Fantastic work today! 🌟", "Another day, another step! 💚", "So proud of you! 🌳", "Your English is growing! 🌱"];

/* ---------- lenient spelling ---------- */
// edit distance where swapping two neighbouring letters (freind / friend) counts as one slip
function lev(a, b) {
  const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[m][n];
}
const norm = s => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9' ]/g, "").replace(/\s+/g, " ").trim();
// returns "ok", "almost" (small slip, still clearly the word) or "wrong" (a different word, e.g. want / won't)
function checkSpelling(typed, answer) {
  const t = norm(typed), a = norm(answer);
  if (!t) return "wrong";
  if (t === a) return "ok";
  const tt = t.split(" "), aa = a.split(" ");
  if (tt.length === aa.length ? tt.some((x, i) => x !== aa[i] && REAL.has(x)) : REAL.has(t)) return "wrong";
  const allow = a.length >= 8 ? 2 : a.length >= 4 ? 1 : 0;
  return lev(t, a) <= allow ? "almost" : "wrong";
}

/* ---------- numbers in words (for the voice) ---------- */
const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
function words(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? "-" + ONES[n % 10] : "");
  if (n < 1000) return ONES[Math.floor(n / 100)] + " hundred" + (n % 100 ? " and " + words(n % 100) : "");
  if (n < 1e6) return words(Math.floor(n / 1000)) + " thousand" + (n % 1000 ? (n % 1000 < 100 ? " and " : " ") + words(n % 1000) : "");
  return String(n);
}
const ORD_SMALL = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth", "sixteenth", "seventeenth", "eighteenth", "nineteenth"];
function ordWord(n) { if (n < 20) return ORD_SMALL[n]; const t = TENS[Math.floor(n / 10)], o = n % 10; return o ? t + "-" + ORD_SMALL[o] : t.replace(/y$/, "ieth"); }
const ordSuf = n => (n % 100 >= 11 && n % 100 <= 13) ? "th" : ({ 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th");
function yearWords(y) { if (y >= 2000 && y < 2010) return "two thousand" + (y % 10 ? " and " + ONES[y % 10] : ""); return words(Math.floor(y / 100)) + " " + (y % 100 === 0 ? "hundred" : (y % 100 < 10 ? "oh " + ONES[y % 100] : words(y % 100))); }
