# 13. Lebensohl Conventie na 1SA (Fase 1 & Fase 2)

**Sessie:** 77 & 78  
**Datum:** 2026-11-08  
**Wettelijke kaders:** WBF Laws of Duplicate Bridge 2017: Law 40 (Partnership Understandings), Law 40B (Special Partnership Understandings), Law 18 (Passes and Bids).

---

## 1. Doel & Architectuur

In Sessie 77 en 78 is de **Lebensohl** conventie volledig geïmplementeerd binnen de modulaire `responseTree`-architectuur (`src/engine/conventions/lebensohlConvention.ts`).

Lebensohl regelt de antwoorden van responder nadat onze 1SA-opening is verstoord door een natuurlijk tussenbod van de tegenstander op 2-niveau (bijv. `1SA - (2♥) - ?`):

1. **Het 2NT Kunstmatige Wachtbod / Relais (`2SA`):**
   - Kunstmatig bod met `alert: true` dat wordt geboden met:
     - Een **zwakke hand** (0–7 HCP) en een 5+-kaart in een eigen kleur (om af te zwaaien).
     - Een **traag mancheforcing hand** (12+ HCP) met een stopper in de vijandelijke tussenbodkleur ("Slow Shows Stopper").
   - Dwingt opener verplicht tot het bieden van **3♣** (`alert: true`, `uitleg: 'Lebensohl: verplicht 3♣ antwoord na 2SA wachtbod'`).

2. **Afzwaaien na Opener's 3♣ Antwoord:**
   - **Pas op 3♣:** Indien responder's zwakke kleur Klaveren is, past responder op 3♣ (afzwaaien in 3♣).
   - **Bod in 3♦, 3♥ of 3♠:** Responder biedt op 3-niveau zijn eigen lange kleur (♦, ♥ of ♠) om af te zwaaien (0–7 HCP).

3. **Directe Natuurlijke Boden op 3-niveau (zonder 2NT te passeren):**
   - Direct een kleur bieden op 3-niveau (bijv. `1SA - (2♥) - 3♠`): **Inviterend** tot manche (8–11 HCP) met een 5+-kaart in die kleur.
   - Snel bieden = ontkent een stopper in de vijandelijke kleur.

4. **Directe 3SA (Direct 3NT) & Traag Mancheforcing:**
   - **Direct 3SA:** Bieden van 3SA direct na het tussenbod toont manchekracht (10+ HCP) én een solide stopper in de vijandelijke kleur (`uitleg: 'Direct 3SA: manchekracht met stopper in de vijandelijke kleur'`).
   - **3SA via 2NT:** `2NT -> 3♣ -> 3SA` toont manchekracht met een stopper.
   - **3-Niveau Kleur GF via 2NT:** `2NT -> 3♣ -> 3x` toont mancheforcing (12+ HCP) met een 5+-kaart in die kleur én een stopper in de vijandelijke kleur.

---

## 2. Stopperdetectie (`heeftLebensohlStopperInKleur`)

Een stopper in de tussenbodkleur wordt toegekend bij:
- Aas (A)
- Heer + 1 extra kaart (Kx)
- Vrouw + 2 extra kaarten (Qxx)
- Boer + Tien + 1 extra kaart (J10x)

---

## 3. Systeemintegratie (`src/engine/conventions/index.ts`)

Lebensohl is geregistreerd in `ALLE_MODULAIRE_CONVENTIES` in de categorie `'sa_antwoorden'`:
- `LEBENSOHL_CONVENTIE`

De `evalueerModulaireConventies` functie activeert Lebensohl automatisch in verstoorde 1SA-biedsituaties.

---

## 4. Testdekking (`test/convention-lebensohl.test.ts`)

12 gerichte unit tests valideren:
- Activeer-triggers (`isLebensohlSituation`, `isLebensohlResponderSituation`, `isLebensohlOpenerSituation`, `isLebensohlResponderRebidSituation`).
- Responder 2NT wachtbod met zwakke hand (0–7 HCP).
- Opener verplichte 3♣ herbieding na 2NT.
- Responder afzwaaischema (pas op 3♣ met ♣, 3-niveau kleur met ♦/♥/♠).
- Directe inviterende 3-niveau boden (8–11 HCP).
- Directe 3SA met manchekracht (10+ HCP) en stopper.
- Traag mancheforcing 3-niveau kleurbod via 2NT met 12+ HCP, 5+-kaart en stopper.
- Autonome activatie via `kiesBieding`.
