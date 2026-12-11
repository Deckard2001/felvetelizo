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
 *  4. Másold ki a kapott webalkalmazás-URL-t (…/exec végű), és írd be az index.html és az
 *     oktato.html elején a SCRIPT_URL = "" idézőjelei közé.
 *
 * A szkript két munkalapot hoz létre magától: „valaszok” és „csoportok”.
 * Név, e-mail-cím vagy IP-cím nem kerül rögzítésre.
 */

const SHEET_VALASZ = "valaszok";
const SHEET_CSOPORT = "csoportok";
const ITEMS = 22;
const TIPUSOK = ["Akadémikus", "Lázadó", "Kalandvágyó", "Nagyravágyó"];
const KOD_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // nincs benne O/0, I/1

function sheet_(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    if (name === SHEET_VALASZ) {
      const head = ["idopont", "csoport", "kitolto_id"];
      for (let i = 1; i <= ITEMS; i++) head.push("v" + i);
      head.push("tipus", "tipus_nev", "verzio");
      sh.appendRow(head);
    } else {
      sh.appendRow(["csoport", "nev", "kulcs_hash", "letrehozva"]);
    }
    sh.setFrozenRows(1);
  }
  return sh;
}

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

function findGroup_(code) {
  if (!code) return null;
  const data = sheet_(SHEET_CSOPORT).getDataRange().getValues();
  for (let r = 1; r < data.length; r++) {
    if (String(data[r][0]) === code) return { row: r + 1, code: code, nev: data[r][1], hash: data[r][2] };
  }
  return null;
}

function cleanCode_(c) {
  c = String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return c.length >= 4 && c.length <= 10 ? c : "";
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.action === "group") {
    const code = cleanCode_(p.csoport);
    const g = findGroup_(code);
    if (!g || !p.kulcs || hash_(String(p.kulcs)) !== g.hash) return json_({ ok: false, error: "Ismeretlen csoportkód vagy hibás oktatói kulcs." });
    const data = sheet_(SHEET_VALASZ).getDataRange().getValues();
    const rows = [];
    for (let r = 1; r < data.length; r++) {
      if (String(data[r][1]) !== code) continue;
      rows.push({ t: data[r][0], v: data[r].slice(3, 3 + ITEMS).map(Number) });
    }
    return json_({ ok: true, csoport: code, nev: g.nev, n: rows.length, rows: rows });
  }
  if (p.action === "check") {
    const g = findGroup_(cleanCode_(p.csoport));
    return json_({ ok: !!g, nev: g ? g.nev : "" });
  }
  return json_({ ok: true, service: "felvetelizo" });
}

function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: "Hibás kérés." }); }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (body.action === "create") {
      const nev = String(body.nev || "").slice(0, 80).trim() || "Névtelen csoport";
      let code;
      do { code = randomString_(6); } while (findGroup_(code));
      const kulcs = randomString_(16);
      sheet_(SHEET_CSOPORT).appendRow([code, nev, hash_(kulcs), new Date()]);
      return json_({ ok: true, csoport: code, kulcs: kulcs, nev: nev });
    }

    if (body.action === "submit") {
      const v = body.v;
      if (!Array.isArray(v) || v.length !== ITEMS || v.some(x => [1, 2, 3, 4].indexOf(Number(x)) < 0)) {
        return json_({ ok: false, error: "Hiányos válaszok." });
      }
      const id = String(body.id || "").replace(/[^A-Za-z0-9-]/g, "").slice(0, 40);
      if (!id) return json_({ ok: false, error: "Hiányzó azonosító." });
      let code = cleanCode_(body.csoport);
      if (code && !findGroup_(code)) code = "";
      const tipus = Number(body.tipus);
      const row = [new Date(), code, id].concat(v.map(Number)).concat([
        tipus >= 1 && tipus <= 4 ? tipus : "",
        tipus >= 1 && tipus <= 4 ? TIPUSOK[tipus - 1] : "",
        String(body.ver || "").slice(0, 20)
      ]);
      const sh = sheet_(SHEET_VALASZ);
      // Ha ugyanaz a kitöltő módosítja a válaszait, a sorát frissítjük, nem duplikáljuk.
      const ids = sh.getLastRow() > 1 ? sh.getRange(2, 3, sh.getLastRow() - 1, 1).getValues() : [];
      let target = -1;
      for (let r = ids.length - 1; r >= 0; r--) if (String(ids[r][0]) === id) { target = r + 2; break; }
      if (target > 0) sh.getRange(target, 1, 1, row.length).setValues([row]);
      else sh.appendRow(row);
      return json_({ ok: true, csoport: code });
    }

    return json_({ ok: false, error: "Ismeretlen művelet." });
  } finally {
    lock.releaseLock();
  }
}
