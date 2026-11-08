# 10. Kaartentafel Analysehub: Dynamische Kaartmarkering & DDS-Link

**Sessie:** 74  
**Datum:** 2026-11-08  
**Wettelijke kaders:**  
- WBF Laws of Duplicate Bridge 2017:
  - Law 44: Sequence and Procedure of Play (volgorde en procedure van spelen)
  - Law 44C: Lead to a Trick (openingsuitkomst en voorspelen)
  - Law 44D: Subsequent Play to a Trick (kleur bekennen)
  - Law 45: Card Played (speelbare kaarten)

---

## 1. Doel & Architectuur

In Sessie 74 is de Kaartentafel uitgebreid met interactieve, dynamische kaartmarkering gekoppeld aan de Double Dummy Solver (DDS):
1. **DDS Kaart-evaluatie Logica (`src/engine/ddsCardEvaluation.ts`):**
   - Evalueert voor een willekeurige spelstand alle speelbare kaarten in de hand van de speler aan zet.
   - Handhaaft strikt de regels omtrent kleur bekennen (WBF Law 44D): als een slag reeds geopend is en de speler bezit de voorgespeelde kleur, zijn uitsluitend die kaarten gemarkeerd als legaal (`isLegaal = true`).
   - Berekent de DDS-slagenverwachting (min-max slagen) onder optimaal tegenspel.
   - Detecteert optimale zetten vs. uitschot (kaarten die slagen verspillen, bijv. door honneurs te verspillen onder tegenstanders slagen of partner onnodig te overtroeven).
2. **UI Integratie op de Kaartentafel (`src/ui/HandView.tsx` & `src/ui/BoardTable.tsx`):**
   - Elke speelbare kaart toont een subtiele micro-badge met de slagenverwachting (`=9` in groen voor optimaal, `-1` in amber voor uitschot).
   - Bij hover of selectie verschijnt een informatieve tooltip (`Min-Max: 8-9 slagen (optimaal)`).
   - Een centrale inspectiebalk (`data-testid="dds-kaart-inspectie"`) toont de kaart, speler, min-max slagenverwachting en het eindoordeel.

---

## 2. Datastructuren (`src/engine/ddsCardEvaluation.ts`)

```typescript
export interface DdsKaartEvaluatie {
  kaart: Kaart;
  isLegaal: boolean;
  minSlagen: number;
  maxSlagen: number;
  slagen: number;
  isOptimaal: boolean;
  slagenVerschil: number; // 0 bij optimaal, negatief bij verlies (bijv. -1)
  isUitschot: boolean;
  slagenverwachting: string; // bijv. "Min-Max: 8-9 slagen" of "9 slagen"
  badgeTekst: string; // compacte badge, bijv. "=9" of "-1"
  tooltip: string; // bijv. "Min-Max: 8-9 slagen (optimaal)"
}

export interface HandDdsEvaluatie {
  speler: Speler;
  spelerWindrichting: 'Noord' | 'Oost' | 'Zuid' | 'West';
  troef: Denominatie;
  basisSlagen: number;
  optimaleSlagen: number;
  legaleKaarten: Kaart[];
  evaluaties: DdsKaartEvaluatie[];
}
```

---

## 3. Bridge-Terminologie & Jargon

- **Speelbare kaart (WBF Law 45):** Een kaart die op grond van WBF Law 44 (kleur bekennen) legaal mag worden bijgespeeld.
- **Slagenverwachting:** Het aantal slagen dat onder min-max dubbel-dummy analyse behaald kan worden door de eigen partij (NZ of OW).
- **Uitschot:** Een kaartkeuze die één of meer slagen kost ten opzichte van de optimale dubbel-dummy lijn.
- **Dynamische markering:** Visuele live-feedback in de handweergave met directe koppeling naar de DDS-solver.
