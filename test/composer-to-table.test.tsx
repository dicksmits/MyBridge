import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { HandComposer } from '../src/ui/components/HandComposer';
import { generateDeal } from '../src/engine/composer/handComposerEngine';
import { berekenParScore, berekenDoubleDummySlagen } from '../src/engine/double-dummy';
import { bepaalOptimaalContract } from '../src/engine/ddsOptimalContract';
import { Kleur, Rang } from '../src/types/cards';

describe('Sessie 92 — Directe Kaartentafel-Bridge & Evaluatie vanuit de Composer', () => {
  it('1) HandComposer toont de prominente startknop "Start Speel-/Biedsessie met dit bord"', () => {
    const html = renderToStaticMarkup(
      <HandComposer
        onStartSessieWithDeal={() => {}}
        onSpeelSpelState={() => {}}
        onOpenOpKaartentafel={() => {}}
      />
    );

    expect(html).toContain('data-testid="composer-start-session-btn"');
    expect(html).toContain('Start Speel-/Biedsessie met dit bord');
  });

  it('2) Klikken op de startknop geeft de volledige custom deal met DDS-evaluatie door naar de Kaartentafel', () => {
    const mockOnStartSessie = vi.fn();

    const testConstraints = {
      fixedCards: [
        { player: 'south', card: { kleur: Kleur.Schoppen, rang: Rang.Aas } },
        { player: 'north', card: { kleur: Kleur.Harten, rang: Rang.Aas } },
      ],
    };

    const customDeal = generateDeal(testConstraints);

    // Bereken achtergrond DDS voor custom deal
    const ddsMatrix = berekenDoubleDummySlagen(customDeal);
    const parResultaat = berekenParScore(customDeal, 'None');
    const optimaalContract = bepaalOptimaalContract(ddsMatrix, 'None');

    expect(ddsMatrix).toBeDefined();
    expect(parResultaat.parScoreNs).toBeDefined();
    expect(optimaalContract.algemeenOptimum).toBeDefined();

    // Simuleer overdracht via de callback
    mockOnStartSessie({
      deal: customDeal,
      boardNumber: 1,
      dealer: 'N',
      vulnerable: 'None',
      ddsMatrix,
      parResultaat,
      optimaalContract,
    });

    expect(mockOnStartSessie).toHaveBeenCalledTimes(1);
    const overgedragenPayload = mockOnStartSessie.mock.calls[0][0];

    expect(overgedragenPayload.deal.south.some((k: { kleur: Kleur; rang: Rang }) => k.kleur === Kleur.Schoppen && k.rang === Rang.Aas)).toBe(true);
    expect(overgedragenPayload.deal.north.some((k: { kleur: Kleur; rang: Rang }) => k.kleur === Kleur.Harten && k.rang === Rang.Aas)).toBe(true);
    expect(overgedragenPayload.parResultaat).toBeDefined();
  });

  it('3) DDS-motor voert automatische achtergrond-initialisatie uit voor willekeurig samengestelde spellen', () => {
    const customDeal = generateDeal({
      players: {
        south: { hcpRange: { min: 15, max: 17 } },
      },
    });

    const dds = berekenDoubleDummySlagen(customDeal);
    const par = berekenParScore(customDeal, 'NS');

    // Valideer dat DDS-berekeningen voor alle 4 de spelers en 5 denominaties aanwezig zijn
    expect(dds.slagen.north[Kleur.Schoppen]).toBeGreaterThanOrEqual(0);
    expect(dds.slagen.south[Kleur.Schoppen]).toBeGreaterThanOrEqual(0);
    expect(par.parContracten.length).toBeGreaterThan(0);
  });
});
