# MyBridge — Proceslessen

*Deze zijn duur betaald. Ze zijn de reden dat het protocol bestaat. Verplaatst uit `docs/HANDOFF.md`; voeg nieuwe lessen hier toe.*

### Omgeving en dependencies

- **AI Studio voegt ongevraagd dingen toe** (sessie 1: Tailwind, terwijl de opdracht "geen UI-werk" zei). Het model kiest de nieuwste en meest prominente opties uit zijn trainingsdata.
  → Vraag vóór de code om een dependency-lijst met rechtvaardiging per pakket. Controleer `package.json` na elke sessie.
- **Bleeding-edge versies breken de omgeving** (Vite 8 met Rolldown vereist Node 20.12+, stond nergens in de opdracht).
  → Kies versies bewust, niet "nieuwste". Noteer de Node-eis.

### Werkwijze

- **Geen vangnet is het echte risico.** Zonder commit was een corrupte `package.json` (door `npm pkg delete`) niet te herstellen.
  → Commit vóór je experimenteert. Elke sessie eindigt met een commit.
- **Eén wijziging tegelijk** (protocol B3). Vier wijzigingen in één bericht maakten onvindbaar welke het brak.
  → Eén wijziging, verifiëren, dan de volgende. Geldt ook voor de architect.
- **Nooit committen zonder check** (sessie 10: gecommit met rode typecheck).
  → `npm run check` vóór élke commit. Staand vereiste.
- **Sessienummers:** doorlopende nummering in `docs/sessions/` (`S###.md`), één record per sessie. AI Studio genereert autonoom nummers.
  → Controleer altijd tegen het hoogste record in `docs/sessions/` voordat je een nieuw nummer gebruikt.

### Kwaliteit en documentatie

- **Opruimen is meer dan imports** (sessie 16: dode aanroep met verouderd commentaar, door `tsc` gevangen als TS6133).
  → Cleanup (stap 4a) omvat ook achtergebleven experimentele regels en commentaar dat niet meer bij de code past.
- **Testaantallen lopen achter in documentatie** (sessie 15: 207 gemeld, 212 groen; sessie 16: 236 gemeld, 237 werd het).
  → Leg het testaantal (`nieuwe_tests`) in het sessierecord pas vast ná de laatste groene `npm run check`.
- **Corpus-integratie levert veel testdekking op;** unit-tests alleen zijn onvoldoende.

### Domein en data

- **Wetreferenties blijven kritiek.** "WBF Art. 35-37" voor biedlegaliteit was verzonnen; correct is Laws 17-23.
  → B13: elk wetartikel verifiëren tegen de brontekst en het nummer in het commentaar opnemen, zodat het falsifieerbaar is. Sinds B13 geen nieuwe hallucinaties meer (sessie 13 en 14).
- **Domeinkennis zit bij de architect.** De architect is bridge-expert, de AI is software-expert.
  → Is bridgelogica onduidelijk: vraag de architect, niet het web.
- **Tegenstrijdige spec bij naamvariatie** (sessie 17: "eerste naam is canoniek" én "gebruik nieuwe naam"). Alle variatie werd als warning behandeld.
  → Besluit: eerste naam wint; een andere tegenstander geeft Error (niet Warning). Micro-uitbreidingen zonder bestaande tests aan te passen zijn mogelijk en wenselijk om data-kwaliteitsproblemen te vangen.
- **Viertallen vs. paren** (sessie 17: corpus-test gebruikte European Youth Teams in plaats van Cleveland). Voor viertallen worden de twee NZ-scores van de Open en Closed kamer vergeleken, omdat de tegenstanders door de omgekeerde zit verwisseld zijn. Dit is de N=2-reductie van Cross-IMP.
  → Corpus-classificatie moet onderscheid maken tussen paren- en viertallendata.
