---
domein: import-export
omschrijving: Besluiten over PBN, LIN, DLM, RRS importers en export interfaces
---

### IMP-001 · Pure Engine Scheiding voor PBN Transformaties
Status: actief
Bron: sessie 38
Besluit: Alle transformaties tussen Deal/SpelState en PBN-tekst bevinden zich exclusief in src/engine/pbn.ts. UI-componenten handelen uitsluitend bestandsinteracties (FileReader, Blob download, clipboard) en presentatie af.

### IMP-002 · Standaard PBN 2.1 Compatibiliteit
Status: actief
Bron: sessie 38, 80
Besluit: Gegenereerde en geëxporteerde PBN-bestanden volgen strikt de PBN 2.1 specificatie (13-kaart handen, S.H.D.C volgorde, 4 biedingen per veilingregel, Deal tag N:), inclusief volledige veiling en speelhistorie.
Spec: docs/specs/15_VOLWAARDIGE_PBN_EXPORT_VANAF_KAARTENTAFEL.md

### IMP-003 · Modulaire Externe Importer Architectuur
Status: actief
Bron: sessie 81
Besluit: Alle externe parsers bevinden zich geïsoleerd in src/utils/importers/ en transformeren externe formaten (.lin, .dlm, .rrs) direct naar de interne SpelState datastructuur van MyBridge.
Spec: docs/specs/16_EXTERNE_IMPORTERS_LIN_DLM_RRS.md

Gegenereerd uit docs/sessions/ (vanaf sessie 96). Niet handmatig bewerken: npm run docs.
<!-- BEGIN GENERATED DECISIONS -->
### IMP-S125-1
Status: actief
Bron: sessie 125
Besluit: PBN-parser negeert losse spelerstags voor dealconstructie en `.lin`-importer vult een weggelaten 4e hand deterministisch aan tot 4x13 kaarten.
Reden: Voorkomt de runtimefout waarbij `east` slechts 2 kaarten kreeg in plaats van 13 conform Law 2.

### IMP-S131-1
Status: actief
Bron: sessie 131
Besluit: Zaalresultaten uit PBN `[ScoreTable]` en LIN (`rs|`/`mc|`/`sc|`) worden via `bouwFrequentiestaatUitZaalResultaten` geaggregeerd tot een standaard `FrequencyRow[]` (conform WBF Law 78A matchpoints of expliciete `Percentage_NS`-waarden) én behouden als `tableResults` op `HistoricalBoard`.
Reden: hierdoor werken `evaluateScoreAgainstFrequency` en `RollingTournamentStanding` uniform voor `.rrs`, `.pbn` en `.lin`, terwijl ook individuele tafelresultaten inzichtelijk blijven.

### IMP-S132-1
Status: actief
Bron: sessie 132
Besluit: `parseLoopschemaNbb` ondersteunt zowel het compacte NBB-schemaformaat (`paren tafels ronden spelgroepen type` met `NZ-OW Groep` en `Qf`/`Qo`) als uitgeschreven NBB-tabelexports (`Ronde`/`Tafel`/`NZ`/`OW`/`Spellen`).
Reden: sluit zowel aan op de compacte NBB-rekenprogramma definities uit de roadmap als op leesbare club- en lijnexports.

### IMP-S138-1
Status: actief
Bron: sessie 138
Besluit: De NBB-zitting-importer leeft volledig zelfstandig onder `examples/nbb-zitting-importer/` met een eigen `package.json` en dynamische `playwright`-import.
Reden: houdt `src/` browser-puur en maakt testen zonder live browser of root-dependency op `playwright` mogelijk.

### IMP-S138-2
Status: actief
Bron: sessie 138
Besluit: `verrijkPbnMetFrequenties` zet dubbele aanhalingstekens om `Note`-waarden met spaties en standaardiseert bestandsnamen op `nbb-zitting-<club>-<datum>-lijn-<lijn>.pbn`.
Reden: garandeert foutloze parsing door `tokenizeScoreTableLine` in `src/engine/pbn.ts` en voorspelbare lokale opslag voor clubbridgers.

### IMP-S156-1
Status: actief
Bron: sessie 156
Besluit: Primaire opslag ondergebracht in standaard IndexedDB (`mybridge_user_data` / `profiel_en_systemen`) met een synchrone write-through cache en automatische `localStorage`-fallback/migratie.
Reden: voorkomt het 5 MB `localStorage`-plafond bij meerdere complete externe JSON-systemen zoals Bridge TV, terwijl bestaande synchrone lezers in de engine en UI zonder breekpunten blijven werken.

### IMP-S173-1
Status: actief
Bron: sessie 173
Besluit: Standaard PBN-tags `[North]`..`[West]`, `[Site "MyBridge"]` en `[Note "Spelers: ..."]` gebruikt voor robot- vs. mens-aanduiding in `exportNaarPbn` en `exportCompletedGameNaarPbn`.
Reden: volledig conform de PBN 2.1-specificatie en verliesvrij round-trip te importeren via `importeerVanPbn`.

### IMP-S176-1
Status: actief
Bron: sessie 176
Besluit: Alle voorbeeldbestanden (`.json` en `.pbn?raw`) worden via `src/data/examplesRegistry.ts` statisch in de Vite client-bundle opgenomen.
Reden: gebruikers die MyBridge via HTTPS in de browser openen hebben geen toegang tot een lokaal bestandssysteem, maar kunnen nu direct met één klik elk voorbeeldsysteem en toernooi laden en downloaden.
<!-- END GENERATED DECISIONS -->

