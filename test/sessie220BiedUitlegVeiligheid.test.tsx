import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { BiddingAnalysisModal } from '../src/ui/components/BiddingAnalysisModal';
import { BiddingInspector } from '../src/ui/components/BiddingInspector';
import { BiddingTracePanel } from '../src/ui/components/BiddingTracePanel';
import { BodType, Kleur as BiedKleur, type Bid, type BiedContext } from '../src/types/bidding';
import { Kleur, Rang, type Hand } from '../src/types/cards';
import { genereerBiedAnalyse } from '../src/engine/biddingAnalysis';
import type { BiddingTrace } from '../src/engine/bridge/tracing';

const sampleHandOost: Hand = [
  { kleur: Kleur.Schoppen, rang: Rang.Aas },
  { kleur: Kleur.Schoppen, rang: Rang.Heer },
  { kleur: Kleur.Schoppen, rang: Rang.Vrouw },
  { kleur: Kleur.Harten, rang: Rang.Heer },
  { kleur: Kleur.Harten, rang: Rang.Boer },
  { kleur: Kleur.Harten, rang: Rang.Tien },
  { kleur: Kleur.Ruiten, rang: Rang.Vrouw },
  { kleur: Kleur.Ruiten, rang: Rang.Negen },
  { kleur: Kleur.Ruiten, rang: Rang.Acht },
  { kleur: Kleur.Klaveren, rang: Rang.Heer },
  { kleur: Kleur.Klaveren, rang: Rang.Vrouw },
  { kleur: Kleur.Klaveren, rang: Rang.Vier },
  { kleur: Kleur.Klaveren, rang: Rang.Twee },
];

const sampleHandNoord: Hand = [
  { kleur: Kleur.Schoppen, rang: Rang.Aas },
  { kleur: Kleur.Schoppen, rang: Rang.Heer },
  { kleur: Kleur.Harten, rang: Rang.Aas },
  { kleur: Kleur.Harten, rang: Rang.Vrouw },
  { kleur: Kleur.Ruiten, rang: Rang.Heer },
  { kleur: Kleur.Ruiten, rang: Rang.Boer },
  { kleur: Kleur.Klaveren, rang: Rang.Aas },
  { kleur: Kleur.Klaveren, rang: Rang.Heer },
  { kleur: Kleur.Klaveren, rang: Rang.Vrouw },
  { kleur: Kleur.Klaveren, rang: Rang.Tien },
  { kleur: Kleur.Klaveren, rang: Rang.Negen },
  { kleur: Kleur.Klaveren, rang: Rang.Acht },
  { kleur: Kleur.Klaveren, rang: Rang.Zeven },
];

const bid1SA: Bid = {
  type: BodType.Bod,
  niveau: 1,
  kleur: BiedKleur.SansAtout,
  uitleg: '1SA opening (15-17 HCP, gebalanceerd)',
};

const bid1S: Bid = {
  type: BodType.Bod,
  niveau: 1,
  kleur: BiedKleur.Schoppen,
  uitleg: '1♠ opening (12-19 HCP, 5+ kaart)',
};

const sampleTraceOost1SA: BiddingTrace = {
  seat: 'East',
  vulnerability: 'None',
  dealer: 'East',
  biddingPhase: 'opening',
  handEvaluation: {
    hcp: 16,
    distributionPoints: 1,
    totalPoints: 17,
    zarPoints: 32,
    playTricks: 7,
    distribution: [3, 3, 3, 4],
    longestSuitLength: 4,
    hasStopperInOpponentSuit: true,
  },
  auctionHistory: [],
  consideredRules: [
    {
      ruleId: 'opening-1sa-15-17',
      ruleName: '1SA Opening (15-17 HCP)',
      familieNaam: '1SA-Behandeling',
      matched: true,
      category: 'NBB_LESSON',
      status: 'MATCHED',
    },
  ],
  selectedBid: {
    bid: '1SA',
    triggeringRuleId: 'opening-1sa-15-17',
    triggeringRuleName: '1SA Opening (15-17 HCP)',
    familieNaam: '1SA-Behandeling',
    humanExplanation: '1SA opening (15-17 HCP, gebalanceerd)',
    alert: false,
  },
  rejectedAlternativeBids: [],
  systeemId: 'nbb-standaard-hoog',
  systeemNaam: 'NBB Standaard Hoog',
  isCustomSysteem: false,
};

const sampleTraceNoord1S: BiddingTrace = {
  ...sampleTraceOost1SA,
  seat: 'North',
  dealer: 'North',
  selectedBid: {
    bid: '1♠',
    triggeringRuleId: 'opening-1-schoppen',
    triggeringRuleName: '1♠ Opening',
    familieNaam: '5-Kaart Hoog',
    humanExplanation: '1♠ opening: 12-19 HCP met 5+ schoppen',
    alert: false,
  },
};

describe('Sessie 220: Bieduitleg Veiligheid & Verbergen Werkelijke Hand tijdens Spel (NL / EN / FR)', () => {
  it('1. Tegenstander-bod (Oost) tijdens actief spel: toont publieke uitleg per biedsysteem, maar VERBERGT werkelijke hand en exacte HCP (NL, EN, FR)', () => {
    const context: BiedContext = { biedverloop: [], isAanBod: true, isGedoubleerd: false, isRegedoubleerd: false };
    const analyseOost = genereerBiedAnalyse(bid1SA, sampleHandOost, context, 'Oost');

    // Nederlands (NL)
    stelActieveTaalIn('nl');
    const htmlNl = renderToStaticMarkup(
      <I18nProvider>
        <BiddingAnalysisModal
          analyse={analyseOost}
          bod={{ ...bid1SA, trace: sampleTraceOost1SA }}
          onClose={() => {}}
          isSpelVoltooid={false}
          mensPositie="Zuid"
          tegenstandersSysteemNaam="NBB Standaard Hoog"
        />
      </I18nProvider>
    );

    // Moet publieke uitleg van tegenstander tonen
    expect(htmlNl).toContain('Bieduitleg Tegenstander');
    expect(htmlNl).toContain('Oost');
    expect(htmlNl).toContain('1SA');
    expect(htmlNl).toContain('NBB Standaard Hoog');
    expect(htmlNl).toContain('15-17 HCP');

    // MAG NOOIT werkelijke kaarten of exacte scorecard tonen tijdens actief spel
    expect(htmlNl).not.toContain('Hand-Evaluatie Scorekaart');
    expect(htmlNl).not.toContain('Milton Work HCP');
    expect(htmlNl).not.toContain('Zar-score');
    expect(htmlNl).not.toContain('Hand van Oost');
    expect(htmlNl).toContain('Werkelijke kaarten en handwaardering zijn tijdens het spel geheim');

    // Engels (EN)
    stelActieveTaalIn('en');
    const htmlEn = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <BiddingAnalysisModal
          analyse={analyseOost}
          bod={{ ...bid1SA, trace: sampleTraceOost1SA }}
          onClose={() => {}}
          isSpelVoltooid={false}
          mensPositie="Zuid"
          tegenstandersSysteemNaam="NBB Standaard Hoog"
        />
      </I18nProvider>
    );
    expect(htmlEn).toContain('Opponent Call Explanation');
    expect(htmlEn).toContain('East');
    expect(htmlEn).toContain('1NT');
    expect(htmlEn).not.toContain('Hand Evaluation Scorecard');
    expect(htmlEn).toContain('Actual cards and private hand evaluation are secret');

    // Frans (FR)
    stelActieveTaalIn('fr');
    const htmlFr = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <BiddingAnalysisModal
          analyse={analyseOost}
          bod={{ ...bid1SA, trace: sampleTraceOost1SA }}
          onClose={() => {}}
          isSpelVoltooid={false}
          mensPositie="Zuid"
          tegenstandersSysteemNaam="NBB Standaard Hoog"
        />
      </I18nProvider>
    );
    expect(htmlFr).toContain('Explication de l’enchère adverse');
    expect(htmlFr).toContain('Est');
    expect(htmlFr).toContain('1SA');
    expect(htmlFr).not.toContain('Fiche d’évaluation de la main');
    expect(htmlFr).toContain('Les cartes réelles et l’évaluation de la main sont secrètes');
  });

  it('2. Partner-bod (Noord) tijdens actief spel: toont GEEN systeem-uitleg en GEEN handkaarten (neutrale bridge-regel melding in NL, EN, FR)', () => {
    const context: BiedContext = { biedverloop: [], isAanBod: true, isGedoubleerd: false, isRegedoubleerd: false };
    const analyseNoord = genereerBiedAnalyse(bid1S, sampleHandNoord, context, 'Noord');

    // NL
    stelActieveTaalIn('nl');
    const htmlNl = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <BiddingAnalysisModal
          analyse={analyseNoord}
          bod={{ ...bid1S, trace: sampleTraceNoord1S }}
          onClose={() => {}}
          isSpelVoltooid={false}
          mensPositie="Zuid"
        />
      </I18nProvider>
    );
    expect(htmlNl).toContain('Noord');
    expect(htmlNl).toContain('Eigen partij');
    expect(htmlNl).toContain('geen geheugensteun of toelichting van eigen systeemafspraken toegestaan');
    expect(htmlNl).not.toContain('Hand-Evaluatie Scorekaart');
    expect(htmlNl).not.toContain('Milton Work HCP');
    expect(htmlNl).not.toContain('12-19 HCP met 5+ schoppen');

    // EN
    stelActieveTaalIn('en');
    const htmlEn = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <BiddingAnalysisModal
          analyse={analyseNoord}
          bod={{ ...bid1S, trace: sampleTraceNoord1S }}
          onClose={() => {}}
          isSpelVoltooid={false}
          mensPositie="Zuid"
        />
      </I18nProvider>
    );
    expect(htmlEn).toContain('Own partnership');
    expect(htmlEn).toContain('memory aids and explanations of own partnership agreements are not permitted');
    expect(htmlEn).not.toContain('Hand Evaluation Scorecard');

    // FR
    stelActieveTaalIn('fr');
    const htmlFr = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <BiddingAnalysisModal
          analyse={analyseNoord}
          bod={{ ...bid1S, trace: sampleTraceNoord1S }}
          onClose={() => {}}
          isSpelVoltooid={false}
          mensPositie="Zuid"
        />
      </I18nProvider>
    );
    expect(htmlFr).toContain('Propre camp');
    expect(htmlFr).toContain('aucun aide-mémoire ni explication des conventions de son propre camp');
    expect(htmlFr).not.toContain('Fiche d’évaluation de la main');
  });

  it('3. Na afloop van het spel (isSpelVoltooid: true): toont volledige handkaarten, HCP en scorecard voor ALLE spelers', () => {
    stelActieveTaalIn('nl');
    const context: BiedContext = { biedverloop: [], isAanBod: true, isGedoubleerd: false, isRegedoubleerd: false };
    const analyseOost = genereerBiedAnalyse(bid1SA, sampleHandOost, context, 'Oost');

    const htmlVoltooid = renderToStaticMarkup(
      <I18nProvider>
        <BiddingAnalysisModal
          analyse={analyseOost}
          bod={{ ...bid1SA, trace: sampleTraceOost1SA }}
          onClose={() => {}}
          isSpelVoltooid={true}
          mensPositie="Zuid"
        />
      </I18nProvider>
    );

    // Nu moet de volledige scorecard inclusief kaarten en HCP wél zichtbaar zijn
    expect(htmlVoltooid).toContain('Hand-Evaluatie Scorekaart');
    expect(htmlVoltooid).toContain('Milton Work HCP');
    expect(htmlVoltooid).toContain('Zar-score');
    expect(htmlVoltooid).toContain('Hand van Oost');
    expect(htmlVoltooid).toContain('♠');
    expect(htmlVoltooid).toContain('A H V');
  });

  it('4. BiddingInspector en BiddingTracePanel respecteren dezelfde geheimhouding tijdens actief spel', () => {
    stelActieveTaalIn('nl');

    // BiddingInspector tijdens actief spel voor een tegenstander
    const htmlInspector = renderToStaticMarkup(
      <I18nProvider>
        <BiddingInspector
          trace={sampleTraceOost1SA}
          bod={bid1SA}
          speler="Oost"
          isOpen={true}
          onClose={() => {}}
          mode="trainer"
          isSpelVoltooid={false}
          mensPositie="Zuid"
        />
      </I18nProvider>
    );
    // In tab evaluation mag tijdens actief spel geen exacte handevaluatie staan
    expect(htmlInspector).toContain('1SA');
    expect(htmlInspector).toContain('Werkelijke kaarten en handwaardering zijn tijdens het spel geheim');

    // BiddingTracePanel tijdens actief spel voor een tegenstander
    const htmlTracePanel = renderToStaticMarkup(
      <I18nProvider>
        <BiddingTracePanel
          enabled={true}
          trace={sampleTraceOost1SA}
          isSpelVoltooid={false}
          mensPositie="Zuid"
        />
      </I18nProvider>
    );
    expect(htmlTracePanel).toContain('Werkelijke kaarten en handwaardering zijn tijdens het spel geheim');
    expect(htmlTracePanel).not.toContain('32 ZAR');
  });
});
