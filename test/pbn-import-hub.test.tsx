import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PbnModal } from '../src/ui/components/PbnModal';
import { Header } from '../src/ui/Header';
import { importeerVanPbn } from '../src/engine/pbn';
import type { SpelState } from '../src/types/pbn';

describe('Sessie 80 Uitbreiding — Import- & BestandsHub', () => {
  const dummySpelState: SpelState = {
    event: 'Test Match',
    board: 1,
    dealer: 'N',
    vulnerable: 'None',
    deal: {
      north: [],
      east: [],
      south: [],
      west: [],
    },
  };

  it('1) Header toont de gerichte "Importeer Spel" knop in Zone 3', () => {
    const html = renderToStaticMarkup(
      <Header
        actieveTab="biedsystemen"
        onTabWissel={() => {}}
        onNieuwSpel={() => {}}
        onOpenPbn={() => {}}
      />
    );

    expect(html).toContain('data-testid="global-import-btn"');
    expect(html).toContain('Importeer Spel');
  });

  it('2) PbnModal is omgevormd tot pure BestandsHub (PBN, LIN, DLM) zonder export-tab', () => {
    const html = renderToStaticMarkup(
      <PbnModal
        isOpen={true}
        onClose={() => {}}
        huidigeSpelState={dummySpelState}
        onImporteerSpelState={() => {}}
      />
    );

    // Exporteer tabblad mag NIET meer aanwezig zijn in de globale hub
    expect(html).not.toContain('Exporteer PBN');

    // Import-hub titel en formaten (PBN, LIN, DLM) moeten wel aanwezig zijn
    expect(html).toContain('Bestandsuitlezer &amp; ImportHub');
    expect(html).toContain('PBN');
    expect(html).toContain('LIN');
    expect(html).toContain('DLM');
  });

  it('3) Importhub verwerkt een geldige PBN-tekst naar een gestructureerde SpelState', () => {
    const geldigePbn = `
[Event "WBF Championship"]
[Board "1"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:AKQJ.T98.765.432 T98.AKQJ.432.765 765.765.AKQJ.T98 432.432.T98.AKQJ"]
`;

    const state = importeerVanPbn(geldigePbn);
    expect(state).toBeDefined();
    expect(state.event).toBe('WBF Championship');
    expect(state.dealer).toBe('N');
    expect(state.deal.north).toHaveLength(13);
  });

  it('4) Importhub weigert ongeldige bestandsinvoer met een duidelijke Error', () => {
    expect(() => importeerVanPbn('Geen geldige bridge data')).toThrow(/Geen geldige PBN/);
  });
});
