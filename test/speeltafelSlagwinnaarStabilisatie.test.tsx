import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Kleur, Rang, type Card } from '../src/types/cards';
import { PlayTable } from '../src/ui/components/PlayTable';
import { I18nProvider } from '../src/i18n';

function maakTestKaart(kleur: Kleur, rang: Rang): Card {
  return { kleur, rang };
}

function maakTestHanden(): Record<'Noord' | 'Oost' | 'Zuid' | 'West', Card[]> {
  const rangen = [
    Rang.Aas, Rang.Heer, Rang.Vrouw, Rang.Boer, Rang.Tien,
    Rang.Negen, Rang.Acht, Rang.Zeven, Rang.Zes, Rang.Vijf,
    Rang.Vier, Rang.Drie, Rang.Twee,
  ];

  return {
    Noord: [
      maakTestKaart(Kleur.Schoppen, Rang.Aas),
      maakTestKaart(Kleur.Schoppen, Rang.Heer),
      maakTestKaart(Kleur.Schoppen, Rang.Vrouw),
      maakTestKaart(Kleur.Harten, Rang.Aas),
      maakTestKaart(Kleur.Harten, Rang.Heer),
      maakTestKaart(Kleur.Harten, Rang.Vrouw),
      maakTestKaart(Kleur.Ruiten, Rang.Aas),
      maakTestKaart(Kleur.Ruiten, Rang.Heer),
      maakTestKaart(Kleur.Ruiten, Rang.Vrouw),
      maakTestKaart(Kleur.Klaveren, Rang.Aas),
      maakTestKaart(Kleur.Klaveren, Rang.Heer),
      maakTestKaart(Kleur.Klaveren, Rang.Vrouw),
      maakTestKaart(Kleur.Klaveren, Rang.Boer),
    ],
    Oost: rangen.map((r) => maakTestKaart(Kleur.Harten, r)),
    Zuid: rangen.map((r) => maakTestKaart(Kleur.Ruiten, r)),
    West: rangen.map((r) => maakTestKaart(Kleur.Klaveren, r)),
  };
}

describe('Sessie 242 — Speeltafel Slagwinnaar-stabilisatie & Visuele Indicatie bij Spelersvak (NL/EN/FR)', () => {
  it.each([
    {
      taal: 'nl' as const,
      verwachtBadge: 'Slag gewonnen',
    },
    {
      taal: 'en' as const,
      verwachtBadge: 'Trick won',
    },
    {
      taal: 'fr' as const,
      verwachtBadge: 'Levée remportée',
    },
  ])(
    'toont visuele slagwinnaar-indicatie ($verwachtBadge) direct op het spelersvak van de winnaar in $taal',
    ({ taal, verwachtBadge }) => {
      const handen = maakTestHanden();

      // Slag waarin Noord wint met Schoppen Aas (voorgespeelde kleur)
      const slagNoordWint = [
        { speler: 'West', kaart: { kleur: Kleur.Schoppen, rang: Rang.Twee } },
        { speler: 'Noord', kaart: { kleur: Kleur.Schoppen, rang: Rang.Aas } },
        { speler: 'Oost', kaart: { kleur: Kleur.Schoppen, rang: Rang.Heer } },
        { speler: 'Zuid', kaart: { kleur: Kleur.Schoppen, rang: Rang.Vrouw } },
      ];

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal={taal}>
          <PlayTable
            huidigeSlag={slagNoordWint}
            handSpeler={handen.Zuid}
            aanDeBeurt="West"
            onSpeelKaart={() => {}}
            troef={Kleur.Schoppen}
            alleHanden={handen}
            slagenStand={{ nz: 1, ow: 0 }}
            contract="4♠"
            leider="Zuid"
            dummy="Noord"
            isDummyOpen={true}
            onVolgendeSlag={() => {}}
            isMobielOfTablet={false}
          />
        </I18nProvider>
      );

      // Boven (Noord) moet gemarkeerd zijn als slagwinnaar met data-winnaar-seat="true" en het badge bevatten
      const bovenSeatBlok = html.split('data-seat-positie="boven"')[1].split('data-seat-positie="links"')[0];
      expect(bovenSeatBlok).toContain('data-winnaar-seat="true"');
      expect(bovenSeatBlok).toContain(verwachtBadge);

      // Links (West), Rechts (Oost) en Onder (Zuid) mogen NIET als winnaar gemarkeerd zijn
      const linksSeatBlok = html.split('data-seat-positie="links"')[1].split('data-testid="centrale-slag-box"')[0];
      expect(linksSeatBlok).not.toContain('data-winnaar-seat="true"');
      expect(linksSeatBlok).not.toContain(verwachtBadge);

      const rechtsSeatBlok = html.split('data-seat-positie="rechts"')[1].split('data-seat-positie="onder"')[0];
      expect(rechtsSeatBlok).not.toContain('data-winnaar-seat="true"');
      expect(rechtsSeatBlok).not.toContain(verwachtBadge);

      const onderSeatBlok = html.split('data-seat-positie="onder"')[1];
      expect(onderSeatBlok).not.toContain('data-winnaar-seat="true"');
      expect(onderSeatBlok).not.toContain(verwachtBadge);
    }
  );

  it('toont visuele slagwinnaar-indicatie op Zuid wanneer Zuid de slag wint', () => {
    const handen = maakTestHanden();

    // Slag waarin Zuid wint met Klaveren Aas
    const slagZuidWint = [
      { speler: 'West', kaart: { kleur: Kleur.Klaveren, rang: Rang.Twee } },
      { speler: 'Noord', kaart: { kleur: Kleur.Klaveren, rang: Rang.Drie } },
      { speler: 'Oost', kaart: { kleur: Kleur.Klaveren, rang: Rang.Vier } },
      { speler: 'Zuid', kaart: { kleur: Kleur.Klaveren, rang: Rang.Aas } },
    ];

    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <PlayTable
          huidigeSlag={slagZuidWint}
          handSpeler={handen.Zuid}
          aanDeBeurt="West"
          onSpeelKaart={() => {}}
          troef={Kleur.Klaveren}
          alleHanden={handen}
          slagenStand={{ nz: 1, ow: 0 }}
          contract="5♣"
          leider="Zuid"
          dummy="Noord"
          isDummyOpen={true}
          onVolgendeSlag={() => {}}
          isMobielOfTablet={false}
        />
      </I18nProvider>
    );

    const onderSeatBlok = html.split('data-seat-positie="onder"')[1];
    expect(onderSeatBlok).toContain('data-winnaar-seat="true"');
    expect(onderSeatBlok).toContain('Slag gewonnen');

    const bovenSeatBlok = html.split('data-seat-positie="boven"')[1].split('data-seat-positie="links"')[0];
    expect(bovenSeatBlok).not.toContain('data-winnaar-seat="true"');
  });

  it('behoudt een vaste niet-verspringende ruimte voor centrale-slag-box zonder layoutherschikking', () => {
    const handen = maakTestHanden();

    // 1. Speeltafel met lege slag
    const htmlLeeg = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <PlayTable
          huidigeSlag={[]}
          handSpeler={handen.Zuid}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
          alleHanden={handen}
          contract="4♥ door Zuid"
          slagenStand={{ nz: 0, ow: 0 }}
          isMobielOfTablet={false}
        />
      </I18nProvider>
    );

    // 2. Speeltafel met voltooide slag (4 kaarten)
    const htmlVoltooid = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <PlayTable
          huidigeSlag={[
            { speler: 'West', kaart: { kleur: Kleur.Harten, rang: Rang.Twee } },
            { speler: 'Noord', kaart: { kleur: Kleur.Harten, rang: Rang.Drie } },
            { speler: 'Oost', kaart: { kleur: Kleur.Harten, rang: Rang.Aas } },
            { speler: 'Zuid', kaart: { kleur: Kleur.Harten, rang: Rang.Vier } },
          ]}
          handSpeler={handen.Zuid}
          aanDeBeurt="Oost"
          onSpeelKaart={() => {}}
          alleHanden={handen}
          contract="4♥ door Zuid"
          slagenStand={{ nz: 0, ow: 1 }}
          onVolgendeSlag={() => {}}
          isMobielOfTablet={false}
        />
      </I18nProvider>
    );

    // centrale-slag-box behoudt vaste afmeting (w-60 shrink-0) zowel leeg als voltooid
    const slagBoxLeeg = htmlLeeg.split('data-testid="centrale-slag-box"')[1].split('data-seat-positie="rechts"')[0];
    const slagBoxVoltooid = htmlVoltooid.split('data-testid="centrale-slag-box"')[1].split('data-seat-positie="rechts"')[0];

    expect(slagBoxLeeg).toContain('w-60');
    expect(slagBoxLeeg).toContain('shrink-0');
    expect(slagBoxVoltooid).toContain('w-60');
    expect(slagBoxVoltooid).toContain('shrink-0');

    // Beide hebben de gereserveerde vaste hoogte h-7
    expect(slagBoxLeeg).toContain('h-7');
    expect(slagBoxVoltooid).toContain('h-7');
  });
});
