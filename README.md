# Probeaufgabe: Zählerstand-Widget

Willkommen und danke für dein Interesse!

In dieser Aufgabe entwickelst du ein kleines, bestehendes Feature weiter: ein **Vue-Widget**, mit dem
Kund*innen ihren Zählerstand melden können, und die **FirstSpirit-Absatzvorlage**, über die die
Redaktion das Widget in Seiten einbaut.

Der Code in diesem Repository ist **bewusst nicht in gutem Zustand**: Es gibt Fehler, Lint-Fehler
und Stellen, die man besser machen kann. Das Finden und Beheben gehört zur Aufgabe.

---

## Rahmen

- **Zeit:** Plane etwa **4 Stunden** ein und bleib dabei. Du musst nicht alles schaffen –
  **wie du priorisierst**, ist Teil der Aufgabe. Schreib im README auf, was du weggelassen hast und warum.
- **Umfang:** Bearbeite so viel, wie du kannst. Wenn am Ende nicht alles abgearbeitet ist, ist das kein Problem. Viel wichtiger und interessanter ist die Vorgehensweise.
- **Hilfsmittel:** Doku, Suchmaschinen und KI-Assistenten sind erlaubt. Gib im README kurz an,
  wofür du KI genutzt hast. In der Nachbesprechung solltest du jede Zeile erklären können.
- **Abgabe:** als Link zu einem Git-Repository oder als Zip **inklusive `.git`-Ordner**.
  Wir schauen uns auch deine Commits an – kleine, nachvollziehbare Commits sind gern gesehen.
- **Nachbesprechung:** ca. 45 Minuten. Du stellst deine Lösung vor.

## Voraussetzungen und Start

- Node.js **22** oder neuer
- Für Teil C: .NET 8+ **oder** Java 21+

```bash
npm install
npm start            # startet Mock-API (Port 3001) und Vite-Dev-Server (Port 5173)
```

Dann <http://localhost:5173> öffnen.

| Befehl | Zweck |
|---|---|
| `npm start` | Mock-API und Dev-Server zusammen starten |
| `npm run mock-api` / `npm run dev` | einzeln starten |
| `npm run mock-api:reset` | Mock-Daten auf den Ausgangszustand zurücksetzen |
| `npm test` | Unit-Tests (Vitest) |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript-Prüfung (vue-tsc) |
| `npm run check:xml` | Prüft die XML-Dateien unter `cms/` auf Wohlgeformtheit |

## Was ist drin?

```
src/                    Vue-3-Widget (TypeScript)
mock-api/               Mock-REST-API (json-server) + openapi.yaml
cms/                    FirstSpirit-Absatzvorlage (Formular, Regeln, HTML-Ausgabe) + Anforderungen
backend/                leer – Platz für Teil C
.github/workflows/      leer – Platz für Teil D
index.html              simuliert eine vom CMS erzeugte Seite mit zwei Widget-Absätzen
```

Die Endpunkte der API und ihr (teils absichtlich unfreundliches) Verhalten sind in
[`mock-api/openapi.yaml`](mock-api/openapi.yaml) beschrieben.

---

## Die Aufgaben

### Teil A – Vue-Widget überarbeiten

Nutzer*innen und Tester*innen haben unter anderem Folgendes gemeldet:

- „Wenn ich einen anderen Zähler auswähle, ändert sich nichts.“
- „Als letzter Stand wird ein alter Wert angezeigt.“
- „Ich habe `11900,5` eingegeben, es kam ‚Danke!‘ – aber gespeichert wurde nichts.“
- „Beim Stromzähler steht m³.“
- „Manchmal passiert einfach gar nichts, und ich weiß nicht, ob es lädt oder kaputt ist.“
- „Auf der Seite mit zwei Widgets funktioniert nur eins.“

1. **Behebe die gemeldeten Fehler.** Du findest bestimmt noch weitere – nimm mit, was dir sinnvoll erscheint.
2. **Nutzerführung:** Lade-, Fehler- und Erfolgszustände im Widget statt `alert()`, verständliche
   Fehlermeldungen, bedienbar per Tastatur, Formularfelder mit Beschriftung.
3. **Validierung:** Der neue Stand darf nicht kleiner als der letzte Stand sein. Deutsche Eingaben mit
   Komma sollen funktionieren. Lagere die Validierung so aus, dass sie ohne Komponente testbar ist.
4. **Code-Qualität:** Typen statt `any`, `npm run lint` und `npm run typecheck` ohne Fehler,
   eine Struktur, die du im Team gern weiterentwickeln würdest.

### Teil B – FirstSpirit-Absatzvorlage erweitern

Die Anforderungen der Redaktion und das Zielbild für das HTML stehen in
[`cms/README.md`](cms/README.md).

1. **Formular** (`form.xml`): Erweitere das Formular um alle geforderten Felder und bring die
   vorhandenen Felder in Ordnung (Namen, Beschriftungen für die Redaktion).
2. **Regeln** (`rules.xml`): Die Überschrift ist ein Pflichtfeld.
3. **Ausgabe** (`output_html.fs`): Erzeuge das Markup aus dem Zielbild mit der FirstSpirit-Vorlagensyntax.
   Nicht gepflegte Felder sollen nicht als leere Elemente ausgegeben werden.
4. Setze die Anforderungen aus der Tabelle in `cms/README.md` in Regeln bzw. Formular um
   (Pflichtfelder, Längen).
5. Sorg dafür, dass die Ausgabe auch bei **mehreren Absätzen** auf einer Seite und bei Sonderzeichen
   in Redaktionstexten (z. B. `"` in der Erfolgsmeldung) korrektes HTML ergibt.

### Teil A+B – Widget an die CMS-Konfiguration anbinden

Das Widget soll seine Konfiguration aus den `data-*`-Attributen lesen (Energieart, Verlauf anzeigen,
Erfolgsmeldung) und mit mehreren Instanzen auf einer Seite funktionieren. Pass `index.html` so an,
dass sie die Ausgabe **deiner** neuen Absatzvorlage simuliert. Nimm am besten zwei unterschiedlich
konfigurierte Absätze.

### Teil C – Backend-Proxy

Siehe [`backend/README.md`](backend/README.md). C#/.NET oder Java, eine Minimalversion reicht.

### Teil D – Continuous Integration

Leg unter `.github/workflows/` eine GitHub-Actions-Pipeline an, die bei jedem Push und Pull Request
Lint, Typecheck, Tests und `check:xml` ausführt. Wenn du Teil C gemacht hast: gern auch Build und
Tests des Backends.

### Teil E – Dokumentation

Ergänze am Ende dieser Datei einen Abschnitt **„Meine Lösung“** mit:

- Was hast du geändert und warum? (Stichpunkte reichen)
- Welche Annahmen hast du getroffen?
- Was hast du bewusst weggelassen, und was würdest du mit mehr Zeit als Nächstes tun?
- Wofür hast du KI-Werkzeuge genutzt?
- Wie würdest du Widget-Skript, CMS und Backend in Produktion zusammenbringen
  (Auslieferung, Caching, Fehlerfälle, Sicherheit)? Eine halbe Seite reicht.

---

Bei Fragen melde dich gern bei uns. Unklarheiten darfst du aber auch selbst entscheiden und im README
begründen. Viel Spaß!

## Meine Lösung

### 1. Änderungen & Begründung

- **Teil A – Vue-Widget (`src/`):**
  - *Gemeldete Fehler behoben:*
    1. **Zählerwechsel:** `watch(selectedMeterId)` in `src/components/ZaehlerstandWidget.vue` lädt beim Wechsel die Ablesungen neu, bricht laufende Voranfragen per `AbortController` ab und setzt Eingabe sowie Status-/Fehlermeldungen zurück.
    2. **Aktueller Stand & Sortierung:** Abruf mit `?_sort=readAt&_order=desc` plus clientseitiger Sortierung (`sortReadingsDesc` in `src/utils/readingValidation.ts`: `readAt` absteigend, Tie-Breaker `id` absteigend); Zusammenfassung und Plausibilitätsprüfung nutzen `sortedReadings[0]` statt `readings[readings.length - 1]`.
    3. **Deutsches Komma & Speichern:** `validateReadingInput` akzeptiert deutsches Dezimalkomma (`11900,5`) und Punkt, prüft strikt auf `res.ok`, wertet Server-Fehler (`ApiError`) aus, leert bei Erfolg das Eingabefeld und fügt den neu angelegten Stand sortiert in die Historie ein.
    4. **Einheiten & Formatierung:** Anzeige von `currentMeter.unit` (`m³` bzw. `kWh`) in Zusammenfassung und Tabelle sowie Formatierung von Zahlen (`de-DE`), Datum (`DD.MM.YYYY`) und Quelle (`customer` → `Kund*in`, `estimated` → `Schätzung`, `technician` → `Techniker*in`) in `src/utils/format.ts`.
    5. **Zustände & Fehlerführung:** Explizite Lade-, Fehler- und Erfolgszustände (`isLoadingMeters`, `isLoadingReadings`, `isSubmitting`), Retry-Buttons (z. B. bei HTTP 503 für Zähler 3), deaktivierter Submit-Button während `POST`, 10-s-Request-Timeout in `src/services/meterApi.ts`, Entfernung aller `alert()`- und `console.log()`-Aufrufe.
    6. **Mehrere Instanzen & IDs:** Multi-Instance-Mount in `src/main.ts` (`mountZaehlerstandWidgets`) über `[data-zaehlerstand-widget]` mit `data-zaehlerstand-mounted`-Guard und `app.config.idPrefix` sowie eindeutige Feld-IDs über `useId()` (Vue 3.5) für `<label for>` und `aria-describedby`.
  - *Weitere gefundene Mängel behoben:*
    - Relative API-Basis-URL (`import.meta.env.VITE_API_BASE_URL ?? '/api'` statt hartkodiertem `http://localhost:3001`), Guard für leere Zählerlisten, semantisches `<form @submit.prevent>` mit `inputmode="decimal"`, `<thead>`/`<tbody>`, `:key` auf allen `v-for`, ARIA-Rollen (`role="alert"`, `role="status"`, `aria-live="polite"`), Entfernung des doppelten `<h3>` (Überschrift kommt aus dem CMS als `<h2>`), `<style scoped>` statt Inline-Styles, Verschärfung in `eslint.config.js` (`@typescript-eslint/no-explicit-any` und `no-console` auf `error`) sowie 31 Unit- und Komponententests in `src/utils/__tests__/` (`widgetConfig.spec.ts`, `readingValidation.spec.ts`, `format.spec.ts`) und `src/components/__tests__/ZaehlerstandWidget.spec.ts`.

- **Teil B – FirstSpirit-Absatzvorlage (`cms/sectiontemplates/zaehlerstand_widget/`):**
  - `form.xml`: `CMS_MODULE` mit `st_headline` (`CMS_INPUT_TEXT`), `st_text` (`CMS_INPUT_DOM`), `st_energy_type` (`CMS_INPUT_RADIOBUTTON` mit `gas` / `strom`), `st_show_history` (`CMS_INPUT_TOGGLE` Ja/Nein) und `st_success_message` (`CMS_INPUT_TEXT`), durchgängig `useLanguages="no"` und `lang="*"`.
  - `rules.xml`: `<RULES>` mit vier `<VALIDATION scope="SAVE">`-Regeln (Pflichtfeld und max. 80 Zeichen für `st_headline`, Pflichtfeld für `st_energy_type`, max. 200 Zeichen für `st_success_message`).
  - `output_html.fs`: Semantisches Zielbild (`<section class="zaehlerstand-teaser">`), optionale Elemente nur bei gepflegtem Inhalt, `data-*`-Attribute mit `.xmlEscape` (sicher bei Anführungszeichen/Sonderzeichen) und ohne feste `id`s oder Inline-`<script>`.

- **Teil A+B – Integration & Konfiguration:**
  - `src/utils/widgetConfig.ts` (`parseWidgetConfig`) liest `data-energy-type`, `data-show-history` (Standard `true`) und `data-success-message` (Fallback `DEFAULT_SUCCESS_MESSAGE`); `ZaehlerstandWidget.vue` filtert über `?energyType=...` und blendet die Historientabelle bei `data-show-history="false"` aus.
  - `index.html` bildet zwei unterschiedlich konfigurierte CMS-Absätze ab (Gas mit Einleitungstext, Historie und eigener Erfolgsmeldung; Strom ohne Einleitungstext, ohne Historie, Standardmeldung) und bindet `/src/main.ts` genau einmal als Modulskript ein.
  - `vite.config.ts` unterstützt `VITE_API_PROXY_TARGET` (Standard `http://localhost:3001`), um den Dev-Server wahlweise gegen Mock-API oder Backend-Proxy zu betreiben.

- **Teil C – Backend-Proxy (`backend/`):**
  - Minimal-API in **.NET 10** (`net10.0`, `backend/ZaehlerstandProxy.sln`, `backend/src/ZaehlerstandProxy/`).
  - Leitet `GET /api/meters` (inkl. Prüfung von `energyType`) und `GET /api/meters/{meterId}/readings` (inkl. Sortierung `readAt` desc, `id` desc) weiter, validiert `POST /api/meters/{meterId}/readings` vorab gegen den letzten Stand und `MaxReadingValue = 9_999_999`, gibt Fehler im `Error`-Schema der `mock-api/openapi.yaml` zurück und mappt Upstream-Timeouts (`504`) sowie Upstream-/JSON-Fehler (`502`) bzw. reicht `503`/`404` sauber durch.
  - 27 Unit- und Integrationstests unter `backend/tests/ZaehlerstandProxy.Tests/` (`ReadingPlausibilityValidatorTests.cs`, `ProxyEndpointsTests.cs` mit `WebApplicationFactory<Program>` und Stub-`HttpMessageHandler`).
  - **Start & Test des Backends (lokal):**
    ```bash
    # Terminal 1: Mock-API auf http://localhost:3001 starten
    npm run mock-api

    # Terminal 2: .NET-Proxy auf http://localhost:5050 starten
    dotnet run --project backend/src/ZaehlerstandProxy

    # Terminal 3: Vite-Dev-Server über den Proxy anbinden
    VITE_API_PROXY_TARGET=http://localhost:5050 npm run dev

    # Backend-Tests ausführen
    dotnet test backend/ZaehlerstandProxy.sln --configuration Release
    ```

- **Teil D – Continuous Integration (`.github/workflows/ci.yml`):**
  - Pipeline bei `push` und `pull_request` mit den Jobs `frontend-and-cms` (Node 22: `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run check:xml`, `npm run build`) und `backend` (.NET `10.0.x`: `dotnet restore`, `dotnet build --no-restore --configuration Release`, `dotnet test --no-build --configuration Release`).

### 2. Getroffene Annahmen

- **`.NET 10` (`net10.0`):** Orientiert sich am lokal verfügbaren .NET-SDK und erfüllt die Vorgabe „.NET 8+“.
- **Port `5050`:** Für den lokalen Proxy gewählt statt `5000`, um unter macOS Portkonflikte mit dem AirPlay Receiver zu vermeiden.
- **Maximalwert `9_999_999`:** Begrenzt Eingaben auf ein realistisches 7-stelliges Zählwerk vor dem Komma (im Backend über `Plausibility:MaxReadingValue` konfigurierbar).
- **Gleichstand erlaubt (`>=`):** Ein neuer Wert identisch zum letzten Stand (`===`) wird sowohl im Widget als auch im Proxy akzeptiert (z. B. bei Leerstand oder erneuter Ablesung ohne Verbrauch); nur kleinere Werte werden abgewiesen.
- **Deutsches Zahlenformat:** Eingaben akzeptieren Dezimalkomma und -punkt (`^\d+([.,]\d+)?$`), jedoch keine Tausendertrennzeichen oder negativen Zahlen.
- **Einmaliges `<script>` in der Seitenvorlage:** Die Absatzvorlage `output_html.fs` gibt bewusst kein `<script>` aus; das Bundle wird genau einmal im Seiten-Template eingebunden, damit Seiten mit mehreren Widget-Absätzen das Skript nicht mehrfach laden.
- **Einheitliches Fehlerformat:** Auch proxy-eigene Fehler (`400 INVALID_JSON` / `PLAUSIBILITY_ERROR`, `502`, `504`) nutzen das `Error`-Schema (`{ error, field?, message }`) aus `mock-api/openapi.yaml`.
- **Fallback bei fehlender/unbekannter `data-energy-type`:** Zeigt alle Zähler des Kunden an, statt eine leere Ansicht zu rendern.

### 3. Bewusst weggelassen & nächste Schritte

Für das ~4-Stunden-Zeitbudget wurde bewusst auf folgende Punkte verzichtet, die als nächste Schritte sinnvoll sind:

- **End-to-End-Tests (z. B. Playwright):** Automatisierte Browser-Tests über Widget + .NET-Proxy + Mock-API inkl. Tastaturnavigation und Fokusführung.
- **Authentifizierung & Autorisierung:** Weiterreichen von Kundenportal-Session/OIDC-Tokens durch den Proxy sowie serverseitige Prüfung, ob die `meterId` zum angemeldeten Kundenkonto gehört.
- **Echter FirstSpirit-Server-Test:** Validierung der Absatzvorlage in einer realen FirstSpirit-Vorschau (insbesondere Rendering von `CMS_INPUT_DOM` in `st_text` und Redaktionsregeln).
- **Mehrsprachigkeit (i18n):** Entsprechend `cms/README.md` einsprachig Deutsch belassen; bei Bedarf Auslagerung der UI-Texte in Message-Bundles.
- **Observability & erweiterte Resilience:** Strukturierte Logs mit Correlation-IDs, OpenTelemetry-Tracing/Metriken sowie Polly-Retries (ausschließlich für idempotente `GET`-Anfragen) und Circuit Breaker im Proxy.

### 4. Einsatz von KI-Werkzeugen

- **Nutzung:** KI-Assistenz wurde zur systematischen Fehleranalyse des Starter-Codes, zum Strukturieren und Ausformulieren der modularen TypeScript-/Vue-Komponenten, der .NET-Minimal-API-Endpunkte, der FirstSpirit-Vorlagendateien sowie zur Generierung von Unit- und Integrationstests eingesetzt.
- **Verifikation:** Alle Änderungen wurden lokal manuell überprüft und durch `npm run lint`, `npm run typecheck`, `npm test`, `npm run check:xml`, `npm run build` sowie `dotnet build` und `dotnet test` (Release) verifiziert.

### 5. Produktionsbetrieb

- **Auslieferung & Bundle-Versionierung:** Das Vue-Widget wird mit `vite build` als statisches ESM-Bundle samt CSS und Content-Hash im Dateinamen (`assets/index-<hash>.js` / `.css`) erzeugt und über ein CDN ausgeliefert. Die FirstSpirit-Seitenvorlage bindet das Einstiegs-Bundle genau einmal am Seitenende ein (ideal über ein kleines Asset-Manifest oder einen atomar aktualisierten Release-Pfad, optional mit Subresource Integrity), während die Absatzvorlage `output_html.fs` ausschließlich semantisches HTML mit `data-*`-Attributen liefert. So bleiben Widget-Releases und Redaktionsveröffentlichungen vollständig entkoppelt, und mehrere Widget-Absätze auf derselben Seite teilen sich ein Bundle.
- **Caching:**
  - *CMS-HTML:* Kurze CDN-TTL mit `stale-while-revalidate` oder gezielte Cache-Invalidierung bei FirstSpirit-Publikation, damit Redaktionsänderungen zeitnah sichtbar sind.
  - *Statische Widget-Assets:* Gehashte JS/CSS-Dateien mit `Cache-Control: public, max-age=31536000, immutable`.
  - *API-Endpunkte (`/api/**`):* Strikt `Cache-Control: no-store`, da Ablesungen personenbezogen sind und nach einem `POST` sofort aktuell sein müssen.
- **Fehlerfälle & Resilience:** Sowohl Browser (`AbortController`) als auch Backend-Proxy arbeiten mit klaren Timeouts (z. B. 10 s). Bei transienten Upstream-Störungen dürfen nur idempotente `GET`-Anfragen mit begrenztem Exponential Backoff + Jitter wiederholt werden; `POST`-Anfragen werden nicht blind wiederholt (ggf. mit Idempotency-Key abgesichert), um doppelte Zählerstandsmeldungen zu verhindern. Bei anhaltenden Ausfällen eines nachgelagerten ERP-/Abrechnungssystems schützt ein Circuit Breaker den Proxy vor Thread-/Socket-Erschöpfung. Im Browser degradiert jede Widget-Instanz isoliert: Schlägt ein Zähler fehl (analog 503 bei Zähler 3), bleibt der übrige Seiteninhalt – und jede weitere Widget-Instanz – voll bedienbar, inklusive verständlicher Meldung und Retry-Möglichkeit.
- **Sicherheit:**
  - *XSS-Schutz:* FirstSpirit-Ausgaben nutzen `.xmlEscape` für Attribute; `CMS_INPUT_DOM` (`st_text`) wird redaktionell/serverseitig auf erlaubte Tags begrenzt; zusätzlich schränkt eine Content Security Policy (`script-src` ohne `unsafe-inline`) die Skriptausführung ein.
  - *API & Transport:* Strikte TLS-Pflicht und eng gefasste CORS-Allowlist auf die produktive Portal-Origin statt Wildcards; keine Geschäftslogik-Vertrauensstellung im Client – die Plausibilitätsprüfung erfolgt verbindlich im Backend-Proxy.
  - *Auth, Mandantentrennung & Schutz vor Missbrauch:* Kundenauthentifizierung per OIDC/Session-Cookie am Proxy mit Autorisierungsprüfung auf `meterId`, Rate-Limiting pro Nutzer/IP auf `POST /readings` sowie Bereitstellung von Upstream-Credentials ausschließlich über Umgebungsvariablen bzw. einen Secret-Manager.
