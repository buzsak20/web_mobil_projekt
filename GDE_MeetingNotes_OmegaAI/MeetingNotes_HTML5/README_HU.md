# MeetingNotesWeb – különálló HTML5 frontend

Nyisd meg a START_HTML5.bat fájlt helyi kipróbáláshoz. A program forrása önálló `index.html`, `css/site.css`, `js/app.js` és `js/config.js` fájl. **Nem kerül be az ASP.NET API wwwroot mappájába.** A publikus `js/config.js` csak a MeetingNotesAPI címet tartalmazhatja.

A későbbi Blazor Server kliens ugyanezt a REST API-t használhatja, de külön alkalmazás lesz.

Ha az összesítés hibázik az OmegaAI v1.7-ben, válaszd a hibás megbeszélést és kattints az „Összesítő folytatása” gombra. A munkasor és a részeredmények követése megmarad.


## HTML5 ui3: Törlés és régi bejegyzések

- A **Feldolgozott megbeszélések** és az **Áttekintés** listában minden tétel mellett látható **Törlés** gomb van, valamint a megnyitott tétel fejlécénél is.
- A Törlés megerősítés után a meglévő `DELETE /api/meetings/{id}` API-végpontot hívja. Siker esetén a szerver a feldolgozást és a hangfájlt törli, a HTML pedig eltávolítja a tételt a listáról. **A futó feldolgozást előbb meg kell szakítani.**
- Ha a régi bejegyzéshez a szerver `404`, `405` vagy `410` választ ad, a felület külön jóváhagyással **csak a jelen böngésző listájából rejti el**. A háttérben lévő adatbázist ez nem módosítja. A jobb felső `Elrejtett bejegyzések visszaállítása` gombbal a helyi szűrés törölhető. Másik böngészőn az elrejtés nem érvényes.
- Beszélőprofiloknál a `Not Found` / `HTTP 404` hibára pontosabb magyarázat jelenik meg. **Ha a háttérben futó Python OmegaAI vagy a .NET API nem tartalmazza a `/v1/persons` illetve `/api/people` végpontot, azt kizárólag a HTML nem tudja megjavítani**; a megfelelő egykulcsos szerververziónak is futnia kell.
- A HTML5 UI verziója: `v1.7.4-rc2-single-key-ui3`. Ha frissítés után a képernyőn még `ui1` szerepel, a böngésző régi `index.html` fájlt vagy másik HTML-könyvtárat szolgál ki. Frissíts Ctrl+F5-tel, és ellenőrizd a webkiszolgáló gyökérkönyvtárát.
- A csomag **nem módosítja az API-t, az OmegaAI-t, az SQLite-adatbázisokat vagy a kulcsokat**.


## W01 – Naptárnézet a megbeszélésekhez

**Beadandó:** Webalkalmazás-fejlesztés / W01. A meglévő HTML5 kliens új Naptár menüpontot kapott: havi/heti nézet, időszakváltás, mai nap, frissítés, saját megbeszélések kiválasztása és a meglévő eredménynézet megnyitása.

**Státusz (2026. december 3.):** 9/9 egységteszt, Chromium-regresszió és valódi .NET + SQLite + OmegaAI integráció sikeres. A teljes AI-inferencia nem volt része a CI-nek.

### Szükséges programok

- Git; Python 3.12 a statikus HTTP szerverhez és az OmegaAI-hoz.
- .NET 10 SDK; a backend eredeti NuGet-függőségei a projektfájlban találhatók.
- Modern JavaScriptet támogató böngésző (az automatizált teszt Chromiumot használ).
- Node.js 22 és npm a fejlesztői tesztekhez, Playwright és Chromium a böngészős teszthez.
- A teljes AI-feldolgozáshoz az OmegaAI eredeti modelltelepítése és FFmpeg/Ollama.

### Letöltés és futtatás (Windows PowerShell)

```powershell
git clone --branch integration/w01-m01 https://github.com/Trescu/web_mobil_projekt.git
cd web_mobil_projekt
```

1. A [közös backend indítási útmutató](../../integration/README_HU.md) szerint indítsd az OmegaAI-t és a .NET API-t elkülönített tesztadatbázissal; hozz létre külön tesztfiókot.
2. Új terminálban, a repository gyökeréből:

```powershell
cd .\GDE_MeetingNotes_OmegaAI\MeetingNotes_HTML5
python -m http.server 5500 --bind 127.0.0.1
```

   Alternatívaként futtasd a `START_HTML5.bat` fájlt. A két szolgáltatás külön terminálban maradjon futva.
3. Nyisd meg a [http://127.0.0.1:5500](http://127.0.0.1:5500) oldalt, jelentkezz be a tesztfiókkal, nyisd meg a **Naptár** menüpontot.

### API-konfiguráció

A `js/config.js` választja ki az API alapcímét. Helyben a frontend és API azonos hostnéven legyen (127.0.0.1 vagy localhost), külön porton: 5500 és 5200. A `MeetingNotesAPI/api-frontend-cors.json` engedélyezi ezeket az eredeteket és a hitelesített cookie-s kéréseket. A telepített backendnél a tényleges HTTPS API-címet és engedélyezett origint kell használni. Az OmegaAI főkulcs sosem kerülhet klienskódba.

A naptár a meglévő `GET /api/meetings` listát és `GET /api/meetings/{id}` részleteket használja. A kezdési idő az OmegaAI `started_at` mezője; nem a rekord létrehozási dátuma. A hiányzó vagy hibás dátumú rekord külön listába kerül. Az alap API legfeljebb 200 rekordot ad vissza, a felület ezt jelzi. Nincs adatbázisséma- vagy AI-feldolgozó módosítás.

### Automatizált tesztelés

A webprojekt mappájából:

```powershell
$env:TZ = "Europe/Budapest"
node --test tests/calendar.test.cjs
npm install --no-save --no-package-lock playwright
npx playwright install chromium
node tests/calendar.browser.cjs
```

Linuxon az egységteszt: `TZ=Europe/Budapest node --test tests/calendar.test.cjs`; Chromium rendszerfüggőségeihez szükség esetén `npx playwright install --with-deps chromium`.

A böngészős regresszió szimulált API-t használ. A valódi integráció a repository gyökerében lévő `integration/web.cjs` szkriptben és a [közös CI workflow-ban](../../.github/workflows/integration.yml) található. Helyi futtatáshoz a közös útmutató alapján friss, üres tesztadatbázist és a két ott megadott tesztfiókot használj, a 5500-as HTTP szerver fusson; a gyökérből `cd integration`, majd `npm install --no-save --no-package-lock playwright`, `npx playwright install chromium`, `node web.cjs`. A szkript tesztmegbeszéléseket hoz létre; csak elkülönített tesztpéldányon futtasd.

**Igazolt eredmények:** [W01 regresszió (9/9 + Chromium)](https://github.com/Trescu/web_mobil_projekt/actions/runs/47108382449), [valódi backend integráció](https://github.com/Trescu/web_mobil_projekt/actions/runs/47129928013).

### Leadási dokumentáció

- [Fejlesztői dokumentáció – W01](docs/FEJLESZTOI_DOKUMENTACIO_W01.md)
- [Tesztelési jegyzőkönyv – W01](docs/TESZTELESI_JEGYZOKONYV_W01.md)

A funkcióbemutatóhoz legalább hat eltérő dátumot, hónapváltást és két külön fiók adatainak elkülönítését mutassátok be. Az automatizált tesztek mellett a leadási képernyőképeket vagy rövid funkcióbemutatót és a négy egyéni Elevator Speech videót külön kell elkészíteni.
