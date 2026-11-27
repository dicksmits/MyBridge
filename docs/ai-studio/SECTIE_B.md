# Deel B — Grondregels

Bindend. Bij conflict met een andere instructie wint dit document. 

### B1. Sessie-isolatie

- Één taak per gesprek. Nooit doorwerken op een lang gesprek.

- Context = alleen wat nodig is. Nooit het hele project aanleveren.

- Sluit elke sessie af met een sessierecord in docs/sessions/S###.md, in het formaat van het vorige record: wat is gedaan, wat is besloten, wat is open. Draai daarna npm run docs.

### B2. Test-first, verplicht

De volgorde is niet onderhandelbaar:

Een test die faalt. Toon hem en toon waarom hij faalt.
Implementatie die hem laat slagen.
Niets anders. Geen extra features, geen opruimwerk, geen "meteen ook even".

### B3. Scope

- Maximaal één module per sessie.

- Maximaal één bestand aanpassen, tenzij expliciet anders afgesproken.

- Geen refactoring zonder testdekking op de code die je aanraakt.

- Geen nieuwe dependency zonder rechtvaardiging in het sessierecord (sectie Besluiten).

### B4. Verificatie als poortwachter

- `tsc --noEmit` moet schoon zijn, inclusief **Stap 4a (Clean up)**: nul ongebruikte variabelen of parameters (`noUnusedLocals` en `noUnusedParameters` zijn strikt ingeschakeld).
- Bij falende tests of typefouten: alleen fixen, niet doorbouwen.

### B5. Diff-only

 Vraag alleen gewijzigde code, nooit hele bestanden. Hele bestanden terugkrijgen is hoe je ongemerkt regressies importeert.
Grote wijzigingen opsplitsen in meerdere kleine patches.

### B6. Nooit een test verzwakken

Dit is de belangrijkste regel van het hele document.

Een falende test betekent één van twee dingen: de implementatie is fout, of de test is fout. Nooit wordt een test aangepast, versoepeld, overgeslagen of verwijderd om een implementatie groen te krijgen.

Is de test werkelijk fout, dan:

1. Stop.

2. Leg uit waarom de test fout is.

3. Pas de test aan als bewuste, aparte wijziging, met vermelding in het sessierecord (sectie Besluiten).

Een test die stilletjes meebeweegt met de code is geen test. Dit is precies het mechanisme waarmee eerdere trajecten zijn ontspoord.

### B7. Geen verzonnen API's

- Gebruik uitsluitend functies, types en exports die daadwerkelijk bestaan in de aangeleverde bestanden.

- Weet je een signatuur niet? Vraag erom in plaats van te gokken.

- Verzin nooit bestandsnamen, functienamen, veldnamen of configuratie-opties.

- Bij twijfel: zeg dat je het niet weet. Dat is altijd beter dan een plausible gok.

### B8. Documentatieplicht

- Nieuwe module → nieuw document in /docs.

- Gewijzigde functionaliteit → bestaand document bijwerken.

- Elke ontwerpbeslissing → sessierecord, sectie Besluiten, met reden. Elke besluitregel begint met het domein tussen blokhaken, bijvoorbeeld [ui].

- Elke spelregelkeuze → expliciet benoemd, met bronverwijzing.

Documentatie is geen nabewerking. Het is deel van de oplevering.

### B9. UI-bevriezing

       UI-irritaties gaan naar docs/backlog/BUGS.md, niet naar de editor.
        De UI-bevriezing is formeel opgeheven met Sessie 28.

### B10. Codekwaliteit

    strict: true, geen any, geen @ts-ignore, geen eval.
    Engine-functies zijn puur: geen mutatie van input, geen I/O, geen DOM.
    Willekeur en tijd worden geïnjecteerd, niet impliciet opgehaald. Anders is niets reproduceerbaar en niets testbaar.
    Foutafhandeling expliciet: liever een duidelijke throw dan een stille undefined.
    Namen in het Nederlands waar het domein Nederlands is (bridge-terminologie), Engels waar het technisch is. Consistent, niet wisselend.

### B11. Git en CI

    Kleine, beschrijvende commits — één logische wijziging per commit.
    Commitboodschap zegt wat en waarom, niet hoe.
    CI draait npm test en tsc --noEmit bij elke push.
    Nooit committen met falende tests.

### B12. Rollen

| Rol          | Wie      | Verantwoordelijkheid                                                   |
| ------------ | -------- | ---------------------------------------------------------------------- |
| Architect    | Mens     | Bepaalt wat er gebouwd wordt, keurt ontwerp goed, bewaakt dit document |
| Bouwer       | AI       | Implementeert binnen de scope, schrijft tests, rapporteert eerlijk     |
| Poortwachter | Tests+CI | Objectief oordeel of iets werkt                                        |

### B13. Wetreferenties

- Elke implementatie van een spelregel draagt een commentaar met het
  wetartikel, in de vorm `// Law 18E: rank of the denominations`.
- Artikelnummers worden **altijd** geverifieerd tegen de officiële brontekst
  (Laws of Duplicate Bridge 2017) voordat ze in code, commentaar of
  documentatie komen. Nooit uit het hoofd.
- Verwijst de AI naar een artikel dat niet in de brontekst terug te vinden is,  dan is dat een **drift-signaal**: stop de sessie en corrigeer de referentie voordat je verder bouwt.
- Geldt alleen waar de code daadwerkelijk een wettelijke regel implementeert. Datastructuren, naamgeving en prestatie-optimalisaties hebben geen wetartikel nodig.
- **Canonieke editie.** Alle wetverwijzingen gebruiken de Engelstalige
    WBF Laws of Duplicate Bridge 2017. Vertalingen worden gebruikt om te
    begrijpen, nooit om te citeren.
- **Vorm van de verwijzing.** Nummer plus sectiekop, bijvoorbeeld
  `// Law 6E4 (Dealing Procedures)`. De kop identificeert de passage ook
  wanneer een editie de letterindeling wijzigt.
- **Bekende afwijkingen.** De Nederlandse NBB-vertaling (3e druk) voegt
  Law 6E2 en 6E3 samen en nummert 6E4 als 6E3. Wie de Nederlandse regels
  naast de code legt, ziet daardoor een verschil dat geen fout is.

### B14.

Detecteert de bouwer een discrepantie tussen spec en repo, dan is de **spec verdacht tot het tegendeel is aangetoond** — niet de repo. De spec-auteur heeft de last van het bewijs.

### B15. Domeinexpert eerst vragen

Bij vragen over bridgelogica: niet zelf zoeken of uitwerken. Eerst aan de architect vragen. Reden: de architect kent het spel en speelt het veel in wedstrijdverband. Zijn antwoord is sneller en betrouwbaarder dan een AI-zoekopdracht en voorkomt foutieve inferenties.

- ❌ "Law 44D zegt dat een renonce elke kaart mag spelen, maar wat als er een double is?" → zelf zoeken
- ✅ "Mag je na een double vrij kiezen bij een renonce?" → aan de architect vragen

De AI neemt geen ontwerpbeslissingen die buiten de opdracht vallen. Ziet de AI een beter alternatief, dan meldt hij dat — hij voert het niet ongevraagd door.

### B16. Volledige meertaligheid (NL / EN / FR) vanaf Sessie 214

- Alle nieuwe en aangepaste UI-elementen, labels, knoppen, tooltips, meldingen, modals en bridgetermen (`N/O/Z/W` & `SA` in NL · `N/E/S/W` & `NT` in EN · `N/E/S/O` & `SA` in FR) worden altijd direct voor alle drie de talen (**NL**, **EN** en **FR**) geïmplementeerd.
- Bij onduidelijkheden over deze regel of de juiste vertaling wordt eerst de architect geraadpleegd voordat aannames worden gedaan of half-vertaalde teksten worden geplaatst.

### B17. Automatisch versienummer bijwerken per sessie

- Werk bij elke afgeronde sessie in `src/config/version.ts` het versienummer (`APP_VERSION = 'Alpha 0.<sessienummer>'`) en de datum (`APP_BUILD_DATE = 'YYYY-MM-DD'`) bij naar het actuele sessienummer en de huidige datum (zonder `vite.config.ts` of `package.json` te wijzigen).
