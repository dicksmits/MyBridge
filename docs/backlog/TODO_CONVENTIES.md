# Backlog: Biedsysteem & Conventies (`TODO_CONVENTIES.md`)

Prio 1 = hoog, prio 5 = laag. Open conventies staan gesorteerd op prioriteit en daarbinnen op datum. Elke nieuw toegevoegde conventie wordt opgeleverd met bied-engine logica, systeemkaart-toggle, volledige meertaligheid (`NL` / `EN` / `FR` — Grondregel B16) en unit-tests.

## Open

| Datum      | Conventie | Categorie | Specificatie & Bridge-regels | Prio |
| ---------- | --------- | --------- | ---------------------------- | :--: |
| *(geen openstaande conventies)* | — | — | — | — |

## Klaar ✅

| Datum      | Conventie | Categorie | Specificatie & Bridge-regels |
| ---------- | --------- | --------- | ---------------------------- |
| 2026-12-17 | **Sterke 2♦ (8/9 slagen, relay 2♥)** | Opening | **Doel:** Kunstmatige sterke `2♦`-opening (`sterke-2d-relais`, standaard **uit**, gealerteerd, 1 ronde forcing) voor handen met **8–9 speelslagen** ongeacht een laag aantal HCP (bijv. 13 HCP met ♠ AHVT974 en ♣ A).<br/>**Biedverloop:** Antwoorder biedt verplicht kunstmatig **`2♥`-relais** (alert); openaar toont daarna zijn lange kleur (`2♠` voor ♠, `3♣` voor ♣, `3♦` voor ♦, `3♥` voor ♥).<br/>**Vervolg antwoorder:** Na `2♠`/`3♥` door naar `4♠`/`4♥` met steun/waarden of `Pas` met niets; na `3♣`/`3♦` naar `3SA` met stoppers in de overige kleuren, voorkeur (`3♥`/`3♠`) of `5♣`/`5♦` zonder stoppers, anders `Pas`. Volledig meertalig (NL/EN/FR) incl. Systeemkaart-toggle, conflictcheck, PDF-export en Biedinspector (Sessie 395). |
| 2026-12-04 | NBB Standaard hoog | Opening | De biedssystemen NBB Standaard Hoog en NBB standaard hoog voor clubspelers zijn monolitisch en opgeslagen in./bidding systems.<br/>Deze moeten worden omgezet naar modulair |
| 2026-12-04 | **Drury** | Na pas | Na `1♥`/`1♠` in 3e of 4e hand door gepaste partner (nog checken in bibliotheek). |
| 2026-12-04 | **Landy / Cappelletti / Multi-Landy** | Verdediging 1SA | Multilandy is aanwezig als conventie<br/><br/>Landy niet: nog te doen<br/>Cappelletti niet: nog te doen |
| 2026-12-04 | Bridge TV systeem | Slem | Bridge TV specificeert nu Gerber, dat is fout en moet uit het voorbeeld |
| 2026-11-26 | **Truscott (Jordan 2SA)** | Competitief | **Biedverloop:** `1♥`/`1♠` — `(Doublet)` — **`2SA`** (`TRUSCOTT_2NT_OVER_1H`/`1S`, gealerteerd): inviterend of sterker (10+ HCP) met 4+ troefsteun.<br/>**Overig:** `Redoublet` (`TRUSCOTT_REDOUBLE_OVER_1H`/`1S`) = 10+ HCP zonder 4-kaart steun; `2♥`/`2♠` = constructief (6–9 HCP); `3♥`/`3♠` = preëmptief (< 6 HCP, 4+ steun).<br/>**Vervolg opener:** `3♥`/`3♠` = minimum sign-off (8–14 HCP); `3♣`/`3♦`/`3♥` = trialbid (15–17 HCP, 4+ nevenkleur); `4♥`/`4♠` = manche (15+ HCP). Volledig meertalig (NL/EN/FR) incl. Systeemkaart-toggle in Hoofdstuk 4 en PDF-export (Sessie 236). |
| 2026-11-26 | **4e kleur forcing** | Vervolgbieden | Mancheforcing na drie geboden kleuren (nog checken in bibliotheek).<br/>Is al aanwezig  in de bibliotheek |
| 2026-11-26 | **Niemeijer / Puppet Stayman** | Na 2SA | Troefonderzoek na `2SA`-opening (nog checken in bibliotheek).<br/>Was al lang gedaan |
| 2026-11-22 | **Gambling 3SA (3NT)** | Opening | **Doel:** Dichte 7- of 8-kaart lage kleur (`♣`/`♦`) zonder controle (Aas/Heer) in nevenkleuren (`GAMBLING_3NT_OPEN_C`/`D` in 1e/2e hand, `GAMBLING_3NT_OPEN_34_C`/`D` in 3e/4e hand zonder neven-Aas).<br/>**Antwoorden & Vervolg:** `Pas` (`GAMBLING_3NT_PASS`) = spelen met stops; `4♣` (`GAMBLING_3NT_4C_POC`) = pass-or-correct (`Pas` met `♣`, `4♦` met `♦`); `4♦` (`GAMBLING_3NT_4D_ASK`) = kortheid-/controlevraag (`4♥`/`4♠` singleton/renonce, `5♣`/`5♦` sign-off); `4♥`/`4♠` = natuurlijk; `4SA` = kwantitatief. Volledig meertalig (NL/EN/FR) incl. Systeemkaart-PDF en Biedinspector (Sessie 219). |
