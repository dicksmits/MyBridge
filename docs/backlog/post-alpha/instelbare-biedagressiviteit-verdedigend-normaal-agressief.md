* **Doel:** De biedstijl van het systeem en/of de AI-robots instelbaar maken op 3 niveaus: **Verdedigend** (conservatief), **Normaal** (clubstandaard) en **Agressief** (wedstrijdbridge).
* **Bestaande haakjes in codebase:**
  * `src/data/bidding/families.json` & `src/data/bidding/rules/preempts-agressief.json`: er bestaat al een exclusieve conventiefamilie `preempts-normaal` vs. `preempts-agressief`.
  * `src/ui/components/ConventionManagerView.tsx` (Fase 1: *Algemeen & Openingstijl*): logische plek voor een keuzeknop `biedstijl: 'verdedigend' | 'normaal' | 'agressief'` (naast uitkomst- en signaalstijlen).
  * `src/ui/components/PlayerPreferencesModal.tsx`: optionele override voor de stijl van de AI-robots aan tafel.
* **Beoogde uitwerking in `jsonBiddingEngine.ts` / `biddingEngine.ts`:**

| Situatie                       | Verdedigend                                         | Normaal                                         | Agressief                                                         |
|:------------------------------ |:--------------------------------------------------- |:----------------------------------------------- |:----------------------------------------------------------------- |
| **1-openingen**                | Strikt 12+ HCP (geen Regel van 20 met 11 HCP)       | Standaard systeem (12+ HCP / Regel van 20)      | 11 HCP met Regel van 20 / 5-kaart hoog (1e/2e/3e hand)            |
| **Volgbieden (1- & 2-hoogte)** | 1-hoogte: 9+ HCP (goede 5-kaart); 2-hoogte: 11+ HCP | Standaard (1-hoogte: 8+ HCP; 2-hoogte: 10+ HCP) | 1-hoogte: vanaf 7 HCP (goede 5-kaart); 2-hoogte: 9+ HCP (6-kaart) |
| **Informatiedoublet**          | 12+ HCP (of 11 HCP met ideale 4-4-4-1)              | 11+ HCP met steun voor ongeboden kleuren        | 10+ HCP (niet-kwetsbaar) met juiste verdeling                     |
| **Preëmpts**                   | `preempts-normaal` (strikte honneurs)               | `preempts-normaal`                              | `preempts-agressief` (Regel van 2 & 3, 5–9 HCP)                   |
| **Heropenen (4e hand)**        | Geen lichte balancing op 1-hoogte (10+ HCP)         | Standaard balancing (vanaf 8 HCP)               | Actief balancing vanaf 7 HCP op 1-/2-hoogte                       |
