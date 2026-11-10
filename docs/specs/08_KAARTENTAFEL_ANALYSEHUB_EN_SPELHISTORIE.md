# Module Documentatie: Kaartentafel als Analyse- en Evaluatiehub & Spelhistorie

**Sessienummer:** 72 conform `DECISIONS.md`  
**Datum:** 2026-11-08  
**Wettelijke & Technische Referenties:**
- **WBF Laws of Duplicate Bridge 2017:**
  - *Law 2:* Gever en Kwetsbaarheid (Board and Vulnerability)
  - *Law 17–22:* De Biedfase en de Veiling (Auction and Bidding Procedures)
  - *Law 44 & 45:* Slagenspel en Uitkomsten (Play and Dummy Procedures)
  - *Law 77 & 78:* Scoretelling en Methoden van Scoren (Duplicate Bridge Scoring)

---

## 1. Doel & Architectuur van de Hub

In MyBridge is een strikte scheiding aangebracht tussen twee centrale omgevingen:
1. **De Speeltafel (`GameTable.tsx`):**
   De actieve spel- en executieomgeving. Hier spelen de mens en robots de veiling en de 13 slagen. Zodra een spel wordt afgerond (via 13 voltooide slagen of via een 4x Pas rondgepast spel conform WBF Law 22), berekent de engine de officiële score en biedt een directe routering naar de Kaartentafel.
2. **De Kaartentafel (`BoardTable.tsx`):**
   De evaluatie-, analyse- en trainingshub. Naast de 'vrije' kaartentafel (waarin willekeurige boards 1 t/m 32 kunnen worden gedeeld en geëvalueerd) biedt deze hub nu directe toegang tot alle in de sessie gespeelde spellen.

---

## 2. Centrale State Management: `gameHistoryStore.ts`

De spelhistorie wordt centraal bijgehouden in `src/store/gameHistoryStore.ts` met behulp van React 18/19's `useSyncExternalStore` (inclusief `getServerSnapshot` voor veilige SSR- en test-rendering).

### Datastructuren (`src/types/gameHistory.ts`):
```typescript
export interface CompletedTrickCard {
  speler: 'Noord' | 'Oost' | 'Zuid' | 'West';
  kaart: Card;
}

export interface CompletedTrick {
  slagNummer: number;
  leadKleur: Kleur;
  troefKleur: Kleur | null;
  winnaar: 'Noord' | 'Oost' | 'Zuid' | 'West';
  kaarten: CompletedTrickCard[];
}

export interface CompletedGame {
  id: string;
  timestamp: number;
  boardNumber?: number;
  contract: FinalContract | null;
  contractString: string;
  leider: 'Noord' | 'Oost' | 'Zuid' | 'West' | null;
  tricksMade: number;
  score: number;
  vulnerability: Vulnerability;
  isRondgepast: boolean;
  deal: {
    north: Card[];
    east: Card[];
    south: Card[];
    west: Card[];
  };
  biedverloop: Bid[];
  slagen: CompletedTrick[];
  gever: 'Noord' | 'Oost' | 'Zuid' | 'West';
}
```

---

## 3. Evaluatiefuncties op de Kaartentafel

Wanneer een gearchiveerd spel wordt geactiveerd:
1. **Spelhistorie Selector:**
   Een dropdown (`data-testid="spelhistorie-selector"`) toont de opgeslagen spellen met contract, score en volgnummer, plus de optie om terug te keren naar de vrije kaartentafel.
2. **Analyse Banner:**
   Toont het eindcontract, de leider, kwetsbaarheid, gever, behaalde slagen en de officiële WBF Law 77/78 score.
3. **Vier-handen Weergave (Arena):**
   De oorspronkelijke gedeelde kaarten van alle vier de spelers worden getoond, met duidelijke kwetsbaarheid- en geveraanduiding op het centrale bord.
4. **Slagenverloop Analyzer (`data-testid="slagenverloop-sectie"`):**
   - **Slag-voor-slag Stepper:** Knoppen per slag (Slag 1 t/m 13).
   - **Actieve Slag Detail:** Toont de openingsuitkomst (lead), de vier bijgelegde kaarten gemarkeerd met spelersnaam, en licht de slagwinnaar visueel uit.
   - **Overzichtstabel:** Lijst van alle slagen met slagnummer, uitkomstkleur, gespeelde kaarten en de winnende hand.
5. **Veilingoverzicht:**
   Volledig interactief of vergrendeld biedoverzicht conform WBF Law 17-22 van de gespeelde biedrondes.
