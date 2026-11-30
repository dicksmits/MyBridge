import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { AnalyseAndComposerView } from '../src/ui/components/AnalyseAndComposerView';
import { BoardTable } from '../src/ui/BoardTable';
import { AnalyseSidebar } from '../src/ui/components/AnalyseSidebar';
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
import type { CompletedGame } from '../src/types/gameHistory';
import type { CardPlayTrace } from '../src/types/cardPlayTracing';
import type { BiddingTrace } from '../src/engine/bridge/tracing';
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
  const biddingTraces: BiddingTrace[] = [
    {
      seat: 'South',
      systeemNaam: 'Biedermeijer Groen',
      auctionHistory: [],
      handEvaluation: {
        hcp: 14,
        distribution: [4, 3, 3, 3],
        totalPoints: 14,
        zarPoints: 26,
        longestSuitLength: 4,
        playTricks: 6,
        hasStopperInOpponentSuit: false,
      },
      selectedBid: {
        bid: '1♥',
        triggeringRuleId: 'OPEN_1_MAJOR_RULE',
        humanExplanation: 'Open 1♥ met 14 HCP en een vijfkaart harten.',
      },
      consideredRules: [
        {
          ruleId: 'OPEN_1_MAJOR_RULE',
          ruleName: '1 Hoog Opening',
          category: 'NBB_LESSON',
          matched: true,
        },
      ],
      rejectedAlternativeBids: [],
    },
  ];
  const cardPlayTraces: CardPlayTrace[] = [
    {
      id: 'trace-s268-1',
      context: {
        trickNumber: 1,
        playIndexInTrick: 1,
        seat: 'W',
        role: 'DEFENDER_LHO',
        dutchRole: 'uitkomst',
        ledSuit: '♣',
        trumpSuit: '♥',
        contract: '4♥ door Zuid',
        activeSignalSystem: 'STANDARD_HIGH_LOW',
      },
      chosenCard: '♣K',
      matchedRuleId: 'LEAD_TOP_OF_SEQUENCE_RULE',
      decisionSource: 'RULE_BASED',
      trainerExplanation: 'Start met Klaveren Heer van een aaneengesloten serie honneurs.',
      developerSummary: 'DEV_RULE=LEAD_TOP_OF_SEQUENCE_RULE score=98',
      signalMeaning: 'ATTITUDE_ENCOURAGE',
      candidates: [
        {
          card: '♣K',
          ruleId: 'LEAD_TOP_OF_SEQUENCE_RULE',
          score: 98,
          expectedTricks: 3,
          reason: 'Hoogste van aaneengesloten serie',
        },
      ],
    },
  ];

  return {
    id: 'sessie268-game-1',
    timestamp: new Date('2026-11-30T10:00:00Z').getTime(),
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
        leadKleur: Kleur.Klaveren,
        troefKleur: Kleur.Harten,
        uitkomst: 'West',
        winnaar: 'Zuid',
        kaarten: [
          { speler: 'West', kaart: k(Kleur.Klaveren, Rang.Heer) },
          { speler: 'Noord', kaart: k(Kleur.Schoppen, Rang.Vrouw) },
          { speler: 'Oost', kaart: k(Kleur.Harten, Rang.Boer) },
          { speler: 'Zuid', kaart: k(Kleur.Ruiten, Rang.Aas) },
        ],
      },
    ],
    gever: 'Zuid',
    biddingTraces,
    cardPlayTraces,
  };
}

describe('Sessie 268 — Herontwerp Analysetafel (Rustig Speelvlak, Rolbewuste Analyse & PBN-export)', () => {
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

  describe('1. Rustigere kop, verplaatsing werkplek-balk & verwijderen Fisher-Yates/BigDeal-banner', () => {
    it('verplaatst de werkplek-balk (Analysetafel · Spelgeschiedenis · Handwerkplaats) weg van de actieve analysetafel naar het overkoepelende geschiedenis-/werkplaatsniveau', () => {
      const game = maakTestSpel();
      addCompletedGame(game);
      setActiveGameId(game.id);

      const tafelHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <AnalyseAndComposerView actieveSubTab="kaartentafel" />
        </I18nProvider>
      );
      expect(tafelHtml).toContain('data-testid="analyse-werkplek-balk"');
      expect(tafelHtml).toContain('data-testid="tab-kaartentafel-replay"');
      expect(tafelHtml).toContain('data-testid="tab-spelgeschiedenis"');
      expect(tafelHtml).toContain('data-testid="tab-scenario-composer"');

      const geschiedenisHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <AnalyseAndComposerView actieveSubTab="geschiedenis" />
        </I18nProvider>
      );
      expect(geschiedenisHtml).toContain('data-testid="analyse-werkplek-balk"');
      expect(geschiedenisHtml).toContain('data-testid="tab-kaartentafel-replay"');
      expect(geschiedenisHtml).toContain('data-testid="tab-spelgeschiedenis"');
      expect(geschiedenisHtml).toContain('data-testid="tab-scenario-composer"');

      const werkplaatsHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <AnalyseAndComposerView actieveSubTab="composer" />
        </I18nProvider>
      );
      expect(werkplaatsHtml).toContain('data-testid="analyse-werkplek-balk"');
    });

    it('verwijdert de Fisher-Yates CSPRNG / BigDeal-banner en bundelt spelkeuze, contract/leider/kwetsbaarheid, score en Exporteer PBN in één kopstrook', () => {
      const game = maakTestSpel();
      addCompletedGame(game);
      setActiveGameId(game.id);

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable initialAnalyseModus="speler" />
        </I18nProvider>
      );

      // Geen Fisher-Yates / BigDeal / Hash / Seed auditfooter meer
      expect(html).not.toContain('Fisher-Yates');
      expect(html).not.toContain('BigDeal');
      expect(html).not.toContain('Hash:');
      expect(html).not.toContain('Seed:');

      // Één overzichtelijke kopstrook met spelkeuze, contract/leider/kwetsbaarheid, score en Exporteer PBN
      expect(html).toContain('data-testid="analysetafel-kopstrook"');
      expect(html).toContain('data-testid="spelhistorie-selector"');
      expect(html).toContain('data-testid="analysetafel-spel-samenvatting"');
      expect(html).toContain('4♥ door Zuid');
      expect(html).toContain('NZ kwetsbaar');
      expect(html).toContain('+620');
      expect(html).toContain('data-testid="export-pbn-btn"');
      expect(html).toContain('Exporteer PBN');

      // Geen dubbele statusbalk ("Analyse Spel:") en geen dubbele PBN-exportknop
      expect(html).not.toContain('Analyse Spel:');
      expect(html.match(/Exporteer( naar)? PBN/g)?.length).toBe(1);
    });
  });

  describe('2. Rustiger speelvlak rond de vier handen & strakke slag-navigatie', () => {
    it('verwijdert overbodige micro-statistieken rond de vier handen en houdt slag-navigatie strak met tabular-nums zonder ruis', () => {
      const game = maakTestSpel();
      addCompletedGame(game);
      setActiveGameId(game.id);

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable initialAnalyseModus="speler" />
        </I18nProvider>
      );

      // Geen micro-statistieken onder de handen op de Analysetafel
      expect(html).not.toContain('Evenwichtig');
      expect(html).not.toContain('Onregelmatig');
      expect(html).not.toContain('ZAR');
      expect(html).not.toContain('Lengte:');

      // Strakke slag-navigatie met vaste layout (tabular-nums) en zonder originele-lijn-ruisbalk
      expect(html).toContain('data-testid="naspeel-navigatiebalk"');
      expect(html).toContain('data-testid="replay-start-btn"');
      expect(html).toContain('data-testid="replay-prev-card-btn"');
      expect(html).toContain('data-testid="replay-next-card-btn"');
      expect(html).toContain('data-testid="replay-end-btn"');
      expect(html).toContain('data-testid="replay-counter"');
      expect(html).toContain('tabular-nums');
      expect(html).not.toContain('Originele lijn');
    });
  });

  describe('3. Duidelijk verschil tussen Speler, Trainer en Developer', () => {
    it('Speler-modus toont rustig biedverloop en slagenoverzicht (met Nederlandse honneurnamen Heer/Vrouw/Boer en symbolen ♠♥♦♣) zonder DDS-tabellen of technische traces', () => {
      const game = maakTestSpel();
      addCompletedGame(game);
      setActiveGameId(game.id);

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable initialAnalyseModus="speler" />
        </I18nProvider>
      );

      // Bieden + Slagen zichtbaar
      expect(html).toContain('data-testid="analyse-tab-bidding"');
      expect(html).toContain('data-testid="analyse-tab-play"');
      expect(html).toContain('data-testid="bidding-history-table"');
      expect(html).toContain('data-testid="analyse-trick-table"');
      expect(html).toContain('♠');
      expect(html).toContain('♥');
      expect(html).toContain('♦');
      expect(html).toContain('♣');
      expect(html).toContain('Heer');
      expect(html).toContain('Vrouw');
      expect(html).toContain('Boer');

      // Geen zware DDS-tabellen, kaartbadges of technische traces in Speler-modus
      expect(html).not.toContain('data-testid="analyse-tab-overview"');
      expect(html).not.toContain('data-testid="dds-optimaal-contract-sectie"');
      expect(html).not.toContain('data-testid="dds-slagentelling-balk"');
      expect(html).not.toContain('data-testid="dds-kaart-badge"');
      expect(html).not.toContain('data-testid="dds-matrix-toggle-btn"');
      expect(html).not.toContain('data-testid="inline-bidding-trace"');
      expect(html).not.toContain('data-testid="inline-cardplay-trace"');
      expect(html).not.toContain('data-testid="bidding-trace-panel"');
      expect(html).not.toContain('OPEN_1_MAJOR_RULE');
      expect(html).not.toContain('LEAD_TOP_OF_SEQUENCE_RULE');
    });

    it('Trainer-modus toont uitgebreidere analyse, Double Dummy (DDS) / optimaal contract en didactische inzichten zonder technische regel-IDs', () => {
      const game = maakTestSpel();
      addCompletedGame(game);
      setActiveGameId(game.id);

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable initialAnalyseModus="trainer" />
        </I18nProvider>
      );

      expect(html).toContain('data-testid="analyse-tab-overview"');
      expect(html).toContain('data-testid="dds-optimaal-contract-sectie"');
      expect(html).toContain('data-testid="dds-slagentelling-balk"');
      expect(html).toContain('data-testid="dds-matrix-toggle-btn"');
      expect(html).toContain('data-testid="inline-cardplay-trace"');
      expect(html).toContain('Start met Klaveren Heer van een aaneengesloten serie honneurs.');
      expect(html).not.toContain('LEAD_TOP_OF_SEQUENCE_RULE');
      expect(html).not.toContain('DEV_RULE=');
    });

    it('Developer-modus (met trace ingeschakeld) toont bovenop Trainer ook de technische regeltraces en developer-samenvatting', () => {
      setDevBiddingTraceEnabled(true);
      const game = maakTestSpel();
      addCompletedGame(game);
      setActiveGameId(game.id);

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <AnalyseSidebar game={game} mode="developer" initialTab="play" />
        </I18nProvider>
      );

      expect(html).toContain('data-testid="analyse-tab-overview"');
      expect(html).toContain('data-testid="inline-cardplay-trace"');
      expect(html).toContain('LEAD_TOP_OF_SEQUENCE_RULE');
      expect(html).toContain('DEV_RULE=LEAD_TOP_OF_SEQUENCE_RULE');
      expect(html).toContain('data-testid="bidding-trace-panel"');
    });
  });

  describe('4. Desktop-prioriteit & compacte Tablet/Mobile-opbouw + meertaligheid (NL/EN/FR)', () => {
    it('stapelt op Tablet en Mobile verticaal (grid-cols-1) en gebruikt de 2-koloms splitsing vanaf Desktop (xl:)', () => {
      const game = maakTestSpel();
      addCompletedGame(game);
      setActiveGameId(game.id);

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable initialAnalyseModus="speler" />
        </I18nProvider>
      );

      expect(html).toContain('data-testid="analyse-layout-grid"');
      expect(html).toContain('grid-cols-1 xl:grid-cols-');
      expect(html).not.toContain('lg:grid-cols-[minmax(0,1.75fr)_minmax(350px,410px)]');
    });

    it('ondersteunt NL, EN en FR volledig op de vernieuwde Analysetafel zonder ruwe vertaalsleutels', () => {
      const game = maakTestSpel();
      addCompletedGame(game);
      setActiveGameId(game.id);

      const verwachtPerTaal = {
        nl: { pbn: 'Exporteer PBN', terug: 'Spelgeschiedenis', honneur: 'Heer' },
        en: { pbn: 'Export PBN', terug: 'Hand History', honneur: 'King' },
        fr: { pbn: 'Exporter PBN', terug: 'Historique des donnes', honneur: 'Roi' },
      } as const;

      for (const taal of ['nl', 'en', 'fr'] as const) {
        stelActieveTaalIn(taal);
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <AnalyseAndComposerView actieveSubTab="kaartentafel" />
          </I18nProvider>
        );
        expect(html).toContain(verwachtPerTaal[taal].pbn);
        expect(html).toContain(verwachtPerTaal[taal].terug);
        expect(html).toContain(verwachtPerTaal[taal].honneur);
        expect(html).not.toContain('analysetafel.');
        expect(html).not.toContain('analyseView.');
      }
    });
  });

  describe('5. Documentatie (docs/ui-standaard.md) & versienummer (Alpha 0.268)', () => {
    it('documenteert de Analysetafel-standaard in docs/ui-standaard.md en werkt de versie bij naar minimaal Alpha 0.268', () => {
      const uiStandaard = readFileSync(
        resolve(process.cwd(), 'docs/ui-standaard.md'),
        'utf-8'
      );
      expect(uiStandaard).toContain('Analysetafel');
      expect(uiStandaard).toContain('Exporteer PBN');
      expect(uiStandaard).toContain('Fisher-Yates');
      expect(APP_SESSION).toBeGreaterThanOrEqual(268);
      expect(APP_VERSION).toBe(`Alpha 0.${APP_SESSION}`);
    });
  });
});
