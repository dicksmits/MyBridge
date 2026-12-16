import { describe, it, expect, afterEach } from 'vitest';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  INGEBOUWDE_JSON_SYSTEMEN,
  resolveBiedSysteemRegels,
} from '../src/data/bidding';
import {
  bepaalBiedingMetJSON,
  isFamilieActiefVoorSysteem,
} from '../src/engine/jsonBiddingEngine';
import {
  resolveBiedTekst,
  type BiedSysteem,
  type BiedSysteemProfiel,
} from '../src/engine/biddingSchema';
import { valideerBiedSysteemData } from '../src/engine/biddingValidator';
import {
  SYSTEEMKAART_HOOFDSTUKKEN,
  berekenSysteemKarakteristiek,
  bouwSysteemkaartPdfData,
} from '../src/engine/systemCardHelpers';
import { SYSTEEMKAART_FASEN } from '../src/ui/components/ConventionManagerView';
import { haalActieveTaalOp, stelActieveTaalIn } from '../src/i18n';
import { BodType, Kleur as BiedKleur, type BiedContext, type Bieding } from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Kaart } from '../src/types/cards';

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

function maakHand(kaarten: Array<[Kleur, Rang]>): Hand {
  return kaarten.map(([kleur, rang]) => k(kleur, rang));
}

function bod(niveau: number, kleur: BiedKleur): Bieding {
  return {
    type: BodType.Bod,
    niveau,
    kleur,
    ...(kleur === BiedKleur.SansAtout ? { isSansAtout: true } : {}),
  };
}

const PAS: Bieding = { type: BodType.Pas };
const DBL: Bieding = { type: BodType.Double };

function maakContext(
  biedverloop: Bieding[],
  fase: BiedContext['fase'] = 'volgbod'
): BiedContext {
  return {
    biedverloop,
    isAanBod: true,
    isGedoubleerd: biedverloop.some((b) => b.type === BodType.Double),
    isRegedoubleerd: false,
    ronde: fase,
    fase,
    biedverloopVolledig: biedverloop,
    isCompetitief: true,
    kwetsbaarheid: { wij: false, zij: false },
  };
}

describe('Opdracht 198 — Competitieve Conventie: Verdediging tegen Multi & Muiderberg (Biedermeijer Rood 3)', () => {
  const oorspronkelijkeTaal = haalActieveTaalOp();

  afterEach(() => {
    stelActieveTaalIn(oorspronkelijkeTaal);
  });

  const verdedigingSysteem = (): BiedSysteemProfiel => {
    const basis = INGEBOUWDE_JSON_SYSTEMEN[0];
    return {
      ...basis,
      id: 'test-verdediging-multi-muiderberg',
      naam: 'Test Verdediging Multi & Muiderberg',
      actieveFamilies: {
        ...basis.actieveFamilies,
        'verdediging-multi-muiderberg': true,
      },
    };
  };

  describe('1. Registratie, Schema-validatie & Meertaligheid (nl, en, fr)', () => {
    it('registreert verdediging-multi-muiderberg met meertalige familie- en regelteksten (nl, en, fr)', () => {
      const fam = ALLE_BASIS_FAMILIES.find((f) => f.id === 'verdediging-multi-muiderberg');
      expect(fam).toBeDefined();
      expect(fam?.standaardActief).toBe(false);
      expect(typeof fam?.naam).toBe('object');
      expect(typeof fam?.beschrijving).toBe('object');

      for (const taal of ['nl', 'en', 'fr'] as const) {
        expect(resolveBiedTekst(fam!.naam, taal).length).toBeGreaterThan(5);
        expect(resolveBiedTekst(fam!.beschrijving, taal).length).toBeGreaterThan(20);
      }

      const regels = ALLE_BASIS_REGELS.filter(
        (r) => r.familieId === 'verdediging-multi-muiderberg'
      );
      expect(regels.length).toBeGreaterThanOrEqual(25);

      for (const regel of regels) {
        expect(typeof regel.naam).toBe('object');
        expect(typeof regel.beschrijving).toBe('object');
        const nlBeschr = resolveBiedTekst(regel.beschrijving, 'nl');
        const enBeschr = resolveBiedTekst(regel.beschrijving, 'en');
        const frBeschr = resolveBiedTekst(regel.beschrijving, 'fr');
        expect(nlBeschr.length).toBeGreaterThan(10);
        expect(enBeschr.length).toBeGreaterThan(10);
        expect(frBeschr.length).toBeGreaterThan(10);
        expect(nlBeschr).not.toBe(enBeschr);
        expect(enBeschr).not.toBe(frBeschr);
      }
    });

    it('valideert foutloos in valideerBiedSysteemData en is opgenomen in systeemkaart-hoofdstukken en fasen', () => {
      const sys: BiedSysteem = verdedigingSysteem();
      const val = valideerBiedSysteemData({
        systeem: sys,
        regels: ALLE_BASIS_REGELS,
        families: ALLE_BASIS_FAMILIES,
      });
      expect(val.isGeldig).toBe(true);
      expect(val.fouten).toEqual([]);

      const resolved = resolveBiedSysteemRegels(verdedigingSysteem());
      expect(resolved.validatie.isGeldig).toBe(true);
      expect(
        resolved.regels.some((r) => r.familieId === 'verdediging-multi-muiderberg')
      ).toBe(true);

      // Standaard uit in ingebouwde NBB/Acol-systemen zodat die profielen ongewijzigd blijven (Le SEF gebruikt de conventie wel)
      for (const ingebouwd of INGEBOUWDE_JSON_SYSTEMEN) {
        if (ingebouwd.id === 'le-sef') continue;
        expect(
          isFamilieActiefVoorSysteem(
            ingebouwd,
            'verdediging-multi-muiderberg',
            ALLE_BASIS_FAMILIES
          )
        ).toBe(false);
      }

      const h4 = SYSTEEMKAART_HOOFDSTUKKEN.find(
        (h) => h.id === 'speciale-conventies-tussenbieden'
      );
      expect(h4?.familieIds).toContain('verdediging-multi-muiderberg');

      const f3 = SYSTEEMKAART_FASEN.find((f) => f.id === 'volgbiedingen-preempts');
      expect(f3?.familieIds).toContain('verdediging-multi-muiderberg');

      const kar = berekenSysteemKarakteristiek(verdedigingSysteem(), 'nl');
      expect(
        kar.belangrijksteConventies.some((c) => c.includes('Multi') && c.includes('Muiderberg'))
      ).toBe(true);

      for (const taal of ['nl', 'en', 'fr'] as const) {
        const pdf = bouwSysteemkaartPdfData(verdedigingSysteem(), { taal });
        const h4Pdf = pdf.hoofdstukken.find(
          (h) => h.id === 'speciale-conventies-tussenbieden'
        );
        const famPdf = h4Pdf?.families.find((f) => f.id === 'verdediging-multi-muiderberg');
        expect(famPdf?.actief).toBe(true);
        expect(famPdf?.regels.length).toBeGreaterThanOrEqual(20);
      }
    });
  });

  describe('2. Verdediging tegen Multi 2♦ — Directe Positie (Doublet 13–15 vs 19+, 2SA-relay, 2♥/2♠, 2SA, 3♣–3♠, 3SA)', () => {
    it('biedt dubbelzinnig Doublet (Alert) met 13–15 HCP gebalanceerd (Variant a) en past na enkelvoudig kleurantwoord van partner', () => {
      const sys = verdedigingSysteem();
      // 14 HCP 4-3-3-3 gebalanceerd
      const hand14Bal = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Boer],
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Zeven],
        [Kleur.Ruiten, Rang.Vrouw],
        [Kleur.Ruiten, Rang.Negen],
        [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Heer],
        [Kleur.Klaveren, Rang.Tien],
        [Kleur.Klaveren, Rang.Twee],
      ]);

      const ctxDirect = maakContext([bod(2, BiedKleur.Ruiten)], 'volgbod');
      const resDbl = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxDirect,
        hand14Bal
      );
      expect(resDbl.bod).toBe('X');
      expect(resDbl.gekozenRegel?.alert).toBe(true);
      expect(resDbl.gekozenRegel?.id).toBe('vmm-multi-direct-x');

      // Partner antwoordt met een zwakke 4-kaart ♥ (6 HCP) -> 2♥
      const partnerZwakHarten = maakHand([
        [Kleur.Schoppen, Rang.Zeven],
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Boer],
        [Kleur.Harten, Rang.Negen],
        [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Acht],
        [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw],
        [Kleur.Klaveren, Rang.Acht],
        [Kleur.Klaveren, Rang.Zes],
        [Kleur.Klaveren, Rang.Drie],
      ]);
      const ctxPartnerNaX = maakContext(
        [bod(2, BiedKleur.Ruiten), DBL, PAS],
        'competitief'
      );
      const resAntw = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxPartnerNaX,
        partnerZwakHarten
      );
      expect(resAntw.bod).toBe('2H');

      // Doubleerder met 14 HCP (Variant a) past na het enkelvoudige 2♥-antwoord
      const ctxDoubleerderRebid = maakContext(
        [bod(2, BiedKleur.Ruiten), DBL, PAS, bod(2, BiedKleur.Harten), PAS],
        'competitief'
      );
      const resRebid14 = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxDoubleerderRebid,
        hand14Bal
      );
      expect(resRebid14.bod).toBe('PAS');
      expect(resRebid14.gekozenRegel?.id).toBe('vmm-multi-rebid-x-pas-13-15');
    });

    it('biedt dubbelzinnig Doublet (Alert) met 19+ HCP elke verdeling (Variant b) en herbiedt na enkelvoudig antwoord van partner', () => {
      const sys = verdedigingSysteem();
      // 20 HCP met 5-kaart ♠ (5-2-3-3)
      const hand20Sterk = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Heer],
        [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Tien],
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Zeven],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Boer],
        [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Aas],
        [Kleur.Klaveren, Rang.Tien],
        [Kleur.Klaveren, Rang.Twee],
      ]);

      const ctxDirect = maakContext([bod(2, BiedKleur.Ruiten)], 'volgbod');
      const resDbl = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxDirect,
        hand20Sterk
      );
      expect(resDbl.bod).toBe('X');
      expect(resDbl.gekozenRegel?.alert).toBe(true);

      // Na (2♦) – X – (PAS) – 2♥ – (PAS) herbiedt de 20 HCP doubleerder 3♠ om 19+ HCP en 5+ ♠ te tonen
      const ctxDoubleerderRebid = maakContext(
        [bod(2, BiedKleur.Ruiten), DBL, PAS, bod(2, BiedKleur.Harten), PAS],
        'competitief'
      );
      const resRebid20 = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxDoubleerderRebid,
        hand20Sterk
      );
      expect(resRebid20.bod).toBe('3S');
    });

    it('ondersteunt 2SA (Alert, mancheforcing relay 12+ HCP) door partner van doubleerder waarbij doubleerder vierkaarten van onderaf biedt', () => {
      const sys = verdedigingSysteem();
      // Partner van doubleerder heeft 13 HCP
      const partner13Hcp = maakHand([
        [Kleur.Schoppen, Rang.Heer],
        [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Boer],
        [Kleur.Harten, Rang.Zes],
        [Kleur.Ruiten, Rang.Vrouw],
        [Kleur.Ruiten, Rang.Zeven],
        [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer],
        [Kleur.Klaveren, Rang.Negen],
        [Kleur.Klaveren, Rang.Vier],
      ]);

      const ctxPartnerNaX = maakContext(
        [bod(2, BiedKleur.Ruiten), DBL, PAS],
        'competitief'
      );
      const resRelay = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxPartnerNaX,
        partner13Hcp
      );
      expect(resRelay.bod).toBe('2SA');
      expect(resRelay.gekozenRegel?.alert).toBe(true);
      expect(resRelay.gekozenRegel?.forcingStatus).toBe('manche-forcing');

      // Doubleerder biedt 4-kaarten van onderaf na (2♦) – X – (PAS) – 2SA – (PAS)
      const ctxNaRelay = maakContext(
        [bod(2, BiedKleur.Ruiten), DBL, PAS, bod(2, BiedKleur.SansAtout), PAS],
        'competitief'
      );

      // Hand met 4♣ en 4♠ -> biedt eerst 3♣ (van onderaf)
      const doubleerder4C4S = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Boer],
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Zeven],
        [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Vrouw],
        [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Aas],
        [Kleur.Klaveren, Rang.Vrouw],
        [Kleur.Klaveren, Rang.Tien],
        [Kleur.Klaveren, Rang.Vijf],
      ]);
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxNaRelay,
          doubleerder4C4S
        ).bod
      ).toBe('3C');

      // Hand met 4♥ en 4♠ (en 3♣-2♦) -> biedt 3♥ (laagste 4-kaart)
      const doubleerder4H4S = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Boer],
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Zeven],
        [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Vrouw],
        [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Aas],
        [Kleur.Klaveren, Rang.Tien],
        [Kleur.Klaveren, Rang.Vijf],
      ]);
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxNaRelay,
          doubleerder4H4S
        ).bod
      ).toBe('3H');
    });

    it('biedt 2♥ / 2♠ met goede 5+ kaart (12–15 HCP) maar weigert een mottige 5-kaart', () => {
      const sys = verdedigingSysteem();
      const ctxDirect = maakContext([bod(2, BiedKleur.Ruiten)], 'volgbod');

      // 13 HCP met goede 5-kaart ♠ (♠ A H 9 6 2) -> 2♠
      const goede5Schoppen = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Heer],
        [Kleur.Schoppen, Rang.Negen],
        [Kleur.Schoppen, Rang.Zes],
        [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Zeven],
        [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Boer],
        [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Heer],
        [Kleur.Klaveren, Rang.Acht],
        [Kleur.Klaveren, Rang.Vijf],
      ]);
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxDirect,
          goede5Schoppen
        ).bod
      ).toBe('2S');

      // 14 HCP 5-3-3-2 met mottige 5-kaart ♠ (♠ 9 8 6 4 2, 0 honneurs in ♠) -> GEEN 2♠ maar X (13-15 bal)
      const mottige5Schoppen = maakHand([
        [Kleur.Schoppen, Rang.Negen],
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Schoppen, Rang.Zes],
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Vrouw],
        [Kleur.Ruiten, Rang.Boer],
        [Kleur.Klaveren, Rang.Aas],
        [Kleur.Klaveren, Rang.Acht],
        [Kleur.Klaveren, Rang.Vijf],
      ]);
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxDirect,
          mottige5Schoppen
        ).bod
      ).toBe('X');
    });

    it('biedt 2SA (16–18 HCP met Niemeijer/Stayman-vervolg), 3♣/3♦ (15–18 invite 3SA), 3♥/3♠ (15–18 invite manche) en 3SA (dichte minor + stops)', () => {
      const sys = verdedigingSysteem();
      const ctxDirect = maakContext([bod(2, BiedKleur.Ruiten)], 'volgbod');

      // 17 HCP gebalanceerd -> 2SA
      const hand17Sa = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Boer],
        [Kleur.Harten, Rang.Zeven],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Tien],
        [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Aas],
        [Kleur.Klaveren, Rang.Negen],
        [Kleur.Klaveren, Rang.Twee],
      ]);
      expect(
        bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxDirect, hand17Sa).bod
      ).toBe('2SA');

      // Partner met 9 HCP en 4-kaart ♠ biedt 3♣ Niemeijer/Stayman op (2♦) – 2SA – (PAS)
      const partner9Met4S = maakHand([
        [Kleur.Schoppen, Rang.Heer],
        [Kleur.Schoppen, Rang.Boer],
        [Kleur.Schoppen, Rang.Negen],
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Acht],
        [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Acht],
        [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer],
        [Kleur.Klaveren, Rang.Zeven],
        [Kleur.Klaveren, Rang.Zes],
      ]);
      const ctxNa2SA = maakContext(
        [bod(2, BiedKleur.Ruiten), bod(2, BiedKleur.SansAtout), PAS],
        'competitief'
      );
      const resNiemeijer = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa2SA,
        partner9Met4S
      );
      expect(resNiemeijer.bod).toBe('3C');
      expect(resNiemeijer.gekozenRegel?.alert).toBe(true);

      // 2SA-bieder toont 4-kaart ♠ met 3♠
      const ctxNa2SA3C = maakContext(
        [bod(2, BiedKleur.Ruiten), bod(2, BiedKleur.SansAtout), PAS, bod(3, BiedKleur.Klaveren), PAS],
        'competitief'
      );
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxNa2SA3C,
          hand17Sa
        ).bod
      ).toBe('3S');

      // 3♣: 6-kaart ♣, 16 HCP, invite voor 3SA
      const hand3CInvite = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Zeven],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Acht],
        [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Vrouw],
        [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Aas],
        [Kleur.Klaveren, Rang.Heer],
        [Kleur.Klaveren, Rang.Tien],
        [Kleur.Klaveren, Rang.Acht],
        [Kleur.Klaveren, Rang.Vijf],
        [Kleur.Klaveren, Rang.Twee],
      ]);
      const res3C = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxDirect,
        hand3CInvite
      );
      expect(res3C.bod).toBe('3C');
      expect(res3C.gekozenRegel?.forcingStatus).toBe('inviterend');

      // 3♥: 6-kaart ♥, 16 HCP, invite voor manche
      const hand3HInvite = maakHand([
        [Kleur.Schoppen, Rang.Heer],
        [Kleur.Schoppen, Rang.Zeven],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Negen],
        [Kleur.Harten, Rang.Vijf],
        [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Boer],
        [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Heer],
        [Kleur.Klaveren, Rang.Acht],
        [Kleur.Klaveren, Rang.Drie],
      ]);
      const res3H = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxDirect,
        hand3HInvite
      );
      expect(res3H.bod).toBe('3H');
      expect(res3H.gekozenRegel?.forcingStatus).toBe('inviterend');

      // 3SA: dichte lage kleur (6-kaart ♣ A H V B x x) + twee zijkleuren gestopt (♠ A x, ♥ H V x)
      const hand3SADicht = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Zeven],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Acht],
        [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Aas],
        [Kleur.Klaveren, Rang.Heer],
        [Kleur.Klaveren, Rang.Vrouw],
        [Kleur.Klaveren, Rang.Boer],
        [Kleur.Klaveren, Rang.Negen],
        [Kleur.Klaveren, Rang.Twee],
      ]);
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxDirect,
          hand3SADicht
        ).bod
      ).toBe('3SA');
    });
  });

  describe('3. Verdediging tegen Multi 2♦ — Vierde Hand & Uitpaspositie', () => {
    it('biedt in 4e hand na 2♦ – pas – 2♥ / 2♠ een informatiedoublet met korte ♥ resp. korte ♠', () => {
      const sys = verdedigingSysteem();

      // 14 HCP met korte ♥ (4-2-3-4) na 2♦ – pas – 2♥
      const kortHarten14 = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Heer],
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Zes],
        [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Boer],
        [Kleur.Ruiten, Rang.Zeven],
        [Kleur.Klaveren, Rang.Vrouw],
        [Kleur.Klaveren, Rang.Boer],
        [Kleur.Klaveren, Rang.Negen],
        [Kleur.Klaveren, Rang.Drie],
      ]);
      const ctx4eNa2H = maakContext(
        [bod(2, BiedKleur.Ruiten), PAS, bod(2, BiedKleur.Harten)],
        'competitief'
      );
      const res4e2H = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctx4eNa2H,
        kortHarten14
      );
      expect(res4e2H.bod).toBe('X');
      expect(res4e2H.gekozenRegel?.id).toBe('vmm-multi-4e-hand-x-na-2h');

      // 14 HCP met korte ♠ (2-4-3-4) na 2♦ – pas – 2♠
      const kortSchoppen14 = maakHand([
        [Kleur.Schoppen, Rang.Zes],
        [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Acht],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Boer],
        [Kleur.Ruiten, Rang.Zeven],
        [Kleur.Klaveren, Rang.Vrouw],
        [Kleur.Klaveren, Rang.Boer],
        [Kleur.Klaveren, Rang.Negen],
        [Kleur.Klaveren, Rang.Drie],
      ]);
      const ctx4eNa2S = maakContext(
        [bod(2, BiedKleur.Ruiten), PAS, bod(2, BiedKleur.Schoppen)],
        'competitief'
      );
      const res4e2S = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctx4eNa2S,
        kortSchoppen14
      );
      expect(res4e2S.bod).toBe('X');
      expect(res4e2S.gekozenRegel?.id).toBe('vmm-multi-4e-hand-x-na-2s');
    });

    it('biedt in uitpaspositie (2♦ – pas – 2♥ – pas – pas – ?) heropeningsdoublet (10–12 HCP, korte ♥) dat partner kan omzetten in straf', () => {
      const sys = verdedigingSysteem();

      // 11 HCP met korte ♥ (4-2-3-4) in uitpaspositie
      const uitpas11Hcp = maakHand([
        [Kleur.Schoppen, Rang.Heer],
        [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Zes],
        [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Aas],
        [Kleur.Ruiten, Rang.Boer],
        [Kleur.Ruiten, Rang.Zeven],
        [Kleur.Klaveren, Rang.Boer],
        [Kleur.Klaveren, Rang.Negen],
        [Kleur.Klaveren, Rang.Vijf],
        [Kleur.Klaveren, Rang.Drie],
      ]);
      const ctxUitpas = maakContext(
        [bod(2, BiedKleur.Ruiten), PAS, bod(2, BiedKleur.Harten), PAS, PAS],
        'competitief'
      );
      const resUitpas = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxUitpas,
        uitpas11Hcp
      );
      expect(resUitpas.bod).toBe('X');
      expect(resUitpas.gekozenRegel?.id).toBe('vmm-multi-uitpas-x-na-2h');

      // Partner met sterke ♥ (♥ A H V 9 4, 10 HCP) zet het heropeningsdoublet om in straf door te passen
      const partnerStrafHarten = maakHand([
        [Kleur.Schoppen, Rang.Zeven],
        [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Negen],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Acht],
        [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Tien],
        [Kleur.Klaveren, Rang.Zes],
        [Kleur.Klaveren, Rang.Vier],
      ]);
      const ctxNaUitpasX = maakContext(
        [bod(2, BiedKleur.Ruiten), PAS, bod(2, BiedKleur.Harten), PAS, PAS, DBL, PAS],
        'competitief'
      );
      const resStrafPas = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNaUitpasX,
        partnerStrafHarten
      );
      expect(resStrafPas.bod).toBe('PAS');
      expect(resStrafPas.gekozenRegel?.id).toBe('vmm-multi-uitpas-strafpas-2h');
    });
  });

  describe('4. Verdediging tegen Muiderberg 2♥ / 2♠ (Directe & 4e Positie)', () => {
    it('biedt informatief Doublet (13–15 HCP direct, vanaf ~10 HCP in 4e hand) tegen Muiderberg 2♥ en 2♠', () => {
      const sys = verdedigingSysteem();

      // 14 HCP met korte ♥ (4-2-3-4) direct na 2♥
      const direct14KortH = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Zes],
        [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Boer],
        [Kleur.Ruiten, Rang.Zeven],
        [Kleur.Klaveren, Rang.Heer],
        [Kleur.Klaveren, Rang.Boer],
        [Kleur.Klaveren, Rang.Negen],
        [Kleur.Klaveren, Rang.Drie],
      ]);
      const ctxDirect2H = maakContext([bod(2, BiedKleur.Harten)], 'volgbod');
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxDirect2H,
          direct14KortH
        ).bod
      ).toBe('X');

      // 11 HCP met korte ♠ (2-4-3-4) in 4e hand na 2♠ – pas – pas
      const vierdeHand11KortS = maakHand([
        [Kleur.Schoppen, Rang.Zes],
        [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Acht],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Aas],
        [Kleur.Ruiten, Rang.Boer],
        [Kleur.Ruiten, Rang.Zeven],
        [Kleur.Klaveren, Rang.Boer],
        [Kleur.Klaveren, Rang.Negen],
        [Kleur.Klaveren, Rang.Vijf],
        [Kleur.Klaveren, Rang.Drie],
      ]);
      const ctx4e2S = maakContext([bod(2, BiedKleur.Schoppen), PAS, PAS], 'volgbod');
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctx4e2S,
          vierdeHand11KortS
        ).bod
      ).toBe('X');
    });

    it('biedt 2SA (16–18 HCP met stop), 3SA (lange dichte kleur + stop), 3-niveau volgbod (goede 6+ kaart NF) en Cue-bod 3♥/3♠ (Alert, MF zonder 4-kaart andere hoog)', () => {
      const sys = verdedigingSysteem();
      const ctxDirect2H = maakContext([bod(2, BiedKleur.Harten)], 'volgbod');
      const ctxDirect2S = maakContext([bod(2, BiedKleur.Schoppen)], 'volgbod');

      // 1. 2SA: 17 HCP gebalanceerd met ♥-stop over 2♥
      const hand17MetHStop = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Boer],
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Zeven],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Tien],
        [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Heer],
        [Kleur.Klaveren, Rang.Negen],
        [Kleur.Klaveren, Rang.Twee],
      ]);
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxDirect2H,
          hand17MetHStop
        ).bod
      ).toBe('2SA');

      // 2. 3SA: lange dichte kleur (♣ A H V B 9 4) + stop in ♥ (♥ A 7) over 2♥
      const hand3SAMuid = maakHand([
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Zeven],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Acht],
        [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Aas],
        [Kleur.Klaveren, Rang.Heer],
        [Kleur.Klaveren, Rang.Vrouw],
        [Kleur.Klaveren, Rang.Boer],
        [Kleur.Klaveren, Rang.Negen],
        [Kleur.Klaveren, Rang.Vier],
      ]);
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxDirect2H,
          hand3SAMuid
        ).bod
      ).toBe('3SA');

      // 3. Volgbod op 3-niveau: 3♠ over 2♥ met gezonde hand (14 HCP) en goede 6+ ♠ (niet forcing)
      const hand3SMuid = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Heer],
        [Kleur.Schoppen, Rang.Boer],
        [Kleur.Schoppen, Rang.Negen],
        [Kleur.Schoppen, Rang.Zes],
        [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Acht],
        [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Zeven],
        [Kleur.Klaveren, Rang.Vrouw],
        [Kleur.Klaveren, Rang.Acht],
        [Kleur.Klaveren, Rang.Vier],
      ]);
      const res3S = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxDirect2H,
        hand3SMuid
      );
      expect(res3S.bod).toBe('3S');
      expect(res3S.gekozenRegel?.forcingStatus).toBe('non-forcing');

      // 4. Cue-bod: 3♥ over 2♥ (Alert, mancheforcing) met zeer sterke hand (19 HCP) zonder 4-kaart ♠ en zonder ♥-stop
      const handCue3H = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Schoppen, Rang.Heer],
        [Kleur.Schoppen, Rang.Zeven],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Aas],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Boer],
        [Kleur.Ruiten, Rang.Acht],
        [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Aas],
        [Kleur.Klaveren, Rang.Vrouw],
        [Kleur.Klaveren, Rang.Tien],
        [Kleur.Klaveren, Rang.Vijf],
      ]);
      const resCue3H = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxDirect2H,
        handCue3H
      );
      expect(resCue3H.bod).toBe('3H');
      expect(resCue3H.gekozenRegel?.alert).toBe(true);
      expect(resCue3H.gekozenRegel?.forcingStatus).toBe('manche-forcing');

      // En Cue-bod 3♠ over 2♠ (Alert, mancheforcing) zonder 4-kaart ♥
      const handCue3S = maakHand([
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Zeven],
        [Kleur.Ruiten, Rang.Aas],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Boer],
        [Kleur.Ruiten, Rang.Acht],
        [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Aas],
        [Kleur.Klaveren, Rang.Vrouw],
        [Kleur.Klaveren, Rang.Tien],
        [Kleur.Klaveren, Rang.Vijf],
      ]);
      const resCue3S = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxDirect2S,
        handCue3S
      );
      expect(resCue3S.bod).toBe('3S');
      expect(resCue3S.gekozenRegel?.alert).toBe(true);
      expect(resCue3S.gekozenRegel?.forcingStatus).toBe('manche-forcing');
    });
  });
});
