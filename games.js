// Zuzana's English: the games. Each game draws into `host` and calls done({right, total}).

/* ---------- shared bits ---------- */
function stage(host, title, help) {
  host.innerHTML = "";
  const box = el("section", "stage");
  box.append(el("h2", "stage-title", title));
  if (help) box.append(el("p", "help", help));
  host.append(box);
  return box;
}
function counterLine(box, i, n) { let c = $(".count", box); if (!c) { c = el("p", "count"); box.prepend(c); } c.innerHTML = "<span>" + (i + 1) + " / " + n + "</span>" + '<span class="dots">' + Array.from({ length: n }, (_, j) => '<i class="' + (j < i ? "done" : j === i ? "now" : "") + '"></i>').join("") + "</span>"; }
function feedback(box, ok, html) {
  let f = $(".fb", box); if (!f) { f = el("div", "fb"); box.append(f); }
  f.className = "fb " + (ok === true ? "ok" : ok === "almost" ? "almost" : "bad");
  f.innerHTML = html; f.hidden = false;
  return f;
}
// each "next" button works only once, so a double tap never skips a step
function nextBtn(box, label, fn) { const b = el("button", "btn primary next", label || "Dál →"); b.onclick = () => { if (b.disabled) return; b.disabled = true; fn(); }; box.append(b); setTimeout(() => { b.focus({ preventScroll: true }); b.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, 60); return b; }
function praise() { return pick(PRAISE); }
function soft() { return pick(SOFT); }

/* letter tiles: build `answer` by tapping letters. cb(firstTry) */
function letterTiles(box, answer, cb, opts) {
  opts = opts || {};
  const wrap = el("div", "tiles-wrap");
  const slots = el("div", "slots"), pool = el("div", "pool");
  const chars = [...answer];
  const fixed = c => !/[A-Za-z]/.test(c);
  const need = chars.filter(c => !fixed(c));
  const decoys = shuffle("aeiourstnlmdkbcpgh".split("").filter(c => !need.includes(c))).slice(0, opts.decoys == null ? 2 : opts.decoys);
  const cells = chars.map(c => { const s = el("span", fixed(c) ? "slot fixed" : "slot", fixed(c) ? (c === " " ? "&nbsp;" : esc(c)) : ""); slots.append(s); return { c, s, fixed: fixed(c), tile: null }; });
  let tries = 0;
  shuffle(need.concat(decoys)).forEach(c => {
    const t = el("button", "tile", esc(c)); t.type = "button";
    t.onclick = () => {
      if (t.classList.contains("used")) return;
      const cell = cells.find(x => !x.fixed && !x.tile); if (!cell) return;
      cell.tile = t; cell.s.textContent = c; cell.s.classList.add("filled"); t.classList.add("used"); pop();
      if (cells.every(x => x.fixed || x.tile)) check();
    };
    pool.append(t);
  });
  cells.forEach(cell => { cell.s.onclick = () => { if (cell.tile && !wrap.classList.contains("finished")) { cell.tile.classList.remove("used"); cell.tile = null; cell.s.textContent = ""; cell.s.classList.remove("filled"); } }; });
  function check() {
    const got = cells.map(x => x.fixed ? x.c : x.s.textContent).join("");
    if (got.toLowerCase() === answer.toLowerCase()) { wrap.classList.add("finished", "good"); ding(); cb(tries === 0); return; }
    tries++; bloop(); slots.classList.add("shake"); setTimeout(() => slots.classList.remove("shake"), 500);
    if (tries >= 2) {
      cells.forEach(x => { if (!x.fixed) { x.s.textContent = x.c; x.s.classList.add("filled", "shown"); } });
      wrap.classList.add("finished"); cb(false);
    } else {
      cells.forEach(x => { if (!x.fixed && x.s.textContent.toLowerCase() !== x.c.toLowerCase()) { x.tile.classList.remove("used"); x.tile = null; x.s.textContent = ""; x.s.classList.remove("filled"); } });
      const f = el("p", "hint", "Skoro! Správná písmenka zůstala, zkus to ještě jednou 🙂"); wrap.append(f); setTimeout(() => f.remove(), 2600);
    }
  }
  wrap.append(slots, pool); box.append(wrap);
}

/* ---------- Ask a word: first SAY or WRITE it, then 3 options, then learn it ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
// every accepted answer: "afraid / scared" -> afraid, scared; "child (children)" -> child, children
function answersFor(w) {
  const out = [];
  w.en.split(/\s*\/\s*|,\s*/).forEach(s => {
    const inner = s.match(/\((.*?)\)/); if (inner) out.push(inner[1].trim());
    out.push(s.replace(/\(.*?\)/g, "").replace(/…|\.\.\./g, "").trim());
  });
  return out.filter(Boolean);
}
const bare = s => norm(s).replace(/^(to|a|an|the) /, "");
function matchTyped(typed, w) {
  let best = "wrong";
  answersFor(w).forEach(a => { const r = checkSpelling(bare(typed), bare(a)); if (r === "ok" || (r === "almost" && best === "wrong")) best = r; });
  return best;
}
function matchSpoken(alts, w) {
  const ans = answersFor(w).map(bare);
  return alts.some(alt => { const t = bare(alt); return ans.some(a => t === a || t.endsWith(" " + a) || (a.length >= 5 && lev(t, a) <= 1)); });
}
// Czech answers: no accents needed, any of the meanings counts, and a different ending is fine (unavená / unavený)
const czNorm = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\(.*?\)/g, " ").replace(/[^a-z ]/g, " ").replace(/\b(se|si|to|ten|ta|je|jsem|byt)\b/g, " ").replace(/\s+/g, " ").trim();
function czAnswers(w) { return w.cz.split(/[;,\/]| nebo /).map(czNorm).filter(Boolean); }
function matchCz(alts, w) {
  const ans = czAnswers(w);
  const close = (t, a) => {
    if (!t || !a) return false;
    if (t === a || (a.length >= 4 && t.includes(a)) || (t.length >= 4 && a.includes(t))) return true;
    if (lev(t, a) <= (a.length >= 7 ? 2 : 1)) return true;
    // same word with another ending: compare the beginnings of the words
    return t.split(" ").some(x => a.split(" ").some(y => { if (x.length < 4 || y.length < 4) return false; let i = 0; while (i < x.length && x[i] === y[i]) i++; return i >= Math.max(4, Math.min(x.length, y.length) - 2); }));
  };
  return alts.some(alt => ans.some(a => close(czNorm(alt), a)));
}
// finish(level, info): level = "produced" | "almost" | "chose" | "missed"
// dir "en": she sees and hears the English word and says or writes what it means in Czech (the main way, for reading and listening)
// dir "cz": she sees the Czech word and says or writes it in English
function askWord(area, k, finish, dir) {
  const w = WORDS[k], toCz = dir === "en";
  let tries = 0, over = false;
  area.innerHTML = "";
  if (toCz) { const p = el("div", "prompt en-word", esc(w.en)); p.append(speakBtn(w.en, "lg")); area.append(p); setTimeout(() => say(w.en), 250); }
  else area.append(el("div", "prompt cz", esc(w.cz)));
  const zone = el("div", "produce-zone"); area.append(zone);
  zone.append(el("p", "help center", toCz ? (SR ? "Co to znamená? Řekni 🎤 nebo napiš ✏️ česky:" : "Co to znamená? Napiš ✏️ česky:") : (SR ? "Řekni 🎤 nebo napiš ✏️ anglicky:" : "Napiš ✏️ anglicky:")));
  const heard = el("p", "heard"); heard.hidden = true;
  const row = el("div", "produce");
  if (SR) {
    const mic = el("button", "btn mic", "🎤 Říct"); mic.type = "button";
    mic.onclick = () => {
      if (over) return;
      try { speechSynthesis.cancel(); } catch (e) { }
      const rec = new SR(); rec.lang = toCz ? "cs-CZ" : "en-GB"; rec.maxAlternatives = 5; rec.interimResults = false;
      mic.classList.add("listening"); mic.innerHTML = "👂 Poslouchám…";
      rec.onresult = e => {
        const alts = [...e.results[0]].map(a => a.transcript);
        heard.hidden = false; heard.innerHTML = "Slyšela jsem: „" + esc(alts[0]) + "“";
        if (toCz ? matchCz(alts, w) : matchSpoken(alts, w)) return done("produced");
        miss();
      };
      rec.onerror = () => { heard.hidden = false; heard.textContent = "Mikrofon teď nefunguje – zkus to napsat ✏️"; };
      rec.onend = () => { mic.classList.remove("listening"); mic.innerHTML = "🎤 Říct"; };
      try { rec.start(); } catch (e) { rec.onerror(); }
    };
    row.append(mic);
  }
  const inp = el("input", "answer"); inp.autocomplete = "off"; inp.spellcheck = false; inp.setAttribute("autocapitalize", "off"); inp.setAttribute("aria-label", toCz ? "Napiš česky" : "Napiš anglicky");
  const chk = el("button", "btn primary", "Zkontrolovat");
  const typeRow = el("div", "answer-row"); typeRow.append(inp, chk);
  row.append(typeRow);
  zone.append(row, heard);
  const dk = el("button", "btn ghost dunno-link", "🤷 Nevím – ukaž mi možnosti"); zone.append(dk);
  const check = () => {
    if (over) return;
    if (!inp.value.trim()) { inp.focus(); return; }
    if (toCz) { if (matchCz([inp.value], w)) return done("produced"); }
    else {
      const r = matchTyped(inp.value, w);
      if (r === "ok") return done("produced");
      if (r === "almost") return done("almost", inp.value.trim());
    }
    inp.classList.add("bad"); setTimeout(() => inp.classList.remove("bad"), 700);
    miss();
  };
  chk.onclick = check; inp.onkeydown = e => { if (e.key === "Enter") check(); };
  dk.onclick = () => options();
  function miss() {
    tries++; bloop();
    if (tries >= 2) return options();
    heard.hidden = false; heard.innerHTML += (heard.innerHTML ? "<br>" : "") + "Ještě ne – zkus to ještě jednou 🙂";
    inp.select();
  }
  function done(level, info) { if (over) return; over = true; zone.remove(); finish(level, info); }
  function options() {
    if (over) return;
    zone.innerHTML = "";
    zone.append(el("p", "help center", toCz ? "Nevadí! Vyber, co to znamená:" : "Nevadí! Vyber, které slovo to je:"));
    const opts = el("div", "opts");
    const field = toCz ? "cz" : "en";
    shuffle([w].concat(others(k, 2, field))).forEach(x => {
      const b = el("button", "opt", "<span>" + esc(x[field]) + "</span>"); b.type = "button"; b.dataset.key = x.key;
      b.onclick = () => pickIt(x.key === k, b);
      if (!toCz) b.append(speakBtn(x.en, "in-opt"));
      opts.append(b);
    });
    const no = el("button", "opt dunno", "🤷 Pořád nevím");
    no.onclick = () => pickIt(false, null);
    zone.append(opts, no);
    function pickIt(ok, b) {
      $$("button.opt", zone).forEach(x => x.disabled = true);
      if (b) b.classList.add(ok ? "right" : "wrong");
      if (!ok) $$("button.opt", zone).forEach(x => { if (x.dataset.key === k) x.classList.add("right"); });
      ok ? ding() : bloop();
      setTimeout(() => { over = true; const keep = opts; zone.innerHTML = ""; zone.append(keep); finish(ok ? "chose" : "missed"); }, 700);
    }
  }
  setTimeout(() => inp.focus({ preventScroll: true }), 100);
}

/* ---------- 1. Sorting: tick off big chunks of words she already knows ---------- */
// She reads each English word (or taps 🔊) and says what it means. Tap once = I don't know it (🟧),
// twice = I half know it (🟨). Words nobody tapped are known and are never studied.
function sortBoard(host, g, onDone, opts) {
  opts = opts || {};
  const box = stage(host, "🧺 Roztřiď slova: " + esc(g.name), "Přečti si každé slovo a řekni, co znamená. <b>Klepni jen na slova, která neznáš</b> 🟧. Dvakrát = trochu znám 🟨. Na ostatní neklepej – ta umíš a už je nebudeme učit. 🌳");
  const mark = {};   // key -> 1 dunno, 2 half
  g.keys.forEach(k => { const st = wstate(k); if (S.sorted[g.id] && st.st === "wait") mark[k] = 1; else if (S.sorted[g.id] && st.st === "learn" && st.half) mark[k] = 2; });
  const tools = el("div", "sort-tools");
  const czBtn = el("button", "btn ghost small-btn", "👀 Ukázat česky");
  let showCz = false;
  czBtn.onclick = () => { showCz = !showCz; grid.classList.toggle("show-cz", showCz); czBtn.textContent = showCz ? "🙈 Schovat češtinu" : "👀 Ukázat česky"; };
  const tally = el("span", "sort-tally");
  tools.append(czBtn, tally); box.append(tools);
  const grid = el("div", "chips"); box.append(grid);
  function count() { const v = Object.values(mark); tally.innerHTML = "🟧 " + v.filter(x => x === 1).length + " &nbsp; 🟨 " + v.filter(x => x === 2).length + " &nbsp; 🌳 " + (g.keys.length - v.length); }
  g.keys.forEach(k => {
    const w = WORDS[k], st = wstate(k);
    const learning = st.st === "learn" && !st.half;
    const c = el("button", "chip" + (learning ? " learning" : ""), "<b>" + esc(w.en) + "</b><small>" + esc(w.cz) + "</small>"); c.type = "button";
    const paint = () => { c.classList.toggle("dunno", mark[k] === 1); c.classList.toggle("half", mark[k] === 2); };
    c.onclick = () => { if (learning) { say(w.en); return; } mark[k] = ((mark[k] || 0) + 1) % 3; if (!mark[k]) delete mark[k]; paint(); count(); pop(); };
    const s = speakBtn(w.en, "in-chip"); c.append(s);
    paint(); grid.append(c);
  });
  count();
  if (g.keys.some(k => wstate(k).st === "learn" && !wstate(k).half)) box.append(el("p", "small", "🌱 = to slovo se už učíš."));
  nextBtn(box, opts.label || "Hotovo ✓", () => {
    let known = 0;
    g.keys.forEach(k => {
      const st = wstate(k);
      if (st.st === "learn" && !st.half) return;
      if (mark[k] === 1) { if (st.st === "learn") { delete st.half; } else st.st = "wait"; }
      else if (mark[k] === 2) { if (st.st !== "learn") repeatWord(k); }
      else { st.st = "known"; delete st.half; known++; }
    });
    S.sorted[g.id] = todayStr(); save();
    onDone({ known, total: g.keys.length });
  });
}
// lesson step: one chunk a day, while there are chunks left
function gSort(host, o, done) {
  const g = o.group || nextSortGroup();
  if (!g) return done({ skip: true });
  sortBoard(host, g, r => {
    const box = stage(host, "🧺 Hotovo!", "");
    box.append(el("p", "big-sub", r.known ? "Tahle slova už umíš: <b>" + r.known + " z " + r.total + "</b> 🌳🌳🌳" : "Všechna jsou nová – to nevadí, naučíme se je 🌱"));
    box.append(el("p", "small", "Roztříděno " + sortedCount() + " z " + SORT_GROUPS.length + " skupin."));
    if (r.known) fanfare();
    nextBtn(box, "Dál →", () => done({ right: r.known, total: r.total }));
  });
}

/* ---------- 2. Review of her words (English -> Czech): say or write, then options ---------- */
function reviewKeys(date) {
  // the words in "Učím se" that are due (at most 10 exist), her last 3 new words, and 1–2 half-known words
  const now = realDay(), today = S.dayWord[date], practice = practiceKeys();
  const recent = S.learned.filter(k => k !== today && practice.includes(k)).slice(-3);
  const due = practice.filter(k => k !== today && S.words[k].due <= now && !recent.includes(k));
  const half = learningKeys().filter(k => S.words[k].half && S.words[k].due <= now);
  return shuffle(recent.concat(shuffle(due).slice(0, 7), shuffle(half).slice(0, 2)));
}
function gReview(host, o, done) {
  const keys = o.keys || reviewKeys(o.date);
  if (!keys.length) return done({ right: 0, total: 0, skip: true });
  const box = stage(host, "🔁 Opakování", "Tvoje slova z minulých dnů. Co znamenají česky?");
  let i = 0, right = 0;
  const area = el("div", "q-area"); box.append(area);
  function show() {
    counterLine(box, i, keys.length);
    const k = keys[i], w = WORDS[k], st = wstate(k);
    askWord(area, k, level => {
      if (level === "produced" || level === "almost") { right++; const grown = rightAnswer(k); ding(); feedback(area, true, praise() + " <b>" + esc(w.en) + "</b> = " + esc(w.cz) + (grown ? "<br>🎉 Tohle slovo už umíš! Jde do 🌳 a uvolnilo místo pro nové." : "")); if (grown) fanfare(); }
      else if (level === "chose") { st.due = realDay() + 1; save(); const L = logFor(o.date); if (!L.miss.includes(k)) L.miss.push(k); feedback(area, "almost", "Poznala jsi ho 👍 Zítra si ho zkusíš říct sama: <b>" + esc(w.en) + "</b> = " + esc(w.cz) + " 📝"); }
      else { wrongAnswer(k, o.date); feedback(area, "almost", soft() + " <b>" + esc(w.en) + "</b> = " + esc(w.cz) + " 📝"); }
      nextBtn(area, i + 1 < keys.length ? "Další →" : "Hotovo →", () => { i++; i < keys.length ? show() : done({ right, total: keys.length }); });
    }, "en");
  }
  show();
}

/* ---------- 3. Word of the day ---------- */
const POS = { v: ["verb", "🟦", "SLOVESO", "co dělám"], n: ["noun", "🟧", "VĚC", "podstatné jméno"], a: ["adj", "🟩", "JAKÝ?", "přídavné jméno"], d: ["adv", "🟪", "JAK? KDY?", "příslovce"], w: ["link", "🟨", "SPOJKA", "malé slovo"], p: ["phrase", "⬜", "SPOJENÍ", "fráze"] };
function markWord(sentence, form) {
  const base = form.replace(/^(to|a|an|the)\s+/i, "").split(/\s|\.\.\./)[0];
  const stem = base.toLowerCase().slice(0, Math.max(3, base.length - 2));
  return esc(sentence).replace(/[A-Za-z']+/g, m => m.toLowerCase().startsWith(stem) ? "<mark>" + m + "</mark>" : m);
}
function wordCard(k, big) {
  const w = WORDS[k];
  const card = el("div", "wordcard" + (big ? " big" : ""));
  const head = el("div", "wc-head", '<span class="wc-en">' + esc(w.en) + "</span>");
  head.append(speakBtn(w.en, "lg")); card.append(head);
  card.append(el("div", "wc-cz", esc(w.cz)));
  (w.senses || []).forEach(s => {
    const p = POS[s[0]] || POS.p;
    const row = el("div", "sense " + p[0]);
    row.innerHTML = '<div class="pos"><b>' + p[2] + '</b><small>' + p[3] + '</small></div><div class="ex"><div class="form">' + esc(s[1]) + '</div><div class="sent">' + markWord(s[2], s[1]) + '</div><div class="sent-cz">' + esc(s[3]) + "</div></div>";
    const b = speakBtn(s[2]); $(".ex", row).append(b);
    card.append(row);
  });
  if (!w.senses && w.ex) { const row = el("div", "sense phrase"); row.innerHTML = '<div class="pos"><b>VĚTA</b><small>z maturity</small></div><div class="ex"><div class="sent">' + markWord(w.ex, w.en) + "</div></div>"; $(".ex", row).append(speakBtn(w.ex)); card.append(row); }
  if (!w.senses && w.forms) card.append(el("p", "forms", "Tvary: " + esc(w.forms)));
  if (!w.senses) card.append(el("p", "help", "Téma: " + esc(w.topic)));
  return card;
}
function gNewWord(host, o, done) {
  const k = dayWordFor(o.date);
  if (!k) return done({ skip: true });
  const w = WORDS[k];
  let box = stage(host, "🌱 Nové slovo dne", "Jen jedno slovo. Poslechni si ho, přečti si věty a všimni si barvy.");
  box.append(wordCard(k, true));
  setTimeout(() => say(w.en), 400);
  nextBtn(box, "Mám to →", step2);
  function step2() {
    const qs = shuffle((w.senses || []).filter(s => "vna".includes(s[0])));
    if (!qs.length) return step3();
    box = stage(host, "🎨 Jaké je to slovo?", "Je to <b class='c-verb'>sloveso</b> (co dělám), <b class='c-noun'>věc</b>, nebo <b class='c-adj'>jaké?</b>");
    let i = 0;
    const area = el("div", "q-area"); box.append(area);
    function q() {
      area.innerHTML = "";
      const s = qs[i];
      const p = el("div", "prompt sentence", markWord(s[2], s[1])); p.append(speakBtn(s[2])); area.append(p);
      const opts = el("div", "opts three");
      [["v", "🟦 sloveso"], ["n", "🟧 věc"], ["a", "🟩 jaké?"]].forEach(([c, lab]) => {
        const b = el("button", "opt pos-" + c, lab);
        b.onclick = () => {
          $$("button.opt", area).forEach(x => x.disabled = true);
          const ok = c === s[0]; b.classList.add(ok ? "right" : "wrong");
          if (ok) { ding(); feedback(area, true, praise() + " <b>" + esc(s[1]) + "</b> je " + POS[c][2].toLowerCase() + "."); }
          else { bloop(); $$("button.opt", area).forEach(x => { if (x.classList.contains("pos-" + s[0])) x.classList.add("right"); }); feedback(area, "almost", "<b>" + esc(s[1]) + "</b> je tady " + POS[s[0]][2].toLowerCase() + " (" + POS[s[0]][3] + ")."); }
          nextBtn(area, "Dál →", () => { i++; i < qs.length ? q() : step3(); });
        };
        opts.append(b);
      });
      area.append(opts);
    }
    q();
  }
  function step3() {
    box = stage(host, "🧩 Slož si ho", "Poslechni si slovo a slož ho z písmenek.");
    const p = el("div", "prompt cz", esc(w.cz)); p.append(speakBtn(w.en, "lg")); box.append(p);
    const target = /^[A-Za-z' -]{2,16}$/.test(w.en) ? w.en : w.en.split(/[\/,]/)[0].trim();
    letterTiles(box, target, ok => {
      startLearning(k);
      feedback(box, true, (ok ? praise() : "Teď už ho máš! 💚") + " <b>" + esc(w.en) + "</b> je ve tvém lese 🌱");
      say(w.en);
      nextBtn(box, "Hotovo →", () => done({ right: 1, total: 1 }));
    });
  }
}

/* ---------- 4. Grammar: rule card ---------- */
function gRule(host, o, done) {
  const wk = weekOf(o.date), g = GRAMMAR[wk];
  const box = stage(host, "📘 Gramatika týdne", "");
  const card = el("div", "rule");
  card.append(el("h3", "", esc(g.title)), el("p", "rule-cz", esc(g.cz)));
  const ul = el("ul"); g.rule.forEach(r => { const li = el("li", "", r); li.append(speakBtn(li.textContent.replace(/[^\x00-\x7F]+/g, " "), "small")); ul.append(li); }); card.append(ul);
  box.append(card);
  S.grammarSeen[wk] = (S.grammarSeen[wk] || 0) + 1; save();
  nextBtn(box, "Jasně, jdeme hrát 🎯", () => done({ skip: true }));
}
function grammarItems(date, kind, n) {
  const wk = weekOf(date), d = dayNum(date);
  const tag = (w, i, it) => ({ id: "g" + w + kind + i, it });
  let cur = (GRAMMAR[wk][kind] || []).map((it, i) => tag(wk, i, it));
  const earlier = [];
  GRAMMAR.forEach((g, w) => { if (w < wk) (g[kind] || []).forEach((it, i) => earlier.push(tag(w, i, it))); });
  if (!cur.length) { cur = shuffle(earlier).slice(0, n); return cur; }
  const start = ((d % 7) * 4) % cur.length;
  const howMany = earlier.length ? 4 : n;   // in week 1 there is nothing older to mix in
  const mine = Array.from({ length: Math.min(howMany, cur.length) }, (_, j) => cur[(start + j) % cur.length]);
  const tricky = trickyOf("grammar").filter(t => t.kind === kind).slice(0, 1).map(t => ({ id: t.id, it: t.it }));
  // the future (week 2) and irregular verbs (week 3) are her weak spots: one of each keeps coming back
  const focus = [1, 2].filter(w => w < wk).map(w => pick(earlier.filter(x => x.id.startsWith("g" + w + kind)))).filter(Boolean);
  const old = focus.concat(shuffle(earlier)).slice(0, n - mine.length - tricky.length);
  const all = []; const seen = new Set();
  mine.concat(tricky, old).forEach(x => { if (x && !seen.has(x.id)) { seen.add(x.id); all.push(x); } });
  return shuffle(all).slice(0, n);
}

/* ---------- 5. Shoot the wrong ones (exam part 9) ---------- */
function gShoot(host, o, done) {
  const items = o.items || grammarItems(o.date, "shoot", o.n || 6);
  if (!items.length) return done({ skip: true });
  const box = stage(host, "🎯 Sestřel špatné odpovědi", "Klikni na <b>špatné</b> odpovědi a sestřel je 💥. Tu <b>správnou</b> nech letět do věty.");
  let i = 0, right = 0;
  const area = el("div", "q-area"); box.append(area);
  function show() {
    counterLine(box, i, items.length);
    const { id, it } = items[i]; const [s, ok, bad] = it;
    area.innerHTML = "";
    const sent = el("div", "prompt sentence", esc(s).replace("___", '<span class="gap">?</span>')); area.append(sent);
    const field = el("div", "field"); area.append(field);
    let mistakes = 0, left = bad.length;
    // one target per row, so they never cover each other (even on a phone)
    const lefts = shuffle([4, 26, 48]);
    const spots = [5, 38, 71].map((top, j) => [lefts[j], top]);
    shuffle([ok].concat(bad)).forEach((t, j) => {
      const b = el("button", "target", esc(t === "—" ? "(nic)" : t)); b.type = "button";
      b.style.left = spots[j][0] + "%"; b.style.top = spots[j][1] + "%"; b.style.animationDelay = (-j * 1.3) + "s";
      b.onclick = () => {
        if (b.disabled) return;
        if (t === ok) {
          mistakes++; bloop(); b.classList.add("wobble"); setTimeout(() => b.classList.remove("wobble"), 600);
          feedback(area, "almost", "Ups! Tahle je <b>správná</b> – nech ji žít 🙂");
          return;
        }
        b.disabled = true; b.classList.add("boom"); pop(); left--;
        if (left === 0) win();
      };
      field.append(b);
    });
    function win() {
      const full = s.replace("___", ok === "—" ? "" : ok).replace(/\s+/g, " ");
      $(".gap", sent).textContent = ok === "—" ? "∅" : ok; $(".gap", sent).classList.add("filled");
      $$(".target", field).forEach(b => { if (!b.disabled) b.classList.add("fly"); });
      ding(); say(full);
      if (mistakes === 0) { right++; if (trickyRight(id)) feedback(area, true, "Záludná věta vyřešená! 🏆"); else feedback(area, true, praise()); }
      else { addTricky(id, { t: "grammar", kind: "shoot", it, a: ok }); feedback(area, true, "Hotovo! Tuhle si zopakujeme 📝"); }
      nextBtn(area, i + 1 < items.length ? "Další →" : "Hotovo →", () => { i++; i < items.length ? show() : done({ right, total: items.length }); });
    }
  }
  show();
}

/* ---------- 6. One-word gap (exam part 10) ---------- */
function gGap(host, o, done) {
  const items = o.items || grammarItems(o.date, "gap", o.n || 5);
  if (!items.length) return done({ skip: true });
  const box = stage(host, "✏️ Doplň jedno slovo", "Slož chybějící slovo z písmenek. Nápověda je česky.");
  let i = 0, right = 0;
  const area = el("div", "q-area"); box.append(area);
  function show() {
    counterLine(box, i, items.length);
    const { id, it } = items[i]; const [s, a, hint] = it;
    area.innerHTML = "";
    const sent = el("div", "prompt sentence", esc(s).replace("___", '<span class="gap">?</span>')); area.append(sent);
    area.append(el("p", "hint-cz", "💡 " + esc(hint)));
    letterTiles(area, a, ok => {
      $(".gap", sent).textContent = a; $(".gap", sent).classList.add("filled");
      say(s.replace("___", a).replace(/\s*\(.*?\)/g, ""));
      if (ok) { right++; trickyRight(id); feedback(area, true, praise()); }
      else { addTricky(id, { t: "grammar", kind: "gap", it, a }); feedback(area, "almost", soft() + " <b>" + esc(a) + "</b> 📝"); }
      nextBtn(area, i + 1 < items.length ? "Další →" : "Hotovo →", () => { i++; i < items.length ? show() : done({ right, total: items.length }); });
    }, { decoys: 2 });
  }
  show();
}

/* ---------- 7. Number catcher (listening part 3): she writes what she hears ---------- */
function makeNumber(kind) {
  if (kind === "num") { const n = pick([rnd(13, 19), rnd(1, 9) * 10 + pick([0, 0, 3, 5, 7]), rnd(100, 999), rnd(100, 999)]); return { k: kind, a: String(n), say: words(n) }; }
  if (kind === "big") { const n = pick([rnd(1000, 9999), rnd(10, 99) * 1000 + pick([0, 500, rnd(1, 999)]), rnd(1, 9) * 100]); return { k: kind, a: String(n), say: words(n) }; }
  if (kind === "price") { const p = rnd(2, 120), c = pick([0, 0, 50, 99, 20, 75]); return { k: kind, a: "£" + p + (c ? "." + String(c).padStart(2, "0") : ""), say: words(p) + " pound" + (p > 1 ? "s" : "") + (c ? " " + words(c) : "") }; }
  if (kind === "time") {
    const h = rnd(1, 12), m = pick([0, 15, 30, 45, 5, 10, 20, 40, 50]);
    const a = h + ":" + String(m).padStart(2, "0");
    const next = words(h % 12 + 1);
    const nice = m === 0 ? words(h) + " o'clock" : m === 30 ? "half past " + words(h) : m === 15 ? "quarter past " + words(h) : m === 45 ? "quarter to " + next
      : Math.random() < 0.5 ? words(h) + (m < 10 ? " oh " : " ") + words(m)
      : m < 30 ? words(m) + " past " + words(h) : words(60 - m) + " to " + next;
    return { k: kind, a, say: nice };
  }
  if (kind === "year") { const y = pick([rnd(1950, 1999), rnd(2000, 2009), rnd(2010, 2027)]); return { k: kind, a: String(y), say: yearWords(y) }; }
  const mo = rnd(0, 11), d = rnd(1, [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo]);
  return { k: "date", a: d + " " + MONTHS_EN[mo], say: "the " + ordWord(d) + " of " + MONTHS_EN[mo] };
}
const NUM_LABEL = { num: "Napiš číslo", big: "Napiš číslo", price: "Napiš cenu (např. £12.50)", time: "Napiš čas (např. 7:30)", year: "Napiš rok", date: "Napiš datum (např. 21 March)" };
function numOk(typed, it) {
  const v = typed.trim().toLowerCase();
  if (it.k === "num" || it.k === "big" || it.k === "year") return v.replace(/[\s,.]/g, "") === it.a;
  if (it.k === "price") { const x = v.replace(/[£\s]/g, "").replace(",", "."); return x !== "" && Math.abs(parseFloat(x) - parseFloat(it.a.slice(1))) < 0.001 && /^\d+([.]\d{1,2})?$/.test(x); }
  if (it.k === "time") { const m = v.replace(/\s/g, "").match(/^0?(\d{1,2})[:.](\d{2})$/); if (!m) return false; let h = +m[1] % 12 || 12; return h + ":" + m[2] === it.a; }
  const [d, mon] = it.a.split(" ");
  const nums = v.match(/\d+/g); if (!nums || nums.length !== 1 || nums[0] !== d) return false;
  const rest = v.replace(/\d+(st|nd|rd|th)?/, "").replace(/\b(the|of)\b|[.,]/g, " ").trim();
  return rest !== "" && checkSpelling(rest, mon) !== "wrong";
}
function numberKinds(date) { const w = weekOf(date); const k = ["num"]; if (w >= 1) k.push("price"); if (w >= 3) k.push("time"); if (w >= 5) k.push("year"); if (w >= 7) k.push("date", "big"); return k; }
function gNumbers(host, o, done) {
  const n = o.n || 5, kinds = numberKinds(o.date || todayStr());
  const items = trickyOf("num").slice(0, 2).map(t => Object.assign({ id: t.id }, t.it));
  while (items.length < n) items.push(makeNumber(kinds[items.length % kinds.length] || pick(kinds)));
  const box = stage(host, "🔢 Chytej čísla", "Poslechni si a <b>napiš</b> to, co slyšíš – jako u maturity.");
  let i = 0, right = 0;
  const area = el("div", "q-area"); box.append(area);
  function show() {
    counterLine(box, i, items.length);
    const it = items[i];
    area.innerHTML = "";
    area.append(el("p", "kind", NUM_LABEL[it.k]));
    const ctr = el("div", "play-row");
    const p1 = el("button", "btn big-play", SPK + " Přehrát"), p2 = el("button", "btn", "🐢 Pomalu");
    p1.onclick = () => { say(it.say); inp.focus(); }; p2.onclick = () => { say(it.say, 0.5); inp.focus(); };
    ctr.append(p1, p2); area.append(ctr);
    const row = el("div", "answer-row");
    const inp = el("input", "answer"); inp.autocomplete = "off"; inp.spellcheck = false; inp.setAttribute("autocapitalize", "off");
    if (["num", "big", "year"].includes(it.k)) inp.inputMode = "numeric";
    const chk = el("button", "btn primary", "Zkontrolovat");
    row.append(inp, chk); area.append(row);
    setTimeout(() => say(it.say), 300);
    const go = () => {
      if (!inp.value.trim()) { inp.focus(); return; }
      chk.disabled = true; inp.disabled = true;
      const ok = numOk(inp.value, it);
      const tid = it.id || ("n:" + it.k + ":" + it.a);
      if (ok) { right++; ding(); inp.classList.add("ok"); if (it.id && trickyRight(it.id)) feedback(area, true, "Záludné číslo vyřešené! 🏆 <b>" + esc(it.a) + "</b>"); else feedback(area, true, praise() + " <b>" + esc(it.a) + "</b>"); }
      else { bloop(); inp.classList.add("bad"); addTricky(tid, { t: "num", it: { k: it.k, a: it.a, say: it.say }, a: it.a }, o.date); feedback(area, false, soft() + ' <b class="big-ans">' + esc(it.a) + "</b><br><small>(" + esc(it.say) + ")</small>"); }
      nextBtn(area, i + 1 < items.length ? "Další →" : "Hotovo →", () => { i++; i < items.length ? show() : done({ right, total: items.length }); });
    };
    chk.onclick = go; inp.onkeydown = e => { if (e.key === "Enter") go(); };
    setTimeout(() => inp.focus(), 100);
  }
  show();
}

/* ---------- 8. Spell catcher (listening part 3): letters read out one by one ---------- */
const NAMES = ["Kate", "Mark", "Lucy", "Brown", "Smith", "Jones", "Green", "Emma", "Tom", "Hill", "Wood", "Baker", "Lewis", "Harris", "Kelly", "Fox", "Bell", "Mills", "Scott", "Ellis", "Abbott", "Russell", "Hannah", "Phillips", "Bennett", "Dawson", "Webb", "Quinn", "Yates", "Ward"];
function gSpell(host, o, done) {
  const n = o.n || 4;
  const learnedSingles = S.learned.map(k => WORDS[k].en).filter(x => /^[a-z]{3,10}$/i.test(x));
  const items = trickyOf("spell").slice(0, 2).map(t => ({ w: t.a, id: t.id }));
  const mine = shuffle(learnedSingles), names = shuffle(NAMES);
  while (items.length < n) {
    const w = (items.length % 2 && mine.length) ? mine.pop() : names.pop();
    if (!items.some(x => x.w.toLowerCase() === w.toLowerCase())) items.push({ w });
  }
  const box = stage(host, "🔤 Chytej písmenka", "Uslyšíš slovo hláskované písmeno po písmenu. <b>Napiš</b> ho. Dvě stejná písmena = <i>double</i>.");
  let i = 0, right = 0;
  const area = el("div", "q-area"); box.append(area);
  function show() {
    counterLine(box, i, items.length);
    const it = items[i];
    area.innerHTML = "";
    const ctr = el("div", "play-row");
    const p1 = el("button", "btn big-play", SPK + " Přehrát"), p2 = el("button", "btn", "🐢 Pomalu");
    p1.onclick = () => { say(spellOut(it.w), 0.8); inp.focus(); }; p2.onclick = () => { say(spellOut(it.w, true), 0.5); inp.focus(); };
    ctr.append(p1, p2); area.append(ctr);
    const row = el("div", "answer-row");
    const inp = el("input", "answer"); inp.autocomplete = "off"; inp.spellcheck = false; inp.setAttribute("autocapitalize", "off");
    const chk = el("button", "btn primary", "Zkontrolovat");
    row.append(inp, chk); area.append(row);
    setTimeout(() => say(spellOut(it.w), 0.8), 300);
    const go = () => {
      if (!inp.value.trim()) { inp.focus(); return; }
      chk.disabled = inp.disabled = true;
      const ok = inp.value.toLowerCase().replace(/[^a-z]/g, "") === it.w.toLowerCase();
      if (ok) { right++; ding(); inp.classList.add("ok"); if (it.id) trickyRight(it.id); feedback(area, true, praise() + ' <b class="big-ans">' + esc(it.w) + "</b>"); }
      else { bloop(); inp.classList.add("bad"); if (!NAMES.includes(it.w)) addTricky(it.id || "s:" + it.w.toLowerCase(), { t: "spell", a: it.w }, o.date); feedback(area, false, soft() + ' <b class="big-ans">' + esc(it.w) + "</b>"); }
      say(it.w);
      nextBtn(area, i + 1 < items.length ? "Další →" : "Hotovo →", () => { i++; i < items.length ? show() : done({ right, total: items.length }); });
    };
    chk.onclick = go; inp.onkeydown = e => { if (e.key === "Enter") go(); };
    setTimeout(() => inp.focus(), 100);
  }
  show();
}

/* ---------- 9. Save the snowman (spelling) ---------- */
const SNOWMAN = '<svg viewBox="0 0 200 220" class="snowman" aria-hidden="true">' +
  '<ellipse cx="100" cy="205" rx="80" ry="10" fill="#dfeee6"/>' +
  '<circle class="p p-body" cx="100" cy="160" r="45" fill="#fff" stroke="#c9dcd2" stroke-width="3"/>' +
  '<circle class="p p-head" cx="100" cy="88" r="32" fill="#fff" stroke="#c9dcd2" stroke-width="3"/>' +
  '<g class="p p-arms" stroke="#8a6a4f" stroke-width="5" stroke-linecap="round"><path d="M58 145 28 120"/><path d="M142 145 172 118"/></g>' +
  '<g class="p p-buttons" fill="#3d5a45"><circle cx="100" cy="145" r="5"/><circle cx="100" cy="165" r="5"/><circle cx="100" cy="185" r="5"/></g>' +
  '<g class="p p-eyes" fill="#2d3a33"><circle cx="89" cy="80" r="4"/><circle cx="111" cy="80" r="4"/></g>' +
  '<path class="p p-nose" d="M100 89 128 95 100 97z" fill="#f08a4b"/>' +
  '<path class="p p-scarf" d="M70 112h60v10H70zM112 120h12v26h-12z" fill="#d9534f"/>' +
  '<g class="hat"><rect x="74" y="44" width="52" height="8" rx="3" fill="#2d3a33"/><rect x="82" y="16" width="36" height="30" rx="4" fill="#2d3a33"/><rect x="82" y="36" width="36" height="6" fill="#68bb8a"/></g>' +
  "</svg>";
function gSnowman(host, o, done) {
  const n = o.n || 2;
  const pool = S.learned.map(k => WORDS[k]).filter(w => /^[a-z]{3,11}$/i.test(w.en));
  const items = trickyOf("spell").filter(t => /^[a-z]{3,12}$/i.test(t.a)).slice(0, 1).map(t => ({ w: t.a.toLowerCase(), cz: (WORDS[BY_EN[t.a.toLowerCase()]] || {}).cz || "", id: t.id }));
  const extra = shuffle(pool.length >= 2 ? pool : pool.concat(DAY_KEYS.slice(0, 20).map(k => WORDS[k]).filter(w => /^[a-z]{3,11}$/i.test(w.en))));
  for (const w of extra) { if (items.length >= n) break; if (!items.some(x => x.w === w.en.toLowerCase())) items.push({ w: w.en.toLowerCase(), cz: w.cz }); }
  if (!items.length) return done({ skip: true });
  const box = stage(host, "⛄ Zachraň sněhuláka", "Hádej písmena. Každé špatné písmeno sněhulákovi trochu roztaví. 6 pokusů!");
  let i = 0, right = 0;
  const area = el("div", "q-area"); box.append(area);
  function show() {
    counterLine(box, i, items.length);
    const it = items[i], word = it.w;
    area.innerHTML = "";
    const top = el("div", "snow-top");
    top.innerHTML = SNOWMAN;
    const info = el("div", "snow-info");
    info.append(el("div", "prompt cz small", esc(it.cz || "")));
    info.append(speakBtn(word, "lg"));
    top.append(info); area.append(top);
    const shown = el("div", "hang-word"); area.append(shown);
    const keys = el("div", "keys"); area.append(keys);
    const parts = ["p-arms", "p-buttons", "p-scarf", "p-nose", "p-eyes", "p-head"];
    let wrong = 0; const got = new Set();
    const draw = () => { shown.innerHTML = [...word].map(c => '<span class="' + (got.has(c) ? "in" : "") + '">' + (got.has(c) ? c : "") + "</span>").join(""); };
    draw();
    "qwertyuiopasdfghjklzxcvbnm".split("").forEach(c => {
      const b = el("button", "key", c);
      b.onclick = () => {
        b.disabled = true;
        if (word.includes(c)) { got.add(c); b.classList.add("hit"); pop(); draw(); if ([...word].every(x => got.has(x))) end(true); }
        else { b.classList.add("miss"); bloop(); const p = $("." + parts[wrong], top); if (p) p.classList.add("melt"); wrong++; if (wrong >= 6) end(false); }
      };
      keys.append(b);
    });
    function end(ok) {
      $$(".key", keys).forEach(b => b.disabled = true);
      got.clear(); [...word].forEach(c => got.add(c)); draw(); say(word);
      if (ok) { right++; top.classList.add("saved"); fanfare(); if (it.id) trickyRight(it.id); feedback(area, true, "Zachráněno! ⛄🎩 " + praise()); }
      else { addTricky(it.id || "s:" + word, { t: "spell", a: word }, o.date); feedback(area, "almost", "Sněhulák se trochu roztál, ale nevadí! 💧 Slovo je <b>" + esc(word) + "</b> 📝"); }
      nextBtn(area, i + 1 < items.length ? "Další →" : "Hotovo →", () => { i++; i < items.length ? show() : done({ right, total: items.length }); });
    }
  }
  show();
}

/* ---------- 10. Read (or listen) and answer (exam parts 2, 5, 6, 7) ---------- */
function lookup(word) {
  const w = word.toLowerCase().replace(/[^a-z'-]/g, "");
  const tries = [w, w.replace(/'s$/, ""), w.replace(/s$/, ""), w.replace(/es$/, ""), w.replace(/ies$/, "y"), w.replace(/ed$/, ""), w.replace(/d$/, ""), w.replace(/ing$/, ""), w.replace(/ing$/, "e")];
  for (const t of tries) { const k = BY_EN[t] || BY_EN["to " + t]; if (k) return WORDS[k]; }
  return null;
}
function pickReading() {
  const lvl = S.readLvl;
  let cand = READINGS.filter(r => r.lvl === lvl && !S.readSeen.includes(r.title));
  if (!cand.length) cand = READINGS.filter(r => r.lvl === lvl);
  const mine = new Set(Object.keys(S.words).filter(k => ["known", "learn"].includes(S.words[k].st)).map(k => WORDS[k] && WORDS[k].en.toLowerCase()));
  const score = r => r.text.toLowerCase().split(/[^a-z']+/).filter(x => mine.has(x)).length / r.text.split(" ").length;
  return cand.sort((a, b) => score(b) - score(a))[0];
}
function renderText(text) {
  const mineKeys = new Set(S.learned.map(k => WORDS[k].en.toLowerCase()));
  const div = el("div", "reading");
  text.split(/(\s+)/).forEach(tok => {
    if (/^\s+$/.test(tok)) { div.append(document.createTextNode(" ")); return; }
    const sp = el("span", "w", esc(tok));
    const clean = tok.toLowerCase().replace(/[^a-z'-]/g, "");
    if (mineKeys.has(clean)) sp.classList.add("mine");
    sp.onclick = () => {
      $$(".tip", div).forEach(t => t.remove());
      const hit = lookup(clean); say(clean);
      if (hit) { const t = el("span", "tip", esc(hit.cz)); sp.append(t); setTimeout(() => t.remove(), 2500); }
    };
    div.append(sp);
  });
  return div;
}
function gRead(host, o, done) {
  const r = o.reading || pickReading();
  const listen = !!o.listen;
  const box = stage(host, listen ? "🎧 Poslouchej: pravda, nebo ne?" : "📖 Přečti si a odpověz", listen ? "Poslechni si text (klidně víckrát). Text si můžeš i ukázat." : "Klikni na slovo, které neznáš – uvidíš ho česky. <span class='mine-demo'>Zvýrazněná</span> slova jsou tvoje slova!");
  box.append(el("h3", "read-title", esc(r.title) + ' <small class="lvl">level ' + r.lvl + "</small>"));
  const ctr = el("div", "play-row");
  const p1 = el("button", "btn big-play", SPK + " Přehrát"), p2 = el("button", "btn", "🐢 Pomalu");
  p1.onclick = () => say(r.text, S.rate); p2.onclick = () => say(r.text, 0.65);
  ctr.append(p1, p2);
  const text = renderText(r.text);
  if (listen) { text.hidden = true; const sh = el("button", "btn ghost", "👀 Ukázat text"); sh.onclick = () => { text.hidden = false; sh.remove(); }; ctr.append(sh); setTimeout(() => say(r.text, S.rate), 500); }
  box.append(ctr, text);
  const qs = r.tf.map(t => ({ tf: t })).concat(listen ? [] : r.mc.map(m => ({ mc: m })));
  let i = 0, right = 0;
  const area = el("div", "q-area"); box.append(area);
  function show() {
    counterLine(area, i, qs.length);
    $$(".qbox", area).forEach(x => x.remove()); $$(".fb, .next", area).forEach(x => x.remove());
    const q = qs[i], qb = el("div", "qbox");
    const finish = ok => {
      if (ok) { right++; ding(); feedback(area, true, praise()); } else { bloop(); feedback(area, false, "Podívej se do textu ještě jednou 🔍"); }
      nextBtn(area, i + 1 < qs.length ? "Další →" : "Hotovo →", () => { i++; i < qs.length ? show() : finishAll(); });
    };
    if (q.tf) {
      const p = el("div", "prompt sentence", esc(q.tf[0])); p.append(speakBtn(q.tf[0])); qb.append(p);
      const opts = el("div", "opts two");
      [[true, "✔ True – pravda"], [false, "✘ False – nepravda"]].forEach(([v, lab]) => {
        const b = el("button", "opt", lab);
        b.onclick = () => { $$("button.opt", qb).forEach(x => x.disabled = true); const ok = v === q.tf[1]; b.classList.add(ok ? "right" : "wrong"); if (!ok) $$("button.opt", qb).forEach(x => { if (x !== b) x.classList.add("right"); }); finish(ok); };
        opts.append(b);
      });
      qb.append(opts);
    } else {
      const [qq, okA, bad] = q.mc;
      const p = el("div", "prompt sentence", esc(qq)); p.append(speakBtn(qq)); qb.append(p);
      const opts = el("div", "opts");
      shuffle([okA].concat(bad)).forEach(t => {
        const b = el("button", "opt", "<span>" + esc(t) + "</span>");
        b.onclick = () => { $$("button.opt", qb).forEach(x => x.disabled = true); const ok = t === okA; b.classList.add(ok ? "right" : "wrong"); if (!ok) $$("button.opt", qb).forEach(x => { if ($("span", x).textContent === okA) x.classList.add("right"); }); finish(ok); };
        opts.append(b);
      });
      qb.append(opts);
    }
    area.append(qb);
  }
  function finishAll() {
    if (!S.readSeen.includes(r.title)) S.readSeen.push(r.title);
    const score = right / qs.length;
    let msg = "";
    if (score >= 0.8) { S.readStreak = Math.max(0, S.readStreak) + 1; if (S.readStreak >= 2 && S.readLvl < 6) { S.readLvl++; S.readStreak = 0; msg = "level"; } }
    else if (score < 0.5) { S.readStreak = Math.min(0, S.readStreak) - 1; if (S.readStreak <= -2 && S.readLvl > 1) { S.readLvl--; S.readStreak = 0; } }
    else S.readStreak = 0;
    save();
    done({ right, total: qs.length, levelUp: msg === "level" });
  }
  show();
}

/* ---------- 11. Listen and pick: English -> Czech check ---------- */
function pickKeys(n) {
  const now = realDay();
  const recheck = Object.keys(S.words).filter(k => S.words[k].st === "known" && S.words[k].rc && S.words[k].rc <= now);
  const learning = learningKeys();
  const known = Object.keys(S.words).filter(k => S.words[k].st === "known");
  const out = [];
  [shuffle(recheck).slice(0, 3), shuffle(learning), shuffle(known)].forEach(list => list.forEach(k => { if (out.length < n && !out.includes(k)) out.push(k); }));
  return out;
}
function gPick(host, o, done) {
  const keys = o.keys || pickKeys(o.n || 6);
  if (keys.length < 2) return done({ skip: true });
  const box = stage(host, "👂 Poslouchej a vyber", "Uslyšíš anglické slovo. Vyber, co znamená <b>česky</b>.");
  let i = 0, right = 0;
  const area = el("div", "q-area"); box.append(area);
  function show() {
    counterLine(box, i, keys.length);
    const k = keys[i], w = WORDS[k], st = wstate(k);
    area.innerHTML = "";
    const ctr = el("div", "play-row");
    const p1 = el("button", "btn big-play", SPK + " Přehrát"); p1.onclick = () => say(w.en);
    ctr.append(p1); area.append(ctr);
    setTimeout(() => say(w.en), 300);
    const opts = el("div", "opts");
    shuffle([w].concat(others(k, 2, "cz"))).forEach(x => {
      const b = el("button", "opt", "<span>" + esc(x.cz) + "</span>");
      b.onclick = () => {
        $$("button.opt", area).forEach(y => y.disabled = true);
        const ok = x.key === k; b.classList.add(ok ? "right" : "wrong");
        if (ok) { right++; ding(); feedback(area, true, praise() + " <b>" + esc(w.en) + "</b> = " + esc(w.cz)); }
        else { bloop(); $$("button.opt", area).forEach(y => { if ($("span", y).textContent === w.cz) y.classList.add("right"); }); wrongAnswer(k, o.date); feedback(area, "almost", "<b>" + esc(w.en) + "</b> = " + esc(w.cz) + " 📝"); }
        nextBtn(area, i + 1 < keys.length ? "Další →" : "Hotovo →", () => { i++; i < keys.length ? show() : done({ right, total: keys.length }); });
      };
      opts.append(b);
    });
    area.append(opts);
  }
  show();
}

/* ---------- 12. Memory pairs (English - Czech) ---------- */
function gMemory(host, o, done) {
  const keys = (o.keys || pickKeys(o.n || 5)).slice(0, o.n || 5);
  if (keys.length < 3) return done({ skip: true });
  const box = stage(host, "🃏 Pexeso", "Najdi dvojice: anglické slovo + české slovo.");
  const grid = el("div", "memory"); box.append(grid);
  const cards = shuffle(keys.flatMap(k => [{ k, t: WORDS[k].en, en: true }, { k, t: WORDS[k].cz, en: false }]));
  let open = [], found = 0, moves = 0;
  cards.forEach(c => {
    const b = el("button", "mcard" + (c.en ? " en" : " cz"), '<span class="back">🌿</span><span class="front">' + esc(c.t) + "</span>");
    b.onclick = () => {
      if (b.classList.contains("open") || open.length === 2) return;
      b.classList.add("open"); if (c.en) say(c.t); open.push([b, c]);
      if (open.length === 2) {
        moves++;
        const [[b1, c1], [b2, c2]] = open;
        if (c1.k === c2.k && c1.en !== c2.en) { setTimeout(() => { b1.classList.add("gone"); b2.classList.add("gone"); ding(); open = []; found++; if (found === keys.length) win(); }, 450); }
        else setTimeout(() => { b1.classList.remove("open"); b2.classList.remove("open"); open = []; }, 1100);
      }
    };
    grid.append(b);
  });
  function win() { fanfare(); feedback(box, true, "Všechny dvojice! 🎉 " + praise()); nextBtn(box, "Hotovo →", () => done({ right: keys.length, total: keys.length })); }
}

/* ---------- 13. Who fits? (exam part 8) ---------- */
function gFits(host, o, done) {
  const want = S.readLvl <= 2 ? 1 : S.readLvl <= 4 ? 2 : 3;
  let cand = MATCHING.filter(m => m.lvl <= want && !S.fitSeen.includes(m.person));
  if (!cand.length) { S.fitSeen = []; cand = MATCHING.filter(m => m.lvl <= want); }
  const m = cand.sort((a, b) => b.lvl - a.lvl)[0];
  const box = stage(host, "🧩 Co se hodí?", "Přečti si, co člověk chce. Vyber <b>jedinou</b> nabídku, která splní <b>všechno</b>.");
  const p = el("div", "person");
  p.innerHTML = "<h3>" + esc(m.person) + "</h3><ul>" + m.needs.map(n => "<li>" + esc(n) + "</li>").join("") + "</ul>";
  p.append(speakBtn(m.person + ". " + m.needs.join(" ")));
  box.append(p);
  const offers = el("div", "offers"); box.append(offers);
  let tries = 0;
  shuffle(m.offers).forEach(([name, text, ok]) => {
    const b = el("button", "offer", "<b>" + esc(name) + "</b><span>" + esc(text) + "</span>");
    b.onclick = () => {
      if (ok) { $$(".offer", offers).forEach(x => x.disabled = true); b.classList.add("right"); ding(); S.fitSeen.push(m.person); save(); feedback(box, true, (tries ? "Ano, tahle! " : praise() + " ") + "<b>" + esc(name) + "</b> splní všechno."); nextBtn(box, "Hotovo →", () => done({ right: tries ? 0 : 1, total: 1 })); }
      else { tries++; b.disabled = true; b.classList.add("wrong"); bloop(); feedback(box, false, "Tahle nesplní všechno. Zkus jinou 🔍"); }
    };
    offers.append(b);
  });
}

/* ---------- 14. Same meaning? (reading and listening: the question rewords the text) ---------- */
// level grows with the weeks: synonyms first, then rewordings from real tests, then trap words
function levelPool(items, lvlIdx, date, maxLvl, seenKey, n) {
  const wk = weekOf(date || todayStr());
  const top = Math.min(maxLvl, 1 + Math.floor(wk / 2));
  const tagged = items.map((it, i) => ({ i, it })).filter(x => x.it[lvlIdx] <= top);
  const seen = new Set(S[seenKey]);
  const fresh = x => !seen.has(x.i);
  const atTop = shuffle(tagged.filter(x => x.it[lvlIdx] === top)), lower = shuffle(tagged.filter(x => x.it[lvlIdx] < top));
  const byFresh = arr => arr.filter(fresh).concat(arr.filter(x => !fresh(x)));
  const want = Math.ceil(n * (lower.length ? 0.6 : 1));
  const out = byFresh(atTop).slice(0, want);
  return shuffle(out.concat(byFresh(lower).slice(0, n - out.length)));
}
function markSeen(seenKey, i, total) { const a = S[seenKey]; if (!a.includes(i)) a.push(i); if (a.length >= total - 3) S[seenKey] = [i]; save(); }
function gSame(host, o, done) {
  const items = levelPool(SAME, 3, o.date, 3, "sameSeen", o.n || 6);
  const box = stage(host, "👯 Stejný význam?", "Říkají obě věty <b>to samé</b>? V testu je otázka skoro vždy napsaná <b>jinými slovy</b> než text.");
  let i = 0, right = 0;
  const area = el("div", "q-area"); box.append(area);
  function show() {
    counterLine(box, i, items.length);
    const { i: idx, it } = items[i];
    area.innerHTML = "";
    const pair = el("div", "same-pair");
    [it[0], it[1]].forEach((s, j) => { const p = el("div", "prompt sentence same-s", "<small>" + (j ? "B" : "A") + "</small> " + esc(s)); p.append(speakBtn(s)); pair.append(p); });
    area.append(pair);
    setTimeout(() => { say(it[0]); }, 300);
    const opts = el("div", "opts two");
    [[1, "✅ Stejné"], [0, "❌ Něco jiného"]].forEach(([v, lab]) => {
      const b = el("button", "opt", lab);
      b.onclick = () => {
        $$("button.opt", area).forEach(y => y.disabled = true);
        const ok = v === it[2]; b.classList.add(ok ? "right" : "wrong");
        if (!ok) $$("button.opt", area).forEach(y => { if (y !== b) y.classList.add("right"); });
        const why = it[4] ? "<br><small>💡 " + esc(it[4]) + "</small>" : "";
        if (ok) { right++; ding(); feedback(area, true, praise() + (it[2] ? " Říkají to samé, jen jinými slovy." : " Tohle znamená něco jiného.") + why); }
        else { bloop(); feedback(area, "almost", (it[2] ? "Ve skutečnosti říkají <b>to samé</b>, jen jinými slovy." : "Pozor, znamená to <b>něco jiného</b>.") + why); }
        markSeen("sameSeen", idx, SAME.length);
        nextBtn(area, i + 1 < items.length ? "Další →" : "Hotovo →", () => { i++; i < items.length ? show() : done({ right, total: items.length }); });
      };
      opts.append(b);
    });
    area.append(opts);
  }
  show();
}

/* ---------- 15. Small words (listening: words that shrink and join in fast speech) ---------- */
function gSmall(host, o, done) {
  const items = levelPool(SMALL, 4, o.date, 4, "smallSeen", o.n || 6);
  const box = stage(host, "👂 Malá slovíčka", "Poslechni si větu a vyber, co přesně slyšíš. Malá slova se v rychlé řeči zkracují a slévají: <b>I'd</b> = I would nebo I had.");
  let i = 0, right = 0;
  const area = el("div", "q-area"); box.append(area);
  function show() {
    counterLine(box, i, items.length);
    const { i: idx, it } = items[i];
    area.innerHTML = "";
    const ctr = el("div", "play-row");
    const p1 = el("button", "btn big-play", SPK + " Přehrát"); p1.onclick = () => say(it[0], Math.max(S.rate, 0.95));
    const p2 = el("button", "btn", "🐢 Pomalu"); p2.onclick = () => say(it[0], 0.6);
    ctr.append(p1, p2); area.append(ctr);
    setTimeout(() => say(it[0], Math.max(S.rate, 0.95)), 300);
    area.append(el("div", "prompt sentence", esc(it[1]).replace("___", "<u>&nbsp;?&nbsp;</u>")));
    const opts = el("div", "opts" + (it[2].length === 2 ? " two" : ""));
    shuffle(it[2]).forEach(x => {
      const b = el("button", "opt", "<span>" + esc(x) + "</span>");
      b.onclick = () => {
        $$("button.opt", area).forEach(y => y.disabled = true);
        const ok = x === it[3]; b.classList.add(ok ? "right" : "wrong");
        if (!ok) $$("button.opt", area).forEach(y => { if ($("span", y).textContent === it[3]) y.classList.add("right"); });
        const full = esc(it[1]).replace("___", "<b>" + esc(it[3]) + "</b>");
        if (ok) { right++; ding(); feedback(area, true, praise() + "<br>" + full); }
        else { bloop(); feedback(area, "almost", "Slyšela jsi: „" + esc(it[0]) + "“<br>= " + full); }
        markSeen("smallSeen", idx, SMALL.length);
        nextBtn(area, i + 1 < items.length ? "Další →" : "Hotovo →", () => { i++; i < items.length ? show() : done({ right, total: items.length }); });
      };
      opts.append(b);
    });
    area.append(opts);
  }
  show();
}

/* ---------- 16. Link the words (as in the PAPE app): where do the words join in fast speech? ---------- */
// The sentences come from the grammar of the week, so she meets the same grammar again, this time by ear.
// The links are found by rule: a consonant sound joins the next vowel (get~up), the same consonant joins (bus~stop);
// a vowel or r before a vowel can join (the^end, where^are), which is fine either way.
function endSound(w) {
  w = w.toLowerCase().replace(/[^a-z']/g, "");
  if (!w) return "";
  if (/(re|r)$/.test(w) && !/(ure)$/.test(w) || w === "there" || w === "where") return "r";
  if (/[yw]$/.test(w)) return "glide";
  if (/(gh)$/.test(w)) return /(enough|laugh|cough|tough|rough)$/.test(w) ? "f" : "vowel";
  if (/[aiou]$/.test(w)) return "vowel";
  if (/e$/.test(w)) return w.length <= 3 ? "vowel" : (w.slice(-2, -1).match(/[aeiou]/) ? "vowel" : w.slice(-2, -1));
  if (/(th|sh|ch)$/.test(w)) return w.slice(-2);
  if (/(ng)$/.test(w)) return "ng";
  return w.slice(-1);
}
function startSound(w) {
  const raw = w.replace(/^[^A-Za-z0-9]+/, "");
  if (/^(8|11(?!\d)|18(?!\d))/.test(raw)) return "vowel";
  w = raw.toLowerCase();
  if (!w || /^[0-9]/.test(w)) return "num";
  if (/^(hour|honest|honour)/.test(w)) return "vowel";
  if (/^(one|once|use|usual|univers|uniform|europe|eu)/.test(w)) return "cons";
  if (/^[aeiou]/.test(w)) return "vowel";
  if (/^(th|sh|ch|ph|wh)/.test(w)) return w.slice(0, 2);
  return w[0];
}
function linkify(s) {
  const ws = s.split(/\s+/).filter(Boolean);
  let out = ws[0];
  for (let k = 1; k < ws.length; k++) {
    const a = ws[k - 1], b = ws[k];
    let j = " ";
    if (!/[,.!?;:–—-]$/.test(a) && /^[A-Za-z0-9']/.test(b) && /[A-Za-z']$/.test(a)) {
      const e = endSound(a), st = startSound(b);
      const lastL = a.toLowerCase().replace(/[^a-z]/g, "").slice(-1), firstL = b.toLowerCase().replace(/[^a-z]/g, "")[0];
      if (lastL && lastL === firstL) j = "~";   // the same letter joins: does‿she, bus‿stop, want‿to
      else if (st === "vowel") j = (e === "vowel" || e === "glide" || e === "r") ? "^" : "~";
      else if (e && e === st && e !== "vowel" && e !== "glide") j = "~";
      else if ((e === "t" && st === "d") || (e === "d" && st === "t")) j = "^";
    }
    out += j + b;
  }
  return out;
}
function grammarSentences(wk) {
  const g = GRAMMAR[wk], out = [];
  const fill = (s, a) => (a === "—" ? s.replace(/ ?___ ?/, " ") : a[0] === "'" ? s.replace(/ ?___/, a) : s.replace("___", a)).replace(/\s*\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
  (g.shoot || []).forEach(it => out.push(fill(it[0], it[1])));
  (g.gap || []).forEach(it => out.push(fill(it[0], it[1])));
  return out.map(linkify).filter(t => t.includes("~"));
}
function linkItems(date, n, free) {
  const wk = weekOf(date || todayStr());
  let pool = grammarSentences(wk);
  if (free || pool.length < n) { for (let w = 0; w <= wk; w++) if (w !== wk) pool = pool.concat(grammarSentences(w)); return shuffle(pool).slice(0, n); }
  const d = ((dayNum(date) % 7) + 7) % 7;
  return Array.from({ length: n }, (_, j) => pool[(d * n + j) % pool.length]);
}
function gLink(host, o, done) {
  const items = linkItems(o.date, o.n || 3, o.free);
  const box = stage(host, "🔗 Spoj slova", "Klepni <b>mezi slova, která se v rychlé řeči spojí</b>.<br><small>Souhláska + samohláska: <b>pick‿it‿up</b>. Stejné písmeno na konci a na začátku: <b>does‿she</b>, <b>bus‿stop</b>.</small>");
  let i = 0, right = 0;
  const area = el("div", "q-area"); box.append(area);
  function show() {
    counterLine(box, i, items.length);
    const t = items[i], plain = t.replace(/[~^]/g, " ");
    const ws = t.split(/[ ~^]/), kinds = [...t].filter(c => " ~^".includes(c));
    area.innerHTML = "";
    const ctr = el("div", "play-row");
    const p1 = el("button", "btn big-play", SPK + " Přehrát"); p1.onclick = () => say(plain, Math.max(S.rate, 0.95));
    const p2 = el("button", "btn", "🐢 Pomalu"); p2.onclick = () => say(plain, 0.6);
    ctr.append(p1, p2); area.append(ctr);
    setTimeout(() => say(plain, Math.max(S.rate, 0.95)), 300);
    const sent = el("p", "linksent");
    ws.forEach((w, k) => {
      const s = el("span", "lk", "<span>" + esc(w) + "</span>");
      if (k < ws.length - 1) { const g = el("button", "lgap"); g.type = "button"; g.setAttribute("aria-label", "Spojit " + w + " a " + ws[k + 1]); s.append(g); }
      sent.append(s);
    });
    area.append(sent);
    const gaps = $$(".lgap", sent); let over = false;
    const chk = el("button", "btn primary", "Zkontrolovat"); chk.disabled = true;
    gaps.forEach(g => g.onclick = () => { if (over) return; g.classList.toggle("on"); pop(); chk.disabled = !$(".lgap.on", sent); });
    const ctl = el("div", "center"); ctl.append(chk); area.append(ctl);
    chk.onclick = () => {
      over = true; ctl.remove(); let errors = 0;
      gaps.forEach((g, k) => {
        const on = g.classList.contains("on"); g.classList.add("on");
        if (kinds[k] === "~") { g.classList.add(on ? "right" : "late"); if (!on) errors++; }
        else if (on && kinds[k] === "^") g.classList.add("right");
        else if (on) { g.classList.add("wrong"); errors++; }
        else g.classList.remove("on");
      });
      const linked = "<b class='linked'>" + esc(t.replace(/\^/g, " ").replace(/~/g, "‿")) + "</b>";
      const tip = "<br>🗣️ Teď to řekni nahlas třikrát: pomalu, normálně, rychle.";
      if (!errors) { right++; ding(); feedback(area, true, praise() + " Našla jsi všechna spojení!<br>" + linked + tip); }
      else { bloop(); feedback(area, "almost", "Skoro! Zelená a žlutá jsou spojení.<br>" + linked + tip); }
      say(plain, 0.7);
      nextBtn(area, i + 1 < items.length ? "Další →" : "Hotovo →", () => { i++; i < items.length ? show() : done({ right, total: items.length }); });
    };
  }
  show();
}
