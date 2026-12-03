# M01 – Tesztelési jegyzőkönyv
**Tantárgy:** Mobilalkalmazás-fejlesztés  
**Feladat:** Hangfájl fogadása az Android Megosztás menüből  
**Tesztelés dátuma:** 2026. december 3.  
**Forrásverzió:** M01 regresszió és APK: `318e04a`; közös integráció: `5d8d2c7`  
**Eredmények:** GitHub Actions futási naplói és Android instrumentation eredményfájl.

## 1. Környezet és módszer

| Szint | Környezet | Eredmény |
|---|---|---|
| APK-fordítás | Ubuntu, JDK 17, Gradle 8.9, Android SDK 35 | Sikeres debug APK |
| Android instrumentáció | API 35 / Android 15, x86_64 Google APIs emulátor, AndroidX, MockWebServer | 2/2 sikeres |
| Valódi backend integráció | Android 15 emulátor, .NET 10, SQLite, OmegaAI Python szolgáltatás | 1/1 sikeres |

A szimulált API-s tesztek WAV és valódi szintetikus MP3 mintákat használnak, MediaStore content URI-ból. Az instrumentáció közvetlen ACTION_SEND intentet indít; nem a telefon fájlkezelőjének vizuális megosztási választóját vezérli. Az integrációs tesztben valódi .NET és Python API működik, de az AI-modellek nincsenek telepítve.

## 2. Dokumentált tesztesetek

A táblázat sorai a tesztmetódusokban ellenőrzött esetek, nem külön-külön futtatott JUnit-tesztek. **Sikeres**: futással igazolt; **Hibás**: tényleges eltérés; **Nem futott**: nincs bizonyíték.

| Azonosító | Lépések | Elvárt eredmény | Tényleges eredmény | Állapot |
|---|---|---|---|---|
| M01-01 | Szintetikus WAV létrehozása MediaStore-ban; ACTION_SEND intent; URI és metaadat vizsgálata. | content URI, helyes név, méret és audio MIME. | URI egyezett, WAV kiterjesztés és pontos méret; audio/wav vagy audio/x-wav. | Sikeres – E |
| M01-02 | Nem hang MIME (`text/plain`) megadása. | Nem fogadható el hangmegosztásként. | A handler elutasította az intentet. | Sikeres – E |
| M01-03 | Hiányzó EXTRA_STREAM/ClipData, illetve nem létező szolgáltatói URI. | Hibás vagy nem hozzáférhető adat elutasítása; nincs feldolgozható fájl. | Mindkét hibás bemenet vizsgálata sikertelenként tért vissza (elvárt elutasítás). | Sikeres – E |
| M01-04 | Nem hangjellegű bájtok WAV-ként mentve, vizsgálat. | A médiaparser nem talál hangsávot, a fájlt elutasítja. | A vizsgálat elutasította a sérült/hamis hangot. | Sikeres – E |
| M01-05 | MP3 ACTION_SEND be nem jelentkezett alkalmazásnak; belépés; előnézet. | A függő megosztás megmarad, jóváhagyási felület és típus megjelenik; nincs automatikus feltöltés. | Az előnézet elérhető, a feltöltések száma a jóváhagyás előtt nem változott. | Sikeres – E és I |
| M01-06 | MP3 előnézet; Android visszalépés. | Megbeszélések listájához visszatérés; nem indul POST. | Mock: 0 POST; valódi backend: nincs új feladat. | Sikeres – E és I |
| M01-07 | Új megosztás; Mégse gomb. | Stabil alkalmazás, nincs új szerverfeladat. | Mock: 0 POST; valódi backend: feldolgozáslista változatlan. | Sikeres – E és I |
| M01-08 | MP3 előnézet; cím és ISO 8601 kezdés beállítása; jóváhagyás. | Egy multipart feltöltés és egy szerveroldali feldolgozás. | Mock: 1 POST; valódi API: pontosan 1 új ID, HTTP 202 Accepted. | Sikeres – E és I |
| M01-09 | A jóváhagyott MP3 feladat részleteinek lekérdezése. | HTTP 200; pontos cím, időpont, bájtok és MP3 fájlnév; érvényes feldolgozási állapot. | Mindegyik ellenőrzés egyezett; a státusz elérhető. | Sikeres – I |
| M01-10 | Debug APK fordítása a Gradle Android builddel. | Létrejön az installálható debug APK. | A job sikeres és APK artifact készült. | Sikeres – F |

Jelölés: E = korábbi emulátoros instrumentáció MockWebServerrel, I = valódi backend integráció, F = APK-fordítás.

## 3. Futási bizonyítékok

- [Debug APK – 47126980180](https://github.com/Trescu/web_mobil_projekt/actions/runs/47126980180): sikeres build.
- [Android instrumentáció, szimulált backend – 47126980214](https://github.com/Trescu/web_mobil_projekt/actions/runs/47126980214): 2 teszt, sikeres Gradle build.
- [Első valódi integráció – 47129165939](https://github.com/Trescu/web_mobil_projekt/actions/runs/47129165939). Az `integration-android-logs` artifact XML-je: `realBackendShare` – tests=1, failures=0, errors=0, skipped=0. Az OmegaAI napló: `POST /v1/audio/jobs HTTP/1.1` 202 Accepted, `GET /v1/jobs/{id} HTTP/1.1` 200 OK. A két megszakítás után nem keletkezett feladat; a jóváhagyás után egy új feladat jött létre.
- [Megismételt közös valódi integráció – 47129928013](https://github.com/Trescu/web_mobil_projekt/actions/runs/47129928013), [Android job 144336522771](https://github.com/Trescu/web_mobil_projekt/actions/runs/47129928013/job/144336522771). A job sikeres, napló: `Starting 1 tests on emulator-5554 - 15`, `Finished 1 tests`, `BUILD SUCCESSFUL`.
- Tesztforrás: `app/src/androidTest/java/hu/omegacode/meetingnotes/M01ShareTest.kt`. Reprodukció: [README](../README_HU.md), [közös tesztkörnyezet](../../../integration/README_HU.md).

A három tesztmetódus: `metadataAndInvalidShares`, `previewCancelAndApprovedUpload`, `realBackendShare`. Az utóbbi kizárólag a célzott valódi integrációs futásban aktiválódik.

## 4. Korábban feltárt hibák és javítások

A kezdeti emulátoros futások hibát jeleztek; a végleges fenti futások sikeresek.

| Megfigyelt hiba | Javítás | Utóellenőrzés |
|---|---|---|
| Android instrumentation runner nem volt elérhető. | AndroidX test runner függőség és konfiguráció. | Emulátoros futás sikeres. |
| A WAV szolgáltató eltérő MIME alias-t adott. | A teszt elfogadja az audio/wav és audio/x-wav típusokat. | Metaadat-teszt sikeres. |
| ActivityScenario életciklus-illesztési probléma a megosztott intentnél. | A hideg indítás intentjének azonossága megmarad, visszaállítás mentett állapotból. | UI-folyamat tesztje sikeres. |
| NetworkOnMainThreadException a teszt mock URL-jének lekérésekor. | Mock URL előállítása az UI-szálon kívül. | 2/2 teszt sikeres. |

## 5. Kötelező manuális bemutató – még nem futott

Ezeket a videó előtt tényleges Android fájlkezelővel vagy Android emulátor grafikus felületével kell elvégezni. A rögzítéskor a státusz és a tényleges eredmény tölthető ki.

| Azonosító | Lépések | Elvárt eredmény | Tényleges eredmény | Állapot |
|---|---|---|---|---|
| M01-K01 | Fájlkezelőből kis MP3 vagy M4A → Megosztás → GDE MeetingNotes; belépés, előnézet, jóváhagyás. | App a célok között; név, méret, típus; új szerverfeladat és állapot. | Kitöltendő | Nem futott |
| M01-K02 | Nem hang fájl megosztása a rendszer menüjéből. | Nincs MeetingNotes ajánlat; explicit hibás intentnél elutasítás. | Kitöltendő | Nem futott |
| M01-K03 | Fájlkezelőből új megosztás, majd Android vissza vagy Mégse; ellenőrizd a szerverlistát. | Nem jön létre feladat, az app stabil. | Kitöltendő | Nem futott |
| M01-K04 | Megosztás már futó appnál, képernyőforgatás jóváhagyás előtt/után. | Helyes pending állapot; nincs automatikus ismételt feltöltés. | Kitöltendő | Nem futott |
| M01-K05 | Hozzáférés visszavonása vagy URI elérhetetlenné válása. | Kulturált hibajelzés, új megosztás szükséges. | Kitöltendő | Nem futott |

A tesztelő neve, dátuma és eszköze a manuális futás után rögzítendő. Hibás eredmény esetén rövid tényleges hibaleírás szükséges.

Két további korlát: fizikai telefonon és éles HTTPS-szerveren teljes próba nem futott; Whisper, pyannote és Qwen teljes feldolgozását sem ellenőrizte a modell nélküli CI. A beadandóhoz 2–4 kép vagy rövid funkcióbemutató szükséges (javaslat: Android Megosztás menü, előnézet, jóváhagyás utáni állapot, hiba vagy megszakítás).

**Összegzés:** a debug APK, a MockWebServeres instrumentáció és a tényleges backenddel végzett ellenőrzések sikeresek. A rendszermegoldás fájlkezelős vizuális demonstrációját külön kell igazolni.
