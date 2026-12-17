import { describe, it, expect, afterEach } from 'vitest';
import { Kleur, Rang, type Hand } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bieding } from '../src/types/bidding';
import {
  bepaalBieding,
  bepaalBiedContext,
  setActiefBiedSysteem,
  setActiefJsonSysteem,
  STANDAARD_BIEDERMEIJER_ROOD,
} from '../src/engine/biddingEngine';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  DEFAULT_BIDDING_SYSTEM_ID,
  INGEBOUWDE_JSON_SYSTEMEN,
} from '../src/data/bidding';
import { isFamilieActiefVoorSysteem } from '../src/engine/jsonBiddingEngine';
import { valideerBiedSysteemData } from '../src/engine/biddingValidator';
import {
  SYSTEEMKAART_HOOFDSTUKKEN,
  berekenSysteemKarakteristiek,
  bouwSysteemkaartPdfData,
  detecteerSysteemConflicten,
} from '../src/engine/systemCardHelpers';
import { resolveBiddingRuleAndFamilyInfo } from '../src/engine/bridge/biddingRuleCatalog';
import { berekenSpeelslagen } from '../src/engine/evaluator';
import type { BiedSysteemProfiel } from '../src/engine/biddingSchema';

function parsePbnHand(pbnHand: string): Hand {
  const suits = pbnHand.trim().split('.');
  const kleuren = [Kleur.Schoppen, Kleur.Harten, Kleur.Ruiten, Kleur.Klaveren];
  const rangenMap: Record<string, Rang> = {
    A: Rang.Aas,
    K: Rang.Heer,
    Q: Rang.Vrouw,
    J: Rang.Boer,
    T: Rang.Tien,
    '9': Rang.Negen,
    '8': Rang.Acht,
    '7': Rang.Zeven,
    '6': Rang.Zes,
    '5': Rang.Vijf,
    '4': Rang.Vier,
    '3': Rang.Drie,
    '2': Rang.Twee,
  };
  const hand: Hand = [];
  suits.forEach((suitStr, idx) => {
    for (const ch of suitStr) {
      const rang = rangenMap[ch];
      if (rang) {
        hand.push({ kleur: kleuren[idx], rang });
      }
    }
  });
  return hand;
}

function maakSterke2dProfiel(
  actief = true,
  extraFamilies: Record<string, boolean> = {}
): BiedSysteemProfiel {
  const basis =
    INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === DEFAULT_BIDDING_SYSTEM_ID) ??
    INGEBOUWDE_JSON_SYSTEMEN[0];
  return {
    ...basis,
    id: 'test-sterke-2d-relais',
    actieveFamilies: {
      ...basis.actieveFamilies,
      'sterke-2d-relais': actief,
      ...extraFamilies,
    },
  };
}

describe('Sessie 395 — Modulaire conventie: Sterke 2♦ (8/9 slagen, relay 2♥)', () => {
  afterEach(() => {
    setActiefBiedSysteem(STANDAARD_BIEDERMEIJER_ROOD);
    setActiefJsonSysteem(DEFAULT_BIDDING_SYSTEM_ID);
  });

  // Voorbeeldhanden
  // 13 HCP: ♠ A-H-V-T-9-7-4, ♥ 6-3, ♦ 8-4, ♣ A-5 (7 + 1 = 8 speelslagen)
  const voorbeeldSchoppenHand = parsePbnHand('AKQT974.63.84.A5');
  // 14 HCP: ♠ 8-5, ♥ 6-3, ♦ A-4, ♣ A-H-V-B-T-8-4 (7 + 1 = 8 speelslagen)
  const voorbeeldKlaverenHand = parsePbnHand('85.63.A4.AKQJT84');
  // 17 HCP: ♠ 8-5, ♥ K-3, ♦ A-H-V-B-T-8-4, ♣ A-4 (7 + 1 + 0,5 = 8,5 speelslagen)
  const voorbeeldRuitenHand = parsePbnHand('85.K3.AKQJT84.A4');
  // 13 HCP: ♠ A-4, ♥ A-H-V-9-8-7-4, ♦ 6-3, ♣ 8-5 (7 + 1 = 8 speelslagen)
  const voorbeeldHartenHand = parsePbnHand('A4.AKQ9874.63.85');

  it('1. Registreert sterke-2d-relais standaard UIT met volledige NL/EN/FR metadata, hoofdstukindeling en conflictcheck', () => {
    const familie = ALLE_BASIS_FAMILIES.find((f) => f.id === 'sterke-2d-relais');
    expect(familie).toBeDefined();
    expect(familie?.standaardActief).toBe(false);
    expect(typeof familie?.naam === 'object' && familie.naam.nl).toBe(
      'Sterke 2♦ (8/9 slagen, relay 2♥)'
    );
    expect(typeof familie?.naam === 'object' && familie.naam.en).toBe(
      'Strong 2♦ (8/9 tricks, 2♥ relay)'
    );
    expect(typeof familie?.naam === 'object' && familie.naam.fr).toBe(
      '2♦ Fort (8/9 levées, relais 2♥)'
    );

    const h2 = SYSTEEMKAART_HOOFDSTUKKEN.find((h) => h.id === '2-niveau-preemptief');
    expect(h2?.familieIds).toContain('sterke-2d-relais');

    const profielAan = maakSterke2dProfiel(true);
    const validatie = valideerBiedSysteemData({
      systeem: profielAan,
      regels: ALLE_BASIS_REGELS,
      families: ALLE_BASIS_FAMILIES,
    });
    expect(validatie.isGeldig).toBe(true);
    expect(validatie.fouten).toEqual([]);

    // Geen conflict op standaardsysteem (sterke-2klaver + zwakke-twee 2♥/2♠)
    expect(detecteerSysteemConflicten(profielAan)).toEqual([]);

    // Wel conflict bij combinatie met een andere kunstmatige 2♦-conventie (bijv. Multi 2♦)
    const conflictMetMulti = maakSterke2dProfiel(true, {
      'zwakke-twee': false,
      'multi-2d': true,
    });
    const conflicten = detecteerSysteemConflicten(conflictMetMulti, 'nl');
    expect(conflicten.some((c) => c.betrokkenFamilies.includes('sterke-2d-relais'))).toBe(true);

    // Meertalige systeemkarakteristiek, PDF en regelcatalogus (NL / EN / FR)
    const karNl = berekenSysteemKarakteristiek(profielAan, 'nl');
    const karEn = berekenSysteemKarakteristiek(profielAan, 'en');
    const karFr = berekenSysteemKarakteristiek(profielAan, 'fr');
    expect(karNl.belangrijksteConventies).toContain('Sterke 2♦ (8/9 slagen, relay 2♥)');
    expect(karEn.belangrijksteConventies).toContain('Strong 2♦ (8/9 tricks, 2♥ relay)');
    expect(karFr.belangrijksteConventies).toContain('2♦ Fort (8/9 levées, relais 2♥)');

    const pdfNl = bouwSysteemkaartPdfData(profielAan, { taal: 'nl' });
    const pdfEn = bouwSysteemkaartPdfData(profielAan, { taal: 'en' });
    const pdfFr = bouwSysteemkaartPdfData(profielAan, { taal: 'fr' });
    expect(
      pdfNl.hoofdstukken
        .find((h) => h.id === '2-niveau-preemptief')
        ?.families.some(
          (f) => f.id === 'sterke-2d-relais' && f.actief && f.naam === 'Sterke 2♦ (8/9 slagen, relay 2♥)'
        )
    ).toBe(true);
    expect(
      pdfEn.hoofdstukken
        .find((h) => h.id === '2-niveau-preemptief')
        ?.families.some(
          (f) => f.id === 'sterke-2d-relais' && f.actief && f.naam === 'Strong 2♦ (8/9 tricks, 2♥ relay)'
        )
    ).toBe(true);
    expect(
      pdfFr.hoofdstukken
        .find((h) => h.id === '2-niveau-preemptief')
        ?.families.some(
          (f) => f.id === 'sterke-2d-relais' && f.actief && f.naam === '2♦ Fort (8/9 levées, relais 2♥)'
        )
    ).toBe(true);

    const infoNl = resolveBiddingRuleAndFamilyInfo('sterke-2d-opening', profielAan, 'nl');
    const infoEn = resolveBiddingRuleAndFamilyInfo('sterke-2d-opening', profielAan, 'en');
    const infoFr = resolveBiddingRuleAndFamilyInfo('sterke-2d-opening', profielAan, 'fr');
    expect(infoNl?.familieNaam).toBe('Sterke 2♦ (8/9 slagen, relay 2♥)');
    expect(infoEn?.familieNaam).toBe('Strong 2♦ (8/9 tricks, 2♥ relay)');
    expect(infoFr?.familieNaam).toBe('2♦ Fort (8/9 levées, relais 2♥)');
  });

  it('2. Bestaande ingebouwde systemen blijven volledig ongewijzigd zolang de conventie uit staat', () => {
    for (const sys of INGEBOUWDE_JSON_SYSTEMEN) {
      expect(
        isFamilieActiefVoorSysteem(sys, 'sterke-2d-relais', ALLE_BASIS_FAMILIES),
        `${sys.id} mag sterke-2d-relais niet standaard actief hebben`
      ).toBe(false);
      expect(detecteerSysteemConflicten(sys)).toEqual([]);
    }

    // Met conventie UIT opent de 13 HCP voorbeeldhand gewoon 1♠ (geen 2♦)
    setActiefJsonSysteem(DEFAULT_BIDDING_SYSTEM_ID);
    const ctxOpen = bepaalBiedContext([], { speler: 'north', kwetsbaarheid: 'None' });
    const bodUit = bepaalBieding(voorbeeldSchoppenHand, ctxOpen).bod;
    expect(bodUit.type).toBe(BodType.Bod);
    expect(bodUit.niveau).toBe(1);
    expect(bodUit.kleur).toBe(BiedKleur.Schoppen);

    // En een zwakke 6-kaart ♦ (7 HCP) opent op Biedermeijer Blauw nog gewoon Zwakke 2♦
    setActiefJsonSysteem('nbb-biedermeijer-blauw');
    const zwakkeRuiten = parsePbnHand('54.63.KQJ974.852');
    const bodZwakke2d = bepaalBieding(zwakkeRuiten, ctxOpen).bod;
    expect(bodZwakke2d.type).toBe(BodType.Bod);
    expect(bodZwakke2d.niveau).toBe(2);
    expect(bodZwakke2d.kleur).toBe(BiedKleur.Ruiten);
    expect(bodZwakke2d.analyse?.herkomst.regelId).toBe('opening-zwakke-2d');
  });

  it('3. Opening 2♦ (alert) op 8–9 speelslagen ongeacht lage HCP (♠ AHVT974 / ♣ A en lage kleur), zonder 1-niveau of 2♣ te verstoren', () => {
    expect(berekenSpeelslagen(voorbeeldSchoppenHand)).toBeGreaterThanOrEqual(8);
    expect(berekenSpeelslagen(voorbeeldKlaverenHand)).toBeGreaterThanOrEqual(8);
    expect(berekenSpeelslagen(voorbeeldRuitenHand)).toBeGreaterThanOrEqual(8);
    expect(berekenSpeelslagen(voorbeeldHartenHand)).toBeGreaterThanOrEqual(8);

    const profielAan = maakSterke2dProfiel(true);
    setActiefJsonSysteem(profielAan);
    const ctxOpen = bepaalBiedContext([], { speler: 'north', kwetsbaarheid: 'None' });

    for (const hand of [
      voorbeeldSchoppenHand,
      voorbeeldKlaverenHand,
      voorbeeldRuitenHand,
      voorbeeldHartenHand,
    ]) {
      const bod = bepaalBieding(hand, ctxOpen, profielAan).bod;
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.Ruiten);
      expect(bod.alert).toBe(true);
      expect(bod.analyse?.herkomst.regelId).toBe('sterke-2d-opening');
    }

    // Gewone 13 HCP hand met 5-kaart ♠ (< 8 speelslagen) opent nog gewoon 1♠
    const gewone1s = parsePbnHand('AKJ84.Q73.K84.62');
    const bod1s = bepaalBieding(gewone1s, ctxOpen, profielAan).bod;
    expect(bod1s.type).toBe(BodType.Bod);
    expect(bod1s.niveau).toBe(1);
    expect(bod1s.kleur).toBe(BiedKleur.Schoppen);

    // Sterke 23 HCP hand opent nog steeds 2♣
    const sterke2c = parsePbnHand('AKQ4.AK3.KQ84.Q5');
    const bod2c = bepaalBieding(sterke2c, ctxOpen, profielAan).bod;
    expect(bod2c.type).toBe(BodType.Bod);
    expect(bod2c.niveau).toBe(2);
    expect(bod2c.kleur).toBe(BiedKleur.Klaveren);

    // Zwakke 6-kaart ♦ opent GEEN 2♦ meer wanneer Sterke 2♦ actief is
    const zwakkeRuiten = parsePbnHand('54.63.KQJ974.852');
    const bodZwakRuiten = bepaalBieding(zwakkeRuiten, ctxOpen, profielAan).bod;
    expect(
      bodZwakRuiten.type === BodType.Bod &&
        bodZwakRuiten.niveau === 2 &&
        bodZwakRuiten.kleur === BiedKleur.Ruiten
    ).toBe(false);
  });

  it('4. Antwoord 2♥ (alert): verplicht relay voor zowel zwakke, constructieve als sterke antwoordhanden', () => {
    const profielAan = maakSterke2dProfiel(true);
    setActiefJsonSysteem(profielAan);

    const verloopNa2d: Bieding[] = [
      { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, speler: 'north', alert: true },
      { type: BodType.Pas, speler: 'east' },
    ];
    const ctxResp = bepaalBiedContext(verloopNa2d, { speler: 'south', kwetsbaarheid: 'None' });

    const zwakkeAntw = parsePbnHand('52.9754.J862.963'); // 1 HCP
    const constructieveAntw = parsePbnHand('K85.Q74.A953.J62'); // 10 HCP
    const sterkeAntw = parsePbnHand('KQ85.AJ74.K95.Q2'); // 15 HCP

    for (const hand of [zwakkeAntw, constructieveAntw, sterkeAntw]) {
      const bod = bepaalBieding(hand, ctxResp, profielAan).bod;
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.Harten);
      expect(bod.alert).toBe(true);
      expect(bod.analyse?.herkomst.regelId).toBe('sterke-2d-antw-2h-relais');
    }
  });

  it('5. Openaars herbiedingen na 2♦ – 2♥ tonen de echte kleur (2♠, 3♣, 3♦, 3♥)', () => {
    const profielAan = maakSterke2dProfiel(true);
    setActiefJsonSysteem(profielAan);

    const verloopNaRelais: Bieding[] = [
      { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, speler: 'north', alert: true },
      { type: BodType.Pas, speler: 'east' },
      { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'south', alert: true },
      { type: BodType.Pas, speler: 'west' },
    ];
    const ctxOpener = bepaalBiedContext(verloopNaRelais, {
      speler: 'north',
      kwetsbaarheid: 'None',
    });

    const rebidS = bepaalBieding(voorbeeldSchoppenHand, ctxOpener, profielAan).bod;
    expect(rebidS.type).toBe(BodType.Bod);
    expect(rebidS.niveau).toBe(2);
    expect(rebidS.kleur).toBe(BiedKleur.Schoppen);

    const rebidC = bepaalBieding(voorbeeldKlaverenHand, ctxOpener, profielAan).bod;
    expect(rebidC.type).toBe(BodType.Bod);
    expect(rebidC.niveau).toBe(3);
    expect(rebidC.kleur).toBe(BiedKleur.Klaveren);

    const rebidD = bepaalBieding(voorbeeldRuitenHand, ctxOpener, profielAan).bod;
    expect(rebidD.type).toBe(BodType.Bod);
    expect(rebidD.niveau).toBe(3);
    expect(rebidD.kleur).toBe(BiedKleur.Ruiten);

    const rebidH = bepaalBieding(voorbeeldHartenHand, ctxOpener, profielAan).bod;
    expect(rebidH.type).toBe(BodType.Bod);
    expect(rebidH.niveau).toBe(3);
    expect(rebidH.kleur).toBe(BiedKleur.Harten);
  });

  it('6. Vervolgbiedingen van antwoorder: 4♠/4♥ of Pas na hoge kleur; 3SA, voorkeur of Pas na lage kleur', () => {
    const profielAan = maakSterke2dProfiel(true);
    setActiefJsonSysteem(profielAan);

    const basisNaRebid = (niveau: number, kleur: BiedKleur): Bieding[] => [
      { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, speler: 'north', alert: true },
      { type: BodType.Pas, speler: 'east' },
      { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'south', alert: true },
      { type: BodType.Pas, speler: 'west' },
      { type: BodType.Bod, niveau, kleur, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
    ];

    // 6a. Na 2♦ – 2♥ – 2♠: met steun/waarden naar 4♠, met niets passen
    const ctxNa2s = bepaalBiedContext(basisNaRebid(2, BiedKleur.Schoppen), {
      speler: 'south',
      kwetsbaarheid: 'None',
    });
    const antwSteunS = parsePbnHand('J85.K742.Q95.862'); // 6 HCP, 3♠
    const bod4s = bepaalBieding(antwSteunS, ctxNa2s, profielAan).bod;
    expect(bod4s.type).toBe(BodType.Bod);
    expect(bod4s.niveau).toBe(4);
    expect(bod4s.kleur).toBe(BiedKleur.Schoppen);

    const antwNiets = parsePbnHand('52.9754.J862.963'); // 1 HCP
    const bodPasNa2s = bepaalBieding(antwNiets, ctxNa2s, profielAan).bod;
    expect(bodPasNa2s.type).toBe(BodType.Pas);

    // 6b. Na 2♦ – 2♥ – 3♥: met steun/waarden naar 4♥, met niets passen
    const ctxNa3h = bepaalBiedContext(basisNaRebid(3, BiedKleur.Harten), {
      speler: 'south',
      kwetsbaarheid: 'None',
    });
    const antwSteunH = parsePbnHand('A74.J85.9653.862'); // 5 HCP, 3♥ + Aas
    const bod4h = bepaalBieding(antwSteunH, ctxNa3h, profielAan).bod;
    expect(bod4h.type).toBe(BodType.Bod);
    expect(bod4h.niveau).toBe(4);
    expect(bod4h.kleur).toBe(BiedKleur.Harten);

    const antwNietsH = parsePbnHand('52.94.J8642.9632'); // 1 HCP
    const bodPasNa3h = bepaalBieding(antwNietsH, ctxNa3h, profielAan).bod;
    expect(bodPasNa3h.type).toBe(BodType.Pas);

    // 6c. Na 2♦ – 2♥ – 3♣: met stoppers in nevenkleuren naar 3SA, zwak passen, of voorkeur met eigen 6-krt ♠
    const ctxNa3c = bepaalBiedContext(basisNaRebid(3, BiedKleur.Klaveren), {
      speler: 'south',
      kwetsbaarheid: 'None',
    });
    const antwStoppersC = parsePbnHand('KJ5.Q94.K853.862'); // 9 HCP, stops in ♠, ♥, ♦
    const bod3saNa3c = bepaalBieding(antwStoppersC, ctxNa3c, profielAan).bod;
    expect(bod3saNa3c.type).toBe(BodType.Bod);
    expect(bod3saNa3c.niveau).toBe(3);
    expect(bod3saNa3c.kleur).toBe(BiedKleur.SansAtout);

    const antwZwakC = parsePbnHand('8642.975.9642.73'); // 0 HCP, geen stops
    const bodPasNa3c = bepaalBieding(antwZwakC, ctxNa3c, profielAan).bod;
    expect(bodPasNa3c.type).toBe(BodType.Pas);

    const antwEigenSchoppen = parsePbnHand('KQJ974.63.Q54.72'); // 8 HCP, 6-krt ♠, geen ♥-stop
    const bodVoorkeur3s = bepaalBieding(antwEigenSchoppen, ctxNa3c, profielAan).bod;
    expect(bodVoorkeur3s.type).toBe(BodType.Bod);
    expect(bodVoorkeur3s.niveau).toBe(3);
    expect(bodVoorkeur3s.kleur).toBe(BiedKleur.Schoppen);

    // 6d. Na 2♦ – 2♥ – 3♦: met stoppers in nevenkleuren naar 3SA, zonder waarden/stoppers passen
    const ctxNa3d = bepaalBiedContext(basisNaRebid(3, BiedKleur.Ruiten), {
      speler: 'south',
      kwetsbaarheid: 'None',
    });
    const antwStoppersD = parsePbnHand('AJ5.K84.63.Q9852'); // 10 HCP, stops in ♠, ♥, ♣
    const bod3saNa3d = bepaalBieding(antwStoppersD, ctxNa3d, profielAan).bod;
    expect(bod3saNa3d.type).toBe(BodType.Bod);
    expect(bod3saNa3d.niveau).toBe(3);
    expect(bod3saNa3d.kleur).toBe(BiedKleur.SansAtout);

    const antwZwakD = parsePbnHand('8642.975.73.9642'); // 0 HCP, geen stops
    const bodPasNa3d = bepaalBieding(antwZwakD, ctxNa3d, profielAan).bod;
    expect(bodPasNa3d.type).toBe(BodType.Pas);
  });
});
