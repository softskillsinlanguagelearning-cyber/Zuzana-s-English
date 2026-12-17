// Zuzana's English: screens and the daily lesson.
const main = $("#main");

function nextLessonDate() {
  const t = todayStr();
  if (t < START) return START;
  if (t > END) return END;
  return t;
}
function stepsFor(date) {
  const d = dayNum(date);
  const ears = ["numbers", "spell", "numbers", "snowman"][((d % 4) + 4) % 4];
  const last = ["read", "same", "small", "listen", "fits", "same", "small", "memory"][((d % 8) + 8) % 8];
  const steps = [];
  // one chunk of words to sort each day, until every chunk is sorted
  if (nextSortGroup() || S.sortDay === date) steps.push({ id: "sort", icon: "🧺", run: (h, o, c) => { S.sortDay = date; save(); gSort(h, o, c); } });
  return steps.concat([
    { id: "review", icon: "🔁", run: gReview },
    { id: "new", icon: "🌱", run: gNewWord },
    { id: "rule", icon: "📘", run: gRule },
    { id: "grammar", icon: d % 2 ? "✏️" : "🎯", run: d % 2 ? gGap : gShoot },
    { id: ears, icon: { numbers: "🔢", spell: "🔤", snowman: "⛄" }[ears], run: { numbers: gNumbers, spell: gSpell, snowman: gSnowman }[ears] },
    { id: "link", icon: "🔗", run: gLink },
    { id: last, icon: { read: "📖", listen: "🎧", same: "👯", small: "👂", memory: "🃏", fits: "🧩" }[last], run: { read: (h, o, c) => gRead(h, o, c), listen: (h, o, c) => gRead(h, Object.assign({ listen: true }, o), c), same: gSame, small: gSmall, memory: gMemory, fits: gFits }[last] }
  ]);
}

/* ---------- home ---------- */
function forestHTML(n) {
  const trees = Math.min(60, Math.floor(n / 5));
  const sprouts = S.learned.filter(k => S.words[k] && S.words[k].st === "learn" && S.words[k].box < 4).length;
  let s = "";
  for (let i = 0; i < trees; i++) s += i % 3 === 1 ? "🌲" : "🌳";
  for (let i = 0; i < Math.min(sprouts, 30); i++) s += "🌱";
  return s || "🌱";
}
function renderHome() {
  const date = nextLessonDate(), done = S.done[date];
  const known = knownCount();
  main.innerHTML = "";
  const hero = el("section", "hero");
  hero.innerHTML = '<img src="zuzana.webp" alt="Zuzana v lese" class="hero-img"><div class="hero-text"><p class="hello">' + esc(pick(HELLO)) + '</p><h1>Zuzana\'s English</h1><p class="sub">Every day a little. 10 minutes. You can do it! 💚</p></div>';
  main.append(hero);

  const today = el("section", "today-card");
  const isToday = date === todayStr();
  today.innerHTML = '<p class="label">' + (isToday ? "Dnešní lekce" : todayStr() < START ? "První lekce" : "Lekce") + '</p><h2>' + esc(dateEN(date)) + '</h2><p class="cz-date">' + esc(dateCZ(date)) + "</p>" +
    '<p class="topic">📘 ' + esc(GRAMMAR[weekOf(date)].title) + "</p>";
  const go = el("button", "btn primary huge", done ? "✓ Hotovo! Zopakovat?" : S.progress[date] ? "Pokračovat ▶" : "Začít ▶");
  go.onclick = () => location.hash = "#/lesson/" + date;
  today.append(go);
  if (done) {
    const nxt = addDays(date, 1);
    if (nxt <= END) { const b = el("button", "btn ghost", "Chci dál: " + dateEN(nxt) + " →"); b.onclick = () => location.hash = "#/lesson/" + nxt; today.append(b); }
  }
  main.append(today);

  const stats = el("section", "stats");
  const daysDone = Object.keys(S.done).length;
  stats.innerHTML =
    '<div class="stat"><b>' + known + '</b><span>slov už umíš</span></div>' +
    '<div class="stat"><b>' + S.learned.length + '</b><span>nových slov</span></div>' +
    '<div class="stat"><b>' + daysDone + '</b><span>hotových dní</span></div>';
  main.append(stats);
  const nx = nextSortGroup();
  if (nx) {
    const sc = el("section", "sort-card");
    sc.innerHTML = "<div><b>🧺 Roztřídit slova</b><small>Hotovo " + sortedCount() + " z " + SORT_GROUPS.length + " skupin. Odškrtni slova, která už umíš.</small></div>";
    const b = el("button", "btn", "Třídit →"); b.onclick = () => location.hash = "#/sort"; sc.append(b);
    main.append(sc);
  }
  const forest = el("section", "forest");
  forest.innerHTML = '<h3>Tvůj les</h3><p class="trees">' + forestHTML(known) + '</p><p class="small">Každých 5 slov, která umíš = jeden strom 🌳. Nová slova jsou 🌱 a rostou.</p>';
  main.append(forest);
}

/* ---------- lesson ---------- */
function renderLesson(date) {
  if (!date || date < START || date > END) { location.hash = "#/"; return; }
  const steps = stepsFor(date);
  const results = [];
  // a day she stopped halfway goes on from the first step she hasn't finished
  const prog = (!S.done[date] && S.progress[date]) || [];
  let idx = 0;
  if (prog.length) { idx = steps.findIndex(s => !prog.includes(s.id)); if (idx < 0) idx = steps.length; }
  main.innerHTML = "";
  const top = el("div", "lesson-top");
  top.innerHTML = '<button class="btn ghost back">← Domů</button><div><h2>' + esc(dateEN(date)) + '</h2><p class="cz-date">' + esc(dateCZ(date)) + "</p></div>";
  $(".back", top).onclick = () => location.hash = "#/";
  const bar = el("div", "steps"); top.append(bar);
  main.append(top);
  const host = el("div", "lesson-host"); main.append(host);
  function drawBar() { bar.innerHTML = steps.map((s, i) => '<span class="' + (i < idx ? "done" : i === idx ? "now" : "") + '">' + s.icon + "</span>").join("") + '<span class="' + (idx >= steps.length ? "now" : "") + '">🏁</span>'; }
  function hello() {
    drawBar();
    host.innerHTML = "";
    const box = el("section", "stage hello-box");
    if (idx > 0) {
      box.innerHTML = '<img src="zuzana.webp" alt="" class="hello-img"><h2>Vítej zpátky, Zuzano! 🌿</h2><p class="big-sub">Pokračujeme tam, kde jsi skončila. Hotovo máš už ' + idx + " z " + steps.length + " kroků 💚</p>";
      const go = el("button", "btn primary huge", "Pokračovat ▶"); go.onclick = () => { go.disabled = true; run(); };
      const again = el("button", "btn ghost", "Začít den od začátku"); again.onclick = () => { delete S.progress[date]; save(); idx = 0; hello(); };
      box.append(go, again); host.append(box); go.focus();
      return;
    }
    box.innerHTML = '<img src="zuzana.webp" alt="" class="hello-img"><h2>' + esc(pick(HELLO)) + '</h2><p class="big-sub">Dnes nás čeká:</p><ul class="plan">' +
      (steps[0].id === "sort" ? "<li>🧺 roztřídit pár slov, která už umíš</li>" : "") + "<li>🔁 opakování tvých slov</li>" + (S.dayWord[date] || practiceKeys().length < LEARN_MAX ? "<li>🌱 jedno nové slovo</li>" : "<li>🌱 žádné nové slovo – Učím se je plná, procvičujeme</li>") + "<li>📘 " + esc(GRAMMAR[weekOf(date)].cz) + "</li><li>🔗 tři věty na spojování</li><li>🎮 dvě hry</li></ul>";
    const b = el("button", "btn primary huge", "Jdeme na to! ▶"); b.onclick = () => { b.disabled = true; run(); };
    box.append(b); host.append(box); b.focus();
  }
  function run() {
    drawBar();
    window.scrollTo(0, 0);
    if (idx >= steps.length) return finish();
    const st = steps[idx];
    try {
      st.run(host, { date }, res => { results.push(res || {}); stepDone(st); idx++; run(); });
    } catch (e) { console.error(e); stepDone(st); idx++; run(); }
  }
  function stepDone(st) {
    if (S.done[date]) return;   // replaying a finished day: nothing to remember
    const p = S.progress[date] || (S.progress[date] = []);
    if (!p.includes(st.id)) p.push(st.id);
    save();
  }
  function finish() {
    drawBar();
    S.done[date] = { at: todayStr() }; delete S.progress[date]; save();
    const L = logFor(date), nb = [];
    const dw = S.dayWord[date]; if (dw) nb.push([WORDS[dw].en, WORDS[dw].cz, "🌱"]);
    L.miss.forEach(k => { if (k !== dw && WORDS[k]) nb.push([WORDS[k].en, WORDS[k].cz, "🔁"]); });
    L.spell.forEach(w => { if (!nb.some(x => x[0].toLowerCase() === w.toLowerCase())) nb.push([w, (WORDS[BY_EN[w.toLowerCase()]] || {}).cz || "", "✏️"]); });
    L.num.forEach(a => nb.push([a, "", "🔢"]));

    const lvlUp = results.some(r => r.levelUp);
    host.innerHTML = "";
    const box = el("section", "stage finish");
    box.innerHTML = '<div class="confetti">🌿🌟🌳💚🌟🌿</div><h2>' + esc(pick(DONE_MSG)) + '</h2><p class="big-sub">' + esc(dateEN(date)) + " is done. See you tomorrow!</p>" +
      (lvlUp ? '<p class="levelup">📖 Level up! Your reading is now level ' + S.readLvl + "! 🚀</p>" : "") +
      '<p class="forest-mini">' + forestHTML(knownCount()) + "</p>";
    if (nb.length) {
      const n = el("div", "notebook");
      n.innerHTML = '<h3>📓 Opiš si do sešitu</h3><p class="small">Napiš si tato slova rukou do sešitu. Psaní ti pomůže si je zapamatovat!</p>' +
        "<ol>" + nb.slice(0, 10).map(x => "<li><span class='nb-ic'>" + x[2] + "</span><b>" + esc(x[0]) + "</b>" + (x[1] ? "<span> – " + esc(x[1]) + "</span>" : "") + "</li>").join("") + "</ol>";
      box.append(n);
    } else box.append(el("p", "notebook-none", "📓 Dnes žádná chyba! Do sešitu si napiš aspoň nové slovo dne. ✨"));
    const home = el("button", "btn primary huge", "Domů 🏡"); home.onclick = () => location.hash = "#/";
    box.append(home);
    host.append(box);
    fanfare();
  }
  hello();
}

/* ---------- sorting words (in the lesson with the teacher, or alone) ---------- */
function renderSort(id) {
  main.innerHTML = "";
  const g = id && SORT_GROUPS.find(x => x.id === id);
  if (g) {
    const back = el("button", "btn ghost back", "← Všechny skupiny"); back.onclick = () => location.hash = "#/sort"; main.append(back);
    const h = el("div", "lesson-host"); main.append(h);
    sortBoard(h, g, r => {
      const box = stage(h, "🧺 Hotovo!", "");
      box.append(el("p", "big-sub", "Tahle slova už umíš: <b>" + r.known + " z " + r.total + "</b> 🌳"));
      const nx = nextSortGroup();
      if (nx) { const b = el("button", "btn primary huge", "Další skupina →"); b.onclick = () => location.hash = "#/sort/" + nx.id; box.append(b); }
      const all = el("button", "btn", "Všechny skupiny"); all.onclick = () => location.hash = "#/sort"; box.append(all);
      if (r.known) fanfare();
    });
    return;
  }
  const box = el("section", "page");
  const done = sortedCount(), known = Object.values(S.words).filter(w => w.st === "known").length;
  box.innerHTML = "<h2>🧺 Roztřídit slova</h2><p class='help'>Nejrychlejší způsob, jak najít slova, která už umíš. Ve skupině klepneš jen na ta, která <b>neznáš</b>. Ostatní se odškrtnou a už je nebudeme učit. Ideální na hodinu s paní učitelkou, ale jde to i samotné.</p>" +
    '<div class="stats"><div class="stat"><b>' + done + " / " + SORT_GROUPS.length + '</b><span>skupin hotovo</span></div><div class="stat"><b>' + known + '</b><span>slov umíš</span></div><div class="stat"><b>' + Object.values(S.words).filter(w => w.st === "wait").length + '</b><span>slov na učení</span></div></div>';
  const nx = nextSortGroup();
  if (nx) { const b = el("button", "btn primary huge", "▶ Pokračovat: " + esc(nx.name)); b.onclick = () => location.hash = "#/sort/" + nx.id; box.append(b); }
  let lastHead = "";
  const list = el("div", "sort-list");
  SORT_GROUPS.forEach(x => {
    const head = x.exam ? "⭐ Slova z maturitních testů" : x.id === "days" || x.id.startsWith("days-") ? "Slova s větami" : "Další slova " + x.lvl;
    if (head !== lastHead) { list.append(el("h3", "", head)); lastHead = head; }
    const kn = x.keys.filter(k => S.words[k] && S.words[k].st === "known").length;
    const b = el("button", "sort-row" + (S.sorted[x.id] ? " done" : ""), "<span>" + esc(x.name.replace(/^⭐ /, "")) + "</span><small>" + (S.sorted[x.id] ? "✓ umíš " + kn + " z " + x.keys.length : x.keys.length + " slov") + "</small>");
    b.onclick = () => location.hash = "#/sort/" + x.id;
    list.append(b);
  });
  box.append(list); main.append(box);
}

/* ---------- calendar ---------- */
function renderCalendar() {
  main.innerHTML = "";
  const box = el("section", "page");
  box.innerHTML = "<h2>📅 Všechny lekce</h2><p class='help'>Každý den jedna lekce. Můžeš jít dopředu i dohnat den, který jsi vynechala.</p>";
  const t = todayStr();
  const dates = lessonDates();
  for (let w = 0; w * 7 < dates.length; w++) {
    const wk = el("div", "week");
    wk.append(el("h3", "", "Týden " + (w + 1) + ' <small>' + esc(GRAMMAR[Math.min(w, GRAMMAR.length - 1)].title) + "</small>"));
    const row = el("div", "days");
    dates.slice(w * 7, w * 7 + 7).forEach(d => {
      const pd = parseD(d);
      const b = el("button", "day" + (S.done[d] ? " done" : "") + (d === t ? " today" : ""), "<small>" + DAYS_EN[pd.getDay()].slice(0, 3) + "</small><b>" + pd.getDate() + "</b><small>" + MONTHS_EN[pd.getMonth()].slice(0, 3) + "</small>" + (S.done[d] ? "<i>✓</i>" : S.progress[d] ? "<i class='half'>½</i>" : ""));
      b.onclick = () => location.hash = "#/lesson/" + d;
      row.append(b);
    });
    wk.append(row); box.append(wk);
  }
  main.append(box);
  const tEl = $(".day.today", box); if (tEl) tEl.scrollIntoView({ block: "center" });
}

/* ---------- flashcards ---------- */
function renderCards() {
  main.innerHTML = "";
  const box = el("section", "page");
  box.innerHTML = "<h2>🃏 Kartičky</h2>";
  const dirs = el("div", "seg");
  let dir = sessionStorage.getItem("cardDir") || "en";
  [["en", "Anglicky → česky"], ["cz", "Česky → anglicky"]].forEach(([v, lab]) => { const b = el("button", "segb" + (dir === v ? " on" : ""), lab); b.onclick = () => { sessionStorage.setItem("cardDir", v); renderCards(); }; dirs.append(b); });
  box.append(dirs);
  const src = el("div", "seg");
  let which = sessionStorage.getItem("cardSrc") || "learn";
  [["learn", "Moje nová slova"], ["tricky", "Záludná"], ["known", "Slova, která umím"]].forEach(([v, lab]) => { const b = el("button", "segb" + (which === v ? " on" : ""), lab); b.onclick = () => { sessionStorage.setItem("cardSrc", v); renderCards(); }; src.append(b); });
  box.append(src);
  let keys = which === "learn" ? S.learned.slice().reverse().concat(Object.keys(S.words).filter(k => S.words[k].st === "learn" && S.words[k].half)) : which === "known" ? Object.keys(S.words).filter(k => S.words[k].st === "known") : Object.keys(S.words).filter(k => S.words[k].st === "wait" && S.log && Object.values(S.log).some(L => L.miss.includes(k)));
  if (which === "tricky") { const sp = trickyOf("spell").map(t => BY_EN[t.a.toLowerCase()]).filter(Boolean); keys = [...new Set(keys.concat(sp))]; }
  keys = keys.filter(k => WORDS[k]);
  main.append(box);
  if (!keys.length) { box.append(el("p", "empty", "Zatím tu nic není. Po první lekci se tu objeví tvoje slova 🌱")); return; }
  let deck = shuffle(keys), knownN = 0;
  const area = el("div", "card-area"); box.append(area);
  function show() {
    area.innerHTML = "";
    if (!deck.length) { area.append(el("p", "big-sub", "🎉 Všechny kartičky hotové! (" + knownN + ")")); const b = el("button", "btn primary", "Znovu"); b.onclick = renderCards; area.append(b); fanfare(); return; }
    const k = deck[0], w = WORDS[k];
    area.append(el("p", "count", "Zbývá: " + deck.length));
    const card = el("button", "flash");
    const front = dir === "cz" ? w.cz : w.en, back = dir === "cz" ? w.en : w.cz;
    card.innerHTML = '<span class="f-front">' + esc(front) + '</span><span class="f-back">' + esc(back) + "</span>";
    if (dir === "en") setTimeout(() => say(w.en), 200);
    card.onclick = () => { card.classList.toggle("flipped"); if (card.classList.contains("flipped") && dir === "cz") say(w.en); };
    area.append(card);
    area.append(speakBtn(w.en, "lg"));
    const row = el("div", "opts two");
    const yes = el("button", "opt right-ish", "✓ Umím"), no = el("button", "opt", "↻ Ještě ne");
    yes.onclick = () => { deck.shift(); knownN++; ding(); show(); };
    no.onclick = () => { deck.push(deck.shift()); show(); };
    row.append(yes, no); area.append(row);
    if (w.senses) { const det = el("details", "card-more"); det.innerHTML = "<summary>Věty</summary>"; det.append(wordCard(k)); area.append(det); }
  }
  show();
}

/* ---------- games to play freely ---------- */
const FREE = [
  ["🎯", "Sestřel špatné", "Gramatika · část 9", (h, c) => gShoot(h, { date: nextLessonDate(), n: 10 }, c)],
  ["✏️", "Doplň jedno slovo", "Gramatika · část 10", (h, c) => gGap(h, { date: nextLessonDate(), n: 10 }, c)],
  ["🔢", "Chytej čísla", "Poslech · část 3", (h, c) => gNumbers(h, { date: END, n: 15 }, c)],
  ["🔤", "Chytej písmenka", "Poslech · část 3", (h, c) => gSpell(h, { date: todayStr(), n: 10 }, c)],
  ["⛄", "Zachraň sněhuláka", "Psaní slov", (h, c) => gSnowman(h, { date: todayStr(), n: 5 }, c)],
  ["🔊", "Poslouchej a vyber", "Poslech · části 1 a 4", (h, c) => gPick(h, { date: todayStr(), n: 12 }, c)],
  ["🎧", "Pravda, nebo ne?", "Poslech · část 2", (h, c) => gRead(h, { date: todayStr(), listen: true }, c)],
  ["📖", "Přečti a odpověz", "Čtení · části 5, 6, 7", (h, c) => gRead(h, { date: todayStr() }, c)],
  ["🧩", "Co se hodí?", "Čtení · část 8", (h, c) => gFits(h, { date: todayStr() }, c)],
  ["🃏", "Pexeso", "Slova oběma směry", (h, c) => gMemory(h, { date: todayStr(), n: 6 }, c)],
  ["👯", "Stejný význam?", "Čtení a poslech · části 2, 5–7", (h, c) => gSame(h, { date: nextLessonDate(), n: 10 }, c)],
  ["👂", "Malá slovíčka", "Poslech · rychlá řeč", (h, c) => gSmall(h, { date: nextLessonDate(), n: 10 }, c)],
  ["🔗", "Spoj slova", "Poslech · rychlá řeč + gramatika", (h, c) => gLink(h, { date: nextLessonDate(), n: 6, free: true }, c)]
];
// a free game: when a round ends she can play the same game again straight away, as long as she likes
function playFree(i) {
  const [ic, name, , fn] = FREE[i];
  main.innerHTML = "";
  const back = el("button", "btn ghost back", "← Hry"); back.onclick = renderGames; main.append(back);
  const h = el("div", "lesson-host"); main.append(h);
  window.scrollTo(0, 0);
  fn(h, r => {
    h.innerHTML = "";
    const s = el("section", "stage finish");
    s.innerHTML = "<h2>" + esc(pick(DONE_MSG)) + "</h2>" +
      (r && r.total ? "<p class='big-sub'>" + r.right + " / " + r.total + "</p>" : r && r.skip ? "<p class='big-sub'>Na tuhle hru zatím nemáš dost slov. Udělej první lekci 🌱</p>" : "");
    const row = el("div", "play-row");
    if (!(r && r.skip)) { const again = el("button", "btn primary huge", ic + " Ještě jednou!"); again.onclick = () => playFree(i); row.append(again); }
    const other = el("button", "btn", "🎮 Jiná hra"); other.onclick = renderGames; row.append(other);
    s.append(row); h.append(s);
  });
}
function renderGames() {
  main.innerHTML = "";
  const box = el("section", "page");
  box.innerHTML = "<h2>🎮 Hry</h2><p class='help'>Tady si můžeš zahrát kteroukoli hru, kdy chceš. Každá hra trénuje jednu část maturity.</p>";
  const grid = el("div", "game-grid");
  FREE.forEach(([ic, name, part], i) => {
    const b = el("button", "game-tile", "<span class='gi'>" + ic + "</span><b>" + esc(name) + "</b><small>" + esc(part) + "</small>");
    b.onclick = () => playFree(i);
    grid.append(b);
  });
  box.append(grid); main.append(box);
}

/* ---------- my words ---------- */
// she can tap any word and move it to another box if she sorted it wrongly
const BOXES = [["known", "🌳 Umím"], ["learning", "🌱 Učím se"], ["half", "🟨 Trochu znám"], ["dunno", "🟧 Neznám"]];
function boxOf(k) { const st = S.words[k] || {}; return st.st === "known" ? "known" : st.st === "learn" && st.half ? "half" : st.st === "learn" ? "learning" : st.st === "wait" ? "dunno" : "new"; }
function snapshot(k) { return { w: S.words[k] ? JSON.parse(JSON.stringify(S.words[k])) : null, inLearned: S.learned.includes(k) }; }
function note(html) { $$(".undo-bar").forEach(x => x.remove()); const bar = el("div", "undo-bar", "<span>" + html + "</span>"); document.body.append(bar); clearTimeout(undoBar.t); undoBar.t = setTimeout(() => bar.remove(), 5000); }
// after a move: a bar at the bottom says where the word went, with a button to put it back where it came from
function undoBar(k, prev, lab) {
  $$(".undo-bar").forEach(x => x.remove());
  const bar = el("div", "undo-bar", "<span><b>" + esc(WORDS[k].en) + "</b> → " + esc(lab) + "</span>");
  const b = el("button", "btn small-btn", "↩ Vrátit zpět");
  b.onclick = () => {
    if (prev.w) S.words[k] = prev.w; else delete S.words[k];
    const i = S.learned.indexOf(k); if (prev.inLearned && i < 0) S.learned.push(k); if (!prev.inLearned && i >= 0) S.learned.splice(i, 1);
    save(); bar.remove(); pop(); if (location.hash.startsWith("#/words")) renderWords();
  };
  bar.append(b); document.body.append(bar);
  clearTimeout(undoBar.t); undoBar.t = setTimeout(() => bar.remove(), 10000);
}
// returns false if "Učím se" is full
function moveWord(k, to) {
  const st = wstate(k);
  if (to === "learning" && boxOf(k) !== "learning" && practiceKeys().length >= LEARN_MAX) return false;
  if (to === "known") { st.st = "known"; delete st.half; }
  else if (to === "half") { st.st = "learn"; st.half = true; st.box = 1; st.due = realDay() + 1; }
  else if (to === "learning") { st.st = "learn"; delete st.half; st.box = 1; st.due = realDay() + 1; if (!S.learned.includes(k)) S.learned.push(k); }
  else { st.st = "wait"; delete st.half; st.box = 0; st.due = 0; }
  save(); return true;
}function renderWords() {
  const openIds = $$(".wsec[open]").map(d => d.dataset.id), y = window.scrollY, again = !!$(".wsec");
  main.innerHTML = "";
  const box = el("section", "page");
  const learning = practiceKeys().sort((x, y) => S.learned.indexOf(y) - S.learned.indexOf(x));
  const half = Object.keys(S.words).filter(k => WORDS[k] && boxOf(k) === "half");
  const dunno = PRIORITY.filter(k => WORDS[k] && boxOf(k) === "dunno");
  const known = Object.keys(S.words).filter(k => WORDS[k] && boxOf(k) === "known");
  const tricky = Object.entries(S.tricky);
  box.innerHTML = "<h2>📚 Moje slova</h2>" +
    '<div class="stats"><div class="stat"><b>' + knownCount() + '</b><span>umíš</span></div><div class="stat"><b>' + S.learned.length + '</b><span>nových slov</span></div><div class="stat"><b>' + tricky.length + '</b><span>záludných</span></div></div>';
  const sb = el("button", "btn primary", "🧺 Roztřídit slova (" + sortedCount() + " / " + SORT_GROUPS.length + ")"); sb.onclick = () => location.hash = "#/sort"; box.append(sb);
  box.append(el("p", "help", "Slova můžeš kdykoli přesunout: <b>klepni na slovo</b> a vyber krabičku. V krabičce <b>🌱 Učím se</b> je nejvýš " + LEARN_MAX + " slov. Když slovo řekneš správně ve 3 různých dnech, jde samo do 🌳 a přijde další z 🟧."));
  const sec = (id, title, inner) => { const d = el("details", "wsec"); d.dataset.id = id; d.innerHTML = "<summary>" + title + "</summary>"; d.append(inner); box.append(d); return d; };
  const row = (k, extra) => {
    const w = WORDS[k], li = el("li", "movable", "<b>" + esc(w.en) + "</b> <span>" + esc(w.cz) + "</span>" + (extra || ""));
    li.prepend(speakBtn(w.en, "small"));
    li.onclick = e => {
      if (e.target.closest(".mover")) return;
      const open = $(".mover", li); $$(".mover").forEach(m => m.remove()); if (open) return;
      const m = el("div", "mover"), cur = boxOf(k);
      BOXES.forEach(([to, lab]) => {
        const b = el("button", "btn small-btn" + (cur === to ? " on" : ""), lab);
        b.onclick = () => {
          if (cur === to) return;
          const prev = snapshot(k);
          if (!moveWord(k, to)) { bloop(); note("🌱 Učím se je plná (" + LEARN_MAX + " slov). Až se nějaké naučíš, uvolní se místo."); return; }
          pop(); renderWords(); undoBar(k, prev, lab);
        };
        m.append(b);
      });
      li.append(m);
    };
    return li;
  };
  const list = (keys, cls, extra) => { if (!keys.length) return el("p", "", "Zatím žádná."); const ul = el("ul", "wlist" + (cls ? " " + cls : "")); keys.forEach(k => ul.append(row(k, extra && extra(k)))); return ul; };
  const leaves = k => " <i title='jak dobře to umíš'>" + "🍃".repeat(Math.min(5, S.words[k].box || 1)) + "</i>";
  sec("new", "🌱 Učím se (" + learning.length + " / " + LEARN_MAX + ")", list(learning, "", leaves));
  sec("half", "🟨 Trochu znám (" + half.length + ")", list(half, "", leaves));
  sec("dunno", "🟧 Neznám (" + dunno.length + ")", list(dunno, "cols"));
  const ul2 = el("ul", "wlist");
  tricky.forEach(([id, t]) => { const txt = t.t === "grammar" ? t.it[0].replace("___", "<u>" + esc(t.a) + "</u>") : esc(t.a); ul2.append(el("li", "", { spell: "✏️", num: "🔢", grammar: "📘", word: "🔁" }[t.t] + " " + txt)); });
  sec("tricky", "🦊 Záludná (" + tricky.length + ")", ul2.children.length ? ul2 : el("p", "", "Žádná! 🎉"));
  sec("known", "🌳 Umím (" + known.length + ")", list(known, "cols"));
  main.append(box);
  if (again) { $$(".wsec", box).forEach(d => d.open = openIds.includes(d.dataset.id)); window.scrollTo(0, y); }
  else $(".wsec", box).open = true;
}
/* ---------- settings ---------- */
function renderSettings() {
  main.innerHTML = "";
  const box = el("section", "page");
  box.innerHTML = "<h2>⚙️ Nastavení</h2>";
  const rate = el("label", "setting", "Rychlost hlasu <input type='range' min='0.5' max='1.1' step='0.05' value='" + S.rate + "'>");
  $("input", rate).oninput = e => { S.rate = +e.target.value; save(); };
  const test = el("button", "btn", SPK + " Vyzkoušet"); test.onclick = () => say("Hello Zuzana! You are doing a great job.");
  rate.append(test);
  const snd = el("label", "setting", "<input type='checkbox' " + (S.sound ? "checked" : "") + "> Zvuky (cinknutí)");
  $("input", snd).onchange = e => { S.sound = e.target.checked; save(); };
  box.append(rate, snd);
  const bk = el("div", "setting");
  bk.innerHTML = "<p>Záloha pokroku (např. pro přesun na jiný mobil nebo počítač):</p>";
  const exp = el("button", "btn", "💾 Stáhnout zálohu");
  exp.onclick = () => { const a = el("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: "application/json" })); a.download = "zuzana-english-" + todayStr() + ".json"; a.click(); };
  const imp = el("label", "btn", "📂 Nahrát zálohu<input type='file' accept='.json' hidden>");
  $("input", imp).onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { try { const d = JSON.parse(t); if (confirm("Nahradit současný pokrok zálohou?")) { localStorage.setItem(KEY, JSON.stringify(d)); location.reload(); } } catch (x) { alert("Tohle není záloha."); } }); };
  bk.append(exp, imp); box.append(bk);
  // a clean start: everything on this device is forgotten (asks twice, so it can't happen by accident)
  const rs = el("div", "setting");
  rs.innerHTML = "<p>Začít úplně od začátku: smaže všechna slova, dny, les i chyby na tomhle zařízení.</p>";
  const rb = el("button", "btn danger", "🔄 Začít úplně od začátku");
  rb.onclick = () => {
    if (!confirm("Opravdu smazat všechno a začít od začátku? Tohle nejde vrátit.\n\n(Tip: nejdřív si můžeš stáhnout zálohu.)")) return;
    if (!confirm("Určitě? Všechna slova, dny a les zmizí.")) return;
    localStorage.removeItem(KEY); sessionStorage.clear();
    location.hash = "#/"; location.reload();
  };
  rs.append(rb); box.append(rs);
  if (!canSpeak) box.append(el("p", "warn", "Tento prohlížeč neumí číst nahlas. Otevři aplikaci v Chrome, Edge nebo Safari."));
  box.append(el("p", "small", "Skills for Success · made for Zuzana with 💚"));
  main.append(box);
}

/* ---------- router ---------- */
function route() {
  speechSynthesis && canSpeak && speechSynthesis.cancel();
  $$(".undo-bar").forEach(x => x.remove());
  const h = location.hash.replace(/^#\/?/, "");
  $$(".nav a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#/" + h.split("/")[0]));
  const [page, arg] = h.split("/");
  if (page === "lesson") renderLesson(arg);
  else if (page === "calendar") renderCalendar();
  else if (page === "sort") renderSort(arg);
  else if (page === "cards") renderCards();
  else if (page === "games") renderGames();
  else if (page === "words") renderWords();
  else if (page === "settings") renderSettings();
  else renderHome();
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);
route();
