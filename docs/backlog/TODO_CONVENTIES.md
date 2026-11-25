# Backlog: Biedsysteem & Conventies (`TODO_CONVENTIES.md`)

Prio 1 = hoog, prio 5 = laag. Open conventies staan gesorteerd op prioriteit en daarbinnen op datum. Elke nieuw toegevoegde conventie wordt opgeleverd met bied-engine logica, systeemkaart-toggle, volledige meertaligheid (`NL` / `EN` / `FR` — Grondregel B16) en unit-tests.

## Open

| Datum      | Conventie | Categorie | Specificatie & Bridge-regels | Prio |
| ---------- | --------- | --------- | ---------------------------- | :--: |
| 2026-11-22 | **Truscott (Jordan 2SA)** | Competitief | **Biedverloop:** `1♥`/`1♠` — `(Doublet)` — **`2SA`** (gealerteerd): inviterend of sterker (10+ HCP) met goede troefsteun (4+ kaart of sterke 3-kaart).<br/>**Overig:** `Redoublet` = 10+ HCP zonder troefsteun; `2♥`/`2♠` = constructief (6–9 HCP); `3♥`/`3♠` = preëmptief (< 6 HCP).<br/>**Vervolg opener:** `3♥`/`3♠` = minimum sign-off; `3♣`/`3♦` = trialbid; `4♥`/`4♠` = manche. | 2 |
| 2026-11-25 | Bridge TV systeem | Slem | Bridge TV specificeert nu Gerber, dat is fout en moet uit het voorbeeld | 3 |
| 2026-11-22 | **Landy / Cappelletti / Multi-Landy** | Verdediging 1SA | Nog checken tegen huidige conventiebibliotheek en nader specificeren. | 4 |
| 2026-11-22 | **Drury** | Na pas | Na `1♥`/`1♠` in 3e of 4e hand door gepaste partner (nog checken in bibliotheek). | 4 |
| 2026-11-22 | **Niemeijer / Puppet Stayman** | Na 2SA | Troefonderzoek na `2SA`-opening (nog checken in bibliotheek). | 4 |
| 2026-11-22 | **4e kleur forcing** | Vervolgbieden | Mancheforcing na drie geboden kleuren (nog checken in bibliotheek). | 4 |

## Klaar ✅

| Datum      | Conventie | Categorie | Specificatie & Bridge-regels |
| ---------- | --------- | --------- | ---------------------------- |
| 2026-11-22 | **Gambling 3SA (3NT)** | Opening | **Doel:** Dichte 7- of 8-kaart lage kleur (`♣`/`♦`) zonder controle (Aas/Heer) in nevenkleuren (`GAMBLING_3NT_OPEN_C`/`D` in 1e/2e hand, `GAMBLING_3NT_OPEN_34_C`/`D` in 3e/4e hand zonder neven-Aas).<br/>**Antwoorden & Vervolg:** `Pas` (`GAMBLING_3NT_PASS`) = spelen met stops; `4♣` (`GAMBLING_3NT_4C_POC`) = pass-or-correct (`Pas` met `♣`, `4♦` met `♦`); `4♦` (`GAMBLING_3NT_4D_ASK`) = kortheid-/controlevraag (`4♥`/`4♠` singleton/renonce, `5♣`/`5♦` sign-off); `4♥`/`4♠` = natuurlijk; `4SA` = kwantitatief. Volledig meertalig (NL/EN/FR) incl. Systeemkaart-PDF en Biedinspector (Sessie 219). |
