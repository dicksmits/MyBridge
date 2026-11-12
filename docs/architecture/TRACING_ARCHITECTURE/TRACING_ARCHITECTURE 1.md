# Ontwerp: Inspection & Traceability Suite — Biedarchitectuur (Fase 1 & Uitbreiding ZAR)

## 1\. Doel

Dit document beschrijft de architectuur voor het traceren van biedbeslissingen binnen de MyBridge biedmotor. Het doel is om de "black box" van de robot te ontrafelen door elke biedbeslissing te koppelen aan geëvalueerde handkenmerken, actieve NBB-lesbrieven, eerdere verdedigende conventies (zoals Lebensohl en zwakke twee storingen) én ZAR-punten.

## 2\. Scope & Gelaagdheid

* **Developer Mode:** Volledige technische logs, overwogen regels, afgewezen alternatieven en hand-evaluaties.  
* **Trainer/Expert Mode (Optioneel):** Beknopte, menselijke uitleg achter een infoknop voor de fanatieke eindgebruiker.

## 3\. Datamodel: BiddingTrace & TraceContext

De traceerstructuur vangt per bieding de volgende lagen:

### A. Hand Evaluatie (Feature Extraction)

* `hcp`: Totaal aantal High Card Points.  
* `zarPoints`: Totaal aantal ZAR-punten (voor evaluatie van speelkracht en handwaarden bij openingen en biedingen).  
* `distribution`: Verdeling per kleur (bijv. \[4, 4, 3, 2\]).  
* `longestSuitLength`: Lengte van de langste kleur.  
* `playTricks`: Speelslagenkracht (voor de regel van twee en drie).  
* `hasStopperInOpponentSuit`: Aanwezigheid van een stop in de geopende kleur van de tegenpartij.

### B. Overwogen Regels & Conventies (Rule Matching)

De biedmotor toetst de hand aan een hiërarchie van regels, verdeeld over drie hoofdcategorieën:

1. **Basis & Lesbrieven (NBB Groen 1–4) & Waardering:**  
   - `NBB_GROEN_1_OPENING` (15-17 NT of 13+ HCP / ZAR-ondersteuning)  
   - `NBB_GROEN_3_VOLGBOD` (Regel van 2 en 3\)  
   - `NBB_GROEN_4_INFODOUBLET` (13+ HCP, kort in geopende kleur, tolerantie)  
   - `NBB_GROEN_4_VOLG_NT` (15-17 HCP \+ stop)  
2. **Verdedigende Conventies (Sessies 75–79):**  
   - `CONV_LEBENSOHL` (Behandeling na een vijandelijk volgbod op 1NT/2NT structuren)  
   - `CONV_WEAK_TWO_INTERFERENCE` (Handelen tegen zwakke twee openingen)  
3. **Residuele / Standard Bidding Rules:**  
   - `STANDARD_PASS`, `STANDARD_SUPPORT`, etc.

### C. TypeScript Interface Definitie

```ts
export interface BiddingTrace {
  seat: 'North' | 'East' | 'South' | 'West';
  auctionHistory: string[];
  handEvaluation: {
    hcp: number;
    zarPoints: number;
    distribution: number[];
    longestSuitLength: number;
    playTricks: number;
    hasStopperInOpponentSuit: boolean;
  };
  consideredRules: {
    ruleId: string;         // Bijv. 'NBB_GROEN_4_INFODOUBLET' of 'CONV_LEBENSOHL'
    ruleName: string;       // Menselijke omschrijving
    category: 'NBB_LESSON' | 'DEFENSIVE_CONVENTION' | 'STANDARD';
    matched: boolean;
    rejectionReason?: string;
  }[];
  selectedBid: {
    bid: string;
    triggeringRuleId: string;
    humanExplanation: string; // Voor de optionele eindgebruiker-modus
  };
  rejectedAlternativeBids: {
    bid: string;
    reason: string;
  }[];
}
```

