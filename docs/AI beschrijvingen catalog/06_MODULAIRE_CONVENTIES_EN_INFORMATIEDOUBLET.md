# Modulaire Biedconventies & Het Informatiedoublet (Response Tree Architectuur)

**Sessie:** 68  
**Datum:** 2026-11-07  
**Wettelijke kaders:** WBF Laws of Duplicate Bridge 2017: Law 18B (Calls Permitted: Doubles), Law 40 (Partnership Understandings).

---

## 1. Doel & Architectuur

In Sessie 68 is een modulaire conventie-architectuur geïntroduceerd in de biedmotor (`src/engine/conventions/`). In plaats van monolithische switch-statements of losse hardcoded regels, worden conventies gedefinieerd als zelfstandige, testbare componenten met een heldere trigger (`appliesTo`) en een beslisboom (`responseTree`).

De eerste volwaardige implementatie volgens dit ontwerppatroon is het **Informatiedoublet** (Takeout Double) en het gestructureerde **Antwoordenschema** voor de partner van de doubler.

---

## 2. Modulaire Conventie Interface (`conventionTypes.ts`)

Een modulaire conventie implementeert de interface `ModulaireConventie`:

```typescript
export interface ModulaireConventie {
  id: string;
  naam: string;
  beschrijving: string;
  categorie: 'opening' | 'antwoord' | 'interventie' | 'verdediging' | 'slem';
  appliesTo: (context: BiedContext) => boolean;
  evaluate: (hand: Hand, context: BiedContext) => Bieding | null;
  responseTree?: readonly ConventieBeslisKnoop[];
  naarConventieFamilie?: () => ConventieFamilie;
}
```

### Response Tree Knopen (`ConventieBeslisKnoop`)
Elke tak in de reactieboom heeft expliciete condities en prioriteiten:
- `conditie: (hand: Hand, context: BiedContext) => boolean`
- `bod: Partial<Bieding> | ((hand: Hand, context: BiedContext) => Bieding)`
- `prioriteit: number`

---

## 3. Het Informatiedoublet (`informationalDouble.ts`)

### 3.1 Trigger / Activatievoorwaarden (`isInformationalDoubleSituation`)
Een situatie kwalificeert als antwoord op een informatiedoublet wanneer:
1. De tegenstander links (of opener) opende op 1-hoogte in een kleur (1♣, 1♦, 1♥, 1♠).
2. Partner heeft gedoubleerd (`BodType.Double` / X).
3. De rechter tegenstander (RHO) heeft gepast (`BodType.Pas`).

### 3.2 Stopperdetectie (`heeftStopperInKleur`)
Voor sans-atout antwoorden wordt gecontroleerd of de hand dekking bezit in de geopende kleur van de tegenstander:
- **Aas:** zekere stopper (A, Ax, Axx, ...).
- **Heer:** beschermde stopper bij minstens 2 kaarten (Kx, Kxx, ...).
- **Vrouw:** beschermde stopper bij minstens 3 kaarten (Qxx, ...) of met de Tien (Q10x).

### 3.3 Response Tree (3-laags antwoordenschema)

| Handkracht | Karakteristiek | Biedactie |
| :--- | :--- | :--- |
| **Zwak (0–8 HCP)** | Verplicht bod (passen is ten strengste verboden) | Langste ongeboden kleur op het laagst beschikbare legale niveau (1-niveau indien mogelijk, anders 2-niveau). Bij gelijke lengte prevaleert een 4-kaart major (♠/♥), gevolgd door de hoogste rang. |
| **Constructief / Inviterend (9–11 HCP)** | Sprongbod (jump) of Sans Atout | Met een 4+ kaart in een ongeboden kleur: sprongbod (bijv. 2♠ na 1♥ - X - P, of 3♦ na 1♠ - X - P). Met stopper in vijandelijke kleur en evenwichtige hand: 1SA (of 2SA met 10–11 HCP). |
| **Sterk (12+ HCP)** | Direct manchebod | Direct 4♠ of 4♥ met 4+ kaart in een major. Direct 3SA met evenwichtige verdeling en stopper in de kleur van de tegenstander. |

---

## 4. Integratie in de Biedmotor (`biddingEngine.ts`)

1. **Systeemdefinitie:** `FAMILIE_INFORMATIEDOUBLET` is standaard geregistreerd en ingeschakeld in alle actieve standaardsystemen (`STANDAARD_BIEDERMEIJER_ROOD`, `STANDAARD_SAYC`, `STANDAARD_ACOL`).
2. **Beslispipeline in `kiesBieding`:**
   - Evalueert eerst de geregistreerde conventies.
   - Roept bij een actieve informatiedoublet-situatie `bepaalInformatiedoubletAntwoord(hand, context)` aan.
   - Indien geen conventie van toepassing is, volgt een zuivere fallback op het natuurlijke biedsysteem.

---

## 5. Verificatie & Testdekking

De implementatie is gedekt door een testsuite (`test/convention-informational-double.test.ts`):
- **Trigger-detectie:** 1♥ - X - Pas activeert de conventie; 1SA en ongedoubleerde spellen niet.
- **Zwakke hand:** 4 HCP biedt 1♠ na 1♥; 5 HCP biedt 2♦ na 1♠.
- **Constructieve hand:** 10 HCP met 4-kaart hoog springt naar 2♠; 10 HCP evenwichtig met stopper biedt SA.
- **Sterke hand:** 13 HCP met 4-kaart hoog biedt 4♠; 13 HCP evenwichtig met dubbele stopper biedt direct 3SA.
- **Autonome motorselectie:** `kiesBieding` selecteert het correcte conventiebod zonder menselijke sturing.
