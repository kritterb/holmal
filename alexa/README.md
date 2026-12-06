# Holmal mit Alexa

Mit dem Alexa-Skill kann jede Person im Haushalt per Echo Artikel auf die Holmal-Einkaufsliste setzen, ohne eigene Einrichtung:

- „Alexa, sag Holmal Milch und Eier“
- „Alexa, sag Holmal, wir brauchen Brot“
- „Alexa, öffne Holmal“ → „Was soll auf die Einkaufsliste?“ → „Butter und Käse“

Wichtig: „Alexa, setz Milch auf die Einkaufsliste“ (ohne „Holmal“) landet in Alexas eigener Liste, nicht in Holmal.

Der Skill bleibt im **Entwicklungsmodus**. Er wird nicht veröffentlicht, kostet nichts und läuft auf allen Echos, die mit deinem Amazon-Konto verbunden sind.

## So funktioniert es

```
Echo ──► Alexa ──► Supabase Edge Function „alexa“ ──► add_items_by_voice()  (dieselbe Funktion wie bei Siri)
```

- Code: `supabase/functions/alexa/` (Tests: `cd supabase/functions/alexa && deno test`)
- Sprachmodell: `alexa/interaction-model.de-DE.json`
- Die Funktion nimmt nur Anfragen von eurem Skill an (Skill-ID) und nur frische (höchstens 150 Sekunden alt).
- Die Artikel landen in der Liste der Person, die den Holmal-Schlüssel erstellt hat, also in eurer gemeinsamen Haushaltsliste.

## Einrichtung (einmalig, ca. 15 Minuten)

### 1. Holmal-Schlüssel erstellen

1. Holmal öffnen → Menü → **„Mit Siri hinzufügen“**.
2. Neuen Schlüssel erstellen, Name z. B. „Alexa“.
3. Schlüssel kopieren (beginnt mit `holmal_`). Er wird nur einmal angezeigt.

### 2. Skill bei Amazon anlegen

1. <https://developer.amazon.com/alexa/console/ask> öffnen und **mit dem Amazon-Konto anmelden, mit dem eure Echos eingerichtet sind**. Beim ersten Mal das (kostenlose) Entwicklerprofil ausfüllen.
2. **Create Skill**:
   - Name: `Holmal`
   - Primary locale: **German (DE)**
   - Experience: _Other_ → Model: **Custom** → Hosting: **Provision your own**
   - Template: **Start from Scratch**
3. Links **Interaction Model → JSON Editor**: den gesamten Inhalt von `alexa/interaction-model.de-DE.json` einfügen (oder die Datei per Drag & Drop hineinziehen) → **Save** → **Build skill**.
4. Links **Endpoint**:
   - **HTTPS** auswählen
   - Default Region: `https://uedhloqwlxhiygxxsysx.supabase.co/functions/v1/alexa`
   - Zertifikat: **„My development endpoint is a sub-domain of a domain that has a wildcard certificate from a certificate authority“**
   - **Save**
5. Die **Skill-ID** kopieren (steht oben auf der Endpoint-Seite, beginnt mit `amzn1.ask.skill.`).

### 3. Supabase einrichten

Im Terminal im Projektordner:

```bash
supabase secrets set ALEXA_SKILL_ID=amzn1.ask.skill.DEINE-ID HOLMAL_ALEXA_TOKEN=holmal_DEIN-SCHLÜSSEL
supabase functions deploy alexa --use-api --no-verify-jwt
```

Ohne Terminal geht es auch im Supabase-Dashboard: **Edge Functions → Secrets** für die beiden Werte. Beim Deployen per Dashboard **„Verify JWT“ ausschalten**, sonst lehnt Supabase die Anfragen von Alexa ab.

### 4. Testen

1. In der Alexa-Konsole oben auf **Test** und den Schalter auf **Development** stellen.
2. Eintippen: `sag holmal milch und eier` → Alexa antwortet „Milch und Eier stehen jetzt auf der Liste.“ Die Artikel erscheinen sofort in der App.
3. Danach funktioniert es auf euren Echos: „Alexa, sag Holmal Milch und Eier“.

## Wenn etwas nicht klappt

| Problem | Lösung |
| --- | --- |
| Alexa kennt „Holmal“ nicht | Echo muss auf Deutsch eingestellt und mit demselben Amazon-Konto verbunden sein. Im Test-Tab muss „Development“ aktiv sein. |
| Alexa versteht „Holmal“ schlecht | Unter **Invocations** einen anderen Aufrufnamen wählen (z. B. `hol mal liste`), Build neu starten. |
| „Ein Problem mit der Antwort des Skills“ | Supabase-Dashboard → Edge Functions → `alexa` → **Logs**. Meist fehlt ein Secret, die Skill-ID passt nicht oder „Verify JWT“ ist an. |
| „Der Holmal-Schlüssel … stimmt nicht mehr“ | Schlüssel wurde in der App gelöscht. Neuen erstellen und `HOLMAL_ALEXA_TOKEN` neu setzen. |
| Echo eines anderen Amazon-Kontos (z. B. Partnerin/Partner) | Entwicklungs-Skills laufen nur auf dem Konto, das den Skill angelegt hat. Am einfachsten alle Echos mit diesem Konto verbinden. Alternativ im Amazon-Entwicklerkonto unter _Settings → User Permissions_ das andere Amazon-Konto hinzufügen. |
