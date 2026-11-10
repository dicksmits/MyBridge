import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { HandComposer } from '../src/ui/components/HandComposer';

describe('Sessie 91 — Hand & Scenario Composer UI & Preview', () => {
  it('1) HandComposer toont de invoervelden, speler-selectie en actieknoppen', () => {
    const html = renderToStaticMarkup(<HandComposer />);

    // Invoerscherm elementen
    expect(html).toContain('data-testid="composer-container"');
    expect(html).toContain('data-testid="composer-generate-btn"');
    expect(html).toContain('data-testid="composer-reset-btn"');
    expect(html).toContain('data-testid="kaartfixatie-matrix"');
  });

  it('2) HandComposer toont de instelmogelijkheden voor HCP en kleurlengten per speler', () => {
    const html = renderToStaticMarkup(<HandComposer />);

    // Speler tabs of secties (Noord, Oost, Zuid, West)
    expect(html).toContain('data-testid="speler-tab-north"');
    expect(html).toContain('data-testid="speler-tab-south"');
    expect(html).toContain('data-testid="speler-tab-east"');
    expect(html).toContain('data-testid="speler-tab-west"');

    // Invoervelden voor HCP en kleurlengte
    expect(html).toContain('data-testid="hcp-min-input"');
    expect(html).toContain('data-testid="hcp-max-input"');
    expect(html).toContain('data-testid="suit-length-inputs"');
  });

  it('3) HandComposer toont de kaartfixatie-matrix voor sleutelkaarten', () => {
    const html = renderToStaticMarkup(<HandComposer />);

    // Kaartfixatie-matrix
    expect(html).toContain('data-testid="kaartfixatie-matrix"');
    expect(html).toContain('data-testid="fix-kaart-schoppen-A"');
    expect(html).toContain('data-testid="fix-kaart-harten-H"');
  });

  it('4) HandComposer rendert de vierhanden-preview layout en actieknoppen na generatie', () => {
    const html = renderToStaticMarkup(
      <HandComposer
        onSpeelSpelState={() => {}}
        onOpenOpKaartentafel={() => {}}
      />
    );

    // Preview-container en actieknoppen
    expect(html).toContain('data-testid="composer-preview-container"');
    expect(html).toContain('data-testid="composer-start-session-btn"');
    expect(html).toContain('data-testid="composer-analyse-btn"');
  });
});
