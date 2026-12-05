import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { GameTable } from '../src/ui/components/GameTable';
import { parseDealFromPbn } from '../src/engine/double-dummy';
import type { FinalContract } from '../src/types/bidding';

const TEST_DEAL = parseDealFromPbn(
  'N:AKQ2.AK2.32.AKQ2 987.Q987.Q98.987 6543.6543.AKJ.65 JT.JT.T7654.JT43'
);

const HANDEN_NL = {
  Noord: TEST_DEAL.north,
  Oost: TEST_DEAL.east,
  Zuid: TEST_DEAL.south,
  West: TEST_DEAL.west,
};

const CONTRACT_3SA_ZUID: FinalContract = {
  level: 3,
  suit: 'notrump',
  declarer: 'south',
  isDouble: false,
  isRedouble: false,
  bod: { bieder: 'south', niveau: 3, kleur: 'notrump' },
};

function extractTopbarHtml(html: string): string {
  const start = html.indexOf('data-testid="speeltafel-compact-topbar"');
  expect(start).toBeGreaterThan(-1);
  const end = html.indexOf('data-testid="speeltafel-laken"', start);
  return end > start ? html.slice(start, end) : html.slice(start, start + 3000);
}

describe('Sessie 315 — Enkele "Terug naar toernooi"-knop in toernooiweergave (NL/EN/FR)', () => {
  it('1. Toont tijdens het bieden en spelen in toernooimodus slechts één terugknop in de topbar zonder dubbele terug-naar-toernooi-btn', () => {
    const viewports = [
      { width: 1440, height: 900, naam: 'Desktop' },
      { width: 768, height: 1024, naam: 'Tablet' },
      { width: 390, height: 844, naam: 'Mobile' },
    ];

    const talen = [
      {
        taal: 'nl' as const,
        verwacht: 'Terug naar Toernooi',
        duplicaat: 'Terug naar toernooi',
      },
      {
        taal: 'en' as const,
        verwacht: 'Back to Tournament',
        duplicaat: 'Back to tournament',
      },
      {
        taal: 'fr' as const,
        verwacht: 'Retour au Tournoi',
        duplicaat: 'Retour au tournoi',
      },
    ];

    for (const vp of viewports) {
      for (const tCfg of talen) {
        stelActieveTaalIn(tCfg.taal);
        for (const isSpelen of [false, true]) {
          const html = renderToStaticMarkup(
            <I18nProvider initieleTaal={tCfg.taal}>
              <GameTable
                initialHanden={HANDEN_NL}
                gever="Noord"
                vulnerability="None"
                boardNumber={1}
                autoStartVeiling={false}
                isToernooiModus={true}
                terugDoel="toernooi"
                mensPositie="West"
                spelerPaarNummer={6}
                initialFinalContract={isSpelen ? CONTRACT_3SA_ZUID : undefined}
                initialSlagenStand={isSpelen ? { nz: 2, ow: 1 } : undefined}
                onTerugNaarToernooi={() => {}}
                onTerugNaarOverzicht={() => {}}
                viewportOverride={{ width: vp.width, height: vp.height }}
              />
            </I18nProvider>
          );

          const topbar = extractTopbarHtml(html);

          // Precies één terugknop links in de compacte bovenbalk
          const terugBtnMatches = topbar.match(/data-testid="speeltafel-terug-btn"/g) ?? [];
          expect(
            terugBtnMatches,
            `${vp.naam} (${tCfg.taal}, spelen=${isSpelen}) moet precies 1 speeltafel-terug-btn hebben`
          ).toHaveLength(1);

          // De oude dubbele desktop-knop mag niet meer in de topbar van GameTable staan
          expect(
            topbar,
            `${vp.naam} (${tCfg.taal}) mag geen dubbele terug-naar-toernooi-btn in de topbar tonen`
          ).not.toContain('data-testid="terug-naar-toernooi-btn"');

          // Eenduidig label zonder duplicaat ernaast
          expect(topbar).toContain(tCfg.verwacht);
          expect(topbar).not.toContain(tCfg.duplicaat);
        }
      }
    }
  });

  it('2. Toont in Clubzitting- en Clubcompetitie-modus ook precies één terugknop in de topbar (geen dubbele knop)', () => {
    stelActieveTaalIn('nl');

    const clubzittingHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <GameTable
          initialHanden={HANDEN_NL}
          gever="Noord"
          vulnerability="None"
          boardNumber={1}
          autoStartVeiling={false}
          isToernooiModus={true}
          terugDoel="clubzitting"
          clubavondContext={{
            boardNumber: 1,
            boardIndex: 0,
            spelerPaarId: 'paar-6',
            spelerPaarLabel: 'Paar 6',
            spelerPaarNummer: 6,
            richting: 'EW',
            spelerPositieNl: 'West',
            toernooiTitel: 'Clubzitting Test',
            frequenties: [],
          }}
          onTerugNaarToernooi={() => {}}
          viewportOverride={{ width: 1440, height: 900 }}
        />
      </I18nProvider>
    );

    const clubzittingTopbar = extractTopbarHtml(clubzittingHtml);
    expect(clubzittingTopbar.match(/data-testid="speeltafel-terug-btn"/g) ?? []).toHaveLength(1);
    expect(clubzittingTopbar.match(/Terug naar de clubzitting<\/span>/g) ?? []).toHaveLength(1);
    expect(clubzittingTopbar).not.toContain('data-testid="terug-naar-toernooi-btn"');

    const competitieHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <GameTable
          initialHanden={HANDEN_NL}
          gever="Noord"
          vulnerability="None"
          boardNumber={1}
          autoStartVeiling={false}
          isToernooiModus={true}
          terugDoel="competitie"
          onTerugNaarToernooi={() => {}}
          viewportOverride={{ width: 1440, height: 900 }}
        />
      </I18nProvider>
    );

    const competitieTopbar = extractTopbarHtml(competitieHtml);
    expect(competitieTopbar).toContain('Terug naar Competitie');
    expect(competitieTopbar).not.toContain('data-testid="terug-naar-toernooi-btn"');
    expect(competitieTopbar).not.toContain('Terug naar toernooi');
  });

  it('3. Behoudt op het Resultaatscherm (ScoreScreen) de gele Overzicht-knop in toernooimodus naast de enkele topbar-terugknop', () => {
    stelActieveTaalIn('nl');
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <GameTable
          initialHanden={HANDEN_NL}
          gever="Noord"
          vulnerability="None"
          boardNumber={1}
          autoStartVeiling={false}
          isToernooiModus={true}
          terugDoel="toernooi"
          initialFinalContract={CONTRACT_3SA_ZUID}
          initialSlagenStand={{ nz: 9, ow: 4 }}
          initialResultaatGeopend={true}
          onTerugNaarToernooi={() => {}}
          onBekijkAnalyse={() => {}}
          viewportOverride={{ width: 1440, height: 900 }}
        />
      </I18nProvider>
    );

    const topbar = html.split('data-testid="speeltafel-compact-topbar"')[1]?.split('<!-- Midden')[0] ?? html;
    expect(topbar).not.toContain('Terug naar toernooi');
    expect(html).toContain('data-testid="speeltafel-terug-btn"');
    expect(html).toContain('data-testid="terug-naar-toernooi-btn"');
    expect(html).toContain('<span>Overzicht</span>');
  });
});
