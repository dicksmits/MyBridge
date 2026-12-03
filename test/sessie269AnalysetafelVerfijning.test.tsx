import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Header } from '../src/ui/Header';
import { AppShell } from '../src/ui/components/AppShell';
import { AnalyseAndComposerView } from '../src/ui/components/AnalyseAndComposerView';
import { BoardTable } from '../src/ui/BoardTable';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import {
  DEFAULT_PREFERENCES,
  savePreferences,
} from '../src/utils/playerPreferences';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';
import { setDevBiddingTraceEnabled } from '../src/utils/devMode';
import {
  clearGameHistory,
  addCompletedGame,
  setActiveGameId,
} from '../src/store/gameHistoryStore';
import { resetAnalyse } from '../src/store/analyseStore';
import { Kleur, Rang, type Card, type Deal } from '../src/types/cards';
import { BodType, Kleur as BiedKleur } from '../src/types/bidding';
import type { CompletedGame, CompletedTrick } from '../src/types/gameHistory';
import { APP_SESSION, APP_VERSION } from '../src/config/version';

function k(kleur: Kleur, rang: Rang): Card {
  return { kleur, rang };
}

function maakVolledigeDeal(): Deal {
  const rangen = [
    Rang.Aas,
    Rang.Heer,
    Rang.Vrouw,
    Rang.Boer,
    Rang.Tien,
    Rang.Negen,
    Rang.Acht,
    Rang.Zeven,
    Rang.Zes,
    Rang.Vijf,
    Rang.Vier,
    Rang.Drie,
    Rang.Twee,
  ];
  return {
    north: rangen.map((r) => k(Kleur.Schoppen, r)),
    east: rangen.map((r) => k(Kleur.Harten, r)),
    south: rangen.map((r) => k(Kleur.Ruiten, r)),
    west: rangen.map((r) => k(Kleur.Klaveren, r)),
  };
}

function maakSpelMetAantalSlagen(aantalSlagen: number): CompletedGame {
  const deal = maakVolledigeDeal();
  const slagen: CompletedTrick[] = Array.from({ length: aantalSlagen }, (_, idx) => ({
    slagNummer: idx + 1,
    leadKleur: Kleur.Klaveren,
    troefKleur: Kleur.Harten,
    uitkomst: 'West',
    winnaar: 'Zuid',
    kaarten: [
      { speler: 'West', kaart: deal.west[idx] },
      { speler: 'Noord', kaart: deal.north[idx] },
      { speler: 'Oost', kaart: deal.east[idx] },
      { speler: 'Zuid', kaart: deal.south[idx] },
    ],
  }));

  return {
    id: `sessie269-game-${aantalSlagen}`,
    timestamp: new Date('2026-11-30T14:00:00Z').getTime(),
    boardNumber: 4,
    contract: {
      bod: { bieder: 'south', niveau: 4, kleur: 'hearts' },
      level: 4,
      suit: 'hearts',
      declarer: 'south',
      isDouble: false,
      isRedouble: false,
    },
    contractString: '4♥ door Zuid',
    leider: 'Zuid',
    tricksMade: 10,
    score: 620,
    vulnerability: 'NS',
    isRondgepast: false,
    deal,
    biedverloop: [
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
      { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Harten, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
      { type: BodType.Pas, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
    ],
    slagen,
    gever: 'Zuid',
  };
}

describe('Sessie 269 — Analysetafel Verfijnen (Rustige Header, Werkplek-navigatie, Rol-DDS & Ruimte voor Tafel)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
    savePreferences({ ...DEFAULT_PREFERENCES, analyseModus: 'speler' });
    userPreferencesStore.werkVoorkeurenBij({
      ...DEFAULT_PREFERENCES,
      analyseModus: 'speler',
    });
    setDevBiddingTraceEnabled(false);
    clearGameHistory();
    resetAnalyse();
  });

  describe('1. Rustigere bovenste header op de Analysetafel', () => {
    it('verwijdert Over & Spelregels, Importeer Spel, Wedstrijdregels en systeemkaart-pil uit Header op de Analysetafel', () => {
      for (const tab of ['analyse', 'kaartentafel'] as const) {
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal="nl">
            <Header
              actieveTab={tab}
              isAnalysetafelActief={true}
              onTabWissel={() => {}}
              onNieuwSpel={() => {}}
              onOpenPbn={() => {}}
            />
          </I18nProvider>
        );

        // 4 hoofdpijlers blijven rustig zichtbaar
        expect(html).toContain('data-testid="nav-spelen-btn"');
        expect(html).toContain('data-testid="nav-analyse-btn"');
        expect(html).toContain('data-testid="nav-biedsystemen-btn"');
        expect(html).toContain('data-testid="nav-voorkeuren-btn"');

        // Drukke secundaire header-items zijn verwijderd op de Analysetafel
        expect(html).not.toContain('data-testid="nav-info-over-btn"');
        expect(html).not.toContain('data-testid="global-import-btn"');
        expect(html).not.toContain('data-testid="nav-wedstrijdregels-toggle"');
        expect(html).not.toContain('data-testid="nav-active-system-pill"');
      }
    });

    it('houdt ook de AppShell-bovenbalk rustig op Tablet/Mobile tijdens de Analysetafel (geen Over & Spelregels of Importeer Spel)', () => {
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <AppShell
            actieveTab="analyse"
            onTabWissel={() => {}}
            isSpeeltafelActief={false}
            isAnalysetafelActief={true}
            onNieuwSpel={() => {}}
            onOpenPbn={() => {}}
          >
            <div>Inhoud</div>
          </AppShell>
        </I18nProvider>
      );

      expect(html).toContain('data-testid="appshell-topbar"');
      expect(html).not.toContain('Over &amp; Spelregels');
      expect(html).not.toContain('Importeer Spel');
    });
  });

  describe('2. Duidelijke toegang tot Analysetafel, Spelgeschiedenis en Handwerkplaats', () => {
    it('toont een rustige subnavigatiebalk met Analysetafel, Spelgeschiedenis en Handwerkplaats direct boven de actieve Analysetafel (NL/EN/FR)', () => {
      const game = maakSpelMetAantalSlagen(13);
      addCompletedGame(game);
      setActiveGameId(game.id);

      const verwacht = {
        nl: ['Analysetafel', 'Spelgeschiedenis', 'Handwerkplaats'],
        en: ['Analysis Table', 'Hand History', 'Hand Workshop'],
        fr: ['Table d&#x27;analyse', 'Historique des donnes', 'Atelier de donnes'],
      } as const;

      for (const taal of ['nl', 'en', 'fr'] as const) {
        stelActieveTaalIn(taal);
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <AnalyseAndComposerView actieveSubTab="kaartentafel" />
          </I18nProvider>
        );

        expect(html).toContain('data-testid="analyse-werkplek-balk"');
        expect(html).toContain('data-testid="tab-kaartentafel-replay"');
        expect(html).toContain('data-testid="tab-spelgeschiedenis"');
        expect(html).toContain('data-testid="tab-scenario-composer"');
        // Geen dubbele terug-naar-geschiedenis knop in BoardTable omdat de subnavigatiebalk al actief is
        expect(html).not.toContain('data-testid="analysetafel-terug-geschiedenis-btn"');

        for (const label of verwacht[taal]) {
          expect(html).toContain(label);
        }
      }
    });
  });

  describe('3. DDS strikt voor Trainer / Developer + subtiele hint voor Speler (Zero Layout Shift)', () => {
    it('verbergt DDS volledig voor Speler en toont een rustige info-tooltip/hint zonder layout-shift over de Trainer-rol (NL/EN/FR)', () => {
      const game = maakSpelMetAantalSlagen(13);
      addCompletedGame(game);
      setActiveGameId(game.id);

      const hintFragmentPerTaal = {
        nl: 'Trainer',
        en: 'Trainer',
        fr: 'Entraîneur',
      } as const;

      for (const taal of ['nl', 'en', 'fr'] as const) {
        stelActieveTaalIn(taal);
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <BoardTable initialAnalyseModus="speler" />
          </I18nProvider>
        );

        // Geen enkele DDS-toegang voor Speler
        expect(html).not.toContain('data-testid="dds-slagentelling-balk"');
        expect(html).not.toContain('Nog te gaan (DDS)');
        expect(html).not.toContain('data-testid="dds-matrix-toggle-btn"');
        expect(html).not.toContain('data-testid="dds-optimaal-contract-sectie"');
        expect(html).not.toContain('data-testid="dds-kaart-badge"');
        expect(html).not.toContain('data-testid="analyse-tab-overview"');

        // Wel subtiele info-trigger & absolute tooltip (0px layout-shift) over Trainer-rol
        expect(html).toContain('data-testid="speler-dds-hint-trigger"');
        expect(html).toContain('data-testid="speler-dds-hint-tooltip"');
        expect(html).toContain('role="tooltip"');
        expect(html).toContain(hintFragmentPerTaal[taal]);
      }
    });

    it('behoudt DDS-analyse en optimale contracten voor Trainer en Developer en verbergt de Speler-hint zonder layout-shift', () => {
      const game = maakSpelMetAantalSlagen(13);
      addCompletedGame(game);
      setActiveGameId(game.id);

      const trainerHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable initialAnalyseModus="trainer" />
        </I18nProvider>
      );
      expect(trainerHtml).toContain('data-testid="dds-optimaal-contract-sectie"');
      expect(trainerHtml).toContain('data-testid="dds-slagentelling-balk"');
      expect(trainerHtml).toContain('data-testid="dds-matrix-toggle-btn"');
      expect(trainerHtml).not.toContain('data-testid="speler-dds-hint-tooltip"');
      // Vaste slot voor het info-icoon blijft bestaan met opacity-0 pointer-events-none (Zero Layout Shift)
      expect(trainerHtml).toContain('data-testid="speler-dds-hint-trigger"');
      expect(trainerHtml).toContain('opacity-0 pointer-events-none');
    });
  });

  describe('4. Meer ruimte voor tafel & middenvierkant, eerlijke voortgangsteller & Aan de beurt', () => {
    it('geeft het groene tafelkleed en het middenvierkant meer ruimte met beter leesbare size="md" slagkaarten', () => {
      const game = maakSpelMetAantalSlagen(13);
      addCompletedGame(game);
      setActiveGameId(game.id);

      const viewHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <AnalyseAndComposerView actieveSubTab="kaartentafel" />
        </I18nProvider>
      );

      // Bredere Desktop-container & verhouding met voldoende ruimte voor zowel tafelkleed als DDS-tabel (Sessie 294)
      expect(viewHtml).toContain('max-w-[1440px]');
      expect(viewHtml).toContain('xl:grid-cols-[minmax(0,1.65fr)_minmax(420px,450px)]');

      // Ruimer middenvierkant met grotere, goed leesbare md-kaartsleuven (w-10 h-14)
      expect(viewHtml).toContain('md:grid-cols-[minmax(0,1fr)_248px_minmax(0,1fr)]');
      expect(viewHtml).toContain('max-w-[248px]');
      expect(viewHtml).toContain('h-[236px] md:h-[264px]');

      const arenaBlok = viewHtml
        .split('data-testid="actieve-slag-arena"')[1]
        .split('data-testid="kaartentafel-hand-east"')[0];
      expect(arenaBlok).toContain('w-10 h-14 mybridge-card-fluid-md');
    });

    it('toont een kloppende slag-/kaartenteller (52 kaarten bij 13 slagen, 10 slagen bij 40 kaarten) en gebruikt "Aan de beurt" i.p.v. "Aan zet"', () => {
      // Volledig spel van 13 slagen (52 kaarten)
      const volSpel = maakSpelMetAantalSlagen(13);
      addCompletedGame(volSpel);
      setActiveGameId(volSpel.id);

      const volHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable initialAnalyseModus="speler" />
        </I18nProvider>
      );
      expect(volHtml).toContain('Slag 1 van 13 · Kaart 0/52');
      expect(volHtml).not.toContain('Kaart 0/40');
      expect(volHtml).toContain('Aan de beurt:');
      expect(volHtml).not.toContain('Aan zet');

      // Geclaimd / gedeeltelijk spel van 10 slagen (40 kaarten) — nooit tegenstrijdig "Slag 1 van 13 · Kaart 0/40"
      clearGameHistory();
      resetAnalyse();
      const geclaimdSpel = maakSpelMetAantalSlagen(10);
      addCompletedGame(geclaimdSpel);
      setActiveGameId(geclaimdSpel.id);

      const claimHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable initialAnalyseModus="speler" />
        </I18nProvider>
      );
      expect(claimHtml).toContain('Slag 1 van 10 · Kaart 0/40');
      expect(claimHtml).not.toContain('Slag 1 van 13 · Kaart 0/40');
    });
  });

  describe('5. Documentatie (docs/ui-standaard.md) & versienummer (Alpha 0.269)', () => {
    it('werkt docs/ui-standaard.md en versienummer bij naar minimaal Alpha 0.269', () => {
      const uiStandaard = readFileSync(
        resolve(process.cwd(), 'docs/ui-standaard.md'),
        'utf-8'
      );
      expect(uiStandaard).toContain('Handwerkplaats');
      expect(uiStandaard).toContain('Aan de beurt');
      expect(APP_SESSION).toBeGreaterThanOrEqual(269);
      expect(APP_VERSION).toBe(`Alpha 0.${APP_SESSION}`);
    });
  });
});
