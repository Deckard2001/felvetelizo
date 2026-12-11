/**
 * Milyen felvételiző vagy? – adatgyűjtő szkript (Google Táblázat + Apps Script)
 *
 * Telepítés (egyszer kell):
 *  1. Hozz létre egy új, üres Google Táblázatot (pl. „Felvételiző – válaszok”).
 *  2. Bővítmények → Apps Script. Töröld ki a minta kódot, és másold be ezt a teljes fájlt. Mentés.
 *  3. Telepítés → Új telepítés → típus: Webalkalmazás.
 *       Végrehajtás mint: Én
 *       Hozzáférés: Bárki
 *     → Telepítés. Engedélyezd a hozzáférést a saját fiókoddal.
 *  4. Másold ki a kapott webalkalmazás-URL-t (…/exec végű), és írd be az index.html, az oktato.html
 *     és a kutatas/index.html elején a SCRIPT_URL = "" idézőjelei közé.
 *
 * A szkript három munkalapot hoz létre magától:
 *  – „valaszok”: a teszt kitöltései (egy sor egy kitöltés),
 *  – „csoportok”: az oktatói felületen létrehozott csoportok,
 *  – „kutatas”: a kitöltés előtti és utáni kérdőív; egy sor egy résztvevő, a két kérdőív
 *    a résztvevő azonosítója alapján ugyanabba a sorba kerül.
 * Név, e-mail-cím vagy IP-cím nem kerül rögzítésre.
 */

const SHEET_VALASZ = "valaszok";
const SHEET_CSOPORT = "csoportok";
const SHEET_KUTATAS = "kutatas";
const ITEMS = 22;
const TIPUSOK = ["Akadémikus", "Lázadó", "Kalandvágyó", "Nagyravágyó"];
const KOD_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // nincs benne O/0, I/1
const ELO3 = ["elo3_megfogalmazas", "elo3_uj_otletek", "elo3_szukites", "elo3_magyarazat", "elo3_osszehasonlitas"];
const V = Array.from({ length: ITEMS }, (_, i) => "v" + (i + 1));
// A teszt oszlopai („valaszok”)
const COLS_T = ["resztvevo_id", "csoport", "teszt_idopont"].concat(V, ["tipus", "tipus_nev", "verzio"]);
// Az előtte–utána kérdőív oszlopai („kutatas”)
const COLS_K = ["resztvevo_id", "kitoltokod", "letrehozva", "elo_idopont", "elo1_tudas", "elo2_hasznalna"].concat(ELO3,
  ["teszt_kesz_jelezve", "uto_idopont", "uto1_csillag", "uto2_fizetne", "uto3_igeny", "uto4_megjegyzes", "verzio"]);
const HEADS = { valaszok: COLS_T, kutatas: COLS_K, csoportok: ["csoport", "nev", "kulcs_hash", "letrehozva"] };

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
function cleanId_(s) { return String(s || "").replace(/[^A-Za-z0-9-]/g, "").slice(0, 40); }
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
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(HEADS[name]);
    sh.setFrozenRows(1);
  }
  return sh;
}

// Egy munkalap teljes tartalma és az oszlopnevek helye
function table_(name) {
  const sh = sheet_(name);
  const data = sh.getDataRange().getValues();
  const col = {};
  data[0].forEach((h, i) => { col[String(h)] = i; });
  return { sh, data, col };
}

// Egy résztvevő sorának frissítése (vagy létrehozása) a megadott mezőkkel
function upsert_(name, id, fields) {
  const t = table_(name), n = HEADS[name].length;
  let r = -1;
  for (let i = t.data.length - 1; i >= 1; i--) if (String(t.data[i][t.col.resztvevo_id]) === id) { r = i; break; }
  const row = r > 0 ? t.data[r].slice() : new Array(n).fill("");
  while (row.length < n) row.push("");
  if (r < 0) { row[t.col.resztvevo_id] = id; if ("letrehozva" in t.col) row[t.col.letrehozva] = new Date(); }
  Object.keys(fields).forEach(k => { if (k in t.col) row[t.col[k]] = fields[k]; });
  if (r > 0) t.sh.getRange(r + 1, 1, 1, row.length).setValues([row]);
  else t.sh.appendRow(row);
  return row;
}

function findGroup_(code) {
  if (!code) return null;
  const data = sheet_(SHEET_CSOPORT).getDataRange().getValues();
  for (let r = 1; r < data.length; r++) {
    if (String(data[r][0]) === code) return { row: r + 1, code: code, nev: data[r][1], hash: data[r][2] };
  }
  return null;
}

function newKod_(t) {
  const used = {};
  for (let i = 1; i < t.data.length; i++) used[String(t.data[i][t.col.kitoltokod])] = true;
  let k;
  do { k = randomString_(5); } while (used[k]);
  return k;
}

// ---------- GET ----------
function doGet(e) {
  const p = (e && e.parameter) || {};

  // Oktatói nézet: a csoport tesztválaszai és a kitöltés állása
  if (p.action === "group") {
    const code = cleanCode_(p.csoport);
    const g = findGroup_(code);
    if (!g || !p.kulcs || hash_(String(p.kulcs)) !== g.hash) return json_({ ok: false, error: "Ismeretlen csoportkód vagy hibás oktatói kulcs." });
    const t = table_(SHEET_VALASZ), rows = [];
    for (let i = 1; i < t.data.length; i++) {
      const d = t.data[i];
      if (String(d[t.col.csoport]) !== code || d[t.col.teszt_idopont] === "") continue;
      rows.push({ t: d[t.col.teszt_idopont], v: V.map(c => Number(d[t.col[c]])) });
    }
    return json_({ ok: true, csoport: code, nev: g.nev, n: rows.length, rows: rows });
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
    const t = table_(SHEET_KUTATAS);
    for (let i = t.data.length - 1; i >= 1; i--) {
      const d = t.data[i];
      if (String(d[t.col.kitoltokod]) !== kod) continue;
      return json_({ ok: true, id: String(d[t.col.resztvevo_id]), kod: kod,
        pre: d[t.col.elo_idopont] !== "", test: d[t.col.teszt_kesz_jelezve] !== "", post: d[t.col.uto_idopont] !== "" });
    }
    return json_({ ok: false });
  }

  return json_({ ok: true, service: "felvetelizo" });
}

// ---------- POST ----------
function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: "Hibás kérés." }); }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    // Új csoport (oktatói felület)
    if (body.action === "create") {
      const nev = String(body.nev || "").slice(0, 80).trim() || "Névtelen csoport";
      let code;
      do { code = randomString_(6); } while (findGroup_(code));
      const kulcs = randomString_(16);
      sheet_(SHEET_CSOPORT).appendRow([code, text_(nev), hash_(kulcs), new Date()]);
      return json_({ ok: true, csoport: code, kulcs: kulcs, nev: nev });
    }

    const id = cleanId_(body.id);
    if (!id) return json_({ ok: false, error: "Hiányzó azonosító." });
    let code = cleanCode_(body.csoport);
    if (code && !findGroup_(code)) code = "";

    // 1. Kitöltés előtti kérdőív
    if (body.action === "pre") {
      const pre = body.pre || {}, rank = Array.isArray(pre.rank) ? pre.rank : [];
      const t = table_(SHEET_KUTATAS);
      let kod = "";
      for (let i = 1; i < t.data.length; i++) if (String(t.data[i][t.col.resztvevo_id]) === id) { kod = String(t.data[i][t.col.kitoltokod]); break; }
      if (!kod) kod = newKod_(t);
      const f = { kitoltokod: kod, elo_idopont: new Date(), elo1_tudas: intIn_(pre.p1, 1, 6), elo2_hasznalna: intIn_(pre.p2, 1, 5), verzio: String(body.ver || "").slice(0, 20) };
      ELO3.forEach((c, k) => { f[c] = intIn_(rank[k], 1, ELO3.length); });
      upsert_(SHEET_KUTATAS, id, f);
      return json_({ ok: true, kod: kod });
    }

    // A teszt (a 22 állítás és a besorolás), az index.html küldi
    if (body.action === "test" || body.action === "submit") {
      const v = body.v;
      if (!Array.isArray(v) || v.length !== ITEMS || v.some(x => [1, 2, 3, 4].indexOf(Number(x)) < 0)) {
        return json_({ ok: false, error: "Hiányos válaszok." });
      }
      const tipus = Number(body.tipus);
      const f = { teszt_idopont: new Date(), tipus: tipus >= 1 && tipus <= 4 ? tipus : "", tipus_nev: tipus >= 1 && tipus <= 4 ? TIPUSOK[tipus - 1] : "", verzio: String(body.ver || "").slice(0, 20) };
      if (code) f.csoport = code;
      V.forEach((c, i) => { f[c] = Number(v[i]); });
      upsert_(SHEET_VALASZ, id, f);
      return json_({ ok: true });
    }

    // A résztvevő jelezte, hogy kitöltötte a tesztet (a kutatás oldalán)
    if (body.action === "testdone") {
      upsert_(SHEET_KUTATAS, id, { teszt_kesz_jelezve: new Date() });
      return json_({ ok: true });
    }

    // 3. Kitöltés utáni kérdőív
    if (body.action === "post" || body.action === "feedback") {
      const post = body.post || {};
      upsert_(SHEET_KUTATAS, id, { uto_idopont: new Date(), uto1_csillag: intIn_(post.stars, 1, 5), uto2_fizetne: intIn_(post.pay, 1, 6), uto3_igeny: text_(post.need), uto4_megjegyzes: text_(post.note) });
      return json_({ ok: true });
    }

    return json_({ ok: false, error: "Ismeretlen művelet." });
  } finally {
    lock.releaseLock();
  }
}
