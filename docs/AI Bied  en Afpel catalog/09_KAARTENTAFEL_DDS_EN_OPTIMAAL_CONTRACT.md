# 09. Kaartentafel Analysehub: DDS-Tabel & Optimaal Contract

**Sessie:** 73  
**Datum:** 2026-11-08  
**Wettelijke kaders:** WBF Laws of Duplicate Bridge 2017: Law 44 (Sequence and Procedure of Play), Law 77 (Duplicate Bridge Scoring Table), Law 78 (Methods of Scoring and Vulnerability).

---

## 1. Doel & Architectuur

In Sessie 73 is de Kaartentafel uitgebouwd tot de centrale Double Dummy analysehub van MyBridge:
1. **Speeltafel opschoning:** De actieve speeltafel (`GameTable.tsx` / `PlayTable.tsx`) is ontdaan van de ruwe DDS-tabel. Tijdens het afspelen is de speelomgeving rustig en gefocust op de actieve concentratie.
2. **Optimaal Contract Berekening (`src/engine/ddsOptimalContract.ts`):** Een pure engine-module vertaalt de 5x4 Double Dummy Solver (DDS) matrix naar begrijpelijke en hoogst haalbare contracten conform de officiële WBF Law 77 en Law 78 duplicate scoringregels.
3. **Kaartentafel Integratie (`src/ui/BoardTable.tsx`):** Zowel voor gearchiveerde gespeelde spellen als voor de vrije kaartentafel (bord 1 t/m 32) toont de Kaartentafel prominent de complete 5x4 DDS matrix en overzichtelijke samenvattingskaarten voor het algemene optimum (Deal Par), Noord-Zuid optimum en Oost-West optimum.

---

## 2. Optimaal Contract Engine (`src/engine/ddsOptimalContract.ts`)

### 2.1 Minimax Equilibrium & Scoreberekening
Voor elk van de 5 speelsoorten (♠, ♥, ♦, ♣, SA) en 4 windrichtingen (N, O, Z, W) berekent de engine:
- **Maakbaar niveau:** Het hoogste contract dat de leider kan maken onder optimaal tegenspel ($\text{niveau} = \text{slagen} - 6$).
- **Officiële score:** Berekend via `calculateScore` conform Law 77/78, rekening houdend met kwetsbaarheid (deelmache, manchebonus +300/+500, klein slem +500/+750, groot slem +1000/+1500).
- **Partij-optimum:** Voor zowel Noord-Zuid als Oost-West wordt de hoogst scorende denominatie en leider geselecteerd.
- **Deal Par (Algemeen Optimum):** De partij met de hoogste positieve score claimt het algehele par-resultaat van de deal.

### 2.2 Datastructuren

```typescript
export interface MaakbaarContract {
  partij: 'Noord-Zuid' | 'Oost-West';
  denominatie: Denominatie; // 'schoppen' | 'harten' | 'ruiten' | 'klaveren' | 'sans_atout'
  symbool: string; // '♠' | '♥' | '♦' | '♣' | 'SA'
  naam: string;
  leider: 'Noord' | 'Oost' | 'Zuid' | 'West';
  leiderEn: Speler;
  slagen: number; // 0..13
  niveau: number; // 1..7 (of 0 bij < 7 slagen)
  isMaakbaar: boolean;
  contractTekst: string; // bijv. "4♥ door Noord"
  score: number; // bijv. 620
}

export interface PartijOptimaalContract {
  partij: 'Noord-Zuid' | 'Oost-West';
  besteContract: MaakbaarContract | null;
  samenvatting: string; // "4♥ door Noord (10 slagen, +620)"
  contractenPerKleur: Record<Denominatie, MaakbaarContract>;
}

export interface DealOptimaalResultaat {
  noordZuid: PartijOptimaalContract;
  oostWest: PartijOptimaalContract;
  algemeenOptimum: AlgemeenOptimum;
}
```

---

## 3. UI Weergave op de Kaartentafel (`BoardTable.tsx`)

Onder de klassieke 4-handen arena bevindt zich de interactieve analyse-sectie:
1. **Header:** Aanduiding *"Double Dummy Solver (DDS) & Optimaal Contract"* met WBF Law 44 en Law 77/78 badge.
2. **Optimum Samenvattingskaarten:**
   - **Algemeen Optimum (Deal Par):** Het dominante contract over de hele tafel met behaalde slagen en score.
   - **Noord-Zuid Optimum:** Het beste contract voor N/Z (bijv. 4♥ door Noord, 10 slagen, +620).
   - **Oost-West Optimum:** Het beste contract voor O/W (bijv. 3♦ door Oost, 9 slagen, +110).
3. **5x4 DDS Matrix:**
   - Rijen voor Noord, Zuid, Oost en West.
   - Kolommen voor ♠, ♥, ♦, ♣ en SA met visuele highlighting voor contracten met $\ge 7$ slagen.
   - Footerrijen met de beste maakbare contracten per speelsoort voor N/Z en O/W.
