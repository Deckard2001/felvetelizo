# Milyen felvételiző vagy?

Egyetemválasztási kérdőív és kutatás romániai magyar középiskolásoknak (pilot).

| Fájl | Mire való |
|---|---|
| `kutatas.html` | A kutatás belépési pontja, ide visz a QR-kód. Három lépés: kezdő kérdések, a teszt, záró kérdések. A kitöltés bármikor megszakítható, és ugyanazzal a QR-kóddal folytatható. |
| `index.html` | Maga a teszt: besorolás a négy felvételizőtípus egyikébe, a 11 dimenziós profil és az illeszkedési jelentés egy kiválasztott magyarországi egyetemhez. Önállóan is használható. |
| `oktato.html` | Oktatói felület: a csoport nevének megadása után QR-kód a diákoknak, alatta a csoport eredménye, amely magától frissül. |
| `apps-script.gs` | Az adatgyűjtő szkript a Google Táblázathoz. |

Élő címek:
- oktatóknak: https://deckard2001.github.io/felvetelizo/oktato.html
- kutatás (a QR-kód ide visz, a csoportkóddal): https://deckard2001.github.io/felvetelizo/kutatas.html
- csak a teszt: https://deckard2001.github.io/felvetelizo/

## Hogyan működik a folytatás?

1. A diák beolvassa a QR-kódot, elfogadja a tájékoztatót, és kitölti a három kezdő kérdést. A böngészője megjegyez egy véletlen azonosítót, és kap egy ötjegyű kitöltőkódot is.
2. Bezárhatja az oldalt. Ha újra beolvassa ugyanazt a QR-kódot, a teszttel folytatja.
3. A teszt után megint bezárhatja az oldalt. A következő beolvasáskor a záró kérdések jönnek.

Ha a diák másik telefonról vagy böngészőből folytatná, vagy törlődtek a böngészőadatai, a kitöltőkóddal ott folytathatja, ahol abbahagyta. Közös eszközön (például iskolai tableten) az „Új kitöltés indítása” linkkel lehet a következő diákra váltani.

## Az adatgyűjtés bekapcsolása (egyszer kell)

1. Hozz létre egy új, üres Google Táblázatot, például „Felvételiző – válaszok” néven.
2. A táblázatban: **Bővítmények → Apps Script**. Töröld ki a minta kódot, másold be az `apps-script.gs` teljes tartalmát, és mentsd el.
3. **Telepítés → Új telepítés**, típusnak válaszd a **Webalkalmazás**t.
   - Végrehajtás: **Én** (a saját fiókod)
   - Hozzáférés: **Bárki**
   - **Telepítés**, majd engedélyezd a hozzáférést a saját Google-fiókoddal.
4. Másold ki a kapott webalkalmazás-URL-t (`…/exec` a vége).
5. Írd be ezt az URL-t a `kutatas.html`, az `index.html` és az `oktato.html` elején a `SCRIPT_URL = ""` idézőjelei közé. A `kutatas.html`-ben és az `index.html`-ben a `CONTACT` sorba írd be a kapcsolattartó nevét, intézményét és e-mail-címét. Ez jelenik meg a tájékoztatóban.

Amíg a `SCRIPT_URL` üres, minden oldal bemutató módban működik, és semmit nem küld sehova.

Ha később módosítod a szkriptet, a **Telepítések kezelése** menüben a meglévő telepítéshez adj új verziót, így az URL nem változik.

## Mi kerül a táblázatba?

A `valaszok` munkalapon **egy sor egy résztvevő**. Ugyanabba a sorba kerül a kezdő kérdőív, a teszt és a záró kérdőív, a résztvevő azonosítója alapján.

| Oszlop | Tartalom |
|---|---|
| `resztvevo_id` | véletlen azonosító |
| `kitoltokod` | ötjegyű kód a folytatáshoz |
| `csoport` | csoportkód |
| `letrehozva` | a sor létrehozásának ideje |
| `elo_idopont` | a kezdő kérdőív ideje |
| `elo1_tudas` | 1–6, a válaszlehetőségek sorrendjében; 6 = nem tervez magyarországi egyetemen továbbtanulni |
| `elo2_hasznalna` | 1–5 |
| `elo3_megfogalmazas`, `elo3_uj_otletek`, `elo3_szukites`, `elo3_magyarazat`, `elo3_osszehasonlitas` | az öt lehetőség helyezése (1 = legfontosabb) |
| `teszt_idopont` | a teszt ideje |
| `v1`–`v22` | 1–4 |
| `tipus` | 1 = Akadémikus, 2 = Lázadó, 3 = Kalandvágyó, 4 = Nagyravágyó |
| `tipus_nev` | a típus neve |
| `uto_idopont` | a záró kérdőív ideje |
| `uto1_csillag` | 1–5 |
| `uto2_fizetne` | 1 = 1000–1500 Ft, 2 = 1500–2500 Ft, 3 = 2500–3500 Ft, 4 = több mint 3500 Ft, 5 = nem fizetne, 6 = nem tudja |
| `uto3_igeny`, `uto4_megjegyzes` | szabad szöveg |
| `verzio` | az alkalmazás verziója |

Ha egy időpontoszlop üres, az a lépés még nincs kész. Ha a diák módosítja a teszt válaszait, a sora frissül, és nem keletkezik új sor. Név, e-mail-cím vagy IP-cím nem kerül rögzítésre. Adat csak a tájékoztató elfogadása után kerül a táblázatba. Ha valaki csak a tesztet tölti ki (`index.html`, kutatás nélkül), annak a sorában csak a teszt oszlopai lesznek kitöltve.

A `csoportok` munkalapon vannak a csoportok: a kód, a név, az oktatói kulcs ellenőrzőösszege (maga a kulcs nincs tárolva) és a létrehozás ideje.

A táblázat SPSS-be is beolvasható: **Fájl → Letöltés → .xlsx vagy .csv**.

## Az illeszkedési jelentésről

A jelentés kommunikációs illeszkedést mutat. Egy egyetem profilja a weboldalán talált márkaígéret kódolásán alapul: dimenziónként igen/nem, szövegben és képen. A „nem szerepel az ígéretben” tehát csak azt jelenti, hogy a kódolt szövegben nem jelent meg. A jelentés nem minősíti az egyetemet. A részletes rész a próbaidőszakban nyitva van. A valódi fizetéshez szerveroldali előállítás és fizetési szolgáltató kell.
