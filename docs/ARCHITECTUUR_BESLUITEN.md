# Architectuur- en Projectbesluiten (MyBridge)

## ADR-001: Strikte scheiding tussen applicatiecode en externe toernooicontent
- **Status:** Besloten
- **Context:** Externe toernooi-analyses (zoals BridgePlus `.rrs`-bestanden) zijn educatief zeer waardevol, maar vallen onder het auteursrecht van de oorspronkelijke auteur/uitgever.
- **Besluit:**
  1. MyBridge bundelt en distribueert **geen** externe toernooibestanden of commerciële spelanalyses mee in de repository of web-build.
  2. Lokale toernooimappen (zoals `toernooien/`) staan in `.gitignore` en blijven uitsluitend voor persoonlijk/lokaal gebruik.
  3. Voor unit-tests en ingebouwde demo's worden uitsluitend zelfgemaakte, fictieve spellen gebruikt.

## ADR-002: Web-only gebruikers vs. lokale CLI-scripts (Power-users)
- **Status:** Besloten
- **Context:** MyBridge is primair een client-side webapp in de browser (zonder eigen backend-server), terwijl er ook lokale Node.js-scripts bestaan voor het ophalen en vertalen van `.rrs`-bestanden (`scripts/`).
- **Besluit:**
  1. **Web-only gebruikers:** Gebruiken uitsluitend de algemene bestandsimport in de browser (`.rrs`, `.pbn`, `.lin`). De `scripts/`-map wordt door de web-build (`dist/`) niet meegenomen.
  2. **Power-users (CLI):** De scripts in `scripts/` zijn optionele lokale hulpmiddelen die Node.js en een eigen API-sleutel (`GEMINI_API_KEY` in `.env`) vereisen. Gebruikers zijn zelf verantwoordelijk voor de rechten van bronnen die zij lokaal ophalen.
  3. **Toekomstige uitbreiding (optioneel):** Eventuele vertaling in de browser verloopt via BYOK (*Bring Your Own Key* in `localStorage`), zonder backend of kosten voor de beheerder.
