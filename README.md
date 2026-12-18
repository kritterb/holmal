# holmal

Shared shopping list for households, with weekly meal planning to come.

## Entwicklung

```bash
npm install
npm run start:mock      # App mit Beispieldaten (localStorage), http://localhost:4200
npm run start:mock:lan  # dasselbe, im WLAN erreichbar – zum Testen auf dem Handy
npm run preview         # Produktions-Build mit Service Worker, http://localhost:8080
npm test                # Unit-Tests (Vitest)
```

Der Service Worker (Offline, Installation) läuft nur im Produktions-Build, also mit `npm run preview`, nicht mit `ng serve`.

Texte liegen in `src/i18n/de.json` und `src/i18n/en.json`. Die Sprache richtet sich nach der Einstellung des Geräts (Fallback: Deutsch).

Im Mock-Modus liegen die Daten nur im Browser. Zurücksetzen: localStorage-Eintrag `holmal.mock.items` löschen.

## Backend (Supabase)

`npm start` und `npm run preview` nutzen das Supabase-Projekt, `npm run start:mock` läuft komplett ohne Backend.

- Datenbankschema: `supabase/migrations/` (Haushalte → Listen → Artikel, mit Row Level Security)
- Auth-Einstellungen: `supabase/config.jsonc` (Login mit E-Mail und Passwort, keine Selbstregistrierung)
- Neue Migration einspielen: `supabase db push --remote`
- TypeScript-Typen neu erzeugen: `supabase gen types --lang typescript --linked > src/app/core/supabase/database.types.ts`

**Neue Person freischalten:** Supabase-Dashboard → Authentication → Users → _Add user_ → _Create new user_: E-Mail und ein Startpasswort (mindestens 8 Zeichen) eintragen, „Auto Confirm User“ an. Die Person meldet sich damit an, ändert das Passwort im Menü (Personen-Symbol oben rechts → „Passwort ändern“) und tritt mit dem Einladungscode eurem Haushalt bei.

## Alexa

„Alexa, sag hol mal Milch und Eier“ setzt Artikel per Echo auf die Liste, für alle im Haushalt ohne eigene Einrichtung. Der Skill läuft im Entwicklungsmodus (kostenlos, nicht veröffentlicht).

- In der App unter Menü → „Mit Alexa hinzufügen“ wird ein Schlüssel erstellt (`api_tokens`, nur der SHA-256-Hash wird gespeichert, jederzeit widerrufbar). Die Seite fasst auch die Einrichtung zusammen.
- Edge Function: `supabase/functions/alexa` (ohne JWT-Prüfung, prüft stattdessen die Skill-ID; Secrets `ALEXA_SKILL_ID`, `HOLMAL_ALEXA_TOKEN`). Sie ruft `add_items_by_voice(token, items, language)` auf.
- `items` ist freier Text: „Milch, Eier und Brot“ wird in drei Artikel zerlegt. Die Antwort enthält `message`, den Satz, den Alexa vorliest.
- Sprachmodell: `alexa/interaction-model.de-DE.json`
- Einrichtung Schritt für Schritt: [`alexa/README.md`](alexa/README.md)

## KI

Beide KI-Funktionen nutzen die gemeinsame Anbindung in `supabase/functions/_shared/ai/`.

- Anbieter über Supabase-Secrets wählbar, ohne Code-Änderung: `AI_PROVIDER` (`mistral` oder `fake` zum kostenlosen Testen), `AI_MODEL` (z. B. `mistral-small-latest`), `AI_API_KEY`
- Neuer Anbieter: eine Datei in `_shared/ai/` anlegen und in `_shared/ai/index.ts` eintragen
- Tageslimit: 60 Anfragen pro Haushalt für beide Funktionen zusammen (`register_ai_request()`)
- Vorratsdinge (Salz, Öl, …): `_shared/pantry.ts`, gleich wie `src/app/features/meal-plan/pantry-staples.ts`

### Wochenplan: `suggest-meals`

Schlägt Mittagessen vor und trägt sie über `save_meal()` in den Plan ein (dadurch landen die Zutaten auch auf der Einkaufsliste).

### Einkaufsliste: `understand-items`

Macht aus gesprochenem Text („Milch, ach ja, und zwei Gurken, Eier haben wir noch“) und Gerichten („mach mal Lasagne“) einzelne Einträge. Die Zutaten eines Gerichts zeigen „Für Lasagne“ (`shopping_items.dish`).

- Getippter Text geht nur bei „mach mal …“, „Zutaten für …“, „wir kochen …“ an die KI, sonst teilen einfache Regeln ihn auf (`split-items.ts`).
- Gesprochener Text geht immer an die KI. Antwortet sie nicht innerhalb von 10 Sekunden, greifen die Regeln.
- Die Funktion liest nur; die App setzt die Artikel selbst auf die Liste.

### Testen und Deployen

- Tests: `cd supabase/functions/<name> && deno test`
- Deployen: `supabase functions deploy suggest-meals understand-items --use-api` (kein Docker nötig)

## Deployment (Vercel)

Vercel baut die App automatisch aus GitHub (Einstellungen in `vercel.json`):

- Push auf `main` → Produktion
- Jeder Pull Request → eigene Preview-URL (nutzt dieselbe Supabase-Datenbank!)

Die Supabase-Keys im Frontend sind öffentlich (Publishable Key), Vercel braucht keine geheimen Umgebungsvariablen.

## Angular CLI

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.3.0.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
