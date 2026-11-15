# Architectuurvisie — Loopschema's, Paar-perspectief & Toernooiregelaar

**Datum:** 15 november 2026  
**Status:** Architectuurschets / Langetermijnvisie  
**Context:** Voortbouwend op Sessie 131 (PBN/LIN/RRS-import & Toernooischerm) en Sessie 132 (Loopschema-Importer)

---

## 1. Doelstelling & Visie

MyBridge groeit in dit domein van een individuele oefen- en naspeelapplicatie door naar een volwaardig **toernooi- en wedstrijdleidingssysteem** (een modern, open en webgebaseerd alternatief voor klassieke rekenprogramma's zoals het NBB-rekenprogramma).

De architectuur moet vier niveaus naadloos ondersteunen zonder dat latere uitbreidingen leiden tot herontwerp van de kern:
1. **Uniforme Loopschema-laag:** Zowel wiskundig gegenereerde schema's (Mitchell, Howell, NBB Multiplex) als geïmporteerde schema's (`.json`, NBB-rekenprogramma) leveren één identiek datamodel op.
2. **Paar-perspectief aan de Speeltafel:** Een speler kan een zitting naspelen vanuit een gekozen paarnummer, waarbij windrichting ($\text{NZ} \leftrightarrow \text{OW}$), tegenstanders en hun biedsystemen per ronde automatisch meedraaien.
3. **Statische én Dynamische Schema's:** Ondersteuning voor vooraf vaststaande bewegingen én resultaat-afhankelijke paringen zoals Zwitsers (*Swiss*) en *Round Robin*.
4. **Wedstrijdleider-console (TD-mode):** Uitslageninvoer per tafel, arbitrale correcties, meerdere scoringmethoden (MP, IMP, VP) en officiële export (`.rrs`, `.pbn`, `.csv`).

---

## 2. Uniforme Loopschema-architectuur

In tegenstelling tot de biedregels (die declaratief in JSON zijn ondergebracht) zijn standaard bridgebewegingen zoals **Mitchell**, **Howell** en **NBB Multiplex** algoritmische schema's. De bestaande TypeScript-generatoren blijven daarom behouden, maar worden achter één uniform contract geplaatst naast de `loopschemaImporter`.

```
+-----------------------------------+     +-----------------------------------+
|  Algoritmische Generatoren (TS)   |     |  Externe Importers (Sessie 132)   |
|  - Mitchell                       |     |  - NBB-rekenprogramma export      |
|  - Howell                         |     |  - JSON-loopschema                |
|  - NBB Multiplex                  |     |  - PBN / RRS tafelindeling        |
+-----------------------------------+     +-----------------------------------+
                  |                                         |
                  +--------------------+--------------------+
                                       |
                                       v
                     +-----------------------------------+
                     |     Uniform MovementSchedule      |
                     |  (ronden, tafels, paren, borden)  |
                     +-----------------------------------+
                                       |
                 +---------------------+---------------------+
                 |                                           |
                 v                                           v
+---------------------------------+         +---------------------------------+
|  Speeltafel (Paar-perspectief)  |         |    Toernooirekenaar (Scoring)   |
|  - Draait NZ <-> OW per ronde   |         |  - Matchpoints (WBF Law 78A)    |
|  - Koppelt systeemNZ/systeemOW  |         |  - Cross-IMPs / Butler / VPs    |
+---------------------------------+         +---------------------------------+
```

### Kernmodel (`MovementSchedule` & `TournamentSession`)

```typescript
export type BewegingType =
  | 'mitchell'
  | 'howell'
  | 'nbb-multiplex'
  | 'round-robin'
  | 'swiss'
  | 'geimporteerd';

export type ScoringMethode =
  | 'matchpoints'     // Paren (%) conform WBF Law 78A
  | 'cross-imps'      // Paren (IMPs tegen het veld)
  | 'butler-imps'     // Paren (IMPs tegen datumscore)
  | 'viertallen-vp';  // Teams (WBF Victory Points schaal)

export type RondeStatus = 'gepland' | 'actief' | 'afgerond';

export interface TafelOpdracht {
  tafelNummer: number;
  paarNZ: string;          // Paar- of team-ID op Noord-Zuid
  paarOW: string;          // Paar- of team-ID op Oost-West
  spelNummers: number[];   // Te spelen borden in deze ronde
}

export interface ToernooiRonde {
  rondeNummer: number;
  status: RondeStatus;
  tafels: TafelOpdracht[];
}
```

---

## 3. Naspelen vanuit Paar-perspectief ($\text{NZ} \leftrightarrow \text{OW}$)

Bij Howell- en Multiplex-schema's wisselen paren gedurende de zitting regelmatig van windrichting en tafel. Om een toernooi realistisch na te spelen:

1. **Paarselectie bij start van de zitting:** De gebruiker kiest zijn eigen paarnummer (bijv. *Paar 5 in de B-lijn*).
2. **Ronde- en oriëntatiebepaling:** Voor elk te spelen bord zoekt de engine de bijbehorende `TafelOpdracht` voor *Paar 5*:
   - Staat *Paar 5* op `paarNZ`, dan speelt de gebruiker als **Zuid** (met Noord als partner).
   - Staat *Paar 5* op `paarOW`, dan draait de speeltafel automatisch $180^\circ$: de gebruiker speelt als **West** (of **Oost**) onderaan het scherm, terwijl de biedsystemen `systeemIdNZ` en `systeemIdOW` op de juiste lijn gekoppeld blijven.
3. **Perspectief-correcte score-evaluatie:** Behaalde resultaten worden altijd geregistreerd vanuit de werkelijke speelrichting ($\text{NZ}$ of $\text{OW}$) en vergeleken met de frequentiestaat van de zaal voor datzelfde bord.

---

## 4. Statische vs. Dynamische Schema's (Swiss & Round Robin)

Om zowel klassieke clubavonden als grotere meerdaagse toernooien of viertallencompetities te ondersteunen, hanteert de engine een **event-gedreven rondenmodel**:

* **Statische schema's (`mitchell`, `howell`, `nbb-multiplex`, `round-robin`):** Alle `ToernooiRonde`-objecten worden bij aanvang van de zitting gegenereerd met `status: 'gepland'`.
* **Dynamische schema's (`swiss` / Zwitsers):**
  - Alleen ronde 1 wordt vooraf gegenereerd (willekeurig of op plaatsingslijst).
  - Pas wanneer alle tafels van ronde $N$ zijn ingevoerd en de wedstrijdleider ronde $N$ afsluit (`status: 'afgerond'`), berekent een `SwissPairingEngine` de tussenstand in Victory Points (VP's) en genereert ronde $N+1$.
  - **Harde paringsrestricties:** Paren/teams die elkaar in een eerdere ronde al hebben ontmoet worden uitgesloten (*no repeat opponent*), met ondersteuning voor *floaters* bij oneven aantallen in een puntengroep.

---

## 5. Bouwblokken voor MyBridge als Toernooiregelaar (TD-mode)

Om MyBridge in te zetten als volledige wedstrijdleidingstool op een clubavond of toernooi zijn vier aanvullende modules nodig:

1. **Wedstrijdleider-console (TD-mode) & Arbitrage:**
   - Aanpassen van ingevoerde contracten, slagen of kwetsbaarheid.
   - Toekennen van arbitrale scores conform WBF Law 12 (bijv. $60\% / 40\%$, $\text{A+} / \text{A-}$, of handmatige MP/IMP-toekenning) en strafpunten (bijv. $-0{,}5\text{ VP}$ of $-10\%$ voor traag spel).
2. **Meerdere lijnen & Deelnemersbeheer:**
   - Beheer van A-, B- en C-lijnen met eigen startparen, afzonderlijke frequentiestaten per lijn en gecombineerde clubuitslagen.
   - Ondersteuning voor *sit-outs* (stilzittafel bij oneven aantal paren) en invallers.
3. **Tafelinvoer (Bridgemate-modus):**
   - Naast het digitaal uitspelen van kaarten een snelle invoermodus per tafel (*Tafel, Spel, Contract, Leider, Uitkomst, Slagen*) voor fysieke clubzittingen.
4. **Officiële NBB- & Archief-export:**
   - Export van berekende eindstanden, frequentiestaten en spelverdelingen naar `.rrs`, `.pbn` (inclusief `[ScoreTable]`) en `.csv` voor publicatie op NBB-Uitslagen.