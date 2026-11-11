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
(nog geen besluiten vanaf sessie 96)
<!-- END GENERATED DECISIONS -->

