# Roadmap na Alpha 2.0.0

**Uitgangspunt:** `main` en `develop` staan beide op **`Alpha 2.0.0`** (`v2.0.0-alpha.0`, commit `8157c07`).
**Werkritme:** Projecten **A** en **B** worden **afwisselend** opgepakt. Project **D** krijgt zijn plan/scripts zodra de richting vaststaat, maar definitieve screenshots en video's volgen ná de UI-verbeteringen uit **A**. Project **C** wacht op toestemming van Bridgeplus.com.

---

## Overzicht van de grote projecten

| Track | Project | Status | Ritme / Afhankelijkheid |
| :--- | :--- | :--- | :--- |
| **A** | UI-leesbaarheid, kleine schermen, kaart-scaling & installatie | Gepland | Start als eerste, afwisselend met **B** |
| **B** | Biedsystemen controleren & speelsterkte verhogen (analyses + benchmarks) | Gepland | Afwisselend met **A** |
| **C** | Bridgeplus.com-toernooien ontsluiten in de frontend | Wacht op toestemming | Extern afhankelijk (ontwerp kan alvast worden voorbereid) |
| **D** | Publiciteit & marketing (korte 3-talige video's met screenshots + AI-stem) | Gepland | Plan/scripts eerder mogelijk; definitieve media ná **A** |

---

## A) UI-leesbaarheid, kleine schermen, kaart-scaling & installatie

**Doel:** Rustiger, scherper en beter leesbaar op alle 5 viewports (Desktop, Tablet Portrait/Landscape, Mobile Portrait/Landscape), met een veel eenvoudigere installatieflow.

### Concrete onderdelen
1. **5-viewport nulmeting** voor de 4 hoofdschermen: *StartHub*, *Biedscherm*, *Speeltafel* (solo + live) en *Analysetafel*.
2. **Kleuren, contrast & typografie:** scherpere letters/cijfers/kaartsymbolen, consistente contrasten in licht en donker thema en consequent `tabular-nums`.
3. **Kaart-scaling & mobiele alternatieven:** betere schaling en tikvriendelijke alternatieve weergaven voor smalle smartphones zonder layout shift (`docs/ui-standaard.md`).
4. **Installatieprocedures vereenvoudigen:** één korte keuzehulp (*"Welk apparaat gebruik je?"* → 3 stappen voor iPad, Android, Desktop PWA of desktop-app), consistent in **Over → Installatie**, `WEB_GEBRUIKERS.md` / `WEB_USERS.en.md` / `UTILISATEURS_WEB.fr.md` en de README's.

### Afrondingscriteria
- Alle 4 hoofdschermen zijn op smartphone en tablet direct leesbaar en prettig bedienbaar.
- Zero Layout Shift blijft behouden (13 → 0 kaarten, beurtwissel, slagwinnaar).
- Een nieuwe speler kan MyBridge zonder aparte handleiding installeren.

---

## B) Biedsystemen & speelsterkte

**Doel:** Foutjes uit de biedsystemen halen en de speelsterkte van de bots meetbaar verbeteren met analyses en benchmarks.

### Concrete onderdelen
1. **Biedsystemen nalopen:**
   - Nulmeting met `npm run validate:bidding` en `npm run benchmark:bidding` per systeem.
   - Gevonden foutjes groeperen per conventie/biedsequentie en test-first oplossen.
2. **Speelsterkte verhogen:**
   - Nulmeting draaien met `npm run benchmark` (af- en tegenspel).
   - Grootste puntverliezers rangschikken op impact (o.a. uitkomen, tegenspel, entree/communicatie, slem).
   - Per ronde één duidelijk thema aanpakken, opnieuw benchmarken en alleen wijzigingen behouden die aantoonbaar beter scoren zonder trage beurten in de browser.

### Afrondingscriteria
- Bekende biedfouten zijn opgelost en gedekt met regressietests.
- Benchmarks laten een meetbare verbetering zien ten opzichte van de nulmeting.

---

## C) Bridgeplus.com toernooien ontsluiten *(onder voorbehoud van toestemming)*

**Uitgangspunt:** De backend-AI heeft al een database met historische toernooien voorbereid. Frontend-implementatie start zodra Bridgeplus.com expliciet toestemming geeft.

### Mogelijke ontsluitingen in de frontend
1. **Oefentoernooi / Daylong-stijl:** speel een historisch toernooi spel voor spel en vergelijk direct met de echte uitslagen.
2. **Zoeken en filteren:** bijv. op biedsysteem, moeilijkheidsgraad, slemspellen of aantal paren.
3. **Analyse-import:** open losse spellen of een hele zitting direct in de **Analysetafel** of **Handwerkplaats**.
4. **TD-import:** zet een Bridgeplus-zitting in als oefen- of speelset voor een eigen clubavond.

### Aandachtspunt
- Nette en duidelijke bronvermelding in de app en in **Over & Credits** zodra toestemming rond is.

---

## D) Publiciteit & marketing

**Doel:** Laagdrempelig uitleggen wat MyBridge is en hoe spelers én wedstrijdleiders (TD's) ermee aan de slag kunnen.

### Plan van aanpak
1. **Kernboodschap op 1 pagina** (NL/EN/FR): wat is MyBridge, en wat biedt het voor thuisbridgers, clubspelers en TD's?
2. **Korte video-serie (60–90 sec per video, screenshots + AI-stem in NL/EN/FR):**
   - Video 1: *MyBridge in 60 seconden* (overzicht: solo, online, analyse).
   - Video 2: *Oefenen & analyseren met DDS*.
   - Video 3: *Live spelen met vrienden (4p netwerktafel) & Daylong*.
   - Video 4: *Online clubtoernooi organiseren als TD*.
3. **Eenvoudige productie:**
   - Playwright-script voor consistente 16:9 screenshots in NL, EN en FR (ná de UI-updates uit **A**).
   - Per video één strak NL-script → EN/FR-vertaling → AI-voice-over → geautomatiseerde montage (bijv. `ffmpeg`).
4. **Verspreiding:** GitHub README / Pages, korte linkjes voor bridgeclubs (TD's als ambassadeurs) en evt. een YouTube-kanaal met 3 playlists (NL/EN/FR).

---

## Voorgesteld afwisselend ritme (A ↔ B)

1. **Ronde 1 (A):** 5-viewport nulmeting + grootste leesbaarheids-, contrast- en kaart-scaling-winsten.
2. **Ronde 2 (B):** Nulmeting biedsystemen (`validate:bidding` / `benchmark:bidding`) + eerste batch biedfoutjes oplossen.
3. **Ronde 3 (A):** Mobiele alternatieven (smalle smartphones) + vereenvoudigde installatiekeuzehulp.
4. **Ronde 4 (B):** Benchmark-nulmeting af-/tegenspel + eerste hoog-impact speelsterktethema aanpakken.
5. **Vervolg:** Afwisseling A ↔ B herhalen tot beide naar wens zijn; daarna **D** definitief produceren (screenshots + 3-talige video's). **C** schuift in zodra toestemming van Bridgeplus.com binnen is.
