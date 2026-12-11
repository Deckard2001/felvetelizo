# Milyen felvételiző vagy?

Egyetemválasztási kérdőív romániai magyar középiskolásoknak (pilot).

| Fájl | Mire való |
|---|---|
| `index.html` | A diákoknak szóló kérdőív: besorolás a négy felvételizőtípus egyikébe, a 11 dimenziós profil és az illeszkedési jelentés egy kiválasztott magyarországi egyetemhez. |
| `oktato.html` | Oktatói felület: a csoport nevének megadása után QR-kód a diákoknak, alatta a csoport eredménye, amely magától frissül. A korábbi csoportokat ugyanazon a gépen újra meg lehet nyitni. |
| `apps-script.gs` | Az adatgyűjtő szkript a Google Táblázathoz. |

Élő címek:
- diákoknak: https://deckard2001.github.io/felvetelizo/
- oktatóknak: https://deckard2001.github.io/felvetelizo/oktato.html

## Az adatgyűjtés bekapcsolása (egyszer kell)

1. Hozz létre egy új, üres Google Táblázatot, például „Felvételiző – válaszok” néven.
2. A táblázatban: **Bővítmények → Apps Script**. Töröld ki a minta kódot, másold be az `apps-script.gs` teljes tartalmát, és mentsd el.
3. **Telepítés → Új telepítés**, típusnak válaszd a **Webalkalmazás**t.
   - Végrehajtás: **Én** (a saját fiókod)
   - Hozzáférés: **Bárki**
   - **Telepítés**, majd engedélyezd a hozzáférést a saját Google-fiókoddal.
4. Másold ki a kapott webalkalmazás-URL-t (`…/exec` a vége).
5. Írd be ezt az URL-t az `index.html` és az `oktato.html` elején a `SCRIPT_URL = ""` idézőjelei közé. Az `index.html`-ben a `CONTACT` sorba írd be a kapcsolattartó nevét, intézményét és e-mail-címét. Ez jelenik meg a diákoknak szóló tájékoztatóban.

Amíg a `SCRIPT_URL` üres, a kérdőív ugyanúgy működik, csak nem küld adatot sehova. Az oktatói felület ilyenkor bemutató adatokkal mutatja meg, hogyan néz ki egy összesítés.

Ha később módosítod a szkriptet, a **Telepítések kezelése** menüben a meglévő telepítéshez adj új verziót, így az URL nem változik.

## Mi kerül a táblázatba?

A `valaszok` munkalapon egy sor egy kitöltés:

- `idopont`
- `csoport` (csoportkód, ha a diák csoportlinkkel töltötte ki)
- `kitolto_id` (véletlen azonosító, csak a válaszmódosítás kezeléséhez)
- `v1`–`v22` (1–4)
- `tipus` (1 = Akadémikus, 2 = Lázadó, 3 = Kalandvágyó, 4 = Nagyravágyó) és `tipus_nev`
- `verzio`

Ha a diák módosítja a válaszait, a sora felülíródik, és nem keletkezik új sor. Név, e-mail-cím vagy IP-cím nem kerül rögzítésre. Adat csak akkor kerül a táblázatba, ha a diák a kérdőív elején hozzájárul. A mintaválaszos kitöltést sosem rögzítjük.

A `csoportok` munkalapon vannak a csoportok: a kód, a név, az oktatói kulcs ellenőrzőösszege (maga a kulcs nincs tárolva) és a létrehozás ideje.

A táblázat SPSS-be is beolvasható: **Fájl → Letöltés → .xlsx vagy .csv**.

## Az illeszkedési jelentésről

A jelentés kommunikációs illeszkedést mutat. Egy egyetem profilja a weboldalán talált márkaígéret kódolásán alapul: dimenziónként igen/nem, szövegben és képen. A „nem szerepel az ígéretben” tehát csak azt jelenti, hogy a kódolt szövegben nem jelent meg. A jelentés nem minősíti az egyetemet. A részletes rész a próbaidőszakban nyitva van. A valódi fizetéshez szerveroldali előállítás és fizetési szolgáltató kell.
