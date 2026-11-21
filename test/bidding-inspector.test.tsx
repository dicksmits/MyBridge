import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BiddingInspector } from '../src/ui/components/BiddingInspector';
import type { BiddingTrace } from '../src/engine/bridge/tracing';
import type { Bid } from '../src/types/bidding';
import { BodType, Kleur as BiedKleur } from '../src/types/bidding';

describe('Sessie 103 — Inspection & Traceability Suite (Fase 2: Bidding Inspector)', () => {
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
      {
        ruleId: 'NBB_GROEN_4_VOLG_NT',
        ruleName: 'NBB Biedermeijer Groen 4 — 1SA-volgbod',
        category: 'NBB_LESSON',
        matched: false,
        rejectionReason: 'Ontbrekende dekking / stop in de geopende kleur van tegenpartij',
      },
      {
        ruleId: 'CONV_LEBENSOHL',
        ruleName: 'Lebensohl na 1SA-opening met vijandelijke storing',
        category: 'DEFENSIVE_CONVENTION',
        matched: false,
        rejectionReason: 'Niet van toepassing',
      },
    ],
    selectedBid: {
      bid: 'Doublet',
      triggeringRuleId: 'NBB_GROEN_4_INFODOUBLET',
      humanExplanation: 'Informatiedoublet: 14 HCP met kortheid in de openingskleur en tolerantie voor alle ongeboden kleuren.',
    },
    rejectedAlternativeBids: [
      {
        bid: 'Pas',
        reason: 'Onacceptabel met 13+ HCP en uitstekende verdeling voor de overige kleuren.',
      },
    ],
  };

  const sampleBid: Bid = {
    type: BodType.Double,
    speler: 'east',
    trace: sampleTrace,
  };

  it('rendert niets wanneer trace niet aanwezig is en developerMode/trainerMode uit staat', () => {
    const html = renderToStaticMarkup(
      <BiddingInspector
        trace={null}
        bod={null}
        isOpen={true}
        onClose={() => {}}
        mode="off"
      />
    );
    expect(html).toBe('');
  });

  it('rendert Bidding Inspector correct in Trainer Mode met menselijke uitleg en samenvatting', () => {
    const html = renderToStaticMarkup(
      <BiddingInspector
        trace={sampleTrace}
        bod={sampleBid}
        speler="Oost"
        isOpen={true}
        onClose={() => {}}
        mode="trainer"
      />
    );

    // Bevat header en trainer badge
    expect(html).toContain('Biedinspector');
    expect(html).toContain('Trainer Modus');
    expect(html).toContain('Oost');
    expect(html).toContain('Doublet');

    // Bevat menselijke educatieve uitleg
    expect(html).toContain('Informatiedoublet: 14 HCP');
    expect(html).toContain('NBB Biedermeijer Groen 4');

    // Bevat hand-evaluatie samenvatting (HCP, ZAR en verdeling)
    expect(html).toContain('14');
    expect(html).toContain('ZAR');
    expect(html).toContain('29');
    expect(html).toContain('4-1-4-4');
  });

  it('rendert Bidding Inspector in Developer Mode met volledige rule hierarchy en rejection reasons', () => {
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

    // Bevat Developer badge
    expect(html).toContain('Developer Mode');
    expect(html).toContain('triggeringRuleId');
    expect(html).toContain('NBB_GROEN_4_INFODOUBLET');

    // Toont alle overwogen regels en afwijzingen
    expect(html).toContain('NBB_GROEN_4_VOLG_NT');
    expect(html).toContain('Ontbrekende dekking / stop');
    expect(html).toContain('CONV_LEBENSOHL');

    // Toont afgewezen alternatieve biedingen
    expect(html).toContain('Onacceptabel met 13+ HCP');

    // Toont technische hand-evaluatie details
    expect(html).toContain('playTricks');
    expect(html).toContain('5');
    expect(html).toContain('zarPoints');
    expect(html).toContain('29');
    expect(html).toContain('hasStopperInOpponentSuit');
  });

  it('ondersteunt navigatie of wisselen tussen biedingen in veilinghistorie', () => {
    const biedingen: Bid[] = [
      {
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Harten,
        speler: 'north',
      },
      sampleBid,
    ];

    const html = renderToStaticMarkup(
      <BiddingInspector
        trace={sampleTrace}
        bod={sampleBid}
        biedingen={biedingen}
        actieveIndex={1}
        onSelectIndex={() => {}}
        speler="Oost"
        isOpen={true}
        onClose={() => {}}
        mode="developer"
      />
    );

    expect(html).toContain('Bod 2/2');
  });

  it('rendert inspectiemodus-knoppen in PlayerPreferencesModal', async () => {
    const { PlayerPreferencesModal } = await import('../src/ui/components/PlayerPreferencesModal');
    const html = renderToStaticMarkup(
      <PlayerPreferencesModal
        onSave={() => {}}
        onClose={() => {}}
        initieleTab="niveau"
      />
    );

    expect(html).toContain('Bied- &amp; Speelniveau');
    expect(html).toContain('Speler');
    expect(html).not.toContain('Uitgeschakeld');
    expect(html).toContain('data-testid="inspectiemodus-option-off"');
    expect(html).toContain('data-testid="inspectiemodus-option-trainer"');
    expect(html).toContain('data-testid="inspectiemodus-option-developer"');
  });
});
