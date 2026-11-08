# 13. Lebensohl Conventie na 1SA (Fase 1)

**Sessie:** 77  
**Datum:** 2026-11-08  
**Wettelijke kaders:** WBF Laws of Duplicate Bridge 2017: Law 40 (Partnership Understandings), Law 40B (Special Partnership Understandings), Law 18 (Passes and Bids).

---

## 1. Doel & Architectuur

In Sessie 77 is het fundament (Fase 1) van de **Lebensohl** conventie geïmplementeerd binnen de modulaire `responseTree`-architectuur (`src/engine/conventions/lebensohlConvention.ts`).

Lebensohl regelt de antwoorden van responder nadat onze 1SA-opening is verstoord door een natuurlijk tussenbod van de tegenstander op 2-niveau (bijv. `1SA - (2♥) - ?`):

1. **Het 2NT Kunstmatige Wachtbod / Relais (`2SA`):**
   - Kunstmatig bod met `alert: true` dat wordt geboden met een zwakke hand (0–7 HCP) en een 5+-kaart in een eigen kleur.
   - Dwingt opener verplicht tot het bieden van **3♣** (`alert: true`, `uitleg: 'Lebensohl: verplicht 3♣ antwoord na 2SA wachtbod'`).

2. **Afzwaaien na Opener's 3♣ Antwoord:**
   - **Pas op 3♣:** Indien responder's zwakke kleur Klaveren is, past responder op 3♣ (afzwaaien in 3♣).
   - **Bod in 3♦, 3♥ of 3♠:** Responder biedt op 3-niveau zijn eigen lange kleur (♦, ♥ of ♠) om af te zwaaien.

3. **Directe Natuurlijke Bodens op 3-niveau (zonder 2NT te passeren):**
   - Direct een kleur bieden op 3-niveau (bijv. `1SA - (2♥) - 3♠`): **Inviterend** tot manche (8–11 HCP) met een 5+-kaart in die kleur.
   - Snel bieden = ontkent een stopper in de vijandelijke kleur.

---

## 2. Systeemintegratie (`src/engine/conventions/index.ts`)

Lebensohl is geregistreerd in `ALLE_MODULAIRE_CONVENTIES` in de categorie `'sa_antwoorden'`:
- `LEBENSOHL_CONVENTIE`

De `evalueerModulaireConventies` functie activeert Lebensohl automatisch in verstorde 1SA-biedsituaties.

---

## 3. Testdekking (`test/convention-lebensohl.test.ts`)

10 gerichte unit tests valideren:
- Activeer-triggers (`isLebensohlSituation`, `isLebensohlResponderSituation`, `isLebensohlOpenerSituation`, `isLebensohlResponderRebidSituation`).
- Responder 2NT wachtbod met zwakke hand (0–7 HCP).
- Opener verplichte 3♣ herbieding na 2NT.
- Responder afzwaaischema (pas op 3♣ met ♣, 3-niveau kleur met ♦/♥/♠).
- Directe inviterende 3-niveau boden (8–11 HCP).
- Autonome activatie via `kiesBieding`.
