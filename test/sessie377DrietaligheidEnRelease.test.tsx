import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { I18nProvider, t } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  formatRangVolledig,
  isRondgepastTekst,
  stripContractLeiderSuffix,
} from '../src/i18n/bridgeFormat';
import { formatEngineFoutVoorTaal } from '../src/i18n/errorFormatter';
import {
  evalueerSpeelbareKaartenMetDds,
  formatDdsKaartTooltip,
  type DdsKaartEvaluatie,
} from '../src/engine/ddsCardEvaluation';
import { detecteerSysteemConflicten } from '../src/engine/systemCardHelpers';
import { INGEBOUWDE_JSON_SYSTEMEN } from '../src/data/bidding';
import { normaliseerClubContractKort } from '../src/engine/tournament/clubChampionship';
import { formatParOptimumSamenvatting } from '../src/engine/ddsOptimalContract';
import {
  formatCompactContractResult,
  formatHandHistoryDebugReport,
  type HandHistoryRecord,
} from '../src/utils/handHistory';
import {
  formatBiddingTraceText,
  formatBiddingTraceExplanation,
  type BiddingTrace,
} from '../src/engine/bridge/tracing';
import { formatCardPlayTrainerExplanation } from '../src/engine/bridge/playTracing';
import { Kleur, Rang, type Kaart } from '../src/types/cards';
import type { CardPlayTrace } from '../src/types/cardPlayTracing';
import type { CompletedGame } from '../src/types/gameHistory';
import { HandView } from '../src/ui/HandView';
import { TournamentView } from '../src/ui/TournamentView';
import { PbnModal } from '../src/ui/components/PbnModal';
import { CardPlayInspector } from '../src/ui/components/CardPlayInspector';
import { AnalyseSidebar } from '../src/ui/components/AnalyseSidebar';
import { buildAlphaFeedbackClipboardText } from '../src/ui/components/AlphaFeedbackModal';
import { APP_SESSION, APP_VERSION } from '../src/config/version';

function verzamelBladSleutels(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const pad = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...verzamelBladSleutels(v as Record<string, unknown>, pad));
    } else {
      keys.push(pad);
    }
  }
  return keys.sort();
}

function maakVoorbeeldKaart(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

function maakVoorbeeldBiddingTrace(overrides?: Partial<BiddingTrace>): BiddingTrace {
  return {
    seat: 'South',
    dealer: 'North',
    vulnerability: 'None',
    systeemId: 'biedermeijer-blauw',
    systeemNaam: 'Biedermeijer Blauw',
    auctionHistory: ['1♣', 'Pas'],
    handEvaluation: {
      hcp: 12,
      distributionPoints: 1,
      totalPoints: 13,
      zarPoints: 26,
      distribution: [5, 3, 3, 2],
      longestSuitLength: 5,
      playTricks: 6,
      hasStopperInOpponentSuit: true,
    },
    consideredRules: [],
    selectedBid: {
      bid: '1♠',
      triggeringRuleId: 'SYNTHETIC_UNKNOWN_RULE',
      triggeringRuleName: 'Testregel',
      humanExplanation: 'Nederlandse voorbeeldtoelichting uit motor',
    },
    rejectedAlternativeBids: [],
    ...overrides,
  };
}

function maakVoorbeeldCardPlayTrace(overrides?: Partial<CardPlayTrace>): CardPlayTrace {
  return {
    id: 'T1-P1-W',
    chosenCard: '♠4',
    decisionSource: 'RULE_BASED',
    matchedRuleId: 'OPENING_LEAD_NT_FOURTH_HIGHEST',
    signalMeaning: 'NONE',
    context: {
      trickNumber: 1,
      playIndexInTrick: 1,
      seat: 'W',
      role: 'DEFENDER_LHO',
      dutchRole: 'uitkomst',
      contract: '3SA',
      trumpSuit: null,
      ledSuit: '♠',
      activeSignalSystem: 'STANDARD_HIGH_LOW',
    },
    candidates: [
      {
        card: '♠4',
        score: 100,
        ruleId: 'OPENING_LEAD_NT_FOURTH_HIGHEST',
        reason: 'Vierde van boven',
      },
      {
        card: '♠2',
        score: 42,
        reasonCode: 'ALTERNATIVE_LEGAL_CARD',
        reason: 'Alternatieve legale kaart',
      },
    ],
    trainerExplanation: 'Uitkomst vierde van boven in langste kleur tegen SA.',
    developerSummary: 'OPENING_LEAD_NT_FOURTH_HIGHEST -> ♠4',
    ...overrides,
  };
}

describe('Sessie 377 — Drietaligheid (P1 & P2) + Puntjes op de i vóór Alpha 1.0.0', () => {
  beforeEach(() => {
    // Geen globale side-effects
  });

  describe('A. Drie puntjes op de i (UI)', () => {
    it('1. Tandwielmenu op het biedscherm bevat ook Biedbox-positie (links/rechts) gelijk aan Voorkeuren', () => {
      const gameTableSrc = readFileSync(
        resolve(process.cwd(), 'src/ui/components/GameTable.tsx'),
        'utf-8'
      );
      expect(gameTableSrc).toContain('tandwiel-biedbox-positie-sectie');
      expect(gameTableSrc).toContain('tandwiel-biedbox-positie-${opt.key}');
      expect(gameTableSrc).toContain("t('voorkeuren.sortering.biedboxPositieLinks')");
      expect(gameTableSrc).toContain("t('voorkeuren.sortering.biedboxPositieRechts')");
      expect(gameTableSrc).toContain("t('voorkeuren.sortering.biedboxPositieLabel')");
    });

    it('2. Toernooimodi tonen zowel het compacte ?-info-icoon als directe tooltips per modusknop in NL, EN en FR', () => {
      for (const taal of ['nl', 'en', 'fr'] as const) {
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <TournamentView />
          </I18nProvider>
        );
        expect(html).toContain('data-testid="toernooi-info-tooltip-btn-');
        expect(html).toContain('data-testid="subtab-historisch-btn"');
        expect(html).toContain('data-testid="subtab-clubavond-btn"');
        expect(html).toContain('data-testid="subtab-clubcompetitie-btn"');
        expect(html).toContain('aria-describedby="toernooi-modus-tooltip-historisch"');
        expect(html).toContain('aria-describedby="toernooi-modus-tooltip-clubavond"');
        expect(html).toContain('aria-describedby="toernooi-modus-tooltip-clubcompetitie"');
        expect(html).toContain(t('toernooiModi.historisch.tooltip', undefined, taal).slice(0, 24));
        expect(html).toContain(t('toernooiModi.clubavond.tooltip', undefined, taal).slice(0, 24));
        expect(html).toContain(t('toernooiModi.clubcompetitie.tooltip', undefined, taal).slice(0, 24));
      }
    });

    it('3. Footer wordt in App.tsx niet langer conditioneel verborgen op het bied- en speelscherm', () => {
      const appSrc = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf-8');
      expect(appSrc).not.toMatch(/!isSpeeltafelActief\s*&&\s*\(\s*<div[^>]*>\s*<AppFooterContent/s);
      expect(appSrc).toContain('<AppFooterContent');
    });
  });

  describe('B. P1 — Drietaligheid in directe gebruikers-UI', () => {
    it('4. Centrale i18n-catalogi (nl, en, fr) hebben 100% gelijke sleutels', () => {
      const nlKeys = verzamelBladSleutels(nlVertalingen as unknown as Record<string, unknown>);
      const enKeys = verzamelBladSleutels(enVertalingen as unknown as Record<string, unknown>);
      const frKeys = verzamelBladSleutels(frVertalingen as unknown as Record<string, unknown>);
      expect(enKeys).toEqual(nlKeys);
      expect(frKeys).toEqual(nlKeys);
    });

    it('5. DDS-kaarttooltips en kaartnaam-tooltips in HandView zijn drietalig en gebruiken Nederlands bridgejargon', () => {
      expect(formatRangVolledig(Rang.Heer, 'nl')).toBe('Heer');
      expect(formatRangVolledig(Rang.Vrouw, 'nl')).toBe('Vrouw');
      expect(formatRangVolledig(Rang.Boer, 'nl')).toBe('Boer');
      expect(formatRangVolledig(Rang.Heer, 'en')).toBe('King');
      expect(formatRangVolledig(Rang.Vrouw, 'en')).toBe('Queen');
      expect(formatRangVolledig(Rang.Boer, 'en')).toBe('Jack');
      expect(formatRangVolledig(Rang.Heer, 'fr')).toBe('Roi');
      expect(formatRangVolledig(Rang.Vrouw, 'fr')).toBe('Dame');
      expect(formatRangVolledig(Rang.Boer, 'fr')).toBe('Valet');

      const schoppenHeer = maakVoorbeeldKaart(Kleur.Schoppen, Rang.Heer);
      const ddsItem: DdsKaartEvaluatie = {
        kaart: schoppenHeer,
        isLegaal: true,
        minSlagen: 10,
        maxSlagen: 10,
        slagen: 10,
        isOptimaal: true,
        slagenVerschil: 0,
        isUitschot: false,
        slagenverwachting: '10 slagen',
        badgeTekst: '=',
        tooltip: '10 slagen totaal (=, optimaal)',
        totaalSlagenLeider: 10,
        contractVerschil: 0,
      };

      expect(formatDdsKaartTooltip(ddsItem, 'en')).toMatch(/optimal/i);
      expect(formatDdsKaartTooltip(ddsItem, 'en')).not.toContain('slagen');
      expect(formatDdsKaartTooltip(ddsItem, 'fr')).toMatch(/optimal/i);
      expect(formatDdsKaartTooltip(ddsItem, 'fr')).not.toContain('slagen');

      const hand = [schoppenHeer];
      const kaartEvaluaties: Record<string, DdsKaartEvaluatie> = {
        [`${Kleur.Schoppen}-${Rang.Heer}`]: ddsItem,
      };
      const enHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <HandView
            hand={hand}
            windrichting="Zuid"
            kaartEvaluaties={kaartEvaluaties}
            toonDdsMarkering={true}
          />
        </I18nProvider>
      );
      expect(enHtml).toMatch(/optimal/i);
      expect(enHtml).toContain('King');
      expect(enHtml).not.toContain('slagen totaal');
      expect(enHtml).not.toContain('Heer');

      const frHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <HandView
            hand={hand}
            windrichting="Zuid"
            kaartEvaluaties={kaartEvaluaties}
            toonDdsMarkering={true}
          />
        </I18nProvider>
      );
      expect(frHtml).toContain('levées');
      expect(frHtml).toContain('Roi');
      expect(frHtml).not.toContain('slagen totaal');
      expect(frHtml).not.toContain('Heer');
      expect(typeof evalueerSpeelbareKaartenMetDds).toBe('function');
    });

    it('6. detecteerSysteemConflicten en ConventionManagerView localiseren conflicten, SA/Troef-labels en uitkomstmethoden', () => {
      const basis = INGEBOUWDE_JSON_SYSTEMEN[0];
      const conflictProfiel = {
        ...basis,
        actieveFamilies: {
          ...(basis.actieveFamilies ?? {}),
          'opening-1sa-15-17': true,
          'opening-1sa-12-14': true,
        },
      };

      const nlConflicten = detecteerSysteemConflicten(conflictProfiel, 'nl');
      const enConflicten = detecteerSysteemConflicten(conflictProfiel, 'en');
      const frConflicten = detecteerSysteemConflicten(conflictProfiel, 'fr');

      expect(nlConflicten.length).toBeGreaterThan(0);
      expect(enConflicten[0].titel).not.toContain('Dubbele');
      expect(enConflicten[0].titel).toMatch(/1NT|Duplicate|Conflict/i);
      expect(frConflicten[0].titel).not.toContain('Dubbele');
      expect(frConflicten[0].titel).toMatch(/1SA|Double|Conflit/i);

      const cmvSrc = readFileSync(
        resolve(process.cwd(), 'src/ui/components/ConventionManagerView.tsx'),
        'utf-8'
      );
      expect(cmvSrc).not.toContain('aria-label={`Toggle ');
      expect(cmvSrc).not.toContain('SA: {');
      expect(cmvSrc).not.toContain('Troef: {');
    });

    it('7. Frans rondgepast is geünificeerd naar "Passe générale" en herkend in clubChampionship & bridgeFormat', () => {
      expect(t('analysetafel.sidebar.rondgepast', undefined, 'fr')).toBe('Passe générale');
      expect(t('analysetafel.sidebar.rondgepastLeeg', undefined, 'fr')).toContain('Passe générale');
      expect(normaliseerClubContractKort('Passe générale').contractKort).toBe('Pas');
      expect(normaliseerClubContractKort('Passe général').contractKort).toBe('Pas');
      expect(isRondgepastTekst('Passe générale')).toBe(true);
      expect(isRondgepastTekst('Passed out')).toBe(true);
      expect(isRondgepastTekst('Rondgepast')).toBe(true);
      expect(stripContractLeiderSuffix('4♠ par Nord')).toBe('4♠');
      expect(stripContractLeiderSuffix('3NT by South')).toBe('3NT');
      expect(stripContractLeiderSuffix('3SA door Zuid')).toBe('3SA');

      const parSamenvattingFr = formatParOptimumSamenvatting(
        {
          partij: 'Niemand',
          contractTekst: 'Passe générale',
          score: 0,
          parScoreNs: 0,
          isOffer: false,
          isRondgepast: true,
          parContracten: [],
          samenvatting: '',
        },
        'fr'
      );
      expect(parSamenvattingFr).toContain('Passe générale');

      const dummyRecord: HandHistoryRecord = {
        id: 'h1',
        timestamp: 1700000000000,
        modus: 'Vrij spel',
        systeemNZ: { id: 'biedermeijer-blauw', naam: 'Biedermeijer Blauw' },
        systeemOW: { id: 'biedermeijer-blauw', naam: 'Biedermeijer Blauw' },
        boardNumber: 1,
        gever: 'Noord',
        vulnerability: 'None',
        deal: { north: [], east: [], south: [], west: [] },
        biedverloop: [],
        slagen: [],
        uitkomstKaart: null,
        contract: null,
        contractString: 'Passe générale',
        leider: null,
        tricksMade: 0,
        score: 0,
        isRondgepast: true,
      };
      expect(formatCompactContractResult(dummyRecord, 'fr')).toContain('Passe générale');
    });

    it('8. PbnModal, TournamentTraining en ConventieJsonEditor hebben geen hardgecodeerde NL/EN-restanten', () => {
      const pbnFrHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <PbnModal isOpen={true} onClose={() => {}} onImporteerSpelState={() => {}} />
        </I18nProvider>
      );
      expect(pbnFrHtml).not.toContain('AUTO DETECT');

      const ttSrc = readFileSync(
        resolve(process.cwd(), 'src/ui/components/TournamentTraining.tsx'),
        'utf-8'
      );
      expect(ttSrc).not.toContain('placeholder="Score NS"');
      expect(ttSrc).not.toContain('placeholder="Score EW"');
      expect(ttSrc).not.toContain('NS · {scoreMeta.nsLabel}');

      const jsonEditorSrc = readFileSync(
        resolve(process.cwd(), 'src/ui/components/convention/ConventieJsonEditor.tsx'),
        'utf-8'
      );
      expect(jsonEditorSrc).not.toContain("naam: 'Mijn nieuwe biedregel'");
    });
  });

  describe('C. P2 — Foutmeldingen, gestructureerde metadata, klembord/exports & trainer-uitleg', () => {
    it('9. formatEngineFoutVoorTaal vertaalt engine-importfouten naar EN en FR', () => {
      const nlErr = new Error('Ongeldige PBN-invoer: geen geldige [Deal]-tag gevonden.');
      const enMsg = formatEngineFoutVoorTaal(nlErr, 'en', 'Fallback error');
      const frMsg = formatEngineFoutVoorTaal(nlErr, 'fr', 'Erreur par défaut');
      expect(enMsg).not.toContain('Ongeldige');
      expect(enMsg).toMatch(/PBN|Deal/i);
      expect(frMsg).not.toContain('Ongeldige');
      expect(frMsg).toMatch(/PBN|Deal|donne/i);

      const linErr = new Error('Geen geldig spel in LIN-bestand gevonden.');
      expect(formatEngineFoutVoorTaal(linErr, 'en', 'Fallback')).not.toContain('Geen geldig');
      expect(formatEngineFoutVoorTaal(linErr, 'fr', 'Fallback')).not.toContain('Geen geldig');
    });

    it('10. CardPlayInspector herkent reasonCode ALTERNATIVE_LEGAL_CARD zonder NL-stringvergelijking', () => {
      const trace = maakVoorbeeldCardPlayTrace();
      const enHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <CardPlayInspector
            isOpen={true}
            onClose={() => {}}
            traces={[trace]}
            mode="developer"
            initialTab="candidates"
          />
        </I18nProvider>
      );
      expect(enHtml).not.toContain('Alternatieve legale kaart');
      expect(enHtml).toContain(t('cardPlayInspector.alternatieveLegaleKaart', undefined, 'en'));
    });

    it('11. AlphaFeedbackModal gebruikt centrale vertalingen voor klembord-headers in NL, EN en FR', () => {
      const nlText = buildAlphaFeedbackClipboardText('nl', 'Test');
      const enText = buildAlphaFeedbackClipboardText('en', 'Test');
      const frText = buildAlphaFeedbackClipboardText('fr', 'Test');
      expect(nlText).toContain('Aan:');
      expect(nlText).toContain('Onderwerp:');
      expect(enText).toContain('To:');
      expect(enText).toContain('Subject:');
      expect(frText).toContain('À :');
      expect(frText).toContain('Objet :');
    });

    it('12. formatBiddingTraceText en formatHandHistoryDebugReport respecteren taalparameter (NL/EN/FR)', () => {
      const trace = maakVoorbeeldBiddingTrace();
      const enTraceText = formatBiddingTraceText(trace, 'en');
      const frTraceText = formatBiddingTraceText(trace, 'fr');
      expect(enTraceText).not.toContain('Zitplaats:');
      expect(enTraceText).toContain('Seat:');
      expect(frTraceText).not.toContain('Zitplaats:');
      expect(frTraceText).toContain('Place');

      const record: HandHistoryRecord = {
        id: 'dbg-1',
        timestamp: 1700000000000,
        modus: 'Vrij spel',
        systeemNZ: { id: 'biedermeijer-blauw', naam: 'Biedermeijer Blauw' },
        systeemOW: { id: 'biedermeijer-blauw', naam: 'Biedermeijer Blauw' },
        boardNumber: 3,
        gever: 'Noord',
        vulnerability: 'None',
        deal: { north: [], east: [], south: [], west: [] },
        biedverloop: [],
        slagen: [],
        uitkomstKaart: null,
        contract: null,
        contractString: 'Rondgepast',
        leider: null,
        tricksMade: 0,
        score: 0,
        isRondgepast: true,
      };

      const enReport = formatHandHistoryDebugReport(record, { taal: 'en' });
      const frReport = formatHandHistoryDebugReport(record, { taal: 'fr' });
      expect(enReport).not.toContain('Spelnummer:');
      expect(enReport).toContain('Board');
      expect(frReport).not.toContain('Spelnummer:');
      expect(frReport).toContain('Donne');
    });

    it('13. Trainer-uitleg voor bieden en kaartspel lekt geen Nederlandse zinnen in EN of FR', () => {
      const trace = maakVoorbeeldBiddingTrace();
      const enBidExpl = formatBiddingTraceExplanation(trace, 'en');
      const frBidExpl = formatBiddingTraceExplanation(trace, 'fr');
      expect(enBidExpl).not.toContain('Nederlandse voorbeeldtoelichting');
      expect(frBidExpl).not.toContain('Nederlandse voorbeeldtoelichting');
      expect(enBidExpl.length).toBeGreaterThan(10);
      expect(frBidExpl.length).toBeGreaterThan(10);

      const playTrace = maakVoorbeeldCardPlayTrace();
      const enPlayExpl = formatCardPlayTrainerExplanation(playTrace, 'en');
      const frPlayExpl = formatCardPlayTrainerExplanation(playTrace, 'fr');
      expect(enPlayExpl).not.toContain('vierde van boven');
      expect(frPlayExpl).not.toContain('vierde van boven');
      expect(enPlayExpl.length).toBeGreaterThan(10);
      expect(frPlayExpl.length).toBeGreaterThan(10);

      const dummyGame: CompletedGame = {
        id: 'g-fr-1',
        timestamp: 1700000000000,
        boardNumber: 1,
        gever: 'Noord',
        vulnerability: 'None',
        contract: null,
        contractString: 'Passe générale',
        leider: null,
        isRondgepast: true,
        score: 0,
        tricksMade: 0,
        deal: { north: [], east: [], south: [], west: [] },
        biedverloop: [],
        slagen: [],
      };
      const frSidebarHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <AnalyseSidebar game={dummyGame} initialTab="bidding" />
        </I18nProvider>
      );
      expect(frSidebarHtml).toContain('Passe générale');
      expect(frSidebarHtml).not.toContain('Passe générale (Passe générale)');
    });

    it('14. Versienummer staat op Sessie 377 (of hoger) met Alpha 1.0.0', () => {
      expect(APP_SESSION).toBeGreaterThanOrEqual(377);
      expect(APP_VERSION).toBe('Alpha 1.1.0');
    });
  });
});
