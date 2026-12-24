# Verkaufsseite für die digitale Hochzeitseinladung

Eigenständiges Vercel-Projekt. Die Einladung selbst, das Studio und der Betreiber-Bereich liegen im Repo `hochzeit`.

| Adresse | Inhalt |
|---|---|
| `/` | Verkaufsseite mit Umschlag zum Ausprobieren, Beispielen, Paketfinder, Fragen und Kontakt |
| `/buchen/?paket=selbst` | Buchungsanfrage (`selbst`, `rundum`, `eigen`), ohne Zahlung |
| `/save-the-date/` | kostenloses Save the Date. Die Angaben stecken nur im Link hinter `#` |
| `/beispiel/blau/?v1=Lena&v2=Tom&am=2027-07-10` | Muster-Einladung in jeder Farbwelt, mit eigenen Namen |
| `/beispiel/verwaltung/` | Gästeverwaltung mit erfundenen Gästen |
| `/anfragen/` | euer Postfach für Anfragen, mit Passwort |

## Einrichten
1. Auf vercel.com „Add New → Project“ wählen, dieses Repo importieren, „Deploy“ klicken.
2. Unter „Storage“ eine Datenbank „Neon (Postgres)“ in Frankfurt anlegen und verbinden. `DATABASE_URL` setzt Vercel selbst, die Tabellen legen sich selbst an.
3. Unter „Settings → Environment Variables“ `ANFRAGEN_PASSWORT` anlegen (mindestens 12 Zeichen, nie ins Repo schreiben) und neu deployen.
4. Name, Preise, Anzahlung in Prozent und Impressum stehen in `angaben.json`. Weist ihr später Umsatzsteuer aus, ändert den `steuerhinweis`, zum Beispiel in „Inklusive 19 % Umsatzsteuer.“ Fehlen dort Name, Anschrift oder E-Mail, bleibt die Seite für Google gesperrt. Mit Telefonnummer erscheint der WhatsApp-Knopf.

**E-Mail bei neuen Anfragen:** `SMTP_SERVER` (zum Beispiel `mxe938.netcup.net`) und `SMTP_PASSWORT` des Postfachs in Vercel eintragen, dann neu deployen. Gesendet wird von und an die E-Mail-Adresse aus `angaben.json`. Prüfen könnt ihr das unter `/anfragen/` mit „Test-E-Mail senden“.

**Anfragen in GentleSuite:** In GentleSuite unter „Organisation → Verwaltung → Schnittstellen“ einen Schlüssel erzeugen, in Vercel als `GENTLESUITE_API_KEY` eintragen und neu deployen. Jede Anfrage wird dort Kunde (Status „Lead“) mit Verkaufschance, ohne E-Mail an das Paar. Hat es einmal nicht geklappt, steht unter `/anfragen/` „An GentleSuite senden“. Prüfen könnt ihr die Verbindung dort mit „GentleSuite testen“.

## Werbung
Links mit `?utm_source=google&utm_campaign=name` versehen. Die Herkunft steht dann bei der Anfrage. Es gibt keine Cookies und keine Analysedienste. Wer Google Ads oder Analytics einbaut, braucht vorher eine Einwilligung der Besucher.

## Aufbau
- `seiten/` Verkaufsseiten, `start.css` und `start.js` gelten für alle. Die Preise im HTML sind nur Ersatz, es zählt `angaben.json`
- `vorlage/` Kopie der Einladung aus dem Repo `hochzeit` für die Muster. Ändert sich dort das Design, die Dateien hierher kopieren, ebenso `lib/farben.mjs`
- `api/anfrage.mjs` nimmt Anfragen an, `bauen.mjs` erzeugt `dist/` mit allen Farbwelten
- Musik: Pachelbel, Kanon in D (gemeinfrei), eigenes Arrangement mit der Klangbibliothek FluidR3 (MIT-Lizenz)

Der Datenschutztext ist eine Vorlage und keine Rechtsberatung.
