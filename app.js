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
  const ears = ["numbers", "spell", "snowman"][((d % 3) + 3) % 3];
  const last = ["read", "listen", "pick", "read", "memory", "listen", "fits"][((d % 7) + 7) % 7];
  return [
    { id: "check", icon: "🔍", run: (h, o, c) => gWordCheck(h, Object.assign({ n: 8 }, o), c) },
    { id: "review", icon: "🔁", run: gReview },
    { id: "new", icon: "🌱", run: gNewWord },
    { id: "rule", icon: "📘", run: gRule },
    { id: "grammar", icon: d % 2 ? "✏️" : "🎯", run: d % 2 ? gGap : gShoot },
    { id: ears, icon: { numbers: "🔢", spell: "🔤", snowman: "⛄" }[ears], run: { numbers: gNumbers, spell: gSpell, snowman: gSnowman }[ears] },
    { id: last, icon: { read: "📖", listen: "🎧", pick: "👂", memory: "🃏", fits: "🧩" }[last], run: { read: (h, o, c) => gRead(h, o, c), listen: (h, o, c) => gRead(h, Object.assign({ listen: true }, o), c), pick: gPick, memory: gMemory, fits: gFits }[last] }
  ];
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
  const go = el("button", "btn primary huge", done ? "✓ Hotovo! Zopakovat?" : "Začít ▶");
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
  const forest = el("section", "forest");
  forest.innerHTML = '<h3>Tvůj les</h3><p class="trees">' + forestHTML(known) + '</p><p class="small">Každých 5 slov, která umíš = jeden strom 🌳. Nová slova jsou 🌱 a rostou.</p>';
  main.append(forest);
}

/* ---------- lesson ---------- */
function renderLesson(date) {
  if (!date || date < START || date > END) { location.hash = "#/"; return; }
  const steps = stepsFor(date);
  const results = [];
  let idx = 0;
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
    box.innerHTML = '<img src="zuzana.webp" alt="" class="hello-img"><h2>' + esc(pick(HELLO)) + '</h2><p class="big-sub">Dnes nás čeká:</p><ul class="plan">' +
      "<li>🔍 kontrola slov, která už umíš</li><li>🌱 jedno nové slovo</li><li>📘 " + esc(GRAMMAR[weekOf(date)].cz) + "</li><li>🎮 dvě hry</li></ul>";
    const b = el("button", "btn primary huge", "Jdeme na to! ▶"); b.onclick = () => { b.disabled = true; run(); };
    box.append(b); host.append(box); b.focus();
  }
  function run() {
    drawBar();
    window.scrollTo(0, 0);
    if (idx >= steps.length) return finish();
    const st = steps[idx];
    try {
      st.run(host, { date }, res => { results.push(res || {}); idx++; run(); });
    } catch (e) { console.error(e); idx++; run(); }
  }
  function finish() {
    drawBar();
    S.done[date] = { at: todayStr() }; save();
    const L = logFor(date), nb = [];
    const dw = S.dayWord[date]; if (dw) nb.push([WORDS[dw].en, WORDS[dw].cz, "🌱"]);
    L.miss.forEach(k => { if (k !== dw && WORDS[k]) nb.push([WORDS[k].en, WORDS[k].cz, "🔁"]); });
    L.spell.forEach(w => { if (!nb.some(x => x[0].toLowerCase() === w.toLowerCase())) nb.push([w, (WORDS[BY_EN[w.toLowerCase()]] || {}).cz || "", "✏️"]); });
    L.num.forEach(a => nb.push([a, "", "🔢"]));
    (L.check || []).forEach(k => { if (k !== dw && WORDS[k] && !nb.some(x => x[0] === WORDS[k].en)) nb.push([WORDS[k].en, WORDS[k].cz, "🔍"]); });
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
      const b = el("button", "day" + (S.done[d] ? " done" : "") + (d === t ? " today" : ""), "<small>" + DAYS_EN[pd.getDay()].slice(0, 3) + "</small><b>" + pd.getDate() + "</b><small>" + MONTHS_EN[pd.getMonth()].slice(0, 3) + "</small>" + (S.done[d] ? "<i>✓</i>" : ""));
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
  let dir = sessionStorage.getItem("cardDir") || "cz";
  [["cz", "Česky → anglicky"], ["en", "Anglicky → česky"]].forEach(([v, lab]) => { const b = el("button", "segb" + (dir === v ? " on" : ""), lab); b.onclick = () => { sessionStorage.setItem("cardDir", v); renderCards(); }; dirs.append(b); });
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
  ["🎯", "Sestřel špatné", "Gramatika · část 9", (h, c) => gShoot(h, { date: todayStr() }, c)],
  ["✏️", "Doplň jedno slovo", "Gramatika · část 10", (h, c) => gGap(h, { date: todayStr() }, c)],
  ["🔢", "Chytej čísla", "Poslech · část 3", (h, c) => gNumbers(h, { date: nextLessonDate(), n: 8 }, c)],
  ["🔤", "Chytej písmenka", "Poslech · část 3", (h, c) => gSpell(h, { date: todayStr(), n: 5 }, c)],
  ["⛄", "Zachraň sněhuláka", "Psaní slov", (h, c) => gSnowman(h, { date: todayStr(), n: 3 }, c)],
  ["👂", "Poslouchej a vyber", "Poslech · části 1 a 4", (h, c) => gPick(h, { date: todayStr() }, c)],
  ["🎧", "Pravda, nebo ne?", "Poslech · část 2", (h, c) => gRead(h, { date: todayStr(), listen: true }, c)],
  ["📖", "Přečti a odpověz", "Čtení · části 5, 6, 7", (h, c) => gRead(h, { date: todayStr() }, c)],
  ["🧩", "Co se hodí?", "Čtení · část 8", (h, c) => gFits(h, { date: todayStr() }, c)],
  ["🃏", "Pexeso", "Slova oběma směry", (h, c) => gMemory(h, { date: todayStr() }, c)]
];
function renderGames() {
  main.innerHTML = "";
  const box = el("section", "page");
  box.innerHTML = "<h2>🎮 Hry</h2><p class='help'>Tady si můžeš zahrát kteroukoli hru, kdy chceš. Každá hra trénuje jednu část maturity.</p>";
  const grid = el("div", "game-grid");
  FREE.forEach(([ic, name, part, fn]) => {
    const b = el("button", "game-tile", "<span class='gi'>" + ic + "</span><b>" + esc(name) + "</b><small>" + esc(part) + "</small>");
    b.onclick = () => { main.innerHTML = ""; const back = el("button", "btn ghost back", "← Hry"); back.onclick = renderGames; main.append(back); const h = el("div", "lesson-host"); main.append(h); fn(h, r => { h.innerHTML = ""; const s = el("section", "stage finish"); s.innerHTML = "<h2>" + esc(pick(DONE_MSG)) + "</h2>" + (r && r.total ? "<p class='big-sub'>" + r.right + " / " + r.total + "</p>" : r && r.skip ? "<p class='big-sub'>Na tuhle hru zatím nemáš dost slov. Udělej první lekci 🌱</p>" : ""); const a = el("button", "btn primary", "Další hra"); a.onclick = renderGames; s.append(a); h.append(s); }); };
    grid.append(b);
  });
  box.append(grid); main.append(box);
}

/* ---------- my words ---------- */
function renderWords() {
  main.innerHTML = "";
  const box = el("section", "page");
  const learning = S.learned.filter(k => WORDS[k]);
  const known = Object.keys(S.words).filter(k => S.words[k].st === "known" && WORDS[k]);
  const tricky = Object.entries(S.tricky);
  box.innerHTML = "<h2>📚 Moje slova</h2>" +
    '<div class="stats"><div class="stat"><b>' + knownCount() + '</b><span>umíš</span></div><div class="stat"><b>' + learning.length + '</b><span>nových slov</span></div><div class="stat"><b>' + tricky.length + '</b><span>záludných</span></div></div>';
  const sec = (title, inner) => { const d = el("details", "wsec"); d.innerHTML = "<summary>" + title + "</summary>"; d.append(inner); box.append(d); return d; };
  const ul1 = el("ul", "wlist");
  learning.slice().reverse().forEach(k => { const w = WORDS[k], st = S.words[k]; const li = el("li", "", "<b>" + esc(w.en) + "</b> <span>" + esc(w.cz) + "</span> <i title='jak dobře to umíš'>" + "🍃".repeat(Math.min(5, st.box || 1)) + "</i>"); li.prepend(speakBtn(w.en, "small")); ul1.append(li); });
  sec("🌱 Moje nová slova (" + learning.length + ")", ul1).open = true;
  const ul2 = el("ul", "wlist");
  tricky.forEach(([id, t]) => { const txt = t.t === "grammar" ? t.it[0].replace("___", "<u>" + esc(t.a) + "</u>") : esc(t.a); ul2.append(el("li", "", { spell: "✏️", num: "🔢", grammar: "📘", word: "🔁" }[t.t] + " " + txt)); });
  const half = Object.keys(S.words).filter(k => S.words[k].st === "learn" && S.words[k].half && WORDS[k]);
  const ulh = el("ul", "wlist");
  half.forEach(k => { const w = WORDS[k], st = S.words[k]; const li = el("li", "", "<b>" + esc(w.en) + "</b> <span>" + esc(w.cz) + "</span> <i>" + "🍃".repeat(Math.min(5, st.box || 1)) + "</i>"); li.prepend(speakBtn(w.en, "small")); ulh.append(li); });
  sec("🔁 Poznám je, ale opakuju (" + half.length + ")", ulh.children.length ? ulh : el("p", "", "Zatím žádná."));
  sec("🦊 Záludná (" + tricky.length + ")", ul2.children.length ? ul2 : el("p", "", "Žádná! 🎉"));
  const ul3 = el("ul", "wlist cols");
  known.forEach(k => ul3.append(el("li", "", "<b>" + esc(WORDS[k].en) + "</b> <span>" + esc(WORDS[k].cz) + "</span>")));
  sec("🌳 Slova, která už umíš (" + known.length + ")", ul3);
  main.append(box);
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
  if (!canSpeak) box.append(el("p", "warn", "Tento prohlížeč neumí číst nahlas. Otevři aplikaci v Chrome, Edge nebo Safari."));
  box.append(el("p", "small", "Skills for Success · made for Zuzana with 💚"));
  main.append(box);
}

/* ---------- router ---------- */
function route() {
  speechSynthesis && canSpeak && speechSynthesis.cancel();
  const h = location.hash.replace(/^#\/?/, "");
  $$(".nav a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#/" + h.split("/")[0]));
  const [page, arg] = h.split("/");
  if (page === "lesson") renderLesson(arg);
  else if (page === "calendar") renderCalendar();
  else if (page === "cards") renderCards();
  else if (page === "games") renderGames();
  else if (page === "words") renderWords();
  else if (page === "settings") renderSettings();
  else renderHome();
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);
route();
