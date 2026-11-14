import { describe, it, expect, afterEach } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as biddingEngine from '../src/engine/biddingEngine';
import { valideerBiedSysteemData } from '../src/engine/biddingValidator';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  INGEBOUWDE_JSON_SYSTEMEN,
} from '../src/data/bidding';
import { BodType, Kleur as BiedKleur, type BiedContext } from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Kaart } from '../src/types/cards';
import { ConventionManagerView } from '../src/ui/components/ConventionManagerView';

const {
  bepaalBieding,
  setActiefJsonSysteem,
  setActiefBiedSysteem,
  STANDAARD_BIEDERMEIJER_ROOD,
} = biddingEngine;

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

function maakHand(kaarten: Array<[Kleur, Rang]>): Hand {
  return kaarten.map(([kleur, rang]) => k(kleur, rang));
}

function basisContext(
  biedverloop: BiedContext['biedverloop'] = [],
  overrides: Partial<BiedContext> = {}
): BiedContext {
  return {
    biedverloop,
    isAanBod: true,
    isGedoubleerd: false,
    isRegedoubleerd: false,
    kwetsbaarheid: { wij: false, zij: false },
    speler: 'south',
    ...overrides,
  };
}

function getDontSysteem() {
  const basis = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-blauw')!;
  return {
    ...basis,
    id: 'nbb-blauw-met-dont',
    actieveFamilies: {
      ...basis.actieveFamilies,
      'multi-landy': false,
      dont: true,
    },
  };
}

describe('Sessie 128 — Subproject Biedsystemen (Fase 6): Volledige JSON-migratie, DONT & Opruiming Legacy', () => {
  afterEach(() => {
    setActiefBiedSysteem(STANDAARD_BIEDERMEIJER_ROOD);
    setActiefJsonSysteem('nbb-biedermeijer-groen');
  });

  describe('1. Oude structuur volledig verwijderd uit biddingEngine', () => {
    it('exporteert geen kiesBieding, evalueerBiedSysteem of evalueerRegel meer', () => {
      const exportKeys = Object.keys(biddingEngine);
      expect(exportKeys).not.toContain('kiesBieding');
      expect(exportKeys).not.toContain('evalueerBiedSysteem');
      expect(exportKeys).not.toContain('evalueerRegel');
    });
  });

  describe('2. DONT-conventie (JSON-bibliotheek, standaard uit, inschakelbaar in ConventionManagerView)', () => {
    it('heeft DONT geregistreerd in families.json, alle 3 basisprofielen (uit) en STANDAARD_BIEDERMEIJER_ROOD', () => {
      const dontFamilie = ALLE_BASIS_FAMILIES.find((f) => f.id === 'dont');
      expect(dontFamilie).toBeDefined();
      expect(dontFamilie?.standaardActief).toBe(false);

      for (const sys of INGEBOUWDE_JSON_SYSTEMEN) {
        expect(sys.actieveFamilies['dont']).toBe(false);
        const validatie = valideerBiedSysteemData({
          systeem: sys,
          regels: ALLE_BASIS_REGELS,
          families: ALLE_BASIS_FAMILIES,
        });
        expect(validatie.isGeldig).toBe(true);
        expect(validatie.fouten).toEqual([]);
      }

      const legacyDont = STANDAARD_BIEDERMEIJER_ROOD.families.find((f) => f.id === 'dont');
      expect(legacyDont).toBeDefined();
      expect(legacyDont?.ingeschakeld).toBe(false);
    });

    it('kiest juiste DONT volgbiedingen (2♥, 2♦, 2♣, 2♠ en X) tegen vijandelijke 1SA opening', () => {
      const dontSys = getDontSysteem();
      const ctxNa1SA = basisContext([{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout }]);

      const hand2H = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Twee],
      ]); // 10 HCP, 5♥ + 4♠
      const r2h = bepaalBieding(hand2H, ctxNa1SA, dontSys);
      expect(r2h.bod.niveau).toBe(2);
      expect(r2h.bod.kleur).toBe(BiedKleur.Harten);
      expect(r2h.bod.alert).toBe(true);
      expect(r2h.analyse.herkomst.familieId).toBe('dont');

      const hand2D = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Vijf],
      ]); // 10 HCP, 5♦ + 4♠
      const r2d = bepaalBieding(hand2D, ctxNa1SA, dontSys);
      expect(r2d.bod.niveau).toBe(2);
      expect(r2d.bod.kleur).toBe(BiedKleur.Ruiten);
      expect(r2d.bod.alert).toBe(true);

      const hand2C = maakHand([
        [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Drie],
      ]); // 10 HCP, 5♣ + 4♥
      const r2c = bepaalBieding(hand2C, ctxNa1SA, dontSys);
      expect(r2c.bod.niveau).toBe(2);
      expect(r2c.bod.kleur).toBe(BiedKleur.Klaveren);
      expect(r2c.bod.alert).toBe(true);

      const hand2S = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Twee],
      ]); // 10 HCP, 6♠
      const r2s = bepaalBieding(hand2S, ctxNa1SA, dontSys);
      expect(r2s.bod.niveau).toBe(2);
      expect(r2s.bod.kleur).toBe(BiedKleur.Schoppen);
      expect(r2s.bod.alert).toBe(true);

      const handX = maakHand([
        [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Drie],
      ]); // 10 HCP, 6♣
      const rX = bepaalBieding(handX, ctxNa1SA, dontSys);
      expect(rX.bod.type).toBe(BodType.Double);
      expect(rX.bod.alert).toBe(true);
    });

    it('ondersteunt DONT partner-antwoorden en opener-herbiedingen en blijft inactief bij uitschakeling', () => {
      const dontSys = getDontSysteem();

      const fitKlaveren = maakHand([
        [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Drie],
      ]); // 4♣
      const kortKlaveren = maakHand([
        [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Vier], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Acht],
      ]); // 1♣
      const ctxNa2c = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
      ]);
      expect(bepaalBieding(fitKlaveren, ctxNa2c, dontSys).bod.type).toBe(BodType.Pas);
      const relay2d = bepaalBieding(kortKlaveren, ctxNa2c, dontSys);
      expect(relay2d.bod.niveau).toBe(2);
      expect(relay2d.bod.kleur).toBe(BiedKleur.Ruiten);
      expect(relay2d.bod.alert).toBe(true);

      // Partner na 2♥: voorkeur voor ♠ als ♠ > ♥
      const meerSchoppen = maakHand([
        [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Drie], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Drie],
      ]);
      const ctxNa2h = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
      ]);
      const r2sPref = bepaalBieding(meerSchoppen, ctxNa2h, dontSys);
      expect(r2sPref.bod.niveau).toBe(2);
      expect(r2sPref.bod.kleur).toBe(BiedKleur.Schoppen);

      // Partner na X: verplicht 2♣
      const ctxNaX = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Double },
        { type: BodType.Pas },
      ]);
      const relay2c = bepaalBieding(kortKlaveren, ctxNaX, dontSys);
      expect(relay2c.bod.niveau).toBe(2);
      expect(relay2c.bod.kleur).toBe(BiedKleur.Klaveren);
      expect(relay2c.bod.alert).toBe(true);

      // Opener rebid na 1SA - 2♣ - Pas - 2♦ - Pas -> 2♥
      const openerHand2C = maakHand([
        [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Drie],
      ]);
      const ctxRebid = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
      ]);
      const rebid2h = bepaalBieding(openerHand2C, ctxRebid, dontSys);
      expect(rebid2h.bod.niveau).toBe(2);
      expect(rebid2h.bod.kleur).toBe(BiedKleur.Harten);

      // Uitgeschakeld in standaardprofiel (Groen)
      const rUit = bepaalBieding(
        openerHand2C,
        basisContext([{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout }]),
        'nbb-biedermeijer-groen'
      );
      expect(rUit.analyse.herkomst.familieId).not.toBe('dont');

      // ConventionManagerView toont DONT en toggle werkt
      setActiefJsonSysteem('nbb-biedermeijer-groen');
      const html = renderToStaticMarkup(createElement(ConventionManagerView));
      expect(html).toContain('data-testid="json-familie-dont"');
      expect(html).toContain('data-testid="json-familie-toggle-dont"');
    });
  });

  describe('3. Resterende slem-, Muiderberg-, SA- en herbiedingsregels in JSON', () => {
    it('ondersteunt Blackwood 4SA en 5-niveau Azen & 5SA/6-niveau Heren-antwoorden', () => {
      const hand3Azen = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Tien],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
      ]); // 19 HCP, 3 Azen, 2 Heren

      const ctx4sa = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
      ]);
      const r4sa = bepaalBieding(hand3Azen, ctx4sa, 'nbb-biedermeijer-groen');
      expect(r4sa.bod.niveau).toBe(4);
      expect(r4sa.bod.kleur).toBe(BiedKleur.SansAtout);

      const ctxNa4sa = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ]);
      const r5s = bepaalBieding(hand3Azen, ctxNa4sa, 'nbb-biedermeijer-groen');
      expect(r5s.bod.niveau).toBe(5);
      expect(r5s.bod.kleur).toBe(BiedKleur.Schoppen); // 3 Azen

      const ctxNa5sa = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 5, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 5, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ]);
      const r6h = bepaalBieding(hand3Azen, ctxNa5sa, 'nbb-biedermeijer-groen');
      expect(r6h.bod.niveau).toBe(6);
      expect(r6h.bod.kleur).toBe(BiedKleur.Harten); // 2 Heren
    });

    it('ondersteunt Gerber 4♣, Kwantitatieve 4SA (als Gerber uit staat) en Gemengde Cuebids', () => {
      const hand16 = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Drie], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Vijf],
      ]); // 18 HCP, 2 Azen
      const ctx1sa = basisContext([{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout }]);

      // Gerber aan -> 4♣
      const rGerber = bepaalBieding(hand16, ctx1sa, 'nbb-biedermeijer-groen');
      expect(rGerber.bod.niveau).toBe(4);
      expect(rGerber.bod.kleur).toBe(BiedKleur.Klaveren);

      // Gerber antwoord met 2 Azen -> 4♠
      const ctxNa4c = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
      ]);
      const r4s = bepaalBieding(hand16, ctxNa4c, 'nbb-biedermeijer-groen');
      expect(r4s.bod.niveau).toBe(4);
      expect(r4s.bod.kleur).toBe(BiedKleur.Schoppen);

      // Gerber uit -> Kwantitatieve 4SA (met 16-18 HCP)
      const groenZonderGerber = {
        ...INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-groen')!,
        actieveFamilies: {
          ...INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-groen')!.actieveFamilies,
          gerber: false,
        },
      };
      const rKwant = bepaalBieding(hand16, ctx1sa, groenZonderGerber);
      expect(rKwant.bod.niveau).toBe(4);
      expect(rKwant.bod.kleur).toBe(BiedKleur.SansAtout);

      // Opener antwoord op Kwantitatieve 4SA met 17 HCP -> 6SA
      const ctxNa4saKwant = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ]);
      const opener17 = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Vijf],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // 17 HCP
      const r6sa = bepaalBieding(opener17, ctxNa4saKwant, groenZonderGerber);
      expect(r6sa.bod.niveau).toBe(6);
      expect(r6sa.bod.kleur).toBe(BiedKleur.SansAtout);
    });

    it('ondersteunt Muiderberg, Stayman opener-antwoorden en Zar >= 26 openingen', () => {
      // Muiderberg 2♠ met 5♠ + 4♦, 8 HCP (via STANDAARD_BIEDERMEIJER_ROOD waar tweekleuren aan staat)
      const handMuiderberg = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Drie], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]);
      const resMuider = bepaalBieding(handMuiderberg, basisContext(), STANDAARD_BIEDERMEIJER_ROOD);
      expect(resMuider.bod.niveau).toBe(2);
      expect(resMuider.bod.kleur).toBe(BiedKleur.Schoppen);
      expect(resMuider.analyse.herkomst.regelId).toBe('muiderberg_2s');

      // Stayman opener antwoord 2♥ met 4♥ en 15-17 HCP
      const openerMetHarten = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // 16 HCP, 4♥
      const ctxStayman = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
      ]);
      const resStayman = bepaalBieding(openerMetHarten, ctxStayman, 'nbb-biedermeijer-groen');
      expect(resStayman.bod.niveau).toBe(2);
      expect(resStayman.bod.kleur).toBe(BiedKleur.Harten);

      // Zar >= 26 opening met 9 HCP (6-5 hand)
      const handZar = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Zeven],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Zeven],
        [Kleur.Ruiten, Rang.Twee], [Kleur.Ruiten, Rang.Drie],
      ]);
      const resZar = bepaalBieding(handZar, basisContext(), 'nbb-biedermeijer-groen');
      expect(resZar.bod.niveau).toBe(1);
      expect(resZar.bod.kleur).toBe(BiedKleur.Schoppen);
    });
  });
});
