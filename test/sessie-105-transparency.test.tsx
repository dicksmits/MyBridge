import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BiddingInspector } from '../src/ui/components/BiddingInspector';
import { PlayTable } from '../src/ui/components/PlayTable';
import type { BiddingTrace } from '../src/engine/bridge/tracing';
import type { Bid } from '../src/types/bidding';
import { BodType } from '../src/types/bidding';
import { Kleur as CardsKleur, Rang } from '../src/types/cards';

describe('Sessie 105 — Afronding Bied-transparantie & Rule Catalogus', () => {
  const sampleTrace: BiddingTrace = {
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
        ruleName: 'NBB Biedermeijer Groen 4 — Informatiedoublet',
        category: 'NBB_LESSON',
        matched: true,
      },
    ],
    selectedBid: {
      bid: 'Doublet',
      triggeringRuleId: 'NBB_GROEN_4_INFODOUBLET',
      humanExplanation: 'Informatiedoublet',
    },
    rejectedAlternativeBids: [],
  };

  const sampleBid: Bid = {
    type: BodType.Double,
    speler: 'east',
    trace: sampleTrace,
  };

  it('1. BiddingInspector toont Regelcatalogus tab met status-indicaties in Developer Mode', () => {
    const html = renderToStaticMarkup(
      <BiddingInspector
        trace={sampleTrace}
        bod={sampleBid}
        speler="Oost"
        isOpen={true}
        onClose={() => {}}
        mode="developer"
      />
    );

    // Tab voor Regelcatalogus moet aanwezig zijn
    expect(html).toContain('data-testid="tab-catalog"');
    expect(html).toContain('Regelcatalogus');
  });

  it('2. PlayTable HUD toont knop "Biedverloop & Traces" tijdens de afspelfase', () => {
    const dummyHand = [
      { kleur: CardsKleur.Schoppen, rang: Rang.Aas },
      { kleur: CardsKleur.Harten, rang: Rang.Heer },
    ];

    const html = renderToStaticMarkup(
      <PlayTable
        huidigeSlag={[]}
        handSpeler={dummyHand}
        aanDeBeurt="Noord"
        onSpeelKaart={() => {}}
        contract="1SA door Noord"
        onOpenBiedverloop={() => {}}
      />
    );

    expect(html).toContain('data-testid="open-biedverloop-hud-btn"');
    expect(html).toContain('Biedverloop &amp; Traces');
  });
});
