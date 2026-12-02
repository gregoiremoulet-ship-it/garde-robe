"use strict";
/* =========================================================
   Maison — garde-robe
   Sections : constantes · utilitaires · stockage & migration ·
   dialogues · dates & porté · météo · générateur · vues
   ========================================================= */
const VERSION = "15";

/* ---------- constantes ---------- */
const CATS = ["T-shirt", "Chemise", "Pull & sweat", "Bas", "Veste", "Chaussures"];
const EMO = { "T-shirt": "👕", Chemise: "👔", "Pull & sweat": "🧶", Haut: "👕", Bas: "👖", Robe: "👗", Veste: "🧥", Chaussures: "👟", Accessoire: "🧣" };
const SEAS = ["Été", "Mi-saison", "Hiver"];
const STYLES = { street: "Street", casual: "Casual", chic: "Habillé" };
const COL = { Noir: "#111", Blanc: "#f5f5f5", Gris: "#999", Beige: "#d9c3a0", Marron: "#7a4a2a", Bleu: "#2a5db0", Marine: "#14284b", Vert: "#2f7d4f", Rouge: "#c0262d", Rose: "#e88ab0", Jaune: "#f2c230", Orange: "#e8782a", Violet: "#7a4fb0" };
const NEUTRAL = ["Noir", "Blanc", "Gris", "Beige", "Marine", "Marron"];
const POP = ["Vert", "Rouge", "Rose", "Jaune", "Orange", "Violet", "Bleu"];

/* ---------- utilitaires ---------- */
const $ = s => document.querySelector(s), m = $("#m"), sheet = $("#sheet");
const id = () => Math.random().toString(36).slice(2, 9);
const pick = a => a[Math.floor(Math.random() * a.length)];
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const norm = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const tgl = (arr, v) => arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v];
const SS = o => Array.isArray(o.seas) ? o.seas : (o.seas ? [o.seas] : []);
const sty = c => c.style || "casual";
const defImg = u => !u ? "" : u.startsWith("L:") ? "/" + u.slice(2) : "/api/img?url=" + encodeURIComponent(u.startsWith("U:") ? "https://image.uniqlo.com/UQ/ST3/eu/imagesgoods/" + u.slice(2) + "?width=700" : "https://cdn.shopify.com/s/files/1/0087/6193/3920/files/" + u.slice(2));
const isTemp = c => !c.img || c.img.startsWith("/api/img");
const toast = t => { const e = $("#toast"); e.textContent = t; e.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove("on"), 2600) };
const resize = (file, max) => new Promise(ok => { const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => { const s = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = im.width * s; c.height = im.height * s; c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL("image/jpeg", .82)) }; im.src = r.result }; r.readAsDataURL(file) });

let S = { clothes: [], outfits: [], worn: {} }, tab = "today", WX = null;
const ui = { seas: "", lf: "", cat: "", q: "", so: "cat", np: false, sel: [], bs: [], src: "mine" };
const C = i => S.clothes.find(c => c.id === i);
const byName = n => S.clothes.find(c => c.name === n);
const W = () => S.worn || (S.worn = {});

/* ---------- stockage ---------- */
const idb = () => new Promise((ok, ko) => { const r = indexedDB.open("garderobe", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => ok(r.result); r.onerror = ko });
async function load() { const d = await idb(); return new Promise(ok => { const q = d.transaction("kv").objectStore("kv").get("state"); q.onsuccess = () => ok(q.result) }) }
async function save() { const d = await idb(); await new Promise(r => { const t = d.transaction("kv", "readwrite"); t.objectStore("kv").put(S, "state"); t.oncomplete = t.onerror = t.onabort = r }) }

/* Met les données de l'appareil à niveau, quelle que soit leur ancienneté. Idempotent. */
function migrate() {
  const v = S.defV || 0;
  S.clothes = S.clothes || []; S.outfits = S.outfits || []; W();
  const ren = n => (REN.find(x => x[0] === n) || [, n])[1];
  S.outfits.forEach(o => o.name = ren(o.name));
  Object.values(W()).forEach(w => w.name = ren(w.name));
  IREN.forEach(([o, n]) => { const c = byName(o); if (c && !byName(n)) { c.name = n; c.style = null } if (S.defItems) S.defItems = S.defItems.map(k => k === o ? n : k) });
  const g = byName("Jean brut G-Star");
  if (g) { S.clothes = S.clothes.filter(x => x !== g); S.outfits.forEach(o => o.items = o.items.filter(i => i !== g.id)) }
  S.clothes.forEach(c => { if (c.cat === "Haut") c.cat = /^(pull|sweat)/i.test(c.name) ? "Pull & sweat" : "T-shirt"; delete c.occ });
  // pièces par défaut : ajoutées une seule fois, photos provisoires remplacées par les vraies
  const known = new Set(S.defItems || []);
  DEF.forEach(([n, cat, color, u, style, motif]) => {
    let c = byName(n);
    if (!c && !known.has(n)) { c = { id: id(), name: n, cat, color, seas: "", img: defImg(u) }; S.clothes.push(c) }
    if (!c) return;
    if (u && u.startsWith("L:") && isTemp(c)) c.img = defImg(u);
    if (c.style == null) c.style = style;
    if (c.motif == null) c.motif = !!motif;
    if (v < 3 && n === "Veste en cuir") c.color = color;
  });
  S.defItems = DEF.map(d => d[0]);
  // looks par défaut
  const N = n => (byName(n) || {}).id;
  if (v < 11) {
    const keep = {};
    S.outfits = S.outfits.filter(o => { if (keep[o.name]) { Object.values(W()).forEach(w => { if (w.id === o.id) w.id = keep[o.name].id }); return false } keep[o.name] = o; return true });
    DEFL.forEach(([n, it, se]) => { let o = keep[n]; if (!o) { o = { id: id(), name: n }; S.outfits.push(o) } o.items = it.map(N).filter(Boolean); o.seas = se });
  } else {
    const kl = new Set(S.defLooks || DEFL.map(d => d[0])), have = new Set(S.outfits.map(o => o.name));
    DEFL.forEach(([n, it, se]) => { if (!kl.has(n) && !have.has(n)) S.outfits.push({ id: id(), name: n, items: it.map(N).filter(Boolean), seas: se }) });
  }
  S.defLooks = DEFL.map(d => d[0]);
  S.outfits.forEach(o => { delete o.render; delete o.occ; o.seas = SS(o) });
  if (v < 15) S.outfits.forEach(o => { addTee(o); if (weakName(o.name)) { const old = o.name; o.name = autoName(o.items); Object.values(W()).forEach(w => { if (w.id === o.id || w.name === old) w.name = o.name }) } });
  delete S.me;
  S.defV = 15;
}

/* ---------- noms automatiques & t-shirt manquant ---------- */
const lc = s => s.toLowerCase();
function short(c) {
  const n = c.name, col = lc(c.color);
  const rules = [[/cuir/i, "Cuir"], [/laine/i, "Laine marine"], [/k-way/i, "Stone"], [/^veste beige/i, "Harrington"], [/vert et rose|flatbush/i, "Flatbush"], [/marinière/i, "Marinière"], [/henley/i, "Henley"], [/stüssy/i, "Stüssy"], [/carhartt/i, "Carhartt"],
    [/torsadé/i, "Torsadé " + col], [/col roulé/i, "Col roulé " + col], [/zip/i, "Zip " + col], [/polo/i, "Polo " + col], [/stone/i, "Stone " + col], [/capuche/i, "Hoodie " + col],
    [/jean bleu clair/i, "denim clair"], [/jean bleu foncé/i, "denim brut"], [/^jean/i, "jean " + col], [/^pantalon/i, "pantalon " + col], [/^veste/i, "Veste " + col], [/^pull/i, "Pull " + col], [/^t-shirt/i, "Tee " + col], [/^chemise/i, "Chemise " + col]];
  for (const [r, s] of rules) if (r.test(n)) return s;
  return n
}
function autoName(items) {
  const cs = items.map(C).filter(Boolean), f = k => cs.find(c => c.cat === k);
  const parts = [f("Veste"), f("Pull & sweat") || f("Chemise") || f("T-shirt"), f("Bas")].filter(Boolean).map(short);
  let n = parts.join(" · ") || "Tenue", i = 2;
  while (S.outfits.some(o => o.name === n)) n = parts.join(" · ") + " " + "I".repeat(i++);
  return n
}
const weakName = n => !n || /^look\b|^idée|^idee|\s\d+$/i.test(n.trim()) || S.clothes.some(c => c.name === n);
function addTee(o) {
  const cs = o.items.map(C).filter(Boolean);
  if (cs.some(c => ["T-shirt", "Chemise"].includes(c.cat))) return;
  const p = cs.find(c => c.cat === "Pull & sweat");
  if (p && /col roulé/i.test(p.name)) return;
  const want = !p ? ["T-shirt blanc fin normal"] : /capuche|sweat/i.test(p.name) ? ["T-shirt blanc épais", "T-shirt noir épais"] : ["Blanc", "Beige"].includes(p.color) ? ["T-shirt bleu foncé près du corps", "T-shirt blanc près du corps"] : ["T-shirt blanc fin normal", "T-shirt blanc près du corps"];
  const t = want.map(byName).find(Boolean) || S.clothes.find(c => c.cat === "T-shirt" && c.color === "Blanc");
  if (t) o.items = [t.id, ...o.items]
}

/* ---------- dialogues (remplacent prompt / confirm) ---------- */
function dialog(html, buttons) {
  return new Promise(res => {
    const d = $("#dlg");
    d.innerHTML = `<div class="dlg">${html}<div class="row" style="justify-content:flex-end;margin-top:20px">${buttons.map((b, i) => `<button class="btn sm ${b.ghost ? "ghost" : ""}" data-i="${i}">${b.label}</button>`).join("")}</div></div>`;
    d.classList.add("open");
    const inp = d.querySelector("input");
    const done = i => { d.classList.remove("open"); res({ i, v: inp ? inp.value.trim() : "" }) };
    if (inp) { setTimeout(() => { inp.focus(); inp.select() }, 50); inp.onkeydown = e => { if (e.key === "Enter") done(buttons.length - 1) } }
    d.querySelectorAll("[data-i]").forEach(b => b.onclick = () => done(+b.dataset.i));
    d.onclick = e => { if (e.target === d) done(-1) };
  })
}
const ask = async (title, val = "") => { const r = await dialog(`<div class="hn">${esc(title)}</div><input value="${esc(val)}">`, [{ label: "Annuler", ghost: 1 }, { label: "OK" }]); return r.i === 1 && r.v ? r.v : null };
const confirmBox = async (text, ok = "Supprimer") => (await dialog(`<div class="hn">${esc(text)}</div>`, [{ label: "Annuler", ghost: 1 }, { label: ok }])).i === 1;

/* ---------- dates & porté ---------- */
const dk = d => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10) };
const TODAY = () => dk(new Date());
const daysAgo = k => Math.round((new Date(TODAY()) - new Date(k)) / 864e5);
function recentPieces(n) { const r = new Set(); Object.entries(W()).forEach(([k, v]) => { const d = daysAgo(k); if (d >= 0 && d < n) v.items.forEach(i => r.add(i)) }); return r }
function lookAge(o) { let a = 1e9; Object.entries(W()).forEach(([k, v]) => { if (v.id === o.id) { const d = daysAgo(k); if (d >= 0 && d < a) a = d } }); return a }
async function wear(items, name, lid, day) { day = day || TODAY(); W()[day] = { items, name, id: lid || "" }; await save(); toast(day === TODAY() ? "Porté aujourd'hui ✓" : "Ajouté à l'agenda") }
const keyP = items => { const cs = items.map(C).filter(Boolean); return cs.find(c => c.cat === "Veste") || cs.find(c => c.cat === "Pull & sweat") || cs.find(c => c.cat === "Chemise") || cs.find(c => c.cat === "T-shirt") || cs[0] };
const thumb = items => { const k = keyP(items); return k && k.img ? k.img : (items.map(C).filter(c => c && c.img)[0] || {}).img };
const pic = c => c.img ? `<img src="${c.img}" alt="">` : `<div class="ph">${EMO[c.cat] || ""}</div>`;
const row = (c, n) => `<div class="pc">${pic(c)}<span>${esc(c.name)}</span>${n != null ? `<em>${n}×</em>` : ""}</div>`;
const tile = (c, x = "") => `<div class="it ${x}" data-id="${c.id}">${pic(c)}<div class="lb"><span class="dot" style="background:${COL[c.color] || "#ccc"}"></span>${esc(c.name)}</div></div>`;

/* ---------- météo (Open-Meteo, gratuit) ---------- */
async function weather() {
  if (WX) return WX;
  const pos = await new Promise(r => { if (!navigator.geolocation) return r(null); navigator.geolocation.getCurrentPosition(p => r(p.coords), () => r(null), { timeout: 6000, maximumAge: 36e5 }) });
  const lat = pos ? pos.latitude : 48.85, lon = pos ? pos.longitude : 2.35;
  try {
    const j = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=apparent_temperature,precipitation_probability&daily=weather_code,precipitation_sum&timezone=auto&forecast_days=1`)).json();
    const at = j.hourly.apparent_temperature, pp = j.hourly.precipitation_probability;
    const morning = Math.round((at[8] + at[9]) / 2), aft = Math.round(Math.max(at[13], at[14], at[15]));
    const rainP = Math.max(...pp.slice(7, 21).map(x => x || 0)), feel = (morning + aft) / 2;
    WX = { morning, aft, rainP, rain: rainP >= 50 || j.daily.precipitation_sum[0] >= 1, layer: aft - morning >= 7, wc: j.daily.weather_code[0], seas: feel >= 19 ? "Été" : feel <= 9 ? "Hiver" : "Mi-saison", here: !!pos };
  } catch { WX = { seas: "" } }
  return WX
}
const WICON = c => c == null ? "" : c <= 1 ? "☀️" : c <= 3 ? "⛅" : c <= 48 ? "🌫️" : c <= 67 || c >= 80 ? "🌧️" : c <= 77 ? "❄️" : "⛈️";
function wxHtml() {
  if (!WX) return `<div class="wx">Météo…</div>`;
  if (WX.morning == null) return `<div class="wx">Météo indisponible</div>`;
  const tips = [];
  if (WX.rain) tips.push("Pluie prévue : K-way ou cuir, évite le daim et le blanc");
  if (WX.layer) tips.push("Gros écart dans la journée : prends une couche à enlever");
  return `<div class="wx">${WICON(WX.wc)} ${WX.morning}° le matin · ${WX.aft}° l'après-midi${WX.rainP ? ` · pluie ${WX.rainP} %` : ""} · ${WX.here ? "chez toi" : "Paris"}</div>${tips.map(t => `<div class="wxa">${t}</div>`).join("")}`
}
const wxOpts = () => ({ rain: !!(WX && WX.rain), layer: !!(WX && WX.layer) });

/* ---------- générateur ---------- */
const seasonOK = (c, s) => !s || !c.seas || c.seas === s || c.seas === "Toute l'année";
const heavy = c => /torsadé|col roulé|laine/i.test(c.name);
const longS = c => /manches longues|fin long|henley/i.test(c.name);
function shoeScore(s, cs, rain) {
  const bot = cs.find(c => c.cat === "Bas") || {}, st = cs.map(sty), ss = sty(s), autry = /autry/i.test(s.name);
  let v = s.color === "Blanc" ? .3 : 0;
  if (st.includes("chic")) v += ss === "chic" ? 2.5 : ss === "street" ? -3 : 0;
  if (st.includes("street")) v += ss === "street" ? 1.5 : ss === "chic" ? -4 : 0;
  if (["Blanc", "Beige"].includes(bot.color) && s.color === "Blanc") v += 2;
  if (cs.filter(c => c.color === "Noir").length >= 2 && s.color === "Noir") v += 2;
  if (["Noir", "Gris"].includes(bot.color) && s.color === "Noir") v += 1.5;
  if (cs.some(c => c.color === "Marine" && c.cat !== "Bas") && s.color === "Marine") v += 1.5;
  if (s.color === "Marron" && ["Beige", "Marron", "Blanc", "Marine"].includes(bot.color)) v += 1;
  if (/^jean/i.test(bot.name || "") && ss === "chic") v -= 1;
  if (s.color === bot.color && s.color !== "Noir") v -= 1;
  if (rain) v += autry ? -3 : 1;
  return v
}
function shoeFor(ids, o = {}) {
  const cs = ids.map(C).filter(Boolean), Sh = S.clothes.filter(c => c.cat === "Chaussures");
  let best = null, bs = -1e9;
  Sh.forEach(s => { const v = shoeScore(s, cs, o.rain) + (o.rand ? Math.random() * .8 : 0); if (v > bs) { bs = v; best = s } });
  return best && best.id
}
function generate(seas, must, o = {}) {
  const M = must ? C(must) : null;
  const L = (...k) => S.clothes.filter(c => k.includes(c.cat) && seasonOK(c, seas));
  let T = L("T-shirt", "Chemise"), P = L("Pull & sweat"), B = L("Bas"), V = L("Veste");
  if (seas === "Été") { T = T.filter(c => !longS(c)); P = [] }
  if (seas === "Mi-saison") P = P.filter(c => !heavy(c));
  if (M) { if (["T-shirt", "Chemise"].includes(M.cat)) T = [M]; if (M.cat === "Pull & sweat") P = [M]; if (M.cat === "Bas") B = [M]; if (M.cat === "Veste") V = [M] }
  if ((!T.length && !P.length) || !B.length) return null;
  const TU = T.filter(c => !/polo|henley/i.test(c.name)), rec = recentPieces(3);
  let best = null, bs = -1e9;
  for (let n = 0; n < 400; n++) {
    const it = [];
    const layer = p => { if (TU.length && !/col roulé/i.test(p.name) && Math.random() < .5) it.push(pick(TU)); it.push(p) };
    if (seas === "Été" || !P.length) it.push(pick(T.length ? T : P));
    else if (seas === "Hiver") layer(pick(P));
    else if (Math.random() < .5) layer(pick(P)); else it.push(pick(T.length ? T : P));
    const outer = it[it.length - 1], bot = pick(B); it.push(bot);
    let jac = null;
    if (V.length && seas !== "Été" && (seas === "Hiver" || o.rain || o.layer || Math.random() < .6)) { jac = pick(V); it.push(jac) }
    if (M && M.cat !== "Chaussures" && !it.includes(M)) continue;
    let s = Math.random() * 4;
    const st = it.map(sty);
    if (st.includes("street") && st.includes("chic")) s -= 5;
    if (it.filter(c => c.motif).length > 1) s -= 6;
    const pops = it.filter(c => POP.includes(c.color)).length; if (pops > 1) s -= 6 * (pops - 1);
    if (outer.color === bot.color && outer.color !== "Noir") s -= 4;
    if (it.filter(c => c.color === "Noir").length >= 3) s -= 2;
    if (jac && jac.color === outer.color) s -= 2;
    if (jac && jac.color === bot.color && jac.color !== "Noir") s -= 1.5;
    if (seas === "Hiver" && it.some(heavy)) s += 1;
    if (it.filter(c => NEUTRAL.includes(c.color)).length >= it.length - 1) s += 1;
    if (o.rain) { if (jac && /k-way|cuir/i.test(jac.name)) s += 2; if (bot.color === "Blanc") s -= 2; if (!jac && seas !== "Été") s -= 2 }
    it.forEach(c => { if (rec.has(c.id)) s -= 4 });
    if (s > bs) { bs = s; best = it }
  }
  if (!best) return null;
  const ids = best.map(c => c.id), sh = M && M.cat === "Chaussures" ? M.id : shoeFor(ids, { rain: o.rain, rand: 1 });
  if (sh) ids.push(sh);
  return ids
}

/* ---------- navigation ---------- */
const TABS = [["today", "Idées"], ["closet", "Dressing"], ["outfits", "Looks"], ["agenda", "Agenda"], ["me", "Moi"]];
function render() {
  $("#nav").innerHTML = TABS.map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-t="${k}">${l}</button>`).join("");
  $("#sub").textContent = `${new Date().toLocaleDateString("fr", { weekday: "long", day: "numeric", month: "long" })} · ${S.clothes.length} pièces · ${S.outfits.length} looks`;
  m.style.animation = "none"; m.offsetWidth; m.style.animation = "";
  ({ today, closet, outfits, agenda, me })[tab]()
}
$("#nav").onclick = e => { const b = e.target.closest("button"); if (b) { tab = b.dataset.t; render(); scrollTo(0, 0) } };
const openSheet = h => { sheet.innerHTML = `<div>${h}</div>`; sheet.classList.add("open") };
const closeSheet = () => sheet.classList.remove("open");
sheet.onclick = e => { if (e.target === sheet) closeSheet() };

/* ---------- Idées ---------- */
function build() {
  ui.deckKey = ui.seas + "|" + ui.src; ui.idx = 0;
  if (ui.src === "gen") { const g = generate(ui.seas, null, wxOpts()); ui.deck = g ? [{ name: "Idée du jour", items: g, gen: 1 }] : [] }
  else {
    const rec = recentPieces(3);
    let l = S.outfits.filter(o => !ui.seas || !SS(o).length || SS(o).includes(ui.seas)).map(o => ({ o, a: lookAge(o), r: Math.random() - o.items.filter(i => rec.has(i)).length * .5 }));
    const fresh = l.filter(x => x.a > 7); if (fresh.length) l = fresh;
    l.sort((x, y) => y.r - x.r); ui.deck = l.map(x => ({ name: x.o.name, items: x.o.items, id: x.o.id }))
  }
}
function hero() {
  const h = $("#hero"), cur = ui.deck[ui.idx];
  if (!cur) { h.innerHTML = `<div class="empty">Aucun look pour cette saison.</div>`; return }
  const its = cur.items.map(C).filter(Boolean);
  h.innerHTML = `<div class="hero"><div class="hg">${its.map(c => `<div class="hp">${pic(c)}<span>${esc(c.name)}</span></div>`).join("")}</div>
  <div class="hb"><button class="nv" id="pv" aria-label="Précédent">‹</button><div style="text-align:center"><div class="hn">${esc(cur.name)}</div><small>${cur.gen ? "idée générée" : (ui.idx + 1) + " / " + ui.deck.length}</small></div><button class="nv" id="nx" aria-label="Suivant">›</button></div>
  <div class="row" style="justify-content:center"><button class="btn" id="wr">Je le porte aujourd'hui</button>${cur.gen ? `<button class="btn ghost" id="sv">Garder</button>` : ""}</div></div>`;
  const go = d => { if (ui.src === "gen" && d > 0 && ui.idx === ui.deck.length - 1) { const g = generate(ui.seas, null, wxOpts()); if (g) ui.deck.push({ name: "Idée du jour", items: g, gen: 1 }) } ui.idx = (ui.idx + d + ui.deck.length) % ui.deck.length; hero() };
  $("#pv").onclick = () => go(-1); $("#nx").onclick = () => go(1);
  let x0 = null; h.ontouchstart = e => x0 = e.touches[0].clientX; h.ontouchend = e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1) };
  $("#wr").onclick = async () => { await wear(cur.items, cur.name, cur.id); today() };
  if (cur.gen) $("#sv").onclick = async () => { const n = await ask("Nom du look", "Idée du " + new Date().toLocaleDateString("fr")); if (!n) return; const o = { id: id(), name: n, items: cur.items, seas: ui.seas ? [ui.seas] : [] }; S.outfits.push(o); Object.assign(cur, { gen: 0, name: n, id: o.id }); await save(); toast("Look enregistré ✨"); hero() }
}
function today() {
  const wd = W()[TODAY()];
  m.innerHTML = `${wxHtml()}${wd ? `<div class="worn"><small>Porté aujourd'hui</small><div class="hn">${esc(wd.name)}</div></div>` : ""}<h2>Le look du jour</h2>
  <div class="row" id="sz">${SEAS.map(x => `<button class="chip ${ui.seas === x ? "on" : ""}" data-v="${x}">${x}</button>`).join("")}</div>
  <div class="row" style="margin:6px 0 16px"><button class="tg ${ui.src === "mine" ? "on" : ""}" data-src="mine">Mes looks</button><button class="tg ${ui.src === "gen" ? "on" : ""}" data-src="gen">Nouvelles idées</button></div><div id="hero"></div>`;
  m.querySelectorAll("#sz .chip").forEach(b => b.onclick = () => { ui.seas = ui.seas === b.dataset.v ? "" : b.dataset.v; ui.manual = 1; today() });
  m.querySelectorAll("[data-src]").forEach(b => b.onclick = () => { ui.src = b.dataset.src; today() });
  if (!WX) weather().then(w => { if (!ui.manual && w.seas) ui.seas = w.seas; ui.deck = null; if (tab === "today") today() });
  if (ui.deckKey !== ui.seas + "|" + ui.src || !ui.deck) build();
  hero()
}

/* ---------- Dressing ---------- */
function closet() {
  const so = [["cat", "Catégorie"], ["color", "Couleur"], ["name", "Nom"], ["worn", "Plus portées"]];
  m.innerHTML = `<h2>Mon dressing</h2><button class="btn" id="add">＋ Ajouter une pièce</button>
  <input id="q" type="search" placeholder="Rechercher une pièce" value="${esc(ui.q)}" style="margin-top:16px">
  <div class="row" style="margin:8px 0">${["", ...CATS].map(c => `<button class="chip ${ui.cat === c ? "on" : ""}" data-c="${c}">${c || "Tout"}</button>`).join("")}</div>
  <div class="row" style="margin-bottom:16px"><small>Trier</small><select id="so" style="width:auto;margin:0">${so.map(([k, l]) => `<option value="${k}" ${ui.so === k ? "selected" : ""}>${l}</option>`).join("")}</select><button class="tg ${ui.np ? "on" : ""}" id="np">Photos provisoires</button></div><div id="cg"></div>`;
  const cnt = {}; Object.values(W()).forEach(w => w.items.forEach(i => cnt[i] = (cnt[i] || 0) + 1));
  const ck = Object.keys(COL), sorters = { cat: (a, b) => CATS.indexOf(a.cat) - CATS.indexOf(b.cat), color: (a, b) => ck.indexOf(a.color) - ck.indexOf(b.color) || a.name.localeCompare(b.name), name: (a, b) => a.name.localeCompare(b.name), worn: (a, b) => (cnt[b.id] || 0) - (cnt[a.id] || 0) };
  const draw = () => {
    const l = S.clothes.filter(c => (!ui.cat || c.cat === ui.cat) && (!ui.q || norm(c.name).includes(norm(ui.q))) && (!ui.np || isTemp(c))).sort(sorters[ui.so] || sorters.cat);
    $("#cg").innerHTML = `<p class="mut">${l.length} pièce${l.length > 1 ? "s" : ""}</p><div class="grid">${l.map(c => tile(c)).join("")}</div>${l.length ? "" : `<div class="empty">Aucune pièce ici.</div>`}`;
    $("#cg").querySelectorAll(".it").forEach(e => e.onclick = () => itemView(C(e.dataset.id)))
  };
  $("#q").oninput = e => { ui.q = e.target.value; draw() };
  $("#so").onchange = e => { ui.so = e.target.value; draw() };
  $("#np").onclick = e => { ui.np = !ui.np; e.target.classList.toggle("on"); draw() };
  m.querySelectorAll("[data-c]").forEach(b => b.onclick = () => { ui.cat = b.dataset.c; m.querySelectorAll("[data-c]").forEach(x => x.classList.toggle("on", x === b)); draw() });
  $("#add").onclick = () => clothForm();
  draw()
}
function itemView(c) {
  const looks = S.outfits.filter(o => o.items.includes(c.id)), ideas = [], seen = new Set();
  for (let t = 0; t < 15 && ideas.length < 3; t++) { const g = generate(ui.seas || "", c.id, wxOpts()) || generate("", c.id); if (!g) break; const k = g.slice().sort().join(); if (!seen.has(k)) { seen.add(k); ideas.push(g) } }
  const card = (items, name, attr, keep) => `<div class="card"><b>${esc(name)}</b><div class="mini">${items.map(C).filter(Boolean).map(x => row(x)).join("")}</div><div class="row" style="margin-top:12px"><button class="btn sm" ${attr}>Je le porte aujourd'hui</button>${keep}</div></div>`;
  openSheet(`<div class="ihd">${c.img ? `<img src="${c.img}" alt="">` : ""}<div><small>${esc(c.cat)} · ${STYLES[sty(c)]}</small><div class="hn" style="margin:4px 0 10px">${esc(c.name)}</div><button class="tg" id="ed">✎ Modifier la pièce</button></div></div>
  <h2>Idées avec</h2>${ideas.map((g, i) => card(g, "Idée " + (i + 1), `data-wg="${i}"`, `<button class="btn sm ghost" data-kg="${i}">Garder</button>`)).join("") || `<p class="empty">Pas d'idée possible avec cette pièce</p>`}<button class="btn ghost sm" id="more">↻ Autres idées</button>
  <h2>Tes looks avec (${looks.length})</h2>${looks.map(o => card(o.items, o.name, `data-wl="${o.id}"`, "")).join("") || `<p class="empty">Aucun look avec cette pièce</p>`}`);
  $("#ed").onclick = () => clothForm(c); $("#more").onclick = () => itemView(c);
  sheet.querySelectorAll("[data-wg]").forEach(b => b.onclick = async () => { await wear(ideas[b.dataset.wg], "Idée avec " + c.name, ""); closeSheet(); render() });
  sheet.querySelectorAll("[data-wl]").forEach(b => b.onclick = async () => { const o = S.outfits.find(x => x.id === b.dataset.wl); await wear(o.items, o.name, o.id); closeSheet(); render() });
  sheet.querySelectorAll("[data-kg]").forEach(b => b.onclick = async () => { const n = await ask("Nom du look", c.name + " " + (+b.dataset.kg + 1)); if (!n) return; S.outfits.push({ id: id(), name: n, items: ideas[b.dataset.kg], seas: ui.seas ? [ui.seas] : [] }); await save(); toast("Look enregistré ✨"); b.outerHTML = "<small>Enregistré ✓</small>" })
}
function clothForm(c) {
  const isNew = !c; c = c ? { ...c } : { id: id(), name: "", cat: "T-shirt", color: "Noir", seas: "", img: "", style: "casual", motif: false };
  const opt = (a, v, e) => (e ? `<option value="">${e}</option>` : "") + a.map(x => `<option ${x === v ? "selected" : ""}>${x}</option>`).join("");
  const cats = CATS.includes(c.cat) ? CATS : [...CATS, c.cat];
  openSheet(`<h2 style="margin-top:0">${isNew ? "Nouvelle pièce" : "Modifier"}</h2>
  <div class="drop" id="dr">${c.img ? `<img src="${c.img}" alt="">` : "📷 Touche pour ajouter une photo"}<input type="file" accept="image/*" id="f"></div>
  <input id="n" placeholder="Nom (ex : Chemise Oxford blanche)" value="${esc(c.name)}">
  <select id="c">${opt(cats, c.cat)}</select>
  <div class="row" style="margin:10px 0" id="sws">${Object.keys(COL).map(k => `<button class="sw ${k === c.color ? "on" : ""}" data-k="${k}" style="background:${COL[k]}" title="${k}" aria-label="${k}"></button>`).join("")}</div>
  <small>Style</small><div class="row" id="st" style="margin:6px 0 10px">${Object.entries(STYLES).map(([k, l]) => `<button class="tg ${sty(c) === k ? "on" : ""}" data-k="${k}">${l}</button>`).join("")}<button class="tg ${c.motif ? "on" : ""}" id="mo">Motif / gros logo</button></div>
  <select id="s">${opt(SEAS, c.seas, "Toute l'année")}</select><br>
  <div class="row"><button class="btn" id="ok">Enregistrer</button>${isNew ? "" : `<button class="btn ghost" id="del">Supprimer</button>`}</div>`);
  const onF = async e => { if (!e.target.files[0]) return; c.img = await resize(e.target.files[0], 700); $("#dr").innerHTML = `<img src="${c.img}" alt=""><input type="file" accept="image/*" id="f">`; $("#f").onchange = onF };
  $("#f").onchange = onF;
  $("#sws").onclick = e => { const k = e.target.dataset.k; if (!k) return; c.color = k; sheet.querySelectorAll(".sw").forEach(s => s.classList.toggle("on", s.dataset.k === k)) };
  $("#st").onclick = e => { const b = e.target.closest("button"); if (!b) return; if (b.id === "mo") { c.motif = !c.motif; b.classList.toggle("on") } else { c.style = b.dataset.k; sheet.querySelectorAll("#st [data-k]").forEach(x => x.classList.toggle("on", x === b)) } };
  $("#ok").onclick = async () => { c.name = $("#n").value.trim() || c.cat; c.cat = $("#c").value; c.seas = $("#s").value; const o = C(c.id); if (o) Object.assign(o, c); else S.clothes.push(c); await save(); closeSheet(); render() };
  if (!isNew) $("#del").onclick = async () => { if (!await confirmBox(`Supprimer « ${c.name} » ?`)) return; S.clothes = S.clothes.filter(x => x.id !== c.id); S.outfits.forEach(o => o.items = o.items.filter(i => i !== c.id)); await save(); closeSheet(); render() }
}

/* ---------- Looks ---------- */
function outfits() {
  const OL = S.outfits.filter(o => !ui.lf || SS(o).includes(ui.lf));
  m.innerHTML = `<h2>Mes looks</h2><button class="btn" id="add">＋ Créer un look</button><div class="row" style="margin:18px 0 10px">${["", ...SEAS].map(x => `<button class="chip ${ui.lf === x ? "on" : ""}" data-lf="${x}">${x || "Tous"}</button>`).join("")}</div>` +
    (OL.map(o => `<div class="card"><div class="row">${thumb(o.items) ? `<img class="cov" src="${thumb(o.items)}" alt="">` : ""}<b>${esc(o.name)}</b><button class="tg" data-n="${o.id}">✎ Renommer</button></div>
  <div class="row" style="margin-top:8px">${SEAS.map(x => `<button class="tg ${SS(o).includes(x) ? "on" : ""}" data-s="${o.id}" data-v="${x}">${x}</button>`).join("")}</div>
  <div class="mini">${o.items.map(C).filter(Boolean).map(c => row(c)).join("")}</div>
  <div class="row" style="margin-top:12px"><button class="btn sm" data-w="${o.id}">Porter aujourd'hui</button><button class="btn sm ghost" data-d="${o.id}" aria-label="Supprimer">🗑</button></div></div>`).join("") || `<div class="empty">Aucun look pour l'instant.</div>`);
  const F = i => S.outfits.find(x => x.id === i);
  m.querySelectorAll("[data-lf]").forEach(b => b.onclick = () => { ui.lf = b.dataset.lf; outfits() });
  m.querySelectorAll("[data-s]").forEach(b => b.onclick = async () => { const o = F(b.dataset.s); o.seas = tgl(SS(o), b.dataset.v); b.classList.toggle("on"); await save() });
  m.querySelectorAll("[data-n]").forEach(b => b.onclick = async () => { const o = F(b.dataset.n), n = await ask("Nouveau nom du look", o.name); if (!n) return; Object.values(W()).forEach(w => { if (w.id === o.id) w.name = n }); o.name = n; await save(); outfits() });
  m.querySelectorAll("[data-w]").forEach(b => b.onclick = async () => { const o = F(b.dataset.w); await wear(o.items, o.name, o.id) });
  m.querySelectorAll("[data-d]").forEach(b => b.onclick = async () => { const o = F(b.dataset.d); if (!await confirmBox(`Supprimer le look « ${o.name} » ?`)) return; S.outfits = S.outfits.filter(x => x !== o); await save(); render() });
  $("#add").onclick = () => { ui.sel = []; builder() }
}
function builder() {
  ui.bs = [];
  openSheet(`<h2 style="margin-top:0">Nouveau look</h2><input id="n" placeholder="Nom du look"><div class="row" id="bs" style="margin:10px 0">${SEAS.map(x => `<button class="tg" data-v="${x}">${x}</button>`).join("")}</div>
  ${CATS.map(k => { const l = S.clothes.filter(c => c.cat === k); return l.length ? `<h2>${k}</h2><div class="grid">${l.map(c => tile(c)).join("")}</div>` : "" }).join("") || `<p class="mut">Ajoute d'abord des vêtements.</p>`}<br><button class="btn" id="ok">Enregistrer</button>`);
  $("#bs").onclick = e => { const v = e.target.dataset.v; if (!v) return; ui.bs = tgl(ui.bs, v); e.target.classList.toggle("on") };
  sheet.querySelectorAll(".it").forEach(e => e.onclick = () => { const i = e.dataset.id; ui.sel = tgl(ui.sel, i); e.classList.toggle("sel") });
  $("#ok").onclick = async () => { if (!ui.sel.length) return toast("Choisis au moins une pièce"); S.outfits.push({ id: id(), name: $("#n").value.trim() || "Look " + (S.outfits.length + 1), items: ui.sel, seas: ui.bs }); await save(); closeSheet(); render() }
}

/* ---------- Agenda & statistiques ---------- */
function agenda() {
  const b = ui.mo || (ui.mo = TODAY().slice(0, 7)), [y, mo] = b.split("-").map(Number);
  const first = new Date(y, mo - 1, 1), nd = new Date(y, mo, 0).getDate(), off = (first.getDay() + 6) % 7;
  let cells = ""; for (let i = 0; i < off; i++) cells += "<div></div>";
  for (let d = 1; d <= nd; d++) { const k = `${b}-${String(d).padStart(2, "0")}`, w = W()[k], im = w && thumb(w.items); cells += `<div class="cd ${k === TODAY() ? "td" : ""} ${w ? "has" : ""}" data-d="${k}"><span>${d}</span>${im ? `<img src="${im}" alt="">` : ""}</div>` }
  m.innerHTML = `<h2>Agenda</h2><div class="hb"><button class="nv" id="pm" aria-label="Mois précédent">‹</button><div class="hn" style="text-transform:capitalize">${first.toLocaleDateString("fr", { month: "long", year: "numeric" })}</div><button class="nv" id="nm" aria-label="Mois suivant">›</button></div>
  <div class="cal">${["L", "M", "M", "J", "V", "S", "D"].map(x => `<small>${x}</small>`).join("")}${cells}</div><p class="mut" style="margin-top:16px">Touche un jour pour voir ou choisir sa tenue</p>${stats()}`;
  $("#pm").onclick = () => { ui.mo = dk(new Date(y, mo - 2, 1)).slice(0, 7); agenda() };
  $("#nm").onclick = () => { ui.mo = dk(new Date(y, mo, 1)).slice(0, 7); agenda() };
  m.querySelectorAll(".cd").forEach(e => e.onclick = () => dayView(e.dataset.d));
  m.querySelectorAll(".sleep img").forEach(e => e.onclick = () => itemView(C(e.dataset.id)))
}
function stats() {
  const E = Object.entries(W()).filter(([k]) => daysAgo(k) >= 0);
  if (!E.length) return `<h2>Statistiques</h2><p class="empty">Marque tes tenues portées pour voir ici tes pièces préférées et celles que tu oublies.</p>`;
  const pc = {}, lc = {};
  E.forEach(([, w]) => { w.items.forEach(i => pc[i] = (pc[i] || 0) + 1); if (w.id) lc[w.id] = (lc[w.id] || 0) + 1 });
  const top = (o, f, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([i, c]) => [f(i), c]).filter(x => x[0]);
  const tp = top(pc, C, 5), tl = top(lc, i => S.outfits.find(o => o.id === i), 3);
  const shoes = S.clothes.filter(c => c.cat === "Chaussures").map(c => [c, pc[c.id] || 0]).sort((a, b) => b[1] - a[1]);
  const r30 = recentPieces(30), sleeping = S.clothes.filter(c => !r30.has(c.id) && c.cat !== "Chaussures");
  const span = Math.max(...E.map(([k]) => daysAgo(k))) + 1;
  return `<h2>Statistiques</h2><p class="mut">${E.length} jour${E.length > 1 ? "s" : ""} enregistré${E.length > 1 ? "s" : ""}</p>
  <small>Pièces les plus portées</small><div class="mini" style="margin-bottom:18px">${tp.map(([c, n]) => row(c, n)).join("")}</div>
  ${tl.length ? `<small>Looks préférés</small><div class="mini" style="margin-bottom:18px">${tl.map(([o, n]) => `<div class="pc">${thumb(o.items) ? `<img src="${thumb(o.items)}" alt="">` : `<div class="ph"></div>`}<span>${esc(o.name)}</span><em>${n}×</em></div>`).join("")}</div>` : ""}
  <small>Chaussures</small><div class="mini" style="margin-bottom:18px">${shoes.map(([c, n]) => row(c, n)).join("")}</div>
  <small>Pas portées depuis 30 jours · ${sleeping.length}</small>${span < 14 ? `<p class="mut" style="margin:6px 0">Plus parlant après 2 semaines d'enregistrement</p>` : ""}<div class="sleep">${sleeping.map(c => c.img ? `<img src="${c.img}" data-id="${c.id}" title="${esc(c.name)}" alt="${esc(c.name)}">` : "").join("")}</div>`
}
function dayView(k) {
  const w = W()[k], lab = new Date(k + "T12:00").toLocaleDateString("fr", { weekday: "long", day: "numeric", month: "long" });
  const list = S.outfits.map(o => { const t = thumb(o.items); return `<div class="pc" data-o="${o.id}" style="cursor:pointer">${t ? `<img src="${t}" alt="">` : `<div class="ph"></div>`}<span>${esc(o.name)}</span></div>` }).join("");
  openSheet(`<h2 style="margin-top:0;text-transform:capitalize">${lab}</h2>${w ? `<small>Tenue</small><div class="hn" style="margin:4px 0 8px">${esc(w.name)}</div><div class="mini">${w.items.map(C).filter(Boolean).map(c => row(c)).join("")}</div><br><button class="btn ghost sm" id="rm">Retirer</button><h2>Changer pour</h2>` : `<small>Choisis un look pour ce jour</small>`}<div class="mini">${list}</div>`);
  if (w) $("#rm").onclick = async () => { delete W()[k]; await save(); closeSheet(); agenda() };
  sheet.querySelectorAll("[data-o]").forEach(e => e.onclick = async () => { const o = S.outfits.find(x => x.id === e.dataset.o); await wear(o.items, o.name, o.id, k); closeSheet(); agenda() })
}

/* ---------- Moi ---------- */
function me() {
  m.innerHTML = `<h2>Moi</h2>
  <div class="card"><small>Sauvegarde</small><p class="mut" style="margin:8px 0 14px">Tes données sont stockées sur cet appareil. Exporte-les pour les garder ou les passer sur un autre appareil.</p>
  <div class="row"><button class="btn ghost sm" id="ex">⬇ Exporter</button><label class="btn ghost sm">⬆ Importer<input type="file" id="im" accept=".json" hidden></label></div></div>
  <div class="card"><small>Application · version ${VERSION}</small><p class="mut" style="margin:8px 0 14px">L'appli se met à jour toute seule. En cas de souci d'affichage, force la mise à jour.</p><button class="btn ghost sm" id="up">↻ Forcer la mise à jour</button></div>`;
  $("#ex").onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: "application/json" })); a.download = "garde-robe.json"; a.click() };
  $("#im").onchange = e => { const r = new FileReader(); r.onload = async () => { try { S = JSON.parse(r.result); migrate(); await save(); toast("Importé ✅"); render() } catch { toast("Fichier invalide") } }; r.readAsText(e.target.files[0]) };
  $("#up").onclick = hardUpdate
}

/* ---------- mises à jour de l'appli ---------- */
async function hardUpdate() { if (window.caches) for (const k of await caches.keys()) await caches.delete(k); location.reload() }
async function checkUpdate() {
  try {
    const t = await (await fetch("/app.js?nocache=" + Date.now())).text(), v = (t.match(/const VERSION = "([^"]+)"/) || [])[1];
    if (v && v !== VERSION) { const b = $("#upd"); b.innerHTML = `Nouvelle version disponible · <u>Mettre à jour</u>`; b.classList.add("on"); b.onclick = hardUpdate }
  } catch { }
}

/* ---------- démarrage ---------- */
load().then(async d => { if (d) S = d; migrate(); await save(); render(); checkUpdate() });
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => { });
