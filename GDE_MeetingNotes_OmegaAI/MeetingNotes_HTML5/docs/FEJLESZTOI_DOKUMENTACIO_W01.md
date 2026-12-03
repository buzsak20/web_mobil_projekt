# W01 – Fejlesztői dokumentáció
**Tantárgy:** Webalkalmazás-fejlesztés  
**Feladat:** W01 – Naptárnézet a megbeszélésekhez  
**Projekt:** GDE MeetingNotes / OmegaAI  
**Dátum:** 2026. december 3.  
**Ellenőrzött forrás:** [5d8d2c7](https://github.com/Trescu/web_mobil_projekt/commit/5d8d2c750b03117e58853adca749f49afc6343b4)

## 1. Kiinduló állapot és cél

Az eredeti HTML5 kliens listában jelenítette meg a saját feldolgozásokat. A W01 ehhez ad új, dátumalapú nézetet; nem írja át az adatbázist, és nem helyettesíti a meglévő listát. A felhasználó havi/heti bontásban áttekintheti a címeket, kezdési időpontokat és állapotokat, illetve megnyithatja a meglévő eredménynézetet.

### Követelmények és megvalósítás

| Követelmény | Megoldás |
|---|---|
| Új Naptár menüpont | A meglévő navigáció és külön `calendar` view bővítése. |
| Havi/heti nézet | Hétfővel induló, teljes heteket kirajzoló hónaprács; hét napot megjelenítő heti mód. |
| Előző/következő, mai nap | Dátumhorgony, időszakléptetés, mai nap kiemelése és visszalépés. |
| Eseményadatok, részletek | Cím, helyi kezdési idő, állapotjelvény; `openJob(id)` hívás. |
| Üres nap | Kiválasztott naphoz tartozó tájékoztató üzenet. |
| Hibás adat | Hibás/hiányzó dátum külön listában; nem kerül téves napra. |
| Hálózati és API-hiba | Hibaüzenet, újratöltés; jogosulatlan és elérhetetlen részletek kezelése. |
| Saját adatok | Hitelesített, szerveroldalon tulajdonos szerint szűrt lista; kijelentkezéskor kliensoldali törlés. |

## 2. Architektúra és adatfolyam

```mermaid
flowchart TD
  UI["Naptár HTML/CSS"] --> C["calendar.js"]
  C --> A["app.js hitelesített API kliens"]
  A --> API[".NET 10 REST API"]
  API --> DB["SQLite: Identity és MeetingJobs"]
  API --> O["OmegaAI Python REST"]
  O --> S["Job metaadatok és állapot"]
  C --> R["Meglévő eredménynézet"]
```

A `GET /api/meetings` a tulajdonos saját rekordjait adja vissza: azonosító, cím, létrehozási idő. Ez utóbbi **nem** a megbeszélés kezdési ideje. A kliens a `GET /api/meetings/{id}` válaszból a `started_at`, `title` és `status` mezőket használja. Az API legfeljebb 200 rekordot ad vissza, amit a naptár jelez. A részletlekérések alapértelmezett párhuzamossága öt.

Az Identity-süti és a meglévő API-kliens megmarad; nincs új API-végpont, új jogosultsági rendszer, új adatbázistábla vagy OmegaAI-módosítás. A `ClientKeyMiddleware` tulajdonosi ellenőrzése a kiinduló szerver része.

## 3. Megvalósítás

- `parseStart`: ellenőrzi a dátum és idő érvényességét. Offset nélküli adat helyi időként értelmeződik, explicit UTC/offset esetén a böngésző helyi időzónájába kerül. A nem létező helyi időpontok (nyári időszámítás) és hibás dátumok elutasításra kerülnek.
- `datesFor`, `weekStart`, `move`: hétfő–vasárnap rács, hónap-/heti léptetés, hónap- és évhatárok.
- `loadMeetings`: tulajdonosi lista, érvényes azonosítók, deduplikálás, korlátozott párhuzamos lekérések, rendezés. 403 esetén kihagyás, 404 esetén külön jelzés; 401 a frissítést sikertelenné teszi.
- `mount`: nézetállapot, dátumkiválasztás, havi/heti mód, eseményjelvények, gombok és részletes eseménymegnyitás. A címeket szövegként jeleníti meg (`textContent`), nem HTML-ként.
- `refresh` / `reset`: korábbi lekérés megszakítása AbortControllerrel, generációazonosító a késői válaszok kizárására, kijelentkezéskor az állapot és a felületi adatok törlése.
- `app.js`: az új nézet bekötése a meglévő navigációba, hitelesített API-kliensbe és eredménynézetbe.

## 4. Módosított és új fájlok

A relatív útvonalak a `MeetingNotes_HTML5` könyvtárból értendők, ahol külön nem jelölve.

| Fájl | Jelleg | Feladat |
|---|---|---|
| `index.html` | Módosított | Új navigációs elem, vezérlők, naptár- és napnézet. |
| `css/site.css` | Módosított | Naptárrács, események, státuszok, kiválasztott nap és reszponzív stílus. |
| `js/app.js` | Módosított | Naptár bekötése és munkamenet-váltásokhoz kapcsolása. |
| `js/calendar.js` | Új | Naptári számítás, adatbetöltés, renderelés, hibakezelés. |
| `tests/calendar.test.cjs` | Új | Kilenc Node egységteszt. |
| `tests/calendar.browser.cjs` | Új | Chromium UI-regresszió szimulált API-val. |
| `README_HU.md`, `docs/` | Dokumentáció | Telepítés, műszaki leírás és jegyzőkönyv. |
| Gyökér: `.github/workflows/w01-calendar.yml` | Új | W01 automatikus tesztelése. |
| Gyökér: `integration/web.cjs` | Új | Valódi backenddel futó Chromium integrációs vizsgálat. |
| Gyökér: `integration/start-backend.sh`, `.github/workflows/integration.yml` | Új, közös | Elszigetelt backend indítása és web/mobil tesztelés. |

## 5. Korlátok és ellenőrzés

- Az API 200 rekordos korlátja és a régi adat hiányos dátuma változatlan. Nincs szerveroldali időszak szerinti lapozás.
- A teljes AI-átírás és összesítés nem W01-fejlesztés, az integrációs CI-ben nincsenek AI-modellek.
- A működés igazolása: [tesztelési jegyzőkönyv](TESZTELESI_JEGYZOKONYV_W01.md).
- Indítás: [README](../README_HU.md).

## 6. Csapaton belüli felosztás (véglegesítendő a leadás előtt)

| Csapattag | Javasolt felelősségi terület | Tényleges közreműködés / név és Neptun-kód |
|---|---|---|
| 1. | Felhasználói felület | Kitöltendő |
| 2. | Naptárlogika és dátumok | Kitöltendő |
| 3. | API-integráció és adatok elkülönítése | Kitöltendő |
| 4. | Tesztelés, CI és dokumentáció | Kitöltendő |

A táblázat javasolt felosztás, nem igazol személyes szerzőséget. Csak tényleges hozzájárulást rögzítsetek, az egyéni videókkal összhangban. A fejlesztés AI-támogatással készült; a csapattagoknak a saját rész működését ismerniük és megvédeniük kell.
