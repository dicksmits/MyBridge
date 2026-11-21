import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  clearCardPlayTraces,
  createManualPlayTrace,
  getCardPlayTraces,
  getSignalSystem,
  getTracesByTrick,
  recordCardPlayTrace,
  setSignalSystem,
} from '../src/store/cardPlayTraceStore';
import {
  DEFAULT_PREFERENCES,
  getStoredPreferences,
  savePreferences,
} from '../src/utils/playerPreferences';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { verifyCardPlayTraceCatalogIntegrity } from '../src/engine/bridge/playTracing';
import { CardPlayInspector } from '../src/ui/components/CardPlayInspector';
import { BiddingInspector } from '../src/ui/components/BiddingInspector';
import { PlayerPreferencesModal } from '../src/ui/components/PlayerPreferencesModal';
import { ConventionManagerView } from '../src/ui/components/ConventionManagerView';
import { Kleur, Rang, type Kaart } from '../src/types/cards';
import type { CardPlayTrace } from '../src/types/cardPlayTracing';
import type { BiddingTrace } from '../src/engine/bridge/tracing';
import { BodType } from '../src/types/bidding';

const c = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

describe('Sessie 112 — Fase 3 (Stap 3B): Store, Signaleer-instelling & Card Play Inspector UI', () => {
  const localStorageMock = (() => {
    let store: Record<string, string> = {};
    return {
      getItem: (key: string) => store[key] ?? null,
      setItem: (key: string, value: string) => {
        store[key] = value.toString();
      },
      clear: () => {
        store = {};
      },
    };
  })();

  beforeEach(() => {
    const targetEnv = typeof window !== 'undefined' ? window : globalThis;
    Object.defineProperty(targetEnv, 'localStorage', {
      value: localStorageMock,
      writable: true,
      configurable: true,
    });
    localStorageMock.clear();
    clearCardPlayTraces();
    setSignalSystem('STANDARD_HIGH_LOW');
  });

  const sampleTrace1: CardPlayTrace = {
    id: 'T1-P1-W',
    chosenCard: '♦9',
    decisionSource: 'RULE_BASED',
    matchedRuleId: 'LEAD_TOP_OF_SEQUENCE',
    signalMeaning: 'NONE',
    context: {
      trickNumber: 1,
      playIndexInTrick: 1,
      seat: 'W',
      role: 'DEFENDER_LHO',
      dutchRole: 'uitkomst',
      contract: '3SA',
      trumpSuit: null,
      ledSuit: null,
      activeSignalSystem: 'STANDARD_HIGH_LOW',
    },
    candidates: [
      {
        card: '♦9',
        score: 100,
        ruleId: 'LEAD_TOP_OF_SEQUENCE',
        reason: 'Hoogste van binnenserie 9-8-7',
      },
      {
        card: '♣4',
        score: 62,
        ruleId: 'LEAD_FOURTH_FROM_LONGEST',
        reason: 'Alternatieve 4e van boven uit klaveren',
      },
    ],
    trainerExplanation: 'West komt uit met ♦9 als hoogste kaart van een ruitenserie.',
    developerSummary: 'Layer 2 RULE_BASED opening lead: LEAD_TOP_OF_SEQUENCE (♦9).',
  };

  const sampleTrace2: CardPlayTrace = {
    id: 'T2-P3-O',
    chosenCard: '♠2',
    decisionSource: 'HEURISTIC',
    matchedRuleId: 'SIG_SCHIEDAMS_ENCOURAGE_LOW',
    signalMeaning: 'ATTITUDE_ENCOURAGE',
    context: {
      trickNumber: 2,
      playIndexInTrick: 3,
      seat: 'O',
      role: 'DEFENDER_RHO',
      dutchRole: '3e_hand',
      contract: '4♥',
      trumpSuit: '♥',
      ledSuit: '♠',
      activeSignalSystem: 'SCHIEDAMS_DISCARD',
    },
    candidates: [
      {
        card: '♠2',
        score: 100,
        ruleId: 'SIG_SCHIEDAMS_ENCOURAGE_LOW',
        reason: 'Schiedams aan-signaal: laag = aan',
      },
      {
        card: '♠8',
        score: 48,
        reason: 'Alternatieve legale kaart',
      },
    ],
    trainerExplanation: 'Schiedams seinen: Oost legt ♠2 bij als aan-signaal om partner aan te moedigen.',
    developerSummary: 'Layer 2 HEURISTIC signal: SIG_SCHIEDAMS_ENCOURAGE_LOW (ATTITUDE_ENCOURAGE).',
  };

  describe('1. CardPlayTraceStore & Reset-gedrag', () => {
    it('registreert CardPlayTraces per slag en kaart en ruimt netjes op bij reset', () => {
      expect(getCardPlayTraces()).toHaveLength(0);

      recordCardPlayTrace(sampleTrace1);
      recordCardPlayTrace(sampleTrace2);

      expect(getCardPlayTraces()).toHaveLength(2);
      expect(getTracesByTrick(1)).toHaveLength(1);
      expect(getTracesByTrick(2)).toHaveLength(1);
      expect(getTracesByTrick(1)[0].chosenCard).toBe('♦9');

      clearCardPlayTraces();
      expect(getCardPlayTraces()).toHaveLength(0);
      expect(getTracesByTrick(1)).toHaveLength(0);
    });

    it('genereert geldige handmatige CardPlayTraces voor menselijke zetten met catalog-integriteit', () => {
      const manualTrace = createManualPlayTrace({
        kaart: c(Kleur.Harten, Rang.Aas),
        speler: 'south',
        trickNumber: 1,
        playIndexInTrick: 2,
        contract: '4♠',
        troef: Kleur.Schoppen,
        ledSuit: Kleur.Harten,
        leiderPositie: 'south',
        dummyPositie: 'north',
        legaleKaartenCount: 3,
        activeSignalSystem: 'SCHIEDAMS_DISCARD',
      });

      expect(manualTrace.id).toBe('T1-P2-Z');
      expect(manualTrace.chosenCard).toBe('♥A');
      expect(manualTrace.context.seat).toBe('Z');
      expect(manualTrace.context.activeSignalSystem).toBe('SCHIEDAMS_DISCARD');
      expect(verifyCardPlayTraceCatalogIntegrity(manualTrace)).toBe(true);
    });
  });

  describe('2. Signaleerconventie in Preferences, Store & RobotSpeler', () => {
    it('bewaart signalSystem in PlayerPreferences met STANDARD_HIGH_LOW als standaard', () => {
      expect(DEFAULT_PREFERENCES.signalSystem).toBe('STANDARD_HIGH_LOW');
      expect(getStoredPreferences().signalSystem).toBe('STANDARD_HIGH_LOW');

      savePreferences({
        ...DEFAULT_PREFERENCES,
        signalSystem: 'SCHIEDAMS_DISCARD',
      });

      expect(getStoredPreferences().signalSystem).toBe('SCHIEDAMS_DISCARD');
    });

    it('geeft het gekozen signalSystem door aan RobotSpeler en legt de trace vast', async () => {
      setSignalSystem('SCHIEDAMS_DISCARD');
      expect(getSignalSystem()).toBe('SCHIEDAMS_DISCARD');

      const robot = new RobotSpeler('bot-e', 'Robot Oost', 'east', {
        signalSystem: 'SCHIEDAMS_DISCARD',
      });

      const kaart = await robot.kiesSpeelKaart(
        [c(Kleur.Schoppen, Rang.Aas), c(Kleur.Schoppen, Rang.Drie)],
        [
          c(Kleur.Schoppen, Rang.Twee),
          c(Kleur.Schoppen, Rang.Acht),
          c(Kleur.Schoppen, Rang.Vrouw),
        ],
        {
          positie: 'east',
          leiderPositie: 'south',
          trickNumber: 1,
          contract: '3SA',
        }
      );

      expect(kaart).toEqual(c(Kleur.Schoppen, Rang.Twee));
      const trace = robot.getLaatsteSpeelTrace();
      expect(trace).toBeDefined();
      expect(trace?.context.activeSignalSystem).toBe('SCHIEDAMS_DISCARD');
      expect(trace?.matchedRuleId).toBe('SIG_SCHIEDAMS_ENCOURAGE_LOW');
      expect(trace?.signalMeaning).toBe('ATTITUDE_ENCOURAGE');
    });

    it('verbergt het oude Signaleersysteem-blok in PlayerPreferencesModal en toont Uitkomen & Signaleren op de Systeemkaart', () => {
      const prefsHtml = renderToStaticMarkup(
        <PlayerPreferencesModal
          preferences={{ ...DEFAULT_PREFERENCES, signalSystem: 'SCHIEDAMS_DISCARD' }}
          onSave={() => {}}
          onClose={() => {}}
        />
      );

      expect(prefsHtml).not.toContain('Signaleersysteem');
      expect(prefsHtml).not.toContain('data-testid="signalsystem-option-STANDARD_HIGH_LOW"');
      expect(prefsHtml).not.toContain('data-testid="signalsystem-option-SCHIEDAMS_DISCARD"');

      const systeemkaartHtml = renderToStaticMarkup(
        <ConventionManagerView
          initieleWeergave="detail"
          geselecteerdJsonSysteemId="nbb-biedermeijer-groen"
          initieelDetailTab="uitkomen-signaleren"
        />
      );
      expect(systeemkaartHtml).toContain('Uitkomen &amp; Signaleren');
      expect(systeemkaartHtml).toContain('Aanloopsignaal');
    });
  });

  describe('3. CardPlayInspector UI', () => {
    it('rendert niets wanneer modus op off staat of isOpen false is', () => {
      const html = renderToStaticMarkup(
        <CardPlayInspector
          traces={[sampleTrace1, sampleTrace2]}
          isOpen={true}
          onClose={() => {}}
          mode="off"
        />
      );
      expect(html).toBe('');
    });

    it('rendert slag-selector (1..13), zitplaatsknoppen en Trainer Mode uitleg met catalogusinfo', () => {
      const html = renderToStaticMarkup(
        <CardPlayInspector
          traces={[sampleTrace1, sampleTrace2]}
          activeTrickNumber={2}
          activeTraceId="T2-P3-O"
          isOpen={true}
          onClose={() => {}}
          mode="trainer"
        />
      );

      expect(html).toContain('data-testid="cardplay-inspector-modal"');
      expect(html).toContain('Afspel Inspector');
      expect(html).toContain('Trainer Modus');
      expect(html).toContain('data-testid="trick-selector-1"');
      expect(html).toContain('data-testid="trick-selector-13"');

      // Gekozen kaart, rol, signaalconventie & signaalbetekenis
      expect(html).toContain('♠2');
      expect(html).toContain('3e hand');
      expect(html).toContain('Schiedams seinen');
      expect(html).toContain('ATTITUDE_ENCOURAGE');
      expect(html).toContain('Aan-signaal');

      // Catalogusnaam en beschrijving uit CARD_PLAY_RULE_CATALOG
      expect(html).toContain('SIG_SCHIEDAMS_ENCOURAGE_LOW');
      expect(html).toContain('Omgekeerd aan-signaal');

      // Trainer uitleg en alternatieve kandidaten
      expect(html).toContain('Oost legt ♠2 bij als aan-signaal');
      expect(html).toContain('♠8');
    });

    it('rendert Developer Mode met technische samenvatting, decisionSource en kandidaatscores', () => {
      const html = renderToStaticMarkup(
        <CardPlayInspector
          traces={[sampleTrace1, sampleTrace2]}
          activeTrickNumber={1}
          activeTraceId="T1-P1-W"
          isOpen={true}
          onClose={() => {}}
          mode="developer"
        />
      );

      expect(html).toContain('Developer Mode');
      expect(html).toContain('♦9');
      expect(html).toContain('LEAD_TOP_OF_SEQUENCE');
      expect(html).toContain('RULE_BASED');
      expect(html).toContain('LEAD_FOURTH_FROM_LONGEST');
      expect(html).toContain('Layer 2 RULE_BASED opening lead');
    });

    it('toont de Afspel-Regelcatalogus gegroepeerd op categorie met statusbadges in zowel CardPlayInspector als BiddingInspector', () => {
      const htmlCardPlay = renderToStaticMarkup(
        <CardPlayInspector
          traces={[sampleTrace1]}
          initialTab="catalog"
          isOpen={true}
          onClose={() => {}}
          mode="trainer"
        />
      );

      expect(htmlCardPlay).toContain('Uitkomsten');
      expect(htmlCardPlay).toContain('Tegenspel &amp; Signalen');
      expect(htmlCardPlay).toContain('Leider &amp; Dummy');
      expect(htmlCardPlay).toContain('Solver &amp; Wettelijke Regels');
      expect(htmlCardPlay).toContain('✅ Geïmplementeerd');
      expect(htmlCardPlay).toContain('⬜ Gepland');
      expect(htmlCardPlay).toContain('DEC_UNBLOCK_ENTRIES');

      const dummyBiddingTrace: BiddingTrace = {
        seat: 'North',
        auctionHistory: [],
        handEvaluation: {
          hcp: 12,
          zarPoints: 25,
          distribution: [4, 4, 3, 2],
          longestSuitLength: 4,
          playTricks: 4,
          hasStopperInOpponentSuit: false,
        },
        consideredRules: [],
        selectedBid: {
          bid: 'Pas',
          triggeringRuleId: 'PASS_DEFAULT',
          humanExplanation: 'Pas met onvoldoende openingskracht.',
        },
        rejectedAlternativeBids: [],
      };

      const htmlBidding = renderToStaticMarkup(
        <BiddingInspector
          trace={dummyBiddingTrace}
          bod={{ type: BodType.Pas, speler: 'north' }}
          initialTab="catalog"
          initialCatalogDomain="cardplay"
          isOpen={true}
          onClose={() => {}}
          mode="trainer"
        />
      );

      expect(htmlBidding).toContain('data-testid="catalog-domain-bidding"');
      expect(htmlBidding).toContain('data-testid="catalog-domain-cardplay"');
      expect(htmlBidding).toContain('LEAD_FOURTH_FROM_LONGEST');
      expect(htmlBidding).toContain('SIG_SCHIEDAMS_SUIT_PREFERENCE');
    });
  });
});
