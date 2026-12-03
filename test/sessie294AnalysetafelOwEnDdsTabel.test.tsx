import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BoardTable } from '../src/ui/BoardTable';
import { HandView } from '../src/ui/HandView';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { Kleur, Rang, type Deal, type Kaart } from '../src/types/cards';
import { clearGameHistory } from '../src/store/gameHistoryStore';
import { resetAnalyse } from '../src/store/analyseStore';

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

function maakTestDeal(): Deal {
  return {
    north: [
      k(Kleur.Schoppen, Rang.Aas),
      k(Kleur.Schoppen, Rang.Heer),
      k(Kleur.Schoppen, Rang.Vrouw),
      k(Kleur.Harten, Rang.Aas),
      k(Kleur.Harten, Rang.Heer),
      k(Kleur.Harten, Rang.Vrouw),
      k(Kleur.Ruiten, Rang.Aas),
      k(Kleur.Ruiten, Rang.Heer),
      k(Kleur.Ruiten, Rang.Vrouw),
      k(Kleur.Ruiten, Rang.Boer),
      k(Kleur.Klaveren, Rang.Aas),
      k(Kleur.Klaveren, Rang.Heer),
      k(Kleur.Klaveren, Rang.Vrouw),
    ],
    east: [
      k(Kleur.Schoppen, Rang.Boer),
      k(Kleur.Schoppen, Rang.Tien),
      k(Kleur.Schoppen, Rang.Negen),
      k(Kleur.Schoppen, Rang.Acht),
      k(Kleur.Schoppen, Rang.Zeven),
      k(Kleur.Harten, Rang.Boer),
      k(Kleur.Harten, Rang.Tien),
      k(Kleur.Harten, Rang.Negen),
      k(Kleur.Ruiten, Rang.Tien),
      k(Kleur.Ruiten, Rang.Negen),
      k(Kleur.Klaveren, Rang.Boer),
      k(Kleur.Klaveren, Rang.Tien),
      k(Kleur.Klaveren, Rang.Negen),
    ],
    south: [
      k(Kleur.Schoppen, Rang.Zes),
      k(Kleur.Schoppen, Rang.Vijf),
      k(Kleur.Schoppen, Rang.Vier),
      k(Kleur.Harten, Rang.Acht),
      k(Kleur.Harten, Rang.Zeven),
      k(Kleur.Harten, Rang.Zes),
      k(Kleur.Ruiten, Rang.Acht),
      k(Kleur.Ruiten, Rang.Zeven),
      k(Kleur.Ruiten, Rang.Zes),
      k(Kleur.Ruiten, Rang.Vijf),
      k(Kleur.Klaveren, Rang.Acht),
      k(Kleur.Klaveren, Rang.Zeven),
      k(Kleur.Klaveren, Rang.Zes),
    ],
    west: [
      k(Kleur.Schoppen, Rang.Drie),
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Harten, Rang.Vijf),
      k(Kleur.Harten, Rang.Vier),
      k(Kleur.Harten, Rang.Drie),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Vier),
      k(Kleur.Ruiten, Rang.Drie),
      k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Klaveren, Rang.Vijf),
      k(Kleur.Klaveren, Rang.Vier),
      k(Kleur.Klaveren, Rang.Drie),
      k(Kleur.Klaveren, Rang.Twee),
    ],
  };
}

describe('Sessie 294 — Analysetafel: kleursymbolen bij OW weg & DDS-tabel zonder horizontale scrollbalk', () => {
  beforeEach(() => {
    clearGameHistory();
    resetAnalyse();
    stelActieveTaalIn('nl');
  });

  it('1. Verwijdert de overbodige kleine kleursymbolen vóór de kleurrijen bij Oost en West (consistent met Noord/Zuid) met behoud van Zero Layout Shift', () => {
    const deal = maakTestDeal();
    for (const wind of ['West', 'Oost'] as const) {
      const hand = wind === 'West' ? deal.west : deal.east;
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <HandView hand={hand} windrichting={wind} compact={true} rustigeWeergave={true} />
        </I18nProvider>
      );

      // Geen los klein kleursymbool-span vóór de kaartrijen
      expect(html).not.toContain('w-4 shrink-0 text-center');
      const voorEersteKleurRij = html.split('data-testid="kleur-rij-schoppen"')[0];
      expect(voorEersteKleurRij).not.toContain('>♠<');
      expect(voorEersteKleurRij).not.toContain('>♥<');
      expect(voorEersteKleurRij).not.toContain('>♦<');
      expect(voorEersteKleurRij).not.toContain('>♣<');

      // Wel vaste rijhoogtes (Zero Layout Shift) en toegankelijkheidslabel per kleurgroep
      expect(html).toContain('min-h-[46px] sm:min-h-[54px] lg:min-h-[62px]');
      expect(html).toContain('data-suit-group="schoppen"');
      expect(html).toContain('data-testid="kleur-rij-schoppen"');
    }

    // Renonce toont nog steeds een rustige "-" zonder kleursymbool ervoor
    const renonceHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <HandView
          hand={[k(Kleur.Harten, Rang.Aas), k(Kleur.Klaveren, Rang.Heer)]}
          windrichting="Oost"
          compact={true}
          rustigeWeergave={true}
        />
      </I18nProvider>
    );
    expect(renonceHtml).not.toContain('w-4 shrink-0 text-center');
    expect(renonceHtml).toContain('>-<');
  });

  it('2. Gebruikt een licht versmalde speeltafel en bredere analysekolom op Desktop/Electron met behoud van verticale stapeling op kleinere viewports', () => {
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <BoardTable initialDeal={maakTestDeal()} initialAnalyseModus="trainer" />
      </I18nProvider>
    );

    // Nieuwe kolomverhouding: iets smallere tafel, bredere analysekolom (420px–450px)
    expect(html).toContain('grid-cols-1 xl:grid-cols-[minmax(0,1.65fr)_minmax(420px,450px)]');
    expect(html).not.toContain('xl:grid-cols-[minmax(0,1.95fr)_minmax(340px,380px)]');

    // Oost en West op de Analysetafel hebben geen overbodige kleursymbolen vóór de kaarten
    const westBlok = html
      .split('data-testid="kaartentafel-hand-west"')[1]
      .split('data-testid="actieve-slag-arena"')[0];
    const eastBlok = html
      .split('data-testid="kaartentafel-hand-east"')[1]
      .split('data-testid="kaartentafel-hand-south"')[0];
    expect(westBlok).not.toContain('w-4 shrink-0 text-center');
    expect(eastBlok).not.toContain('w-4 shrink-0 text-center');
  });

  it('3. Rendert de DDS-slagentabel volledig passend zonder horizontale scrollbalk (overflow-hidden + table-fixed + colgroup) in NL, EN en FR', () => {
    for (const { taal, saLabel, noordLabel } of [
      { taal: 'nl' as const, saLabel: 'SA', noordLabel: 'Noord' },
      { taal: 'en' as const, saLabel: 'NT', noordLabel: 'North' },
      { taal: 'fr' as const, saLabel: 'SA', noordLabel: 'Nord' },
    ]) {
      stelActieveTaalIn(taal);
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal={taal}>
          <BoardTable initialDeal={maakTestDeal()} initialAnalyseModus="trainer" />
        </I18nProvider>
      );

      expect(html).toContain('data-testid="dds-slagen-tabel-wrapper"');
      expect(html).toContain('data-testid="dds-slagen-tabel"');

      const wrapperChunk = html
        .split('data-testid="dds-slagen-tabel-wrapper"')[1]
        .split('</table>')[0];

      // Geen horizontale scrollbalk op de DDS-tabelcontainer
      const wrapperOpeningTag = html.match(
        /<div[^>]*data-testid="dds-slagen-tabel-wrapper"[^>]*>/
      )?.[0] ?? '';
      expect(wrapperOpeningTag).toContain('overflow-hidden');
      expect(wrapperOpeningTag).not.toContain('overflow-x-auto');

      // Vaste tabelverdeling met 6 proportionele kolommen en tabular-nums
      expect(wrapperChunk).toContain('w-full table-fixed text-center border-collapse');
      expect(wrapperChunk).toContain('<colgroup>');
      expect(wrapperChunk).toContain('tabular-nums');
      expect(wrapperChunk).toContain(`>${saLabel}<`);
      expect(wrapperChunk).toContain(noordLabel);
    }
  });
});
