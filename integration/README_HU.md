# Közös integrációs tesztkörnyezet – W01 és M01

A két kliens ugyanazt a kiinduló .NET REST API-t és OmegaAI Python szolgáltatást használja. Ez az útmutató elkülönített, helyi tesztkörnyezet indításához készült. Nem éles telepítési útmutató.

## Követelmények

- Git, .NET 10 SDK, Python 3.12 (64 bit), FFmpeg a PATH-on.
- Webes automatizáláshoz Node.js 22, npm, Playwright és Chromium.
- Mobilhoz JDK 17, Gradle 8.9, Android SDK 35, Build-tools 35.0.0, Android 15 (API 35) emulátor.
- Internet az első függőségletöltéshez; külön tesztfiókok és szabad 8768, 5200, 5500 portok.
- A szerveroldali Python API függőségei a repository `OmegaAI_Install_API/app/requirements-api.txt` fájljában szerepelnek; a CI ezenfelül a NumPy-t telepíti.

A teljes hangfeldolgozáshoz az eredeti OmegaAI-telepítés, a hozzá tartozó AI-modellek és az Ollama szükségesek. Az integrációs CI ezeket nem telepíti: a feltöltés, a munkasorba vétel, a metaadatok, az állapotlekérdezés és a jogosultság működését vizsgálja. A modellek hiányában a tényleges feldolgozás `failed` állapotba kerülhet; ez nem a feltöltési teszt eredménye.

## 1. Forrás letöltése

Friss, külön tesztmappában:

```powershell
git clone --branch integration/w01-m01 https://github.com/Trescu/web_mobil_projekt.git
cd web_mobil_projekt
```

A következő parancsok Windows PowerShellhez készültek; a szervereket külön terminálban indítsd. Ha korábban már futtattál ilyen tesztet, válassz új TEMP alkönyvtárnevet (ugyanazt mindkét terminálban), hogy a webes integrációs teszt üres adatbázisból induljon. Mindegyik új ablakban a repository gyökeréből indulj. Már telepített, működő szerver esetén az eredeti telepítési útmutató szerint indítsd a szolgáltatásokat és ugorj a kliens README-jére.

## 2. OmegaAI HTTP API (első terminál)

```powershell
$TestRoot = Join-Path $env:TEMP "gde-meetingnotes-integration"
New-Item -ItemType Directory -Force "$TestRoot\omega\config" | Out-Null
$env:OFFLINEAI_HOME = "$TestRoot\omega"
python -m venv "$TestRoot\venv"
$Py = "$TestRoot\venv\Scripts\python.exe"
& $Py -m pip install -r .\GDE_MeetingNotes_OmegaAI\OmegaAI_Install_API\app\requirements-api.txt numpy
if (-not (Test-Path "$env:OFFLINEAI_HOME\config\api-key.txt")) {
    & $Py -c "import secrets; print(secrets.token_hex(32))" |
        Set-Content -Encoding ascii "$env:OFFLINEAI_HOME\config\api-key.txt"
}
$env:PYTHONPATH = (Resolve-Path .\GDE_MeetingNotes_OmegaAI\OmegaAI_Install_API\app).Path
& $Py -m offlineai
```

A helyi tesztkulcsot csak a Python API és a .NET szerver használhatja. Ne töltsd fel GitHubra és ne írd be a kliensekbe. A Python API alapértelmezésben a `127.0.0.1:8768` címen figyel.

## 3. .NET API és SQLite (második terminál)

```powershell
$TestRoot = Join-Path $env:TEMP "gde-meetingnotes-integration"
$env:MeetingNotes__SqliteDatabaseFile = "$TestRoot\meetingnotes-test.sqlite"
$env:MeetingNotes__OmegaAi__BaseUrl = "http://127.0.0.1:8768"
$env:MeetingNotes__OmegaAi__ApiKey = (Get-Content "$TestRoot\omega\config\api-key.txt" -Raw).Trim()
$env:ASPNETCORE_URLS = "http://127.0.0.1:5200"
$env:ASPNETCORE_ENVIRONMENT = "Production"
cd .\GDE_MeetingNotes_OmegaAI\MeetingNotesAPI_NET10\MeetingNotesAPI
dotnet build --configuration Release
$Dll = ".\bin\Release\net10.0\MeetingNotesAPI.dll"
# Kizárólag helyi, eldobható tesztfiókok. Ezek nem éles jelszavak.
$env:MEETINGNOTES_NEW_USER_PASSWORD = "IntegrationTest-2026!"
foreach ($Account in @("one", "two")) {
    $env:MEETINGNOTES_NEW_USER_EMAIL = "$Account@example.test"
    dotnet $Dll --create-user
    # Ha már létezik, a CLI nem módosítja a meglévő jelszót (kilépési kód 3).
}
Remove-Item Env:MEETINGNOTES_NEW_USER_EMAIL
Remove-Item Env:MEETINGNOTES_NEW_USER_PASSWORD
dotnet $Dll
```

A fenti parancsok friss checkoutot feltételeznek, benne nem létező `private/meetingnotes.secrets.json` és `private/meetingnotes.auth.json` fájlokkal. Ezek a konfigurációs fájlok felülírhatják a környezeti változókat. Meglévő telepítés privát fájljait ne módosítsd vagy töröld; használj külön tesztpéldányt. A külön SQLite-fájl a TEMP könyvtárban jön létre, a Data Protection kulcsok a tesztpéldány privát mappájában.

Ellenőrzés új terminálból:

```powershell
Invoke-RestMethod http://127.0.0.1:8768/health/live
Invoke-RestMethod http://127.0.0.1:5200/api/health/live
```

Mindkettőnek HTTP 200 választ kell adnia. A `live` végpont nem bizonyítja az AI-modellek betöltését.

## 4. Kliensek

- Web: [W01 README](../GDE_MeetingNotes_OmegaAI/MeetingNotes_HTML5/README_HU.md) – statikus szerver a 5500-as porton.
- Mobil: [M01 README](../GDE_MeetingNotes_OmegaAI/GDE_MeetingNotes_Android_Kotlin/README_HU.md) – Android emulátorban a host címe `http://10.0.2.2:5200`. Fizikai telefon esetén a PC LAN-címe és a LAN-ra korlátozott porthozzáférés szükséges.

## 5. Automatizált integráció (GitHub Actions / Linux)

A repository gyökerében található [integration.yml](../.github/workflows/integration.yml) két elkülönített jobot futtat: web és Android. A [start-backend.sh](start-backend.sh) a CI által biztosított ideiglenes könyvtárban hozza létre a valódi adatbázist, random szerverkulcsot és tesztfiókokat.

Az ellenőrzés menete a GitHubon: **Actions → W01 and M01 real backend integration → futás kiválasztása → integration (web) / integration (android)**. A legfrissebb igazolt közös futás: [47129928013](https://github.com/Trescu/web_mobil_projekt/actions/runs/47129928013). A jobok végén a szervernaplók és androidos teszteredmények az Artifacts részből letölthetők.

A CI-hangfájlok szintetikus tesztadatok. Személyes vagy bizalmas hangfelvételeket ne használj. A local tesztkiszolgálókat a próba után Ctrl+C-vel állítsd le. A TEMP tesztadatok és a külön tesztpéldány privát fájljai csak sikeres lezárás és ellenőrzés után törölhetők.
