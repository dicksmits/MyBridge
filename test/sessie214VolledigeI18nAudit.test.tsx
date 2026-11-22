import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { Card } from '../src/ui/Card';
import { PbnModal } from '../src/ui/components/PbnModal';
import { PlayTable } from '../src/ui/components/PlayTable';
import { TournamentView } from '../src/ui/TournamentView';
import { BiddingInspector } from '../src/ui/components/BiddingInspector';
import { CardPlayInspector } from '../src/ui/components/CardPlayInspector';
import { BiddingAnalysisModal } from '../src/ui/components/BiddingAnalysisModal';
import { BiddingTracePanel } from '../src/ui/components/BiddingTracePanel';
import { ConventionManagerView } from '../src/ui/components/ConventionManagerView';
import { ConventieBibliotheekView } from '../src/ui/components/convention/ConventieBibliotheekView';
import { HandHistoryView } from '../src/ui/components/HandHistoryView';
import { TournamentTraining } from '../src/ui/components/TournamentTraining';
import { Kleur, Rang, type Deal, type Kaart } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import type { BiddingTrace } from '../src/engine/bridge/tracing';
import type { CardPlayTrace } from '../src/types/cardPlayTracing';
import type { BiedAnalyse } from '../src/engine/biddingAnalysis';
import type { HandHistoryRecord } from '../src/utils/handHistory';
import { parseDealFromPbn, berekenDDSSync } from '../src/engine/double-dummy';
import { createHistoricalTournamentFromPbn } from '../src/engine/tournament/historicalTournament';
import { haalVoorbeeldToernooi } from '../src/data/examplesRegistry';

function verzamelBladSleutels(obj: unknown, prefix = ''): string[] {
  if (!obj || typeof obj !== 'object') return [];
  const res: string[] = [];
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const pad = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') {
      res.push(pad);
    } else if (v && typeof v === 'object') {
      res.push(...verzamelBladSleutels(v, pad));
    }
  }
  return res;
}

const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    get length() {
      return Object.keys(store).length;
    },
    clear() {
      store = {};
    },
    getItem(key: string) {
      return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
    },
    key(index: number) {
      return Object.keys(store)[index] ?? null;
    },
    removeItem(key: string) {
      delete store[key];
    },
    setItem(key: string, value: string) {
      store[key] = String(value);
    },
  };
})();

Object.defineProperty(globalThis, 'localStorage', {
  value: localStorageMock,
  writable: true,
  configurable: true,
});

describe('Sessie 214 — Volledige i18n-inventarisatie & NL / EN / FR audit', () => {
  beforeEach(() => {
    localStorageMock.clear();
    stelActieveTaalIn('nl');
  });

  it('1) Alle sleutels uit nlVertalingen bestaan ook als string in enVertalingen en frVertalingen', () => {
    const nlKeys = verzamelBladSleutels(nlVertalingen);
    const enKeys = new Set(verzamelBladSleutels(enVertalingen));
    const frKeys = new Set(verzamelBladSleutels(frVertalingen));

    const ontbreektInEn = nlKeys.filter((k) => !enKeys.has(k));
    const ontbreektInFr = nlKeys.filter((k) => !frKeys.has(k));

    expect(ontbreektInEn).toEqual([]);
    expect(ontbreektInFr).toEqual([]);
  });

  it('2) Card component rendert kaartnaam, kleur en fallback-rang per taal (NL / EN / FR)', () => {
    const hartenAas: Kaart = { kleur: Kleur.Harten, rang: Rang.Aas };
    const schoppenHeer: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Heer };

    const htmlNl = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <Card kaart={hartenAas} taal="nl" />
        <Card kaart={schoppenHeer} taal="nl" />
      </I18nProvider>
    );
    expect(htmlNl).toContain('Aas van Harten');
    expect(htmlNl).toContain('>H<');

    const htmlEn = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <Card kaart={hartenAas} taal="en" />
        <Card kaart={schoppenHeer} taal="en" />
      </I18nProvider>
    );
    expect(htmlEn).toContain('Ace of Hearts');
    expect(htmlEn).not.toContain('van Harten');
    expect(htmlEn).toContain('>K<');

    const htmlFr = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <Card kaart={hartenAas} taal="fr" />
        <Card kaart={schoppenHeer} taal="fr" />
      </I18nProvider>
    );
    expect(htmlFr).toContain('As de Cœur');
    expect(htmlFr).not.toContain('van Harten');
    expect(htmlFr).toContain('>R<');
  });

  it('3) PbnModal (Bestandsuitlezer & ImportHub) is volledig vertaald in EN en FR', () => {
    const htmlEn = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <PbnModal isOpen={true} onClose={() => {}} onImporteerSpelState={() => {}} />
      </I18nProvider>
    );
    expect(htmlEn).not.toContain('Bestandsuitlezer');
    expect(htmlEn).not.toContain('Auto Detectie');
    expect(htmlEn).not.toContain('Importeer en Start Spel');
    expect(htmlEn).toContain('Auto Detect');

    const htmlFr = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <PbnModal isOpen={true} onClose={() => {}} onImporteerSpelState={() => {}} />
      </I18nProvider>
    );
    expect(htmlFr).not.toContain('Bestandsuitlezer');
    expect(htmlFr).not.toContain('Auto Detectie');
    expect(htmlFr).not.toContain('Importeer en Start Spel');
  });

  it('4) PlayTable DDS-paneel toont Engelse en Franse koppen en NT/SA-labels', () => {
    const testDeal: Deal = parseDealFromPbn(
      'N:4.KJ32.842.AQ743 JT987.Q876.AK5.2 AK532.T.JT6.T985 Q6.A954.Q973.KJ6'
    );
    const dds = berekenDDSSync(testDeal, Kleur.Klaveren);

    const htmlEn = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <PlayTable
          huidigeSlag={[]}
          handSpeler={testDeal.south}
          aanDeBeurt="Zuid"
          troef={Kleur.Klaveren}
          deal={testDeal}
          initialDdsOpen={true}
          initialDdsResultaat={dds}
          onSpeelKaart={() => {}}
        />
      </I18nProvider>
    );
    expect(htmlEn).not.toContain('Double Dummy Analyse (DDS)');
    expect(htmlEn).not.toContain('Inklappen');
    expect(htmlEn).not.toContain('Troefanalyse');
    expect(htmlEn).toContain('NT');

    const htmlFr = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <PlayTable
          huidigeSlag={[]}
          handSpeler={testDeal.south}
          aanDeBeurt="Zuid"
          troef={Kleur.Klaveren}
          deal={testDeal}
          initialDdsOpen={true}
          initialDdsResultaat={dds}
          onSpeelKaart={() => {}}
        />
      </I18nProvider>
    );
    expect(htmlFr).not.toContain('Double Dummy Analyse (DDS)');
    expect(htmlFr).not.toContain('Inklappen');
    expect(htmlFr).not.toContain('Troefanalyse');
    expect(htmlFr).toContain('SA');
  });

  it('5) TournamentView Competitie Simulator is volledig vertaald in EN en FR', () => {
    const htmlEn = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <TournamentView initialSubTab="simulator" />
      </I18nProvider>
    );
    expect(htmlEn).not.toContain('Parencompetitie Simulator');
    expect(htmlEn).not.toContain('Bewegingsschema:');
    expect(htmlEn).not.toContain('Behaalde MP');

    const htmlFr = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <TournamentView initialSubTab="simulator" />
      </I18nProvider>
    );
    expect(htmlFr).not.toContain('Parencompetitie Simulator');
    expect(htmlFr).not.toContain('Bewegingsschema:');
    expect(htmlFr).not.toContain('Behaalde MP');
  });

  it('6) BiddingInspector, CardPlayInspector, BiddingAnalysisModal & BiddingTracePanel zijn vertaald in EN en FR', () => {
    const sampleBiddingTrace: BiddingTrace = {
      seat: 'East',
      auctionHistory: ['1♥'],
      handEvaluation: {
        hcp: 14,
        zarPoints: 29,
        distribution: [4, 1, 4, 4],
        longestSuitLength: 4,
        playTricks: 5,
        hasStopperInOpponentSuit: false,
      },
      consideredRules: [
        {
          ruleId: 'NBB_GROEN_4_INFODOUBLET',
          ruleName: 'Takeout Double',
          category: 'NBB_LESSON',
          matched: true,
        },
        {
          ruleId: 'NBB_GROEN_4_VOLG_NT',
          ruleName: '1NT Overcall',
          category: 'NBB_LESSON',
          matched: false,
          rejectionReason: 'No stopper',
        },
      ],
      selectedBid: {
        bid: 'X',
        triggeringRuleId: 'NBB_GROEN_4_INFODOUBLET',
        humanExplanation: 'Takeout double.',
      },
      rejectedAlternativeBids: [{ bid: 'Pass', reason: 'Too strong' }],
    };

    const samplePlayTrace: CardPlayTrace = {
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
        contract: '3NT',
        trumpSuit: null,
        ledSuit: null,
        activeSignalSystem: 'STANDARD_HIGH_LOW',
      },
      candidates: [{ card: '♦9', score: 100, ruleId: 'LEAD_TOP_OF_SEQUENCE', reason: 'Top of sequence' }],
      trainerExplanation: 'Lead top of sequence.',
      developerSummary: 'LEAD_TOP_OF_SEQUENCE',
    };

    const sampleAnalyse: BiedAnalyse = {
      speler: 'Noord',
      hand: [{ kleur: Kleur.Schoppen, rang: Rang.Aas }],
      beoordeling: {
        hcp: 16,
        lengtepunten: 0,
        kortepunten: 0,
        evenwichtig: true,
        vorm: '4-3-3-3',
        zarPunten: 27,
        controls: 5,
        distributiepunten: 0,
      },
      herkomst: {
        type: 'natuurlijk',
        regelId: 'OPEN_1NT',
        regelNaam: '1NT',
        familieNaam: 'NT',
        systeemNaam: 'NBB',
        beschrijving: '15-17 HCP',
      },
      alert: false,
    };

    const bid1NT: Bid = { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout };

    const biEn = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <BiddingInspector trace={sampleBiddingTrace} isOpen={true} onClose={() => {}} mode="trainer" />
      </I18nProvider>
    );
    expect(biEn).not.toContain('Biedinspector');
    expect(biEn).not.toContain('Educatieve Uitleg');
    expect(biEn).not.toContain('Sluiten');

    const biFr = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <BiddingInspector trace={sampleBiddingTrace} isOpen={true} onClose={() => {}} mode="trainer" />
      </I18nProvider>
    );
    expect(biFr).not.toContain('Biedinspector');
    expect(biFr).not.toContain('Educatieve Uitleg');
    expect(biFr).not.toContain('Sluiten');

    const cpiEn = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <CardPlayInspector traces={[samplePlayTrace]} isOpen={true} onClose={() => {}} mode="trainer" />
      </I18nProvider>
    );
    expect(cpiEn).not.toContain('Afspel Inspector');
    expect(cpiEn).not.toContain('Slagen (1 t/m 13)');
    expect(cpiEn).not.toContain('Sluiten');

    const cpiFr = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <CardPlayInspector traces={[samplePlayTrace]} isOpen={true} onClose={() => {}} mode="trainer" />
      </I18nProvider>
    );
    expect(cpiFr).not.toContain('Afspel Inspector');
    expect(cpiFr).not.toContain('Slagen (1 t/m 13)');
    expect(cpiFr).not.toContain('Sluiten');

    const bamEn = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <BiddingAnalysisModal analyse={sampleAnalyse} bod={bid1NT} onClose={() => {}} />
      </I18nProvider>
    );
    expect(bamEn).not.toContain('Bied-Analyse');
    expect(bamEn).not.toContain('Evenwichtig');
    expect(bamEn).not.toContain('Sluiten');
    expect(bamEn).toContain('1NT');

    const bamFr = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <BiddingAnalysisModal analyse={sampleAnalyse} bod={bid1NT} onClose={() => {}} />
      </I18nProvider>
    );
    expect(bamFr).not.toContain('Bied-Analyse');
    expect(bamFr).not.toContain('Evenwichtig');
    expect(bamFr).not.toContain('Sluiten');
    expect(bamFr).toContain('1SA');

    const traceEn = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <BiddingTracePanel enabled={true} trace={sampleBiddingTrace} defaultExpanded={true} />
      </I18nProvider>
    );
    expect(traceEn).not.toContain('speelslagen');
    expect(traceEn).not.toContain('Kwetsbaarheid:');
    expect(traceEn).not.toContain('Reden:');

    const traceFr = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <BiddingTracePanel enabled={true} trace={sampleBiddingTrace} defaultExpanded={true} />
      </I18nProvider>
    );
    expect(traceFr).not.toContain('speelslagen');
    expect(traceFr).not.toContain('Kwetsbaarheid:');
    expect(traceFr).not.toContain('Reden:');
  });

  it('7) ConventionManagerView, ConventieBibliotheekView, HandHistoryView & TournamentTraining honneurs zijn vertaald in EN en FR', () => {
    const cmvEn = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <ConventionManagerView initieleWeergave="overzicht" />
      </I18nProvider>
    );
    expect(cmvEn).not.toContain('Kies &amp; Speel');
    expect(cmvEn).toContain('Select &amp; Play');

    const cmvFr = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <ConventionManagerView initieleWeergave="overzicht" />
      </I18nProvider>
    );
    expect(cmvFr).not.toContain('Kies &amp; Speel');
    expect(cmvFr).toContain('Choisir &amp; Jouer');

    const bibEn = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <ConventieBibliotheekView />
      </I18nProvider>
    );
    expect(bibEn).not.toContain('Standaard actief in:');
    expect(bibEn).not.toContain('Biedsequenties &amp; Regels');

    const bibFr = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <ConventieBibliotheekView />
      </I18nProvider>
    );
    expect(bibFr).not.toContain('Standaard actief in:');
    expect(bibFr).not.toContain('Biedsequenties &amp; Regels');

    const sampleRecord: HandHistoryRecord = {
      id: 'rec-1',
      timestamp: Date.now(),
      modus: 'Vrij spel',
      boardNumber: 1,
      gever: 'Noord',
      vulnerability: 'None',
      deal: parseDealFromPbn(
        'N:AKQ.KJ32.842.Q74 JT987.Q876.AK5.2 532.T9.JT6.AT985 64.A54.Q973.KJ63'
      ),
      biedverloop: [],
      slagen: [],
      contract: {
        bod: { bieder: 'south', niveau: 3, kleur: 'notrump' },
        declarer: 'south',
        isDouble: false,
        isRedouble: false,
        level: 3,
        suit: 'notrump',
      },
      contractString: '3SA',
      leider: 'Zuid',
      isRondgepast: false,
      uitkomstKaart: null,
      tricksMade: 9,
      score: 400,
      systeemNZ: { id: 'nbb-biedermeijer-groen', naam: 'NBB Groen' },
      systeemOW: { id: 'nbb-biedermeijer-groen', naam: 'NBB Groen' },
    };

    const hhEn = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <HandHistoryView
          onOpenInAnalysetafel={() => {}}
          onOpenInHandwerkplaats={() => {}}
          recordsOverride={[sampleRecord]}
        />
      </I18nProvider>
    );
    expect(hhEn).not.toContain('Vrij spel');

    const hhFr = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <HandHistoryView
          onOpenInAnalysetafel={() => {}}
          onOpenInHandwerkplaats={() => {}}
          recordsOverride={[sampleRecord]}
        />
      </I18nProvider>
    );
    expect(hhFr).not.toContain('Vrij spel');

    const ex = haalVoorbeeldToernooi('paren');
    const tour = createHistoricalTournamentFromPbn(ex!.pbnRaw, 'test-tour', 'Test');
    const ttEn = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <TournamentTraining tournament={tour} />
      </I18nProvider>
    );
    expect(ttEn).not.toContain('title="Wist alle gespeelde scores');
    expect(ttEn).not.toContain('title="Toernooi afsluiten"');

    const ttFr = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <TournamentTraining tournament={tour} />
      </I18nProvider>
    );
    expect(ttFr).not.toContain('title="Wist alle gespeelde scores');
    expect(ttFr).not.toContain('title="Toernooi afsluiten"');
  });
});
