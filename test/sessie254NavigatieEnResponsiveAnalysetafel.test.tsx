import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Header } from '../src/ui/Header';
import { AnalyseAndComposerView } from '../src/ui/components/AnalyseAndComposerView';
import { BoardTable } from '../src/ui/BoardTable';
import { AnalyseSidebar } from '../src/ui/components/AnalyseSidebar';
import { AnalyseTrickTable } from '../src/ui/components/AnalyseTrickTable';
import { HandView } from '../src/ui/HandView';
import { I18nProvider, stelActieveTaalIn, t } from '../src/i18n';
import { nlVertalingen as nl } from '../src/i18n/locales/nl';
import { enVertalingen as en } from '../src/i18n/locales/en';
import { frVertalingen as fr } from '../src/i18n/locales/fr';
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
import type { CompletedGame } from '../src/types/gameHistory';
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

function maakTestSpel(): CompletedGame {
  const deal = maakVolledigeDeal();
  return {
    id: 'sessie254-game-1',
    timestamp: new Date('2026-11-28T10:00:00Z').getTime(),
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
    slagen: [
      {
        slagNummer: 1,
        leadKleur: Kleur.Schoppen,
        troefKleur: Kleur.Harten,
        uitkomst: 'West',
        winnaar: 'Zuid',
        kaarten: [
          { speler: 'West', kaart: k(Kleur.Klaveren, Rang.Heer) },
          { speler: 'Noord', kaart: k(Kleur.Schoppen, Rang.Twee) },
          { speler: 'Oost', kaart: k(Kleur.Harten, Rang.Twee) },
          { speler: 'Zuid', kaart: k(Kleur.Ruiten, Rang.Aas) },
        ],
      },
    ],
    gever: 'Zuid',
  };
}

describe('Sessie 254 (Alpha 0.254) — Herziening Navigatie & Responsive Analysetafel', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
    savePreferences(DEFAULT_PREFERENCES);
    userPreferencesStore.werkVoorkeurenBij(DEFAULT_PREFERENCES);
    setDevBiddingTraceEnabled(false);
    clearGameHistory();
    resetAnalyse();
  });

  describe('A. Gestroomlijnde Hoofdnavigatie (Header.tsx) in NL / EN / FR', () => {
    it('noemt de tweede pijler kortweg Analyse / Analysis / Analyse zonder dubbele labels of decoratieve statusbol', () => {
      expect(nl.header.analyseWerkplaats).toBe('Analyse');
      expect(en.header?.analyseWerkplaats).toBe('Analysis');
      expect(fr.header?.analyseWerkplaats).toBe('Analyse');

      const nlHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <Header
            actieveTab="analyse"
            onTabWissel={() => {}}
            onNieuwSpel={() => {}}
            onOpenPbn={() => {}}
            actiefSysteemNaam="Biedermeijer Groen"
          />
        </I18nProvider>
      );

      expect(nlHtml).not.toContain('Analyse &amp; Handwerkplaats');
      expect(nlHtml).toContain('data-testid="nav-analyse-btn"');
      expect(nlHtml).toContain('>Analyse<');
      // Geen decoratieve pulse/statusbol naast de systeemknop
      expect(nlHtml).not.toContain('w-2 h-2 rounded-full');
      // Responsieve mobiele menuknop met >= 40x40px taptarget
      expect(nlHtml).toContain('data-testid="header-mobile-menu-btn"');
      expect(nlHtml).toContain('min-w-[40px]');
      expect(nlHtml).toContain('min-h-[40px]');
    });
  });

  describe('B. Analyse-subnavigatie: maximaal 3 tabs, geen Bidding Inspector en herstelde kwetsbaarheid-i18n', () => {
    it('toont exact 3 gesegmenteerde tabs (Analysetafel, Spelgeschiedenis, Handwerkplaats) en nergens "Bidding Inspector"', () => {
      const devPrefs = { ...DEFAULT_PREFERENCES, inspectieModus: 'developer' as const };
      savePreferences(devPrefs);
      userPreferencesStore.werkVoorkeurenBij(devPrefs);

      for (const taal of ['nl', 'en', 'fr'] as const) {
        stelActieveTaalIn(taal);
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <AnalyseAndComposerView actieveSubTab="geschiedenis" />
          </I18nProvider>
        );

        expect(html).toContain('data-testid="tab-kaartentafel-replay"');
        expect(html).toContain('data-testid="tab-spelgeschiedenis"');
        expect(html).toContain('data-testid="tab-scenario-composer"');
        expect(html).not.toContain('data-testid="tab-bidding-inspector"');
        expect(html).not.toContain('Bidding Inspector');
        expect(html).not.toContain('speeltafel.kwetsbaarheid.');

        const tafelHtml = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <AnalyseAndComposerView actieveSubTab="kaartentafel" />
          </I18nProvider>
        );
        expect(tafelHtml).toContain('data-testid="analyse-werkplek-balk"');
        expect(tafelHtml).toContain('data-testid="tab-kaartentafel-replay"');
        expect(tafelHtml).toContain('data-testid="tab-spelgeschiedenis"');
        expect(tafelHtml).toContain('data-testid="tab-scenario-composer"');
      }

      expect(nl.analyseView.tabs.analysetafel).toBe('Analysetafel');
      expect(nl.analyseView.tabs.geschiedenis).toBe('Spelgeschiedenis');
      expect(nl.analyseView.tabs.composer).toBe('Handwerkplaats');
      expect(en.analyseView?.tabs?.composer).toBe('Hand Workshop');
      expect(fr.analyseView?.tabs?.composer).toBe('Atelier de donnes');
    });

    it('gebruikt geldige kwetsbaarheidssleutels (speeltafel.kwetsbaarheidNS/EW/All/None) en geen kapotte dot-sleutels', () => {
      const game = maakTestSpel();
      addCompletedGame(game);
      setActiveGameId(game.id);

      for (const taal of ['nl', 'en', 'fr'] as const) {
        stelActieveTaalIn(taal);
        expect(t('speeltafel.kwetsbaarheidNS')).not.toContain('speeltafel.kwetsbaarheid');
        expect(t('speeltafel.kwetsbaarheidEW')).not.toContain('speeltafel.kwetsbaarheid');
        expect(t('speeltafel.kwetsbaarheidAll')).not.toContain('speeltafel.kwetsbaarheid');
        expect(t('speeltafel.kwetsbaarheidNone')).not.toContain('speeltafel.kwetsbaarheid');

        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <AnalyseAndComposerView
              actieveSubTab="inspector"
              initialComposedInspectie={{
                deal: game.deal,
                boardNumber: 4,
                dealer: 'S',
                vulnerable: 'NS',
                bids: game.biedverloop,
              }}
            />
          </I18nProvider>
        );
        expect(html).not.toContain('speeltafel.kwetsbaarheid.');
        expect(html).toContain('data-testid="kaartentafel-tab-container"');
        expect(html).toContain(t('speeltafel.kwetsbaarheidNS'));
      }
    });
  });

  describe('C. Eenduidige Responsive Analysetafel & Geïntegreerde Inspectiezijbalk (375px / 768px / 1440px)', () => {
    it('vervangt gefragmenteerde mobiele switcher door één responsief layout zonder horizontale overflow en met touch-vriendelijke replayknoppen', () => {
      const game = maakTestSpel();
      addCompletedGame(game);
      setActiveGameId(game.id);

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable initialAnalyseModus="trainer" />
        </I18nProvider>
      );

      // Oude gefragmenteerde tabstrip bovenop is weg
      expect(html).not.toContain('data-testid="analysetafel-mobiele-tabs"');
      // Overzichtelijke root zonder horizontale overflow
      expect(html).toContain('overflow-x-hidden');
      // Replay-balk onder tafel met DD-toggle en 40px+ touch targets
      expect(html).toContain('data-testid="naspeel-navigatiebalk"');
      expect(html).toContain('data-testid="dds-matrix-toggle-btn"');
      expect(html).toContain('min-h-[40px]');
      // Één verenigde inspectiebalk (Bieden | Slagen | Uitleg & DD)
      expect(html).toContain('data-testid="analyse-sidebar"');
      expect(html).toContain('>Bieden<');
      expect(html).toContain('>Slagen<');
      expect(html).toContain('>Uitleg &amp; DD<');
    });

    it('integreert BiddingTracePanel direct in het Bieden-tabblad van AnalyseSidebar in Developer-modus', () => {
      const devPrefs = {
        ...DEFAULT_PREFERENCES,
        inspectieModus: 'developer' as const,
        analyseModus: 'developer' as const,
      };
      savePreferences(devPrefs);
      userPreferencesStore.werkVoorkeurenBij(devPrefs);
      setDevBiddingTraceEnabled(true);

      const game = maakTestSpel();
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <AnalyseSidebar
            game={game}
            mode="developer"
            initialTab="bidding"
          />
        </I18nProvider>
      );

      expect(html).toContain('data-testid="bidding-history-table"');
      expect(html).toContain('data-testid="bidding-trace-panel"');
    });

    it('schaalt HandView op mobiel zonder regelafbreking op 1 rij en geeft AnalyseTrickTable comfortabele taptargets', () => {
      const deal = maakVolledigeDeal();
      const handHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <HandView hand={deal.north} windrichting="Noord" opEenRij={true} />
        </I18nProvider>
      );
      expect(handHtml).toContain('flex-nowrap');

      const game = maakTestSpel();
      const trickHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <AnalyseTrickTable slagen={game.slagen} />
        </I18nProvider>
      );
      expect(trickHtml).toContain('min-h-[40px]');
    });
  });

  describe('D. Versienummer (Grondregel B17)', () => {
    it('staat op minimaal Alpha 0.254', () => {
      expect(APP_SESSION).toBeGreaterThanOrEqual(254);
      expect(APP_VERSION).toBe(`Alpha 0.${APP_SESSION}`);
    });
  });
});
