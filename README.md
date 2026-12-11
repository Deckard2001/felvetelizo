# Milyen felvételiző vagy?

Egyetemválasztási kérdőív és kutatás romániai magyar középiskolásoknak (pilot).

Két külön alkalmazás van a repóban, közös adatgyűjtő szkripttel:

**1. A teszt** (a repó gyökerében)

| Fájl | Mire való |
|---|---|
| `index.html` | A teszt: besorolás a négy felvételizőtípus egyikébe, a 11 dimenziós profil és az illeszkedési jelentés egy kiválasztott magyarországi egyetemhez. |
| `oktato.html` | Oktatói felület: a csoport nevének megadása után QR-kód a teszthez, alatta a csoport eredménye, amely magától frissül. |

**2. Az előtte–utána kutatás** (`kutatas/` mappa, a teszttől független)

| Fájl | Mire való |
|---|---|
| `kutatas/index.html` | A kérdőív három lépésben: kezdő kérdések, a teszt kitöltése (link a tesztre), záró kérdések. Bármikor megszakítható, és ugyanazzal a QR-kóddal folytatható. |
| `kutatas/qr.html` | Kivetíthető QR-kód a kérdőívhez. |

`apps-script.gs`: az adatgyűjtő szkript a Google Táblázathoz, mindkét alkalmazásnak.

Élő címek:
- teszt: https://deckard2001.github.io/felvetelizo/
- oktatói felület: https://deckard2001.github.io/felvetelizo/oktato.html
- kutatás: https://deckard2001.github.io/felvetelizo/kutatas/
- a kutatás QR-kódja kivetítéshez: https://deckard2001.github.io/felvetelizo/kutatas/qr.html

## Hogyan működik a kutatás folytatása?

1. A diák beolvassa a QR-kódot, elfogadja a tájékoztatót, és kitölti a három kezdő kérdést. A böngészője megjegyez egy véletlen azonosítót, és kap egy ötjegyű kitöltőkódot is.
2. Megnyitja és kitölti a tesztet. Közben be is zárhatja az oldalt.
3. Újra beolvassa ugyanazt a QR-kódot, jelzi, hogy kitöltötte a tesztet, és megkapja a négy záró kérdést.

Ha a diák másik telefonról vagy böngészőből folytatná, vagy törlődtek a böngészőadatai, a kitöltőkóddal ott folytathatja, ahol abbahagyta. Közös eszközön (például iskolai tableten) az „Új kitöltés indítása” linkkel lehet a következő diákra váltani.

## Az adatgyűjtés bekapcsolása (egyszer kell)

1. Hozz létre egy új, üres Google Táblázatot, például „Felvételiző – válaszok” néven.
2. A táblázatban: **Bővítmények → Apps Script**. Töröld ki a minta kódot, másold be az `apps-script.gs` teljes tartalmát, és mentsd el.
3. **Telepítés → Új telepítés**, típusnak válaszd a **Webalkalmazás**t.
   - Végrehajtás: **Én** (a saját fiókod)
   - Hozzáférés: **Bárki**
   - **Telepítés**, majd engedélyezd a hozzáférést a saját Google-fiókoddal.
4. Másold ki a kapott webalkalmazás-URL-t (`…/exec` a vége).
5. Írd be ezt az URL-t az `index.html`, az `oktato.html` és a `kutatas/index.html` elején a `SCRIPT_URL = ""` idézőjelei közé. Az `index.html`-ben és a `kutatas/index.html`-ben a `CONTACT` sorba írd be a kapcsolattartó nevét, intézményét és e-mail-címét. Ez jelenik meg a tájékoztatóban.

Amíg a `SCRIPT_URL` üres, minden oldal bemutató módban működik, és semmit nem küld sehova.

Ha később módosítod a szkriptet, a **Telepítések kezelése** menüben a meglévő telepítéshez adj új verziót, így az URL nem változik.

## Mi kerül a táblázatba?

**`kutatas` munkalap: az előtte–utána kérdőív.** Egy sor egy résztvevő, a kezdő és a záró kérdőív a résztvevő azonosítója alapján ugyanabba a sorba kerül.

| Oszlop | Tartalom |
|---|---|
| `resztvevo_id` | véletlen azonosító |
| `kitoltokod` | ötjegyű kód a folytatáshoz |
| `letrehozva`, `elo_idopont` | a kezdő kérdőív ideje |
| `elo1_tudas` | 1–6, a válaszlehetőségek sorrendjében; 6 = nem tervez magyarországi egyetemen továbbtanulni |
| `elo2_hasznalna` | 1–5 |
| `elo3_megfogalmazas`, `elo3_uj_otletek`, `elo3_szukites`, `elo3_magyarazat`, `elo3_osszehasonlitas` | az öt lehetőség helyezése (1 = legfontosabb) |
| `teszt_kesz_jelezve` | mikor jelezte, hogy kitöltötte a tesztet |
| `uto_idopont` | a záró kérdőív ideje |
| `uto1_csillag` | 1–5 |
| `uto2_fizetne` | 1 = 1000–1500 Ft, 2 = 1500–2500 Ft, 3 = 2500–3500 Ft, 4 = több mint 3500 Ft, 5 = nem fizetne, 6 = nem tudja |
| `uto3_igeny`, `uto4_megjegyzes` | szabad szöveg |
| `verzio` | az alkalmazás verziója |

Ha egy időpontoszlop üres, az a lépés még nincs kész.

**`valaszok` munkalap: a teszt kitöltései.** Egy sor egy kitöltés: `resztvevo_id`, `csoport`, `teszt_idopont`, `v1`–`v22` (1–4), `tipus` (1 = Akadémikus, 2 = Lázadó, 3 = Kalandvágyó, 4 = Nagyravágyó), `tipus_nev`, `verzio`. Ha a diák módosítja a válaszait, a sora frissül.

**`csoportok` munkalap:** az oktatói felületen létrehozott csoportok (kód, név, az oktatói kulcs ellenőrzőösszege, létrehozás ideje).

Név, e-mail-cím vagy IP-cím nem kerül rögzítésre, és adat csak a tájékoztató elfogadása után kerül a táblázatba. A táblázat SPSS-be is beolvasható: **Fájl → Letöltés → .xlsx vagy .csv**.

## Az illeszkedési jelentésről

A jelentés kommunikációs illeszkedést mutat. Egy egyetem profilja a weboldalán talált márkaígéret kódolásán alapul: dimenziónként igen/nem, szövegben és képen. A „nem szerepel az ígéretben” tehát csak azt jelenti, hogy a kódolt szövegben nem jelent meg. A jelentés nem minősíti az egyetemet. A részletes rész a próbaidőszakban nyitva van. A valódi fizetéshez szerveroldali előállítás és fizetési szolgáltató kell.
