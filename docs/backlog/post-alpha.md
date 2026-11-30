# Post-Alpha Backlog & Uitbreidingen

Dit document verzamelt gewenste functies en verbeteringen die bewust zijn geparkeerd voor **na de alpha-release**, zodat de huidige focus op stabiliteit, 3-taligheid en kernfunctionaliteit blijft.

---

## 1. Instelbare Biedagressiviteit (`Verdedigend` / `Normaal` / `Agressief`)

* **Doel:** De biedstijl van het systeem en/of de AI-robots instelbaar maken op 3 niveaus: **Verdedigend** (conservatief), **Normaal** (clubstandaard) en **Agressief** (wedstrijdbridge).
* **Bestaande haakjes in codebase:**
  * `src/data/bidding/families.json` & `src/data/bidding/rules/preempts-agressief.json`: er bestaat al een exclusieve conventiefamilie `preempts-normaal` vs. `preempts-agressief`.
  * `src/ui/components/ConventionManagerView.tsx` (Fase 1: *Algemeen & Openingstijl*): logische plek voor een keuzeknop `biedstijl: 'verdedigend' | 'normaal' | 'agressief'` (naast uitkomst- en signaalstijlen).
  * `src/ui/components/PlayerPreferencesModal.tsx`: optionele override voor de stijl van de AI-robots aan tafel.
* **Beoogde uitwerking in `jsonBiddingEngine.ts` / `biddingEngine.ts`:**

| Situatie                       | Verdedigend                                         | Normaal                                         | Agressief                                                         |
|:------------------------------ |:--------------------------------------------------- |:----------------------------------------------- |:----------------------------------------------------------------- |
| **1-openingen**                | Strikt 12+ HCP (geen Regel van 20 met 11 HCP)       | Standaard systeem (12+ HCP / Regel van 20)      | 11 HCP met Regel van 20 / 5-kaart hoog (1e/2e/3e hand)            |
| **Volgbieden (1- & 2-hoogte)** | 1-hoogte: 9+ HCP (goede 5-kaart); 2-hoogte: 11+ HCP | Standaard (1-hoogte: 8+ HCP; 2-hoogte: 10+ HCP) | 1-hoogte: vanaf 7 HCP (goede 5-kaart); 2-hoogte: 9+ HCP (6-kaart) |
| **Informatiedoublet**          | 12+ HCP (of 11 HCP met ideale 4-4-4-1)              | 11+ HCP met steun voor ongeboden kleuren        | 10+ HCP (niet-kwetsbaar) met juiste verdeling                     |
| **Preëmpts**                   | `preempts-normaal` (strikte honneurs)               | `preempts-normaal`                              | `preempts-agressief` (Regel van 2 & 3, 5–9 HCP)                   |
| **Heropenen (4e hand)**        | Geen lichte balancing op 1-hoogte (10+ HCP)         | Standaard balancing (vanaf 8 HCP)               | Actief balancing vanaf 7 HCP op 1-/2-hoogte                       |

---

## 2. Cardplay-AI & Regressiesuite (`test/ai-regressie/`)

* **Doel:** Zodra 10–15 praktijkspellen zijn verzameld via `scripts/log-fout.mjs` onder `test/ai-regressie/`, een Vitest-runner bouwen en de cardplay-heuristieken (o.a. partners switch-kleur volgen in SA en *Standaard Hoog*-signalen) structureel bijwerken.

---

## 3. Bundeling & Distributie van `tools/` en `examples/` (Desktop & Web)

* **Doel:** Zorgen dat alle CLI-hulpscripts (`tools/`) en voorbeeldbestanden (`examples/`) uniform georganiseerd, 3-talig gedocumenteerd (`NL / EN / FR`) en automatisch meegeleverd worden in zowel de desktop-apps (Windows, macOS, Linux) als de web-versie.
* **Huidige situatie (uit inventarisatie):**
  * `electron-builder.yml` pakt nu alleen `dist/**/*`, `electron/main.cjs` en `package.json` mee (`extraResources` ontbreekt, dus `examples/` en `tools/` zitten nog niet in de desktop-app).
  * `examples/nbb-zitting-importer/` is een CLI-tool en hoort functioneel thuis in `tools/`.
  * De web-build (`vite.config.ts`) kopieert alleen `public/` naar `dist/`.
* **Beoogde uitwerking:**
  1. **Mappen opschonen & 3-talig maken (`NL / EN / FR`):**
     * Verplaats `examples/nbb-zitting-importer/` naar `tools/nbb-zitting-importer/` (incl. 3-talige `README.md`), zodat `tools/` alle CLI-scripts bevat en `examples/` puur voorbeelddata (`precision/`, `bridge-tv/`, `tournaments/`).
     * Voorzie alle `.md`-handleidingen in `tools/` en `examples/` van volledige `NL`-, `EN`- en `FR`-documentatie.
  2. **Gecombineerde Web- & Desktop-bundling (`scripts/bundle-extras.mjs`):**
     * Voeg een prebuild-script toe (`"prebuild": "node scripts/bundle-extras.mjs"`) dat vóór `vite build` twee schone archieven aanmaakt in `public/downloads/` (opgenomen in `.gitignore`):
       * `public/downloads/mybridge-tools.zip` (`tools/`, excl. `node_modules`)
       * `public/downloads/mybridge-examples.zip` (`examples/`)
     * Voeg in de UI (Help / Instellingen) twee downloadknoppen toe die verwijzen naar `./downloads/mybridge-tools.zip` en `./downloads/mybridge-examples.zip` (werkt zowel online als offline in Electron).
  3. **Desktop-installer & GitHub Actions (`electron-builder.yml` + `.github/workflows/desktop-test-build.yml`):**
     * Voeg `extraResources` toe aan `electron-builder.yml` voor zowel `tools` als `examples`, zodat de mappen direct op schijf beschikbaar zijn (`resources/tools/` en `resources/examples/`).
     * Upload in `.github/workflows/desktop-test-build.yml` bij een `v*`-tag ook `dist/downloads/mybridge-tools.zip` en `dist/downloads/mybridge-examples.zip` als losse release-assets.
     * Borg deze configuratie in `test/desktop-build-config.test.ts`.

---

## 4. Custom MyBridge.nl kaartdeck (Schoppen Aas branding)

- **Doel:** Een eigen MyBridge-variant genereren op basis van de CC0 RevK® SVG-kaartenset (`tools/bridgekaarten-generator/build_revk_sets.py`).
- **Aanpassingen op Schoppen Aas (`S_A.svg`):**
  - Tekst/branding **MyBridge.nl** toevoegen op de Schoppen Aas.
  - De bestaande QR-code op de Schoppen Aas uit de RevK-set vervangen door een werkende QR-code die verwijst naar `https://mybridge.nl`.
- **Scope:** Automatisch meegenereren voor alle 4 talen (`nl`, `en`, `de`, `fr`) en zowel de 2-kleuren- als 4-kleurenset.

---

## 5. alerteren - toekomst wanneer mensen en robots allebei aan tafel zitten

1. Alerteren richting robot tegenpartij? En neemt die dat dan ook meein zijn begrip vaan de biedingen.
2. Eigen biedingen alerteren als er mensen aan tafel zitten (a la stepbridge)
