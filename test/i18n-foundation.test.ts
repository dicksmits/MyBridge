import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';
import { Kleur, Rang, type Kaart } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bieding, type BiedCall } from '../src/types/bidding';
import {
  t,
  stelActieveTaalIn,
  haalActieveTaalOp,
  I18nProvider,
  useTranslation,
  type OndersteundeTaal,
} from '../src/i18n';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  formatHonneur,
  formatKaart,
  formatBod,
  formatWindrichting,
} from '../src/i18n/bridgeFormat';
import {
  resolveBiedTekst,
  type BiedRegel,
  type BiedTekstVeld,
} from '../src/engine/biddingSchema';

describe('Sessie 133 — Lichtgewicht i18n-fundament (NL/EN/FR) & Bridge-notatieformatters', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  describe('1. Centrale i18n-laag (t, fallback naar NL, interpolatie & useTranslation)', () => {
    it('heeft Nederlands (nl) als standaardtaal en vertaalt basissleutels', () => {
      expect(haalActieveTaalOp()).toBe('nl');
      expect(t('algemeen.opslaan')).toBe('Opslaan');
      expect(t('navigatie.speeltafel')).toBe('Speeltafel');
      expect(t('biedsysteem.titel')).toBe('Biedsysteem & Systeemkaart');
    });

    it('vertaalt aanwezige sleutels in Engels (en) en Frans (fr)', () => {
      expect(t('algemeen.opslaan', undefined, 'en')).toBe('Save');
      expect(t('algemeen.opslaan', undefined, 'fr')).toBe('Enregistrer');
      expect(t('navigatie.toernooi', undefined, 'en')).toBe('Tournament');
      expect(t('navigatie.toernooi', undefined, 'fr')).toBe('Tournoi');
    });

    it('valt automatisch terug op Nederlands (nl) als een sleutel in en of fr nog ontbreekt', () => {
      // Simuleer ontbrekende sleutel in en.ts / fr.ts (vanaf Sessie 214 zijn productiesleutels 100% vertaald)
      const enFout = enVertalingen.foutmeldingen as Record<string, string>;
      const frFout = frVertalingen.foutmeldingen as Record<string, string>;
      const origEn = enFout.systeemAlleenLezen;
      const origFr = frFout.systeemAlleenLezen;
      delete enFout.systeemAlleenLezen;
      delete frFout.systeemAlleenLezen;
      try {
        const nlTekst = t('foutmeldingen.systeemAlleenLezen', undefined, 'nl');
        expect(nlTekst).toContain('alleen-lezen');
        expect(t('foutmeldingen.systeemAlleenLezen', undefined, 'en')).toBe(nlTekst);
        expect(t('foutmeldingen.systeemAlleenLezen', undefined, 'fr')).toBe(nlTekst);
      } finally {
        enFout.systeemAlleenLezen = origEn;
        frFout.systeemAlleenLezen = origFr;
      }
    });

    it('ondersteunt parameter-interpolatie ({param}) in alle talen en bij fallback', () => {
      expect(
        t('biedsysteem.opening1SA', { min: 15, max: 17 }, 'nl')
      ).toBe('1SA-opening (15-17 HCP)');
      expect(
        t('biedsysteem.opening1SA', { min: 15, max: 17 }, 'en')
      ).toBe('1NT opening (15-17 HCP)');
      expect(
        t('biedsysteem.opening1SA', { min: 15, max: 17 }, 'fr')
      ).toBe('Ouverture d\'1SA (15-17 PH)');

      // Fallback met interpolatie bij ontbrekende vertaling in fr
      const frFout = frVertalingen.foutmeldingen as Record<string, string>;
      const origFr = frFout.regelNietGevonden;
      delete frFout.regelNietGevonden;
      try {
        expect(
          t('foutmeldingen.regelNietGevonden', { id: 'stayman-2c' }, 'fr')
        ).toBe('Biedregel "stayman-2c" is niet gevonden.');
      } finally {
        frFout.regelNietGevonden = origFr;
      }
    });

    it('biedt een werkende I18nProvider en useTranslation React-hook', () => {
      function TestComponent() {
        const { taal, t: translate } = useTranslation();
        return React.createElement(
          'div',
          null,
          React.createElement('span', { 'data-testid': 'actieve-taal' }, taal),
          React.createElement(
            'span',
            { 'data-testid': 'vertaalde-knop' },
            translate('algemeen.opslaan')
          ),
          React.createElement(
            'span',
            { 'data-testid': 'fallback-tekst' },
            translate('foutmeldingen.systeemAlleenLezen')
          )
        );
      }

      const enFout = enVertalingen.foutmeldingen as Record<string, string>;
      const origEn = enFout.systeemAlleenLezen;
      delete enFout.systeemAlleenLezen;
      try {
        const htmlNl = renderToStaticMarkup(
          React.createElement(
            I18nProvider,
            { initieleTaal: 'nl' },
            React.createElement(TestComponent)
          )
        );
        expect(htmlNl).toContain('>nl<');
        expect(htmlNl).toContain('>Opslaan<');

        const htmlEn = renderToStaticMarkup(
          React.createElement(
            I18nProvider,
            { initieleTaal: 'en' },
            React.createElement(TestComponent)
          )
        );
        expect(htmlEn).toContain('>en<');
        expect(htmlEn).toContain('>Save<');
        expect(htmlEn).toContain('alleen-lezen');

        const htmlFr = renderToStaticMarkup(
          React.createElement(
            I18nProvider,
            { initieleTaal: 'fr' },
            React.createElement(TestComponent)
          )
        );
        expect(htmlFr).toContain('>fr<');
        expect(htmlFr).toContain('>Enregistrer<');
      } finally {
        enFout.systeemAlleenLezen = origEn;
      }
    });
  });

  describe('2. Taalafhankelijke Bridge-notatieformatters (bridgeFormat.ts)', () => {
    it('formatHonneur: formatteert honneurs per taal (H/V/B voor NL, K/Q/J voor EN, R/D/V voor FR)', () => {
      const talen: Record<OndersteundeTaal, [string, string, string, string]> = {
        nl: ['A', 'H', 'V', 'B'],
        en: ['A', 'K', 'Q', 'J'],
        fr: ['A', 'R', 'D', 'V'],
      };

      for (const [taal, verwacht] of Object.entries(talen) as Array<
        [OndersteundeTaal, [string, string, string, string]]
      >) {
        expect(formatHonneur(Rang.Aas, taal)).toBe(verwacht[0]);
        expect(formatHonneur(Rang.Heer, taal)).toBe(verwacht[1]);
        expect(formatHonneur(Rang.Vrouw, taal)).toBe(verwacht[2]);
        expect(formatHonneur(Rang.Boer, taal)).toBe(verwacht[3]);
      }

      // Tien en cijferkaarten blijven consistent
      expect(formatHonneur(Rang.Tien, 'nl')).toBe('10');
      expect(formatHonneur('T', 'en')).toBe('10');
      expect(formatHonneur(Rang.Negen, 'fr')).toBe('9');
    });

    it('formatKaart: formatteert Kaart-objecten en compacte kaartstrings naar NL, EN en FR', () => {
      const schoppenHeer: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Heer };
      const hartenVrouw: Kaart = { kleur: Kleur.Harten, rang: Rang.Vrouw };
      const ruitenBoer: Kaart = { kleur: Kleur.Ruiten, rang: Rang.Boer };
      const klaverenAas: Kaart = { kleur: Kleur.Klaveren, rang: Rang.Aas };

      expect(formatKaart(schoppenHeer, 'nl')).toBe('♠H');
      expect(formatKaart(schoppenHeer, 'en')).toBe('♠K');
      expect(formatKaart(schoppenHeer, 'fr')).toBe('♠R');

      expect(formatKaart(hartenVrouw, 'nl')).toBe('♥V');
      expect(formatKaart(hartenVrouw, 'en')).toBe('♥Q');
      expect(formatKaart(hartenVrouw, 'fr')).toBe('♥D');

      expect(formatKaart(ruitenBoer, 'nl')).toBe('♦B');
      expect(formatKaart(ruitenBoer, 'en')).toBe('♦J');
      expect(formatKaart(ruitenBoer, 'fr')).toBe('♦V');

      expect(formatKaart(klaverenAas, 'nl')).toBe('♣A');
      expect(formatKaart(klaverenAas, 'en')).toBe('♣A');
      expect(formatKaart(klaverenAas, 'fr')).toBe('♣A');

      // String-input (interne engine-notatie 'SK', 'HQ', 'DJ')
      expect(formatKaart('SK', 'nl')).toBe('♠H');
      expect(formatKaart('HQ', 'en')).toBe('♥Q');
      expect(formatKaart('DJ', 'fr')).toBe('♦V');
    });

    it('formatBod: formatteert 1NT / X / XX en biedobjecten naar NL (1SA/D/RD), EN (1NT/X/XX) en FR (1SA/X/XX)', () => {
      // String-notatie vanuit engine
      expect(formatBod('1NT', 'nl')).toBe('1SA');
      expect(formatBod('1NT', 'en')).toBe('1NT');
      expect(formatBod('1NT', 'fr')).toBe('1SA');

      expect(formatBod('X', 'nl')).toBe('D');
      expect(formatBod('X', 'en')).toBe('X');
      expect(formatBod('X', 'fr')).toBe('X');

      expect(formatBod('XX', 'nl')).toBe('RD');
      expect(formatBod('XX', 'en')).toBe('XX');
      expect(formatBod('XX', 'fr')).toBe('XX');

      expect(formatBod('PASS', 'nl')).toBe('Pas');
      expect(formatBod('PASS', 'en')).toBe('Pass');
      expect(formatBod('PASS', 'fr')).toBe('Passe');

      // Kleurbiedingen
      expect(formatBod('2H', 'nl')).toBe('2♥');
      expect(formatBod('4S', 'en')).toBe('4♠');
      expect(formatBod('3D', 'fr')).toBe('3♦');
      expect(formatBod('1C', 'nl')).toBe('1♣');

      // Bieding-objecten en BiedCall-objecten
      const saBieding: Bieding = {
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.SansAtout,
        isSansAtout: true,
      };
      expect(formatBod(saBieding, 'nl')).toBe('3SA');
      expect(formatBod(saBieding, 'en')).toBe('3NT');
      expect(formatBod(saBieding, 'fr')).toBe('3SA');

      const doubleCall: BiedCall = {
        callType: 'double',
        bieder: 'east',
      };
      expect(formatBod(doubleCall, 'nl')).toBe('D');
      expect(formatBod(doubleCall, 'en')).toBe('X');
      expect(formatBod(doubleCall, 'fr')).toBe('X');

      const redoubleCall: BiedCall = {
        callType: 'redouble',
        bieder: 'south',
      };
      expect(formatBod(redoubleCall, 'nl')).toBe('RD');
      expect(formatBod(redoubleCall, 'en')).toBe('XX');
      expect(formatBod(redoubleCall, 'fr')).toBe('XX');
    });

    it('formatWindrichting: formatteert N/E/S/W en Speler naar NL (N/O/Z/W), EN (N/E/S/W) en FR (N/E/S/O)', () => {
      const dirs = ['north', 'east', 'south', 'west'] as const;

      expect(dirs.map((d) => formatWindrichting(d, 'nl'))).toEqual(['N', 'O', 'Z', 'W']);
      expect(dirs.map((d) => formatWindrichting(d, 'en'))).toEqual(['N', 'E', 'S', 'W']);
      expect(dirs.map((d) => formatWindrichting(d, 'fr'))).toEqual(['N', 'E', 'S', 'O']);

      // Interne 1-letter codes ('N', 'E', 'S', 'W')
      expect(['N', 'E', 'S', 'W'].map((d) => formatWindrichting(d, 'nl'))).toEqual([
        'N',
        'O',
        'Z',
        'W',
      ]);
      expect(['N', 'E', 'S', 'W'].map((d) => formatWindrichting(d, 'en'))).toEqual([
        'N',
        'E',
        'S',
        'W',
      ]);
      expect(['N', 'E', 'S', 'W'].map((d) => formatWindrichting(d, 'fr'))).toEqual([
        'N',
        'E',
        'S',
        'O',
      ]);
    });
  });

  describe('3. Meertalige ondersteuning in biddingSchema.ts (resolveBiedTekst)', () => {
    it('lost platte strings backwards-compatible op', () => {
      const platVeld: BiedTekstVeld = '1SA Opening (15-17 HCP)';
      expect(resolveBiedTekst(platVeld, 'nl')).toBe('1SA Opening (15-17 HCP)');
      expect(resolveBiedTekst(platVeld, 'en')).toBe('1SA Opening (15-17 HCP)');
      expect(resolveBiedTekst(platVeld, 'fr')).toBe('1SA Opening (15-17 HCP)');
    });

    it('lost meertalige objecten ({ nl, en?, fr? }) op met fallback naar nl', () => {
      const volledigMeertalig: BiedTekstVeld = {
        nl: 'Stayman 2♣ (vraagt 4-kaart hoog)',
        en: 'Stayman 2♣ (asks for 4-card major)',
        fr: 'Stayman 2♣ (demande une majeure 4ème)',
      };

      expect(resolveBiedTekst(volledigMeertalig, 'nl')).toBe(
        'Stayman 2♣ (vraagt 4-kaart hoog)'
      );
      expect(resolveBiedTekst(volledigMeertalig, 'en')).toBe(
        'Stayman 2♣ (asks for 4-card major)'
      );
      expect(resolveBiedTekst(volledigMeertalig, 'fr')).toBe(
        'Stayman 2♣ (demande une majeure 4ème)'
      );

      const gedeeltelijkMeertalig: BiedTekstVeld = {
        nl: 'Zwakkere 2-opening (Muiderberg)',
        en: 'Muiderberg two-suiter opening',
      };
      expect(resolveBiedTekst(gedeeltelijkMeertalig, 'en')).toBe(
        'Muiderberg two-suiter opening'
      );
      // Fallback op nl omdat fr ontbreekt
      expect(resolveBiedTekst(gedeeltelijkMeertalig, 'fr')).toBe(
        'Zwakkere 2-opening (Muiderberg)'
      );
    });

    it('lost vertaalsleutels op via de centrale i18n-catalogus en ondersteunt BiedRegel met meertalige velden', () => {
      expect(
        resolveBiedTekst('biedsysteem.staymanBeschrijving', 'nl')
      ).toBe('Vraagt opener naar een 4-kaart harten of schoppen na 1SA.');
      expect(
        resolveBiedTekst('biedsysteem.staymanBeschrijving', 'en')
      ).toBe('Asks opener for a 4-card heart or spade suit after 1NT.');

      const meertaligeRegel: BiedRegel = {
        id: 'test-stayman-i18n',
        naam: {
          nl: 'Stayman 2♣',
          en: 'Stayman 2♣',
          fr: 'Stayman 2♣',
        },
        beschrijving: {
          nl: '8+ HCP met minstens één 4-kaart hoog.',
          en: '8+ HCP with at least one 4-card major.',
        },
        familieId: 'stayman',
        biedFase: 'antwoord',
        prioriteit: 80,
        condities: { hcp: { min: 8 } },
        bod: '2C',
        alert: false,
        standaardActief: true,
      };

      expect(resolveBiedTekst(meertaligeRegel.naam, 'en')).toBe('Stayman 2♣');
      expect(resolveBiedTekst(meertaligeRegel.beschrijving, 'en')).toBe(
        '8+ HCP with at least one 4-card major.'
      );
      expect(resolveBiedTekst(meertaligeRegel.beschrijving, 'fr')).toBe(
        '8+ HCP met minstens één 4-kaart hoog.'
      );
    });
  });
});
