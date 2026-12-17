import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  VOORBEELD_BIEDSYSTEMEN,
  haalVoorbeeldBiedSysteem,
} from '../src/data/examplesRegistry';
import { ConventionManagerView } from '../src/ui/components/ConventionManagerView';
import { genereerConventieCatalogusMarkdown } from '../src/engine/systemCardHelpers';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';

describe('Sessie 391 (na Alpha 1.0.0) — Bridge TV (v1.12) Naamgeving op Biedsysteemschermen', () => {
  it('1. definieert in VOORBEELD_BIEDSYSTEMEN "Bridge TV (v1.12)" als titel en naam zonder "BridgeTV Standaard Hoog"', () => {
    const bridgeTv = haalVoorbeeldBiedSysteem('bridge-tv-v1-12');
    expect(bridgeTv).toBeDefined();
    expect(bridgeTv?.titel).toBe('Bridge TV (v1.12)');
    expect(bridgeTv?.naam).toBe('Bridge TV (v1.12)');
    expect(bridgeTv?.titel).not.toContain('BridgeTV');
    expect(bridgeTv?.titel).not.toContain('Standaard Hoog');

    const inRegistry = VOORBEELD_BIEDSYSTEMEN.find((s) => s.id === 'bridge-tv-v1-12');
    expect(inRegistry?.titel).toBe('Bridge TV (v1.12)');
    expect(inRegistry?.naam).toBe('Bridge TV (v1.12)');
  });

  it('2. toont op het Voorbeeldsystemen-scherm (ConventionManagerView) de kaart en tooltip met "Bridge TV (v1.12)" (NL/EN/FR)', () => {
    const talen = ['nl', 'en', 'fr'] as const;

    for (const taal of talen) {
      stelActieveTaalIn(taal);
      const html = renderToStaticMarkup(
        createElement(
          I18nProvider,
          { initieleTaal: taal },
          createElement(ConventionManagerView, {
            initieleWeergave: 'overzicht',
            initieleOverzichtTab: 'voorbeeldsystemen',
          })
        )
      );

      // Moet "Bridge TV (v1.12)" tonen
      expect(html).toContain('Bridge TV (v1.12)');
      // Mag nergens "BridgeTV Standaard Hoog" bevatten
      expect(html).not.toContain('BridgeTV Standaard Hoog');
      expect(html).not.toContain('BridgeTV');
    }
  });

  it('3. bevat in de gegenereerde en opgeslagen Conventie-Catalogus "Bridge TV (v1.12)" i.p.v. "BridgeTV Standaard Hoog v1.12"', () => {
    const markdown = genereerConventieCatalogusMarkdown('nl');
    expect(markdown).toContain(
      '- **`bridge-tv-v1-12`** (*Bridge TV (v1.12) — Simon de Wijs & Tim Verbeek*)'
    );
    expect(markdown).not.toContain('BridgeTV Standaard Hoog');

    const catalogusBestand = path.resolve(process.cwd(), 'docs/bidding/CONVENTIE_CATALOGUS.md');
    const bestandInhoud = fs.readFileSync(catalogusBestand, 'utf8');
    expect(bestandInhoud).toContain(
      '- **`bridge-tv-v1-12`** (*Bridge TV (v1.12) — Simon de Wijs & Tim Verbeek*)'
    );
    expect(bestandInhoud).not.toContain('BridgeTV Standaard Hoog');
  });
});
