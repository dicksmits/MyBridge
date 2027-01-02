# Netwerk & Toernooi Architectuur (MyBridge)

Nu de v1-tafel engine en WebSocket-flow staan, beschrijft dit document de opzet voor toernooibeheer, anti-cheat, gedelegeerde admin-rechten (TD) en automatische stoeltoewijzing. 

Door gebruik te maken van Cloudflare Durable Objects kunnen we dit schoon opbouwen door **twee lagen** te scheiden: een **`TournamentObject`** (de "zaal/arbiter") en de **`TableObject`** (de afzonderlijke tafels).

---

## 1. Tafelbeheer (`TournamentObject` vs. `TableObject`)

In plaats van losse `ADMIN_KEY`-calls naar elke tafel te sturen, introduceer je één coördinerende Durable Object per toernooi (of clubavond).

* **`TournamentObject` beheert:**
  * De spelerslijst (inschrijvingen, paren, N/O/Z/W-indeling).
  * Het speelschema (welke paren op welke tafel in welke ronde spelen, bijv. Howell of Mitchell).
  * De borden voor het hele toernooi (zodat tafel 1 en tafel 2 exact dezelfde spellen spelen, maar pas op het moment dat de ronde start).
  * De klok / rondetijd en de uiteindelijke uitslagberekening (MP/IMP).
* **`TableObject` blijft dom en snel:**
  * Weet alleen welke 4 tokens er bij *deze* ronde horen en welk bordnummer nu actief is.
  * Stuurt aan het eind van het bord een interne `POST` (of RPC-call) terug naar het `TournamentObject` met het resultaat (`boardNo`, `contract`, `declarer`, `tricksWon`, `score`).

---

## 2. Admins & arbiters (TD) aanwijzen

De `ADMIN_KEY` mag **nooit** aan toernooileiders worden gegeven; die is uitsluitend voor backend/infra. Voor toernooibeheer gebruik je **gedelegeerde rollen met kortlopende tokens**.

* **Super-admin (beheerder / backend):** gebruikt de `ADMIN_KEY` éénmalig om een toernooi aan te maken en een **Tournament Director (TD)-token** uit te geven (bijv. `td_tok_...`, gekoppeld aan alleen dat ene `tournamentId`).
* **Rollen binnen een toernooi:**
  * `SUPER_ADMIN`: kan toernooien aanmaken en verwijderen.
  * `TD` (Arbiter): kan tafels aanmaken, spelers verplaatsen/vervangen (bijv. bij uitval een invaller of robot inzetten), klok pauzeren, een slag of bord corrigeren/arbitreren en resultaten aanpassen.
  * `HOST` / `PLAYER`: mag alleen zijn eigen stoel bezetten en spelacties uitvoeren.
* **Praktische tip:** koppel elk TD-token aan een vervaldatum (bijv. 24 uur na afloop van het toernooi) en log elke TD-actie (wie, wanneer, welke tafel, wat veranderd) in een simpel audit-log in de `TournamentObject`.

---

## 3. Plekken verdelen & doorwisselen per ronde

Omdat stoeltokens (`tok_N_...`, `tok_O_...`) vast aan een `TableObject` hangen, wil je voorkomen dat spelers na elke ronde een nieuwe URL hoeven te kopiëren.

* **Persoonlijke speler-URL (vaste sleutel per toernooi):**
  * Elke speler krijgt aan het begin van het toernooi **één** eigen token/URL (gekoppeld aan het `TournamentObject`).
  * Zodra de TD op **Start ronde** klikt, stuurt het `TournamentObject` aan elke speler een event:
    ```json
    {
      "type": "table_assigned",
      "tableId": "t-04",
      "seat": "O",
      "tableToken": "tok_O_..."
    }
    ```
  * De dunne React-frontend sluit dan automatisch de oude WebSocket en verbindt direct met de nieuwe tafel en stoel.
* **Uitnodigen / koppelen:**
  * Voor een clubavond kun je een simpele **lobby/join-code** (bijv. 6 tekens) maken. De TD ziet wie er binnenkomt en wijst paren toe aan tafels (handmatig of via *Automatisch indelen*).

---

## 4. Anti-cheat (technisch & beheersmatig)

Door de server-authoritative opzet zijn de belangrijkste gaten al dicht (de client krijgt in `snapshot` immers alleen de eigen 13 kaarten).

### Hard (technisch afgedwongen in de server)
* **Strikte informatie-afscherming:** stuur *nooit* de handen van anderen of de nog niet open dummy mee in `snapshot`, `event` of replay. Zet voor `spec` (kibitzers) tijdens live toernooien de optie `showHands: false` (of gebruik een vertraging van bijv. 2 borden).
* **Geen `boardNo` lekken tussen tafels:** geef pas de kaarten van bord *X* vrij aan een `TableObject` op het moment dat die tafel dat bord daadwerkelijk gaat spelen.
* **Eén sessie per speler:** het `4001 REPLACED`-mechanisme voorkomt dat iemand op twee apparaten tegelijk op dezelfde stoel meekijkt.
* **Server-side schudden:** gebruik `crypto.getRandomValues()` in plaats van `Math.random()` (en nooit voorspelbare seeds die uit de URL of bordnummer zijn af te leiden).

### Zacht (detectie & beheer voor de TD)
* **Timing / tempo-logs:** sla per bod en per kaart het tijdstip (`timestamp`) op om voor de TD verdachte patronen (zoals onnatuurlijk snelle of constante aarzelingen) of disconnections op cruciale momenten inzichtelijk te maken.
* **Arbitrage-knop:** bouw een *Arbitrage / Roep de TD*-knop op tafel. Die stuurt een melding naar het TD-scherm met de `tableId` en bevriest eventueel de tafel (`phase: "PAUSED"`).
* **Beperkte communicatie:** schakel vrije chat tussen partners (of alle spelers) uit tijdens het bieden en spelen; gebruik bij voorkeur alleen voorgedefinieerde vragen/alerts.

---

## 5. Aanbevolen bouwvolgorde

1. **Server-side kaartschudder:** vervang `INITIAL_HANDS` door een schudder op basis van `crypto.getRandomValues()` in `tableEngine.ts` / `src/index.ts`.
2. **TD-rol en token:** voeg een `TD`-rol toe naast `N`/`O`/`Z`/`W`/`spec` met acties als *pause/resume*, *reset* en *vervang speler*.
3. **`TournamentObject`:** bouw de coördinerende laag erbovenop voor vaste speler-URL's, speelschema's en automatische rondewissels.