# M01 – Fejlesztői dokumentáció
**Tantárgy:** Mobilalkalmazás-fejlesztés  
**Feladat:** M01 – Hangfájl fogadása az Android Megosztás menüből  
**Projekt:** GDE MeetingNotes / OmegaAI  
**Dátum:** 2026. december 3.  
**Ellenőrzött forrás:** [5d8d2c7](https://github.com/Trescu/web_mobil_projekt/commit/5d8d2c750b03117e58853adca749f49afc6343b4)

## 1. Cél és újdonság

Az eredeti natív Android-kliens saját fájlválasztóból indítható feltöltést tartalmazott. Az M01 új belépési pontot ad: az Android megosztási műveletből fogad egy hangfájlt, előnézetet készít, majd felhasználói jóváhagyás után a meglévő feltöltési folyamatot használja. Nem új AI-feldolgozó vagy hangrögzítő funkció.

| Követelmény | Megoldás |
|---|---|
| ACTION_SEND / audio/* | Manifest SEND szűrő, DEFAULT kategória, egyetlen content URI fogadása. |
| Név, méret, típus | ContentResolver metaadatok és előnézet. |
| Streamelt olvasás | URI-alapú InputStream; nincs közvetlen fájlrendszerútvonal vagy teljes fájl memóriában tárolása. |
| Jóváhagyás | Külön jóváhagyó gomb; nincs automatikus POST. |
| Megszakítás | Vissza/Mégse törli a függő megosztást; nincs új szerverfeladat. |
| Hibás fájl / jogosultság | MIME, kiterjesztés, méret és hangsáv validálása; érthető hibaüzenet. |
| Meglévő feltöltés | Multipart POST a .NET API felé; siker után feladatállapot képernyő. |

## 2. Adatfolyam

```mermaid
flowchart TD
  S["Android ACTION_SEND"] --> A["MainActivity: URI fogadása"]
  A --> H["SharedAudioHandler: ellenőrzés"]
  H --> P["Belépés és előnézet"]
  P --> D{"Jóváhagyás?"}
  D -->|Nem| C["Megszakítás"]
  D -->|Igen| U["ApiClient: multipart stream"]
  U --> B[".NET API + OmegaAI"]
  B --> J["Feladatállapot"]
```

A Manifest a `MainActivity` osztályt `singleTop` módban teszi elérhetővé; hideg indításkor `onCreate`, meglévő felső Activity esetén `onNewIntent` fogadja az eseményt. A megosztó alkalmazás által biztosított URI-olvasási jogosultság szükséges, teljes tárhelyengedély nem.

## 3. Fájlkezelés

A `SharedAudioHandler.uriFrom` az ACTION_SEND típust és az audio/* MIME-ot ellenőrzi, majd EXTRA_STREAM-ből, illetve egyetlen ClipData-elemből olvas URI-t. Csak content:// URI használható. A többfájlos megosztás nincs támogatva.

A `SharedAudioHandler.inspect` lekéri a szolgáltató MIME-típusát, DISPLAY_NAME és SIZE mezőit. Ismeretlen méretnél 64 KiB-os pufferrel számolja a bájtokat, 100 MiB-os felső határral. Az ismert méret is ellenőrzésre kerül; a szerver a feltöltést saját méretkorláttal védi. A MediaExtractor ellenőrzi, hogy felismerhető hangsáv van-e a fájlban, így az átnevezett szöveges vagy sérült tartalom elutasítható. A támogatott kiterjesztések összhangban vannak az OmegaAI listájával (MP3, WAV, OGG, M4A, MP4, FLAC, AAC, WEBM, 3GP); minden típusnál szükséges a megfelelő audio/* MIME és felismerhető hangsáv. Az automatizált vizsgálat WAV és MP3 mintákat fed le.

## 4. Felhasználói folyamat, hitelesítés és feltöltés

- `MainActivity.receiveShare` / `inspectShared`: függő megosztás tárolása, háttérszálas ellenőrzés; generációszámmal kiszűrt elavult eredmények.
- Megosztás belépés előtt is fogadható: a meglévő Identity bejelentkezés után a validált fájl előnézete megnyitható.
- `showSharedPreview`: fájlnév, méret, MIME, cím, ISO 8601 kezdés, diarizáció és összesítés kapcsolói.
- `cancelShared` / `onBackPressed`: a még jóvá nem hagyott megosztás törlése és visszatérés a megfelelő képernyőre.
- `uploadMeetingAudio`: az eredeti fájlkiválasztási és az új megosztási folyamat közös feltöltési segédje. A meglévő `ApiClient.upload` 64 KiB-os pufferrel továbbítja a fájlt, `POST /api/meetings` multipart kérésben.
- A mezők: `audio`, `title`, `startedAt`, `diarize`, `summarize`. A .NET API alakítja át a dátummezőt az OmegaAI `started_at` formájára, és SQLite-ban tulajdonosi rekordot hoz létre.
- Sikeres fogadáskor az API 202/azonosítót ad; a kliens a `GET /api/meetings/{id}` állapotlekérdezésre tér át. A 202 nem jelent kész AI-átírást.
- Folyamatban lévő feltöltéskor a jóváhagyás és megszakítás gomb letiltódik; új megosztás nem indít második feltöltést. Újralétrehozáskor függő URI visszaállítható, feltöltés automatikusan nem ismétlődik. Hálózati hiba esetén újrapróba előtt ellenőrizni kell a szerverlistát.
- A telefon kizárólag az Identity-sütit és CSRF-tokent használja; az OmegaAI főkulcs nem kerül kliensre. HTTP csak helyi tesztkörnyezethez, éles rendszerhez HTTPS.

## 5. Módosított és új fájlok

Útvonalak a `GDE_MeetingNotes_Android_Kotlin` könyvtártól, ahol külön nem jelölve. A Kotlin fájlok csomagja `hu.omegacode.meetingnotes`.

| Fájl | Jelleg | Feladat |
|---|---|---|
| `app/src/main/AndroidManifest.xml` | Módosított | SEND szűrő, singleTop Activity. |
| `app/src/main/java/hu/omegacode/meetingnotes/MainActivity.kt` | Módosított | Fogadás, előnézet, login, jóváhagyás, megszakítás, életciklus. |
| `app/src/main/java/hu/omegacode/meetingnotes/SharedAudioHandler.kt` | Új | URI, metaadat, validáció, stream. |
| `app/src/main/java/hu/omegacode/meetingnotes/ApiClient.kt` | Meglévő, újrahasznált | HTTP Identity/CSRF és multipart feltöltés; nem új M01-fájl. |
| `app/build.gradle.kts` | Módosított | AndroidX instrumentációs runner, MockWebServer tesztfüggőségek. |
| `app/src/androidTest/java/hu/omegacode/meetingnotes/M01ShareTest.kt` | Új | WAV/MP3, hibás megosztás, UI-folyamat, valódi backend. |
| `README_HU.md`, `docs/` | Dokumentáció | Indítás, műszaki leírás, tesztelés. |
| Gyökér: `.github/workflows/android-apk.yml` | Új | Debug APK fordítás és artifact. |
| Gyökér: `.github/workflows/m01-emulator.yml` | Új | Android 15 szimulált API-s instrumentáció. |
| Gyökér: `integration/start-backend.sh`, `.github/workflows/integration.yml` | Új, közös | Valódi backend indítása és integráció. |

A .NET API, Python szolgáltatás és adatbázisséma változatlan.

## 6. Korlátok

- A teljes AI-inferencia nem ellenőrzött a modell nélküli CI-ben. A valódi feltöltés és állapotlekérdezés igazolt.
- A tényleges fájlkezelőből, Android rendszermegosztási választóval történő kézi próba, fizikai eszköz, rotáció és visszavont URI-jogosultság külön manuális ellenőrzést igényel. Az instrumentáció közvetlen ACTION_SEND intentet ad MediaStore URI-val.
- Az alkalmazás felhasználói állapotfrissítése kézi; nincs új háttérértesítési vagy offline funkció.
- [Tesztelési jegyzőkönyv](TESZTELESI_JEGYZOKONYV_M01.md) · [README](../README_HU.md).

## 7. Csapaton belüli felosztás (véglegesítendő a leadás előtt)

| Csapattag | Javasolt felelősségi terület | Tényleges közreműködés / név és Neptun-kód |
|---|---|---|
| 1. | Android-rendszerintegráció | Kitöltendő |
| 2. | URI, metaadat és validáció | Kitöltendő |
| 3. | Előnézet és feltöltés felhasználói folyamata | Kitöltendő |
| 4. | Tesztelés, CI és dokumentáció | Kitöltendő |

A felosztás javaslat, nem megállapított személyes szerzőség. Tényleges közreműködést rögzítsetek, a videókkal összhangban. A fejlesztés AI-támogatással készült; minden csapattag értse és tudja megvédeni a saját részét.
