import { describe, it, expect, vi } from 'vitest';
import {
  VOORBEELD_BIEDSYSTEMEN,
  VOORBEELD_TOERNOOIEN,
  VOORBEELD_PBN_WERKPLAATS,
  haalVoorbeeldBiedSysteem,
  haalVoorbeeldToernooi,
  downloadVoorbeeldBestand,
  downloadVoorbeeldBiedSysteem,
} from '../src/data/examplesRegistry';
import { valideerBiedSysteemData } from '../src/engine/biddingValidator';
import { ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES } from '../src/data/bidding';
import { createHistoricalTournamentFromPbn } from '../src/engine/tournament/historicalTournament';
import { importeerPbnVoorWerkplaats } from '../src/engine/composer/pbnWorkshop';

describe('Opdracht 176 — Examples Registry (HTTPS / Bundled)', () => {
  it('1. Biedsystemen Registry: bevat Bridge TV en Precision met geldige data en metadata', () => {
    expect(VOORBEELD_BIEDSYSTEMEN.length).toBeGreaterThanOrEqual(2);

    const bridgeTv = haalVoorbeeldBiedSysteem('bridge-tv-v1-12');
    expect(bridgeTv).toBeDefined();
    expect(bridgeTv?.id).toBe('bridge-tv-v1-12');
    expect(bridgeTv?.naam).toContain('Bridge');
    expect(bridgeTv?.bestandsnaam).toBe('bridge-tv.json');
    expect(bridgeTv?.jsonString).toContain('bridge-tv-v1-12');

    const validatieBridgeTv = valideerBiedSysteemData({
      systeem: bridgeTv!.data,
      regels: ALLE_BASIS_REGELS,
      families: ALLE_BASIS_FAMILIES,
    });
    expect(validatieBridgeTv.isGeldig).toBe(true);

    const precision = haalVoorbeeldBiedSysteem('modern-standard-precision');
    expect(precision).toBeDefined();
    expect(precision?.id).toBe('modern-standard-precision');
    expect(precision?.naam).toContain('Precision');
    expect(precision?.bestandsnaam).toBe('precision.json');
    expect(precision?.jsonString).toContain('modern-standard-precision');
    expect(precision?.attributie).toBeDefined();

    const validatiePrecision = valideerBiedSysteemData({
      systeem: precision!.data,
      regels: ALLE_BASIS_REGELS,
      families: ALLE_BASIS_FAMILIES,
    });
    expect(validatiePrecision.isGeldig).toBe(true);
  });

  it('2. Toernooien Registry: bevat paren- en viertallentoernooien die zonder fs direct parsen', () => {
    expect(VOORBEELD_TOERNOOIEN.length).toBeGreaterThanOrEqual(2);

    const paren = haalVoorbeeldToernooi('paren');
    expect(paren).toBeDefined();
    expect(paren?.type).toBe('paren');
    expect(paren?.bestandsnaam).toBe('voorbeeld-paren-clubavond.pbn');
    expect(paren?.pbnRaw).toContain('[Event');

    const parsedParen = createHistoricalTournamentFromPbn(paren!.pbnRaw, paren!.id);
    expect(parsedParen.boards.length).toBeGreaterThan(0);
    expect(parsedParen.title).toBeTruthy();

    const viertallen = haalVoorbeeldToernooi('viertallen');
    expect(viertallen).toBeDefined();
    expect(viertallen?.type).toBe('viertallen');
    expect(viertallen?.bestandsnaam).toBe('voorbeeld-viertallen-imp.pbn');
    expect(viertallen?.pbnRaw).toContain('[Event');

    const parsedViertallen = createHistoricalTournamentFromPbn(viertallen!.pbnRaw, viertallen!.id);
    expect(parsedViertallen.boards.length).toBeGreaterThan(0);
  });

  it('3. Handwerkplaats PBN Registry: voorbeelden kunnen direct als werkplaatsspellen ingeladen worden', () => {
    expect(VOORBEELD_PBN_WERKPLAATS.length).toBeGreaterThanOrEqual(1);
    const voorbeeld = VOORBEELD_PBN_WERKPLAATS[0];
    expect(voorbeeld.pbnRaw.length).toBeGreaterThan(50);

    const spellen = importeerPbnVoorWerkplaats(voorbeeld.pbnRaw);
    expect(spellen.length).toBeGreaterThan(0);
    expect(spellen[0].deal).toBeDefined();
    expect(spellen[0].boardNumber).toBeGreaterThanOrEqual(1);
  });

  it('4. Download helpers: downloaden werkt browser-veilig zonder runtime exceptions', () => {
    const createObjectURLMock = vi.fn().mockReturnValue('blob:mock-url');
    const revokeObjectURLMock = vi.fn();
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;
    URL.createObjectURL = createObjectURLMock;
    URL.revokeObjectURL = revokeObjectURLMock;

    try {
      expect(() => {
        downloadVoorbeeldBestand('{"test": true}', 'test.json', 'application/json');
      }).not.toThrow();

      expect(() => {
        downloadVoorbeeldBiedSysteem('modern-standard-precision');
      }).not.toThrow();
    } finally {
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
    }
  });

  it('5. UI integratie: toont voorbeeldsystemen inladen + Download JSON en PBN-knoppen op toernooischerm en handwerkplaats', async () => {
    const { createElement } = await import('react');
    const { renderToStaticMarkup } = await import('react-dom/server');
    const { ConventionManagerView } = await import('../src/ui/components/ConventionManagerView');
    const { TournamentView } = await import('../src/ui/TournamentView');
    const { HandComposer } = await import('../src/ui/components/HandComposer');

    // 1. ConventionManagerView (Tab 2: Voorbeeldsystemen)
    const defaultConventionHtml = renderToStaticMarkup(
      createElement(ConventionManagerView, { initieleWeergave: 'overzicht' })
    );
    expect(defaultConventionHtml).toContain('data-testid="overzicht-tab-voorbeeldsystemen"');

    const conventionHtml = renderToStaticMarkup(
      createElement(ConventionManagerView, {
        initieleWeergave: 'overzicht',
        initieleOverzichtTab: 'voorbeeldsystemen',
      })
    );
    expect(conventionHtml).toContain('data-testid="sectie-voorbeeldsystemen"');
    expect(conventionHtml).toContain('Voorbeeldsystemen inladen');
    expect(conventionHtml).toContain('data-testid="btn-laad-voorbeeld-precision"');
    expect(conventionHtml).toContain('data-testid="btn-download-voorbeeld-precision"');
    expect(conventionHtml).toContain('data-testid="btn-laad-voorbeeld-bridge-tv"');
    expect(conventionHtml).toContain('data-testid="btn-download-voorbeeld-bridge-tv"');
    expect(conventionHtml).toContain('Download JSON');

    // 2. TournamentView (gebruikt sinds Sessie 301 de manifest-keuzelijst i.p.v. de dubbele voettekstknoppen)
    const tournamentHtml = renderToStaticMarkup(createElement(TournamentView));
    expect(tournamentHtml).toContain('data-testid="sample-tournaments-list"');
    expect(tournamentHtml).not.toContain('data-testid="btn-laad-voorbeeldtoernooi"');
    expect(tournamentHtml).not.toContain('data-testid="btn-laad-voorbeeld-viertallen"');

    // 3. HandComposer
    const composerHtml = renderToStaticMarkup(createElement(HandComposer));
    expect(composerHtml).toContain('data-testid="werkplaats-pbn-voorbeeld-btn"');
    expect(composerHtml).toContain('data-testid="werkplaats-pbn-download-voorbeeld-btn"');
    expect(composerHtml).toContain('Voorbeeldspellen laden');
  });
});

