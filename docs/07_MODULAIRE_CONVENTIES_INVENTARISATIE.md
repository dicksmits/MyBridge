# Modulaire Biedconventies: Volledige Migratie & Inventarisatie

**Sessie:** 69  
**Datum:** 2026-11-07  
**Wettelijke kaders:** WBF Laws of Duplicate Bridge 2017: Law 18B (Calls Permitted), Law 40 (Partnership Understandings).

---

## 1. Overzicht Sessie 69

In Sessie 69 zijn alle actieve biedconventies binnen MyBridge volledig gemigreerd naar de **Modulaire Response Tree Architectuur** (`ModulaireConventie` en `ConventieBeslisKnoop`).

Alle conventies zijn nu voorzien van een gestructureerde `appliesTo` trigger, een autonome `evaluate` functie, een hiërarchische `responseTree` en een adapter naar de 3-laags `ConventieFamilie` interface voor backwards compatibility.

---

## 2. Inventarisatie van Actieve Modulaire Conventies

Het systeem kent nu drie volwaardig geregistreerde modulaire conventies in `src/engine/conventions/index.ts` (`ALLE_MODULAIRE_CONVENTIES`):

| # | Conventie Naam | Categorie | Modulair Bestand | Triggers (`appliesTo`) | Response Tree Takken | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **Stayman 2♣** | `sa_antwoorden` | `staymanConvention.ts` | Partner opende 1SA (eerste antwoord) OF opener reageert op Stayman 2♣ | • Vraagbod 2♣ ($\ge 8$ HCP, 4-kaart hoog, geen 5-kaart hoog)<br>• Opener 2♥ (4♥, mgl ook 4♠)<br>• Opener 2♠ (4♠, geen 4♥)<br>• Opener 2♦ (geen 4-krt hoog) | **Actief** |
| **2** | **Jacoby Transfers** | `sa_antwoorden` | `jacobyConvention.ts` | Partner opende 1SA (eerste antwoord) OF opener accepteert 2♦/2♥ transfer | • Transfer 2♦ naar ♥ ($5+$ harten)<br>• Transfer 2♥ naar ♠ ($5+$ schoppen)<br>• Opener acceptatie 2♥ na 2♦<br>• Opener acceptatie 2♠ na 2♥ | **Actief** |
| **3** | **Informatiedoublet** | `verdediging` | `informationalDouble.ts` | Tegenstander opende 1-kleur, partner doubleerde (X), RHO paste | • Zwak (0–8 HCP): langste ongeboden kleur laagste niveau<br>• Constructief (9–11 HCP): sprongbod of 1SA/2SA met stopper<br>• Sterk (12+ HCP): direct manchebod (4♥/4♠ of 3SA met stopper) | **Actief** |

---

## 3. Integratie in de Biedmotor (`biddingEngine.ts`)

1. **Centrale Evaluator (`evalueerModulaireConventies`):**
   In `kiesBieding` worden ingeschakelde modulaire conventies als eerste geëvalueerd. Als een conventie triggert (`appliesTo`), evalueert haar `responseTree` het juiste bod.
2. **Harmonie met Biedsystemen:**
   Alle standaardsystemen (`STANDAARD_BIEDERMEIJER_ROOD`, `STANDAARD_SAYC`, `STANDAARD_ACOL`) registreren automatisch de `1sa_antwoorden` en `informatiedoublet` families.
3. **Schone Fallback:**
   Wanneer geen enkele modulaire conventie triggert, valt het systeem schoon en naadloos terug op de natuurlijke biedlogica en tactische openingen/volgboden.

---

## 4. Verificatie & Testsuite

De migratie is geverifieerd via 3 specifieke unit testsuites en de totale projectbrede testsuite:
- `test/convention-stayman.test.ts`: 10/10 tests groen.
- `test/convention-jacoby.test.ts`: 10/10 tests groen.
- `test/convention-informational-double.test.ts`: 9/9 tests groen.
- Totale testdekking: **56 test suites, 678 unit tests 100% groen**.
