# 12. Multi Landy Conventie tegen 1SA

**Sessie:** 76  
**Datum:** 2026-11-08  
**Wettelijke kaders:** WBF Laws of Duplicate Bridge 2017: Law 40 (Partnership Understandings), Law 40B (Special Partnership Understandings), Law 18 (Passes and Bids).

---

## 1. Doel & Architectuur

In Sessie 76 is de **Multi Landy** verdedigingsconventie tegen een vijandelijke 1SA-opening geïmplementeerd binnen de modulaire `responseTree`-architectuur (`src/engine/conventions/multiLandyConvention.ts`).

Multi Landy combineert Landy, Multi 2♦, Muiderberg en Unusual 2SA tot een compleet verdedigingsarsenaal op 2-niveau na een 1SA-opening van de tegenstander:

1. **2♣ (Landy):**
   - Minstens a 4-4 verdeling in beide hoge kleuren (♠ en ♥).
   - Kracht: 8–16 HCP.
   - Antwoorden responder: 2♥ / 2♠ voorkeur (0-9 HCP), 2♦ relais (2-2 in hoge kleuren), 3♥/3♠ invitatie (10-11 HCP), 4♥/4♠ manche (12+ HCP).

2. **2♦ (Multi 2♦):**
   - Zwakke hand met een 6-kaart in Harten of Schoppen.
   - Kracht: 6–10 HCP.
   - Antwoorden responder: 2♥ pas-of-corrigeer naar 2♠ (0-11 HCP), 2♠ inviterend in ♠, 2SA mancheforcing ask (12+ HCP).

3. **2♥ / 2♠ (Muiderberg):**
   - 5-kaart in de geboden hoge kleur (♥ of ♠) en een 4+-kaart in een lage kleur (♣ of ♦).
   - Kracht: 6–10 HCP.
   - Antwoorden responder: Pas (0-13 HCP), verhoging met fit, 2SA vraagbod naar de 4-kaart lage kleur.

4. **2SA (Unusual 2SA):**
   - Minstens 5-5 verdeling in de lage kleuren (♣ en ♦).
   - Kracht: 6–15 HCP.
   - Antwoorden responder: 3♣ of 3♦ voorkeur.

---

## 2. Systeemintegratie (`src/engine/conventions/index.ts`)

Multi Landy is geregistreerd in `ALLE_MODULAIRE_CONVENTIES` in de categorie `'verdediging'`:
- `MULTI_LANDY_CONVENTIE`

De `evalueerModulaireConventies` functie activeert Multi Landy automatisch in overcall- en responder-situaties na een vijandelijke 1SA-opening.

---

## 3. Testdekking (`test/convention-multi-landy.test.ts`)

10 gerichte unit tests valideren:
- Activeer-triggers (`appliesTo`, `isMultiLandyOvercallSituation`, `isMultiLandyResponseSituation`) na 1SA openingen.
- Multi Landy tussenbiedingen op 2-niveau (2♣ Landy, 2♦ Multi, 2♥/2♠ Muiderberg, 2SA Unusual).
- Antwoordenschema's voor responder (2♥ pas-of-corrigeer, 2SA vraagbod, 3♣/3♦ voorkeur).
- Autonome activatie via `kiesBieding`.
