# 14. Zwakke Twee Stoorgedrag & Leaping Lebensohl

**Sessie:** 79  
**Datum:** 2026-11-08  
**Wettelijke kaders:** WBF Laws of Duplicate Bridge 2017: Law 40 (Partnership Understandings), Law 40B (Special Partnership Understandings), Law 18 (Passes and Bids).

---

## 1. Doel & Architectuur

In Sessie 79 is het stoorgedrag en de **Leaping Lebensohl** conventie rondom vijandelijke zwakke twee-openingen (2♦, 2♥, 2♠) geïmplementeerd binnen de modulaire `responseTree`-architectuur (`src/engine/conventions/weakTwoInterference.ts`).

---

## 2. Biedbomen & Leaping Lebensohl Logica

1. **Leaping Lebensohl (Sprongbieden op 4-niveau met 14+ HCP):**
   - **Tegen vijandelijke 2♥ opening:**
     - **4♣:** Toont een 5-5+ tweekleurenspel met 5+ Klaveren en 5+ Schoppen (14+ HCP).
     - **4♦:** Toont een 5-5+ tweekleurenspel met 5+ Ruiten en 5+ Schoppen (14+ HCP).
   - **Tegen vijandelijke 2♠ opening:**
     - **4♣:** Toont een 5-5+ tweekleurenspel met 5+ Klaveren en 5+ Harten (14+ HCP).
     - **4♦:** Toont een 5-5+ tweekleurenspel met 5+ Ruiten en 5+ Harten (14+ HCP).
   - **Tegen vijandelijke 2♦ opening:**
     - **4♣:** Toont een 5-5+ tweekleurenspel met 5+ Klaveren en 5+ Hoge kleur (14+ HCP).

2. **Lebensohl 2SA overzwakbod:**
   - **2SA over zwakke 2-opening:** Toont een gebalanceerde hand met 13–18 HCP en een stopper in de vijandelijke zwakke twee-kleur (`heeftWeakTwoStopperInKleur`).

---

## 3. Systeemintegratie (`src/engine/conventions/index.ts`)

`WEAK_TWO_INTERFERENCE_CONVENTIE` is geregistreerd in `ALLE_MODULAIRE_CONVENTIES` in de categorie `'verdediging'`.

---

## 4. Testdekking (`test/convention-weak-two-interference.test.ts`)

6 gerichte unit tests valideren:
- Activeer-triggers (`isWeakTwoInterferenceSituation`).
- 4♣ / 4♦ Leaping Lebensohl tweekleuren-sprongbieden over vijandelijke 2♥ opening.
- 2SA Lebensohl vraag- en overzwakbod met stopper over zwakke 2-opening.
- Autonome activatie via `kiesBieding`.
