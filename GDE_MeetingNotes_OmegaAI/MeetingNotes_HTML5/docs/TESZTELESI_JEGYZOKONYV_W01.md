# W01 – Tesztelési jegyzőkönyv
**Tantárgy:** Webalkalmazás-fejlesztés  
**Feladat:** Naptárnézet a megbeszélésekhez  
**Tesztelés dátuma:** 2026. december 3.  
**Forrásverzió:** W01 regresszió: `3147fc2`; közös integráció: `5d8d2c7`  
**Eredmények:** GitHub Actions hiteles, visszanézhető futási naplói.

## 1. Környezet és módszer

| Szint | Környezet | Eredmény |
|---|---|---|
| Egységteszt | Ubuntu CI, Node.js 22, Europe/Budapest | 9/9 sikeres, 0 hibás |
| Böngészős regresszió | Playwright / Chromium, szimulált API | 1 sikeres tesztszkript |
| Valódi integráció | Chromium, .NET 10 REST API, SQLite, OmegaAI Python 3.12, külön tesztfiókok | 1 sikeres tesztszkript |

Tesztadat: szintetikus WAV-fájlok és tesztfiókok; sem éles ügyféladat, sem bizalmas hang nem került a tesztbe. A webes naptár időpontja a tesztben 2026. december 3., a böngésző időzónája Europe/Budapest. Az integrációs backend valódi, de az AI-modellek nincsenek telepítve.

## 2. Dokumentált elfogadási és hibatesztek

A táblázat sorai a tesztszkriptekben ellenőrzött ellenőrzési esetek, nem különálló CI-tesztek számai. **Sikeres**: igazolt futás; **Hibás**: tényleges eltérés; **Nem futott**: nincs ellenőrzési bizonyíték.

| Azonosító | Előfeltétel / lépések | Elvárt eredmény | Tényleges eredmény | Állapot |
|---|---|---|---|---|
| W01-01 | Valódi API, első tesztfiók: 6 különböző decemberi kezdéssel megbeszélés feltöltése; belépés; Naptár megnyitása. | A 6 esemény a megfelelő napon látható a hónapban és a kiválasztott héten. | 6 esemény a decemberi saját cellákban, heti nézetben 6 esemény és 7 nap. | Sikeres – I |
| W01-02 | UTC 2026-12-31 23:30 időpontú saját esemény, Europe/Budapest böngésző; következő hónap. | 2027. január 1-jén 00:30; előző/mai navigáció működik. | A dátum, az idő és a 2027-es időszak helyesen jelent meg. | Sikeres – I |
| W01-03 | Két külön Identity-fiók, eltérő események; hozzáférési kísérlet másik fiók ID-jához; kijelentkezés, fiókváltás. | Csak saját adat, másik rekord 404, előző fiók adatai törlődnek. | Mindkét kereszt-hozzáférés 404; az első fiók eseményei eltűntek, a másodiknak 1 saját eseménye látható. | Sikeres – I |
| W01-04 | Saját esemény megnyitása a naptárból. | Meglévő eredménynézet, sikeres részletlekérés. | GET /api/meetings/{id}: 200; eredménynézet megnyílt. | Sikeres – I |
| W01-05 | Backendben hibás `started_at` dátumú saját rekord. | Nem kerül téves naptárnapra, külön jelzés. | A hibás esemény a nem elhelyezhető listában szerepelt. | Sikeres – I |
| W01-06 | Böngésző offline mód; Frissítés; online mód vissza; Frissítés. | Hibaüzenet, nem marad hamis adat, helyreálláskor újra megjelennek az események. | Naptár hibajelzés, 0 esemény; online állapotban 6 saját decemberi esemény. | Sikeres – I |
| W01-07 | Szimulált API, HTML-tagokat tartalmazó eseménycím. | Cím szövegként jelenik meg, nem fut beágyazott HTML. | Az eseményben nincs létrejött img elem; JS pageerror lista üres. | Sikeres – B |
| W01-08 | Szimulált üres megbeszéléslista. | Üres esemény- és hibásadat-lista, nem korlátozott eredmény. | Pontosan üres adatszerkezet. | Sikeres – U |
| W01-09 | Jogosulatlan, hiányzó, ismétlődő részletek és 401 válasz szimulálása. | Nincs duplikátum vagy más fiók adata; hibás tétel külön jelzés; 401 hibára nem ad félrevezető sikert. | Az elvárt szűrés és kivétel megtörtént. | Sikeres – U |
| W01-10 | Szökőév, hétfői kezdés, lehetetlen dátumok, DST-átállás és évváltás. | Helyes napok; érvénytelen értékek elutasítása. | Az egységtesztek az elvárt eredményt kapták. | Sikeres – U |

Jelölés: U = egységteszt, B = böngészős szimulált API, I = valódi backend integráció.

## 3. Egységteszt-lefedettség (9 teszt)

A `tests/calendar.test.cjs` fájlban:

1. Hibás és hiányzó dátum.
2. Időzóna és éjfél.
3. Nem létező helyi DST időpont.
4. Szökőhónap és hétfővel induló rács.
5. Heti és évi navigáció.
6. Saját lista, hat dátum, státusz, duplikátum, hiányzó és tiltott részlet.
7. Üres lista.
8. Listalekérési hiba.
9. 401 részletválasz hibakezelése.

Eredmény: **9 sikeres / 0 hibás**. Ezek a tesztek önmagukban nem igazolják a backend működését; ezért külön Chromium-integráció is futott.

## 4. Futási bizonyítékok és reprodukció

- [W01 egységteszt és szimulált böngészős regresszió – 47108382449](https://github.com/Trescu/web_mobil_projekt/actions/runs/47108382449). Napló: `# tests 9`, `# pass 9`, `# fail 0`; `Chromium UI: ... PASS`.
- [Közös valódi backend integráció – 47129928013](https://github.com/Trescu/web_mobil_projekt/actions/runs/47129928013), [web job 144336523637](https://github.com/Trescu/web_mobil_projekt/actions/runs/47129928013/job/144336523637). Napló: `PASS W01: real login/cookies/CSRF, actual multipart upload, SQLite ownership, real OmegaAI details, six distinct dates, month/week, UTC year boundary, invalid date, network loss/recovery, event details, logout, second account isolation.` A futás sikeres.
- A futásból az `integration-web-logs` artifact tartalmazza a szolgáltatások naplóit. A tesztszkript: `integration/web.cjs` a repository gyökerében.
- Újrafuttatás: [README](../README_HU.md), illetve [közös környezet](../../../integration/README_HU.md).

## 5. Nyitott ellenőrzések, leadási bizonyíték

| Ellenőrzés | Állapot | Megjegyzés |
|---|---|---|
| Valódi, telepített Whisper/pyannote/Qwen teljes feldolgozása és eredményeinek megjelenítése | Nem futott | CI-ben a modellek hiányoznak; nem a W01 új funkció központi követelménye. |
| Képernyőképek vagy felvett funkcióbemutató | Nem futott | A leadáshoz 2–4 kép vagy rövid funkcióbemutató szükséges. Javasolt: havi nézet hat dátummal, heti nézet, kiválasztott esemény, hibajelzés. |
| Eltérő fizikai eszközökön, böngészőkön manuális vizuális ellenőrzés | Nem futott | Chromium automatizált teszt nem minden böngésző/eszköz vizuális ellenőrzése. |

**Összegzés:** az ellenőrzött W01 automatizált és valódi integrációs esetek sikeresek. A szükséges bemutatási anyag még elkészítendő. Nem állítunk el nem végzett tesztről sikeres eredményt.
