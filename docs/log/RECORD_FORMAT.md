# Sessierecord Formaat

Elke sessie wordt vastgelegd in een bestand `docs/sessions/S###.md` (waarbij `###` het driecijferige sessienummer is, bijv. `S096.md`). Een record is maximaal 4000 bytes.

## 1. Frontmatter
Tussen twee regels met `---` aan het begin van het bestand staan platte `sleutel: waarde` regels:
- `sessie`: geheel getal (verplicht)
- `datum`: formaat JJJJ-MM-DD (verplicht)
- `titel`: één regel, wat de sessie opleverde (verplicht)
- `domein`: hoofddomein van de sessie (verplicht, zie domeinlijst)
- `nieuwe_tests`: aantal nieuwe tests (optioneel, geheel getal)
- `opmerking`: toelichting (optioneel, één regel)

## 2. Toegelaten domeinen
Het domein in de frontmatter en bij besluiten moet exact een van de volgende zijn:
`engine`, `bidding-ai`, `play-ai-dds`, `ui`, `tournaments`, `import-export`, `process`.

## 3. Verplichte koppen
Het record bevat exact de volgende drie secties met niveau 2 koppen:

### `## Gedaan`
Korte samenvatting (3–6 regels) van wat is opgeleverd, met verwijzing naar bestanden of specs; geen codeblokken.

### `## Besluiten`
Vanaf sessie 96 verplicht gestructureerd:
- Ofwel exact de regel `Geen.`
- Ofwel één of meer regels in de vorm:
  `- [domein] Besluit in één regel. Reden: reden in één regel.`

Regels:
- Zowel besluit als reden zijn verplicht en mogen niet leeg zijn.
- Eén besluit per regel; geen vervolgregels of vrije tekst.
- Scheiding tussen besluit en reden is exact ` Reden: `.

Voorbeeld:
```markdown
- [process] Besluiten worden vanaf sessie 96 vastgelegd in het sessierecord en gegenereerd in docs/decisions/<domein>.md; DECISIONS.md is opgeheven. Reden: DECISIONS.md groeide steeds weer terug (191 KB).
- [ui] Voorkeurenknop behoudt vaste positie in de topbar. Reden: Snelle toegang tijdens het spelen.
```

### `## Open`
Wat blijft liggen voor volgende sessies, of `Geen.`.
