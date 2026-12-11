/**
 * Milyen felvételiző vagy? – adatgyűjtő szkript (Google Táblázat + Apps Script)
 *
 * Telepítés (egyszer kell):
 *  1. Hozz létre egy új, üres Google Táblázatot (pl. „Felvételiző – adatok”).
 *  2. Bővítmények → Apps Script. Töröld ki a minta kódot, és másold be ezt a teljes fájlt. Mentés.
 *  3. Üzembe helyezés → Új üzembe helyezés → típus: Webalkalmazás.
 *       Végrehajtás másként: Én
 *       Ki férhet hozzá: Bárki
 *     → Üzembe helyezés. Engedélyezd a hozzáférést a saját fiókoddal.
 *  4. A kapott webalkalmazás-URL-t (…/exec végű) írd be az index.html, az oktato.html
 *     és a kutatas/index.html elején a SCRIPT_URL = "" idézőjelei közé.
 *
 * Felépítés – úgy, hogy sok egyidejű kitöltőt is bírjon:
 *  – Minden beérkező lépés (kezdő kérdőív, teszt, záró kérdőív) egyetlen új sorként kerül a „naplo”
 *    lapra. Ez gyors, nem kell hozzá beolvasni a táblázatot, és nem kell zárolni.
 *  – A „kutatas” lapot (egy sor egy résztvevő, a kezdő és a záró kérdőív összekapcsolva) és a „valaszok”
 *    lapot (a teszt kitöltései) a szkript 5 percenként magától újraépíti a naplóból. Azonnal is
 *    frissítheted: a táblázat menüjében Felvételiző → Táblázatok frissítése most.
 *  – A várólistára (varolista/ oldal) feliratkozók a „varolista” lapra kerülnek, egy e-mail-cím egyszer.
 *  – Ezeket a lapokat ne szerkeszd kézzel, mert a következő frissítés felülírja. A „naplo” a nyers adat.
 *  – A tesztnél és a kérdőívnél név, e-mail-cím vagy IP-cím nem kerül rögzítésre. E-mail-címet csak a
 *    várólista kér, és azt a szkript soha nem adja ki (egyik lekérdezés sem tartalmazza).
 */

const NAPLO = "naplo";
const SHEET_VALASZ = "valaszok";
const SHEET_KUTATAS = "kutatas";
const SHEET_CSOPORT = "csoportok";
const SHEET_VAROLISTA = "varolista";
const ITEMS = 22;
const TIPUSOK = ["Akadémikus", "Lázadó", "Kalandvágyó", "Nagyravágyó"];
const KOD_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // nincs benne O/0, I/1
const ELO3 = ["elo3_megfogalmazas", "elo3_uj_otletek", "elo3_szukites", "elo3_magyarazat", "elo3_osszehasonlitas"];
const V = Array.from({ length: ITEMS }, (_, i) => "v" + (i + 1));
const TERHELES = "terheles-";   // a terheléses próba azonosítóinak eleje

const HEADS = {
  naplo: ["idopont", "esemeny", "esemeny_id", "resztvevo_id", "kitoltokod", "csoport", "adat"],
  kutatas: ["resztvevo_id", "kitoltokod", "letrehozva", "elo_idopont", "elo1_tudas", "elo2_hasznalna"].concat(ELO3,
    ["teszt_kesz_jelezve", "uto_idopont", "uto1_csillag", "uto2_fizetne", "uto3_igeny", "uto4_megjegyzes", "verzio"]),
  valaszok: ["resztvevo_id", "csoport", "teszt_idopont"].concat(V, ["tipus", "tipus_nev", "verzio"]),
  csoportok: ["csoport", "nev", "kulcs_hash", "letrehozva"],
  varolista: ["email", "szerep", "felveteli_eve", "feliratkozott", "utoljara"]
};

// ---------- segédfüggvények ----------
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function hash_(s) {
  const raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8);
  return raw.map(b => ((b + 256) % 256).toString(16).padStart(2, "0")).join("");
}
function randomString_(n) {
  let s = "";
  for (let i = 0; i < n; i++) s += KOD_ABC.charAt(Math.floor(Math.random() * KOD_ABC.length));
  return s;
}
function cleanCode_(c) {
  c = String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return c.length >= 4 && c.length <= 10 ? c : "";
}
function cleanId_(s) { return String(s || "").replace(/[^A-Za-z0-9-]/g, "").slice(0, 60); }
// Szabad szöveg: hosszkorlát, és ne értelmezze a táblázat képletként
function text_(s) {
  s = String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, 1000);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
function intIn_(x, lo, hi) {
  const n = Number(x);
  return Number.isInteger(n) && n >= lo && n <= hi ? n : "";
}
function sheet_(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (sh) return sh;
  // Létrehozás zárolással: a fejléc előbb kerül a lapra, mint bármelyik adatsor
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    sh = ss.getSheetByName(name);
    if (!sh) {
      sh = ss.insertSheet(name);
      sh.getRange(1, 1, 1, HEADS[name].length).setValues([HEADS[name]]);
      sh.setFrozenRows(1);
      SpreadsheetApp.flush();
    }
  } finally {
    lock.releaseLock();
  }
  return sh;
}
const isHead_ = (name, r) => String(r[0]) === HEADS[name][0] && String(r[1]) === HEADS[name][1];
function rows_(name) {
  return sheet_(name).getDataRange().getValues().filter(r => !isHead_(name, r) && r.some(x => x !== ""));
}

// Ha a napló fejléce nem az első sorban van, beszúrja felülre, és törli a máshová került fejlécsort.
// Csak sorbeszúrás és -törlés, ezért a közben érkező új sorok nem vesznek el.
function fixLogHeader_() {
  const sh = sheet_(NAPLO), data = sh.getDataRange().getValues();
  if (data.length && isHead_(NAPLO, data[0])) return;
  const stray = [];
  data.forEach((r, i) => { if (isHead_(NAPLO, r)) stray.push(i + 1); });
  for (let k = stray.length - 1; k >= 0; k--) sh.deleteRow(stray[k]);
  sh.insertRowBefore(1);
  sh.getRange(1, 1, 1, HEADS[NAPLO].length).setValues([HEADS[NAPLO]]);
  sh.setFrozenRows(1);
}

// ---------- csoportok (gyorsítótárral, hogy a sok diák ne olvassa egyszerre a lapot) ----------
function findGroup_(code) {
  if (!code) return null;
  const cache = CacheService.getScriptCache(), key = "csoport_" + code, hit = cache.get(key);
  if (hit) return JSON.parse(hit);
  const data = sheet_(SHEET_CSOPORT).getDataRange().getValues();
  for (let r = 1; r < data.length; r++) {
    if (String(data[r][0]) === code) {
      const g = { code: code, nev: String(data[r][1]), hash: String(data[r][2]) };
      cache.put(key, JSON.stringify(g), 600);
      return g;
    }
  }
  return null;
}

// ---------- a napló feldolgozása ----------
// Eseményenként az utolsó érvényes érték számít; az ismételt küldések (ugyanaz az esemény_id) egyszer számítanak.
function readLog_() {
  const seen = {}, out = [];
  rows_(NAPLO).forEach(r => {
    const eid = String(r[2]);
    if (eid && seen[eid]) return;
    seen[eid] = true;
    let adat = {};
    try { adat = JSON.parse(String(r[6] || "{}")); } catch (e) {}
    // a kitöltés ideje a diák böngészője szerint (ha később érkezett meg, akkor is a valódi kitöltési idő számít)
    let t = r[0];
    if (adat._t) { const d = new Date(adat._t); if (!isNaN(d)) t = d; delete adat._t; }
    out.push({ t: t, ev: String(r[1]), id: String(r[3]), kod: String(r[4]), csoport: String(r[5]), adat: adat });
  });
  return out;
}

function build_(log, withLoadTest) {
  const K = {}, T = {}, W = {};
  log.forEach(e => {
    if (!withLoadTest && e.id.indexOf(TERHELES) === 0) return;
    if (e.ev === "pre" || e.ev === "testdone" || e.ev === "post") {
      const k = K[e.id] || (K[e.id] = { resztvevo_id: e.id, letrehozva: e.t });
      if (e.kod) k.kitoltokod = e.kod;
      Object.keys(e.adat).forEach(c => { k[c] = e.adat[c]; });
      if (e.ev === "pre") k.elo_idopont = e.t;
      if (e.ev === "testdone") k.teszt_kesz_jelezve = e.t;
      if (e.ev === "post") k.uto_idopont = e.t;
    }
    if (e.ev === "test") {
      const t = { resztvevo_id: e.id, csoport: e.csoport, teszt_idopont: e.t };
      Object.keys(e.adat).forEach(c => { t[c] = e.adat[c]; });
      T[e.id] = t;
    }
    // Várólista: egy e-mail-cím egy sor; az első feliratkozás ideje marad, a többi adat a legutóbbi
    if (e.ev === "varolista" && e.adat.email) {
      const m = String(e.adat.email).toLowerCase();
      const w = W[m] || (W[m] = { email: m, feliratkozott: e.t });
      if (e.adat.szerep) w.szerep = e.adat.szerep;
      if (e.adat.felveteli_eve) w.felveteli_eve = e.adat.felveteli_eve;
      w.utoljara = e.t;
    }
  });
  return { K, T, W };
}

// A „kutatas” és a „valaszok” lap újraépítése a naplóból (5 percenként és a menüből)
function osszefesul() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return;
  try {
    fixLogHeader_();
    const b = build_(readLog_(), false);
    write_(SHEET_KUTATAS, Object.keys(b.K).map(id => b.K[id]));
    write_(SHEET_VALASZ, Object.keys(b.T).map(id => b.T[id]));
    write_(SHEET_VAROLISTA, Object.keys(b.W).map(m => b.W[m]));
  } finally {
    lock.releaseLock();
  }
}
function write_(name, objs) {
  const sh = sheet_(name), head = HEADS[name];
  const values = [head].concat(objs.map(o => head.map(c => (o[c] === undefined ? "" : o[c]))));
  sh.clearContents();
  sh.getRange(1, 1, values.length, head.length).setValues(values);
}

// Időzített frissítés beállítása (egyszer, magától)
function ensureTrigger_() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty("idozito")) return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(0)) return;
  try {
    if (props.getProperty("idozito")) return;
    if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === "osszefesul")) {
      ScriptApp.newTrigger("osszefesul").timeBased().everyMinutes(5).create();
    }
    props.setProperty("idozito", "1");
  } catch (err) {
    // ha most nem sikerül, a következő kérésnél újrapróbálja
  } finally {
    lock.releaseLock();
  }
}

// Menü a táblázatban
function onOpen() {
  SpreadsheetApp.getUi().createMenu("Felvételiző")
    .addItem("Táblázatok frissítése most", "osszefesul")
    .addItem("Terheléses próba sorainak törlése", "terhelesTorlese")
    .addToUi();
}

// A terheléses próba sorainak törlése a naplóból
function terhelesTorlese() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    fixLogHeader_();
    const sh = sheet_(NAPLO), data = sh.getDataRange().getValues();
    // összefüggő blokkok alulról felfelé, hogy a sorszámok ne csússzanak el
    let i = data.length - 1;
    while (i >= 1) {
      if (String(data[i][3]).indexOf(TERHELES) !== 0) { i--; continue; }
      let j = i;
      while (j - 1 >= 1 && String(data[j - 1][3]).indexOf(TERHELES) === 0) j--;
      sh.deleteRows(j + 1, i - j + 1);
      i = j - 1;
    }
  } finally {
    lock.releaseLock();
  }
  osszefesul();
}

// ---------- GET ----------
function doGet(e) {
  const p = (e && e.parameter) || {};

  // Oktatói nézet: a csoport tesztválaszai közvetlenül a naplóból
  if (p.action === "group") {
    const code = cleanCode_(p.csoport);
    const g = findGroup_(code);
    if (!g || !p.kulcs || hash_(String(p.kulcs)) !== g.hash) return json_({ ok: false, error: "Ismeretlen csoportkód vagy hibás oktatói kulcs." });
    const T = build_(readLog_().filter(x => x.ev === "test" && x.csoport === code), false).T;
    const rows = Object.keys(T).map(id => ({ t: T[id].teszt_idopont, v: V.map(c => Number(T[id][c])) }));
    return json_({ ok: true, csoport: code, nev: g.nev, n: rows.length, rows: rows });
  }

  // Oktatói nézet: az összes tesztkitöltés (30 másodpercig gyorsítótárazva, hogy sok néző se terhelje)
  if (p.action === "all") {
    const cache = CacheService.getScriptCache(), hit = cache.get("osszes_teszt");
    if (hit) return ContentService.createTextOutput(hit).setMimeType(ContentService.MimeType.JSON);
    const T = build_(readLog_().filter(x => x.ev === "test"), false).T;
    const rows = Object.keys(T).map(id => ({ t: T[id].teszt_idopont, v: V.map(c => Number(T[id][c])) }));
    const out = JSON.stringify({ ok: true, n: rows.length, rows: rows });
    if (out.length < 95000) cache.put("osszes_teszt", out, 30);
    return ContentService.createTextOutput(out).setMimeType(ContentService.MimeType.JSON);
  }

  // Csoportkód ellenőrzése a diák oldalán
  if (p.action === "check") {
    const g = findGroup_(cleanCode_(p.csoport));
    return json_({ ok: !!g, nev: g ? g.nev : "" });
  }

  // Folytatás kitöltőkóddal (másik eszközön vagy törölt böngészőadatok után)
  if (p.action === "status") {
    const kod = cleanCode_(p.kod);
    if (!kod) return json_({ ok: false });
    const log = readLog_();
    const pre = log.filter(x => x.ev === "pre" && x.kod === kod).pop();
    if (!pre) return json_({ ok: false });
    const mine = log.filter(x => x.id === pre.id);
    return json_({ ok: true, id: pre.id, kod: kod, pre: true,
      test: mine.some(x => x.ev === "testdone"), post: mine.some(x => x.ev === "post") });
  }

  return json_({ ok: true, service: "felvetelizo" });
}

// ---------- POST ----------
function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: "Hibás kérés." }); }

  // Új csoport (oktatói felület) – ritka, ezért zárolással
  if (body.action === "create") {
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      const nev = String(body.nev || "").slice(0, 80).trim() || "Névtelen csoport";
      let code;
      do { code = randomString_(6); } while (findGroup_(code));
      const kulcs = randomString_(16);
      sheet_(SHEET_CSOPORT).appendRow([code, text_(nev), hash_(kulcs), new Date()]);
      return json_({ ok: true, csoport: code, kulcs: kulcs, nev: nev });
    } finally {
      lock.releaseLock();
    }
  }

  const id = cleanId_(body.id), eid = cleanId_(body.eid) || Utilities.getUuid();
  if (!id) return json_({ ok: false, error: "Hiányzó azonosító." });
  let code = cleanCode_(body.csoport);
  if (code && !findGroup_(code)) code = "";
  const kod = cleanCode_(body.kod);
  const ver = String(body.ver || "").slice(0, 20);
  let ev = "", adat = {};

  if (body.action === "pre") {
    const pre = body.pre || {}, rank = Array.isArray(pre.rank) ? pre.rank : [];
    ev = "pre";
    adat = { elo1_tudas: intIn_(pre.p1, 1, 6), elo2_hasznalna: intIn_(pre.p2, 1, 5), verzio: ver };
    ELO3.forEach((c, k) => { adat[c] = intIn_(rank[k], 1, ELO3.length); });
  } else if (body.action === "testdone") {
    ev = "testdone";
  } else if (body.action === "post" || body.action === "feedback") {
    const post = body.post || {};
    ev = "post";
    adat = { uto1_csillag: intIn_(post.stars, 1, 5), uto2_fizetne: intIn_(post.pay, 1, 6), uto3_igeny: text_(post.need), uto4_megjegyzes: text_(post.note) };
  } else if (body.action === "test" || body.action === "submit") {
    const v = body.v;
    if (!Array.isArray(v) || v.length !== ITEMS || v.some(x => [1, 2, 3, 4].indexOf(Number(x)) < 0)) return json_({ ok: false, error: "Hiányos válaszok." });
    const tipus = Number(body.tipus);
    ev = "test";
    adat = { tipus: tipus >= 1 && tipus <= 4 ? tipus : "", tipus_nev: tipus >= 1 && tipus <= 4 ? TIPUSOK[tipus - 1] : "", verzio: ver };
    V.forEach((c, i) => { adat[c] = Number(v[i]); });
  } else if (body.action === "varolista") {
    const email = String(body.email || "").trim().toLowerCase().slice(0, 200);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json_({ ok: false, error: "Hibás e-mail-cím." });
    if (body.hozzajarul !== true) return json_({ ok: false, error: "Hiányzik a hozzájárulás." });
    const SZEREP = ["diák", "szülő", "tanár", "más"], EV = ["2027", "2028", "később"];
    ev = "varolista";
    adat = { email: text_(email), szerep: SZEREP.indexOf(body.szerep) >= 0 ? body.szerep : "",
      felveteli_eve: EV.indexOf(String(body.ev)) >= 0 ? String(body.ev) : "" };
  } else {
    return json_({ ok: false, error: "Ismeretlen művelet." });
  }

  // A kitöltés ideje a böngésző szerint, ha hihető (legfeljebb 7 nappal korábbi és nem jövőbeli)
  const ts = new Date(String(body.ts || "")), now = new Date();
  if (!isNaN(ts) && ts <= new Date(now.getTime() + 5 * 60000) && ts >= new Date(now.getTime() - 7 * 86400000)) adat._t = ts.toISOString();

  // Egyetlen sor a naplóba: az appendRow atomi, ezért nem kell zárolni
  sheet_(NAPLO).appendRow([new Date(), ev, eid, id, kod, code, JSON.stringify(adat)]);
  ensureTrigger_();
  return json_({ ok: true });
}
