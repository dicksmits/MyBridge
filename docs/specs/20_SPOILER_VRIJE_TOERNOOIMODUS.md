# 20. Spoiler-Vrije Toernooimodus, Volledige Blindheid & Configureerbare Bordomvang (Sessie 85)

## Context & Doel
In Sessie 85 is de gebruikerservaring van de interactieve toernooimodus (`TournamentTraining.tsx`) geoptimaliseerd conform het **"Spoiler-Free" Trainingsprincipe**:
- **Standaard 24 borden laden**: Grote simultaanbestanden bevatten tot wel 40 borden. Standaard worden 24 borden geladen (conform de reguliere clubzitting), waarbij de gebruiker via een intuïtieve selector zelf het aantal spellen kan aanpassen (bijv. 12, 16, 20, 24, 28, 32, 40 spellen).
- **Volledige Blindheid voor een te spelen bord**: Alles van een te spelen bord blijft strict afgeschermd:
  1. **Geen verdeling**: De kaarten blijven verborgen (`data-testid="hand-verdeling-afgeschermd"`). De speler speelt het spel blind vanuit Zuid aan de Kaartentafel (WBF Law 16/41D).
  2. **Geen resultaat**: Het toernooicontract en de uitslag van de toernooitafel zijn verborgen.
  3. **Geen frequentiestaat**: Volledig verborgen (`data-testid="frequentiestaat-sectie"` niet aanwezig).
  4. **Geen commentaar**: Het educatieve toernooicommentaar is verborgen (`data-testid="educatief-commentaar-sectie"` niet aanwezig).

---

## 1. Spoiler-Vrije Logica per Bord (`src/ui/components/TournamentTraining.tsx`)

### Status: Niet Gespeeld (Open Bord)
Zolang een bord de status **Open** heeft (geen geregistreerde score in `standing.results[board.boardNumber]`):
1. **Basiselementen zichtbaar**:
   - Bordnummer (Bord #N), deler (N/O/Z/W), en kwetsbaarheid (Niemand, NZ, OW, Allen).
   - Directe mogelijkheid om te starten via **"Speel aan Speeltafel (Zuid)"** of na afloop handmatig een score in te voeren.
2. **Volledige Afscherming**:
   - **Handverdeling**: In plaats van de 4 open handen toont de UI een stijlvol afgeschermd paneel (`data-testid="hand-verdeling-afgeschermd"`) met toelichting en startknop naar de Speeltafel.
   - **Toernooiuitslag & Invoervelden**: Het toernooicontract en de score worden vóór het spelen nergens weergegeven; invoervelden voor behaalde NZ-score en contract blijven standaard leeg / 0 (geen prefill met de geheime toernooidata van het bord).
   - **Frequentiestaat**: Wordt niet gerenderd.
   - **Educatief Commentaar**: Wordt niet gerenderd.
   - **Matchpoint-resultaat & Rang**: Afgeschermd achter slot-badge (`data-testid="mp-badge-shielded"`).
   - In Kolom 3 wordt de **Spoiler-Afscherming Banner** (`data-testid="spoiler-afscherming-banner"`) getoond.
3. **Optionele Handmatige Onthulling**:
   - Spelers die het bord puur ter naslag willen inzien, kunnen via de knoppen *"Onthul kaarten toch"* of *"Toon toernooi-uitslag toch (onthul spoilers)"* (`data-testid="onthul-spoilers-btn"`) de afscherming per bord handmatig opheffen.

### Status: Gespeeld / Voltooid
Zodra de speler een score opslaat via *"Sla Resultaat Op"* (`data-testid="sla-resultaat-op-btn"`):
1. Het bordresultaat wordt opgenomen in de `RollingTournamentStanding`.
2. De UI ontvouwt zich direct voor dit bord:
   - De volledige 4-handen kaartweergave (`data-testid="open-vierhanden-arena"`) wordt getoond.
   - De toernooiuitslag en het gespeelde contract lichten op.
   - Het behaalde matchpuntpercentage (MP% NS) en de rangschikking in het veld worden berekend.
   - De officiële frequentiestaat (`data-testid="frequentiestaat-sectie"`) wordt zichtbaar met markering op de behaalde score.
   - Het educatieve commentaar (`data-testid="educatief-commentaar-sectie"`) met geformatteerde bridge-symbolen (♠, ♥, ♦, ♣) wordt onthuld voor directe evaluatie.

---

## 2. Configureerbare Bordomvang & Volledige Dataset

- **40 Borden Dataset (`defaultTournamentData.ts`)**: Het standaard ingeladen Franse simultaanbestand bevat alle 40 borden uit `100813R_1108.rrs`.
- **Standaard 24 Borden (`initialBoardCount = 24`)**: Bij opening toont de applicatie direct een overzichtelijk grid van 24 borden (2 rijen van 12 bordknoppen).
- **Configureerbare Selector (`data-testid="borden-aantal-selector"`)**: Biedt de keuzes 12, 16, 20, 24 (standaard), 28, 32 en 40 spellen.
- Het borden-grid, de rolling percentage accumulatie (`totalBoards`) en de voortgangstelling synchroniseren direct mee met de gekozen selectie.

---

## 3. Test-first Verificatie (Grondregel B2, B4 & B6)

- **`test/historical-tournament-spoiler.test.tsx`**:
  - Test 1a: Valideert volledige afscherming van open borden (geen verdeling, geen toernooiuitslag, geen frequentiestaat, geen commentaar, en geen prefill van -430 of 3NT in invoervelden).
  - Test 2b: Valideert volledige onthulling van alle elementen zodra een bord is geregistreerd.
  - Test 3a: Valideert standaard 24 borden uit een 40-borden bestand.
  - Test 3b: Valideert configureerbare bordomvang (bijv. 40 of 16 spellen).
  - Test 3c: Valideert dat `TournamentView` standaard opent met 24 borden zonder premature uitslagen.
- **`test/historical-tournament-ui.test.tsx`**:
  - Bijgewerkt conform Grondregel B6 om de bewuste scheiding tussen Open (afgeschermd) en Gespeeld (onthuld) te testen.
