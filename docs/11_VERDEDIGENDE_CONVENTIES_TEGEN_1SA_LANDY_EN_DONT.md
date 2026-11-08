# 11. Verdedigende Conventies tegen 1SA: Landy & DONT

**Sessie:** 75  
**Datum:** 2026-11-08  
**Wettelijke kaders:** WBF Laws of Duplicate Bridge 2017: Law 40 (Partnership Understandings), Law 40B (Special Partnership Understandings), Law 18 (Passes and Bids).

---

## 1. Doel & Architectuur

In Sessie 75 zijn de eerste verdedigende conventies tegen een vijandelijke 1SA-opening geïmplementeerd binnen de modulaire `responseTree`-architectuur:
1. **Landy Conventie (`src/engine/conventions/landyConvention.ts`):**
   - Kunstmatig **2♣ tussenbod** toont een tweekleurenspel in beide hoge kleuren (♠ en ♥, minstens 4-4 verdeling, 8–16 HCP).
   - Antwoordenschema voor responder:
     - 2♥ / 2♠: voorkeur voor harten of schoppen.
     - 2♦: relais vraagbod naar partner's beste/langste hoge kleur.
     - 3♥ / 3♠: inviterende verhoging met fit (10–11 HCP).
     - 4♥ / 4♠: direct manchebod met fit (12+ HCP).
2. **DONT Conventie (`src/engine/conventions/dontConvention.ts`):**
   - *Disturb Opponents Notrump* voor 1- en 2-kleurenspellen (8–15 HCP):
     - **Doublet (X):** 1-kleurenspel in een onbekende kleur (minstens 6-kaart).
     - **2♣:** Klaveren + een hogere kleur (minstens 5-4).
     - **2♦:** Ruiten + een hogere kleur (minstens 5-4).
     - **2♥:** Beide hoge kleuren (minstens 5-4 in Harten en Schoppen).
     - **2♠:** 1-kleurenspel in Schoppen (6+ ♠).
   - Antwoordenschema voor responder:
     - Na 2♣: pas met 3+ ♣; 2♦ relais bij korte klaveren.
     - Na 2♦: pas met 3+ ♦; 2♥ relais/correctie bij korte ruiten.
     - Na 2♥: kies tussen 2♥ en 2♠.
     - Na Doublet: verplicht 2♣ relais om partner's kleur op te vragen.

---

## 2. Systeemintegratie (`src/engine/conventions/index.ts`)

Landy en DONT zijn geregistreerd in `ALLE_MODULAIRE_CONVENTIES` in de categorie `'verdediging'`:
- `LANDY_CONVENTIE`
- `DONT_CONVENTIE`

De `evalueerModulaireConventies` functie activeert deze verdedigingsbomen automatisch zodra de tegenstander 1SA opent en de speler of partner aan bod is.

---

## 3. Testdekking (`test/convention-landy-dont.test.ts`)

11 gerichte unit tests valideren:
- Activeer-triggers (`appliesTo`) na 1SA openingen in 2e en 4e positie.
- Landy 2♣ tussenbod en responder antwoorden (2♥, 2♠, 2♦ relais, manchebieden).
- DONT tweekleuren- (2♣, 2♦, 2♥) en eenkleurenbieden (2♠, Doublet) met responder-antwoorden.
- Autonome activatie via `kiesBieding`.
