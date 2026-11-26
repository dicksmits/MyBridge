import { describe, it, expect, afterEach } from 'vitest';
import { Kleur, Rang, type Hand } from '../src/types/cards';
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
  INGEBOUWDE_JSON_SYSTEMEN,
} from '../src/data/bidding';
import {
  berekenSysteemKarakteristiek,
  bouwSysteemkaartPdfData,
  SYSTEEMKAART_HOOFDSTUKKEN,
} from '../src/engine/systemCardHelpers';
import { valideerBiedSysteemData } from '../src/engine/biddingValidator';
import type { BiedSysteemProfiel } from '../src/engine/biddingSchema';
import { BodType, Kleur as BiedKleur, type Bieding } from '../src/types/bidding';
import { stelActieveTaalIn } from '../src/i18n';

function maakTruscottProfiel(actief = true): BiedSysteemProfiel {
  const basis = INGEBOUWDE_JSON_SYSTEMEN[0];
  return {
    ...basis,
    id: 'test-nbb-truscott',
    actieveFamilies: {
      ...basis.actieveFamilies,
      'truscott-jordan-2sa': actief,
    },
  };
}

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

describe('Sessie 236 — Conventie Toevoegen: Truscott (Jordan 2SA) na Doublet op 1♥ / 1♠ (NL / EN / FR)', () => {
  afterEach(() => {
    setActiefBiedSysteem(STANDAARD_BIEDERMEIJER_ROOD);
    setActiefJsonSysteem('nbb-biedermeijer-groen');
    stelActieveTaalIn('nl');
  });

  it('1. 1♥ - (X) - 2SA met 11 HCP en 4-kaart ♥: biedt gealerteerde 2SA met heldere uitleg in NL, EN en FR', () => {
    // ♠85 ♥KJ94 ♦AQ72 ♣764 (11 HCP, 4-kaart ♥)
    const hand11Hcp4Harten = parsePbnHand('85.KJ94.AQ72.764');
    const verloop: Bieding[] = [
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
      { type: BodType.Double, speler: 'east' },
    ];
    const ctx = bepaalBiedContext(verloop, { speler: 'south', kwetsbaarheid: 'None' });

    const profiel = maakTruscottProfiel(true);
    setActiefJsonSysteem(profiel);

    // Nederlands (NL)
    stelActieveTaalIn('nl');
    const resNl = bepaalBieding(hand11Hcp4Harten, ctx);
    expect(resNl.bod.type).toBe(BodType.Bod);
    expect(resNl.bod.niveau).toBe(2);
    expect(resNl.bod.kleur).toBe(BiedKleur.SansAtout);
    expect(resNl.bod.alert).toBe(true);
    expect(resNl.bod.analyse?.herkomst.regelId).toBe('TRUSCOTT_2NT_OVER_1H');
    expect(resNl.bod.analyse?.uitleg).toContain('Truscott');
    expect(resNl.bod.analyse?.uitleg).toContain('10+ HCP');

    // Engels (EN)
    stelActieveTaalIn('en');
    const resEn = bepaalBieding(hand11Hcp4Harten, ctx);
    expect(resEn.bod.alert).toBe(true);
    expect(resEn.bod.analyse?.uitleg).toContain('Truscott');
    expect(resEn.bod.analyse?.uitleg).toContain('10+ HCP');

    // Frans (FR)
    stelActieveTaalIn('fr');
    const resFr = bepaalBieding(hand11Hcp4Harten, ctx);
    expect(resFr.bod.alert).toBe(true);
    expect(resFr.bod.analyse?.uitleg).toContain('Truscott');
    expect(resFr.bod.analyse?.uitleg).toContain('10+ PH');
  });

  it('2. 1♠ - (X) - XX met 11 HCP en slechts 2-kaart ♠: biedt Redoublet (XX) zonder troefsteun', () => {
    // ♠85 ♥AQ74 ♦KJ92 ♣764 (11 HCP, 2-kaart ♠)
    const hand11Hcp2Schoppen = parsePbnHand('85.AQ74.KJ92.764');
    const verloop: Bieding[] = [
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
      { type: BodType.Double, speler: 'east' },
    ];
    const ctx = bepaalBiedContext(verloop, { speler: 'south', kwetsbaarheid: 'None' });

    const profiel = maakTruscottProfiel(true);
    setActiefJsonSysteem(profiel);

    const res = bepaalBieding(hand11Hcp2Schoppen, ctx);
    expect(res.bod.type).toBe(BodType.Redouble);
    expect(res.bod.alert).toBe(false);
    expect(res.bod.analyse?.herkomst.regelId).toBe('TRUSCOTT_REDOUBLE_OVER_1S');
    expect(res.bod.analyse?.uitleg).toContain('10+ HCP');
  });

  it('3. 1♥ - (X) - 2♥ met 8 HCP en 3-kaart ♥ (constructief) vs. 1♥ - (X) - 3♥ met 4 HCP en 4-kaart ♥ (preëmptief)', () => {
    const profiel = maakTruscottProfiel(true);
    setActiefJsonSysteem(profiel);

    const verloop: Bieding[] = [
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
      { type: BodType.Double, speler: 'east' },
    ];
    const ctx = bepaalBiedContext(verloop, { speler: 'south', kwetsbaarheid: 'None' });

    // 3a. Constructief 2♥ (8 HCP, 3-kaart ♥: ♠875 ♥K94 ♦Q742 ♣J64)
    const hand8Hcp3Harten = parsePbnHand('875.K94.Q742.J64');
    const res2h = bepaalBieding(hand8Hcp3Harten, ctx);
    expect(res2h.bod.type).toBe(BodType.Bod);
    expect(res2h.bod.niveau).toBe(2);
    expect(res2h.bod.kleur).toBe(BiedKleur.Harten);
    expect(res2h.bod.analyse?.herkomst.regelId).toBe('TRUSCOTT_2H_RAISE_OVER_1H');

    // 3b. Preëmptief 3♥ (< 6 HCP, 4-kaart ♥: ♠8754 ♥J984 ♦642 ♣73, 4 HCP)
    const hand4Hcp4Harten = parsePbnHand('8754.J984.642.73');
    const res3h = bepaalBieding(hand4Hcp4Harten, ctx);
    expect(res3h.bod.type).toBe(BodType.Bod);
    expect(res3h.bod.niveau).toBe(3);
    expect(res3h.bod.kleur).toBe(BiedKleur.Harten);
    expect(res3h.bod.analyse?.herkomst.regelId).toBe('TRUSCOTT_3H_PREEMPT_OVER_1H');
  });

  it("4. Opener's vervolg na 1♠ - (X) - 2SA - (Pas): 3♠ (minimum), 3♦ (trialbid) en 4♠ (sterk)", () => {
    const profiel = maakTruscottProfiel(true);
    setActiefJsonSysteem(profiel);

    const verloopNa2sa: Bieding[] = [
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
      { type: BodType.Double, speler: 'east' },
      { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
    ];
    const ctxOpener = bepaalBiedContext(verloopNa2sa, { speler: 'north', kwetsbaarheid: 'None' });

    // 4a. Minimum hand (12–14 HCP): ♠AK985 ♥Q64 ♦J42 ♣73 (12 HCP) -> 3♠ sign-off
    const handMinOpener = parsePbnHand('AK985.Q64.J42.73');
    const resMin = bepaalBieding(handMinOpener, ctxOpener);
    expect(resMin.bod.type).toBe(BodType.Bod);
    expect(resMin.bod.niveau).toBe(3);
    expect(resMin.bod.kleur).toBe(BiedKleur.Schoppen);
    expect(resMin.bod.analyse?.herkomst.regelId).toBe('TRUSCOTT_OPENER_3S_MIN_REBID');

    // 4b. Manchepoging / Trialbid (15 HCP met 4-kaart ♦): ♠AK985 ♥K4 ♦KQ82 ♣73 (15 HCP) -> 3♦ trialbid
    const handTrialOpener = parsePbnHand('AK985.K4.KQ82.73');
    const resTrial = bepaalBieding(handTrialOpener, ctxOpener);
    expect(resTrial.bod.type).toBe(BodType.Bod);
    expect(resTrial.bod.niveau).toBe(3);
    expect(resTrial.bod.kleur).toBe(BiedKleur.Ruiten);
    expect(resTrial.bod.analyse?.herkomst.regelId).toBe('TRUSCOTT_OPENER_TRIAL_3D');

    // 4c. Sterke hand (16 HCP zonder 4-kaart nevenkleur): ♠AKQ85 ♥KJ4 ♦K73 ♣82 (16 HCP) -> 4♠ manche
    const handSterkOpener = parsePbnHand('AKQ85.KJ4.K73.82');
    const resSterk = bepaalBieding(handSterkOpener, ctxOpener);
    expect(resSterk.bod.type).toBe(BodType.Bod);
    expect(resSterk.bod.niveau).toBe(4);
    expect(resSterk.bod.kleur).toBe(BiedKleur.Schoppen);
    expect(resSterk.bod.analyse?.herkomst.regelId).toBe('TRUSCOTT_OPENER_4S_MAX_REBID');
  });

  it('5. Gedrag wanneer de conventie uitgeschakeld is: 2SA blijft natuurlijk, 3M inviterend en zwakke hand past', () => {
    // Schakel Truscott expliciet uit
    const profielUit = maakTruscottProfiel(false);
    setActiefJsonSysteem(profielUit);

    // 5a. 1♠ - (X) met 11 HCP balanced (4333) en 3-kaart ♠ zonder 4-kaart lage kleur: biedt natuurlijk 2SA
    const hand11HcpBalanced = parsePbnHand('854.KQ74.KJ9.Q64');
    const verloopS: Bieding[] = [
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
      { type: BodType.Double, speler: 'east' },
    ];
    const ctxS = bepaalBiedContext(verloopS, { speler: 'south', kwetsbaarheid: 'None' });
    const resS = bepaalBieding(hand11HcpBalanced, ctxS);
    expect(resS.bod.type).toBe(BodType.Bod);
    expect(resS.bod.niveau).toBe(2);
    expect(resS.bod.kleur).toBe(BiedKleur.SansAtout);
    expect(resS.bod.alert).toBeFalsy();

    // 5b. 1♥ - (X) met 10 HCP en 4-kaart ♥: biedt inviterend 3♥ (in plaats van 2SA Truscott)
    const hand11Hcp4Harten = parsePbnHand('85.KJ94.AQ72.764');
    const verloopH: Bieding[] = [
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
      { type: BodType.Double, speler: 'east' },
    ];
    const ctxH = bepaalBiedContext(verloopH, { speler: 'south', kwetsbaarheid: 'None' });
    const resH = bepaalBieding(hand11Hcp4Harten, ctxH);
    expect(resH.bod.type).toBe(BodType.Bod);
    expect(resH.bod.niveau).toBe(3);
    expect(resH.bod.kleur).toBe(BiedKleur.Harten);
    expect(resH.bod.analyse?.herkomst.regelId).toBe('antw-3h-limit');

    // 5c. 1♥ - (X) met 1 HCP en 4-kaart ♥: past (in plaats van preëmptief 3♥)
    const hand4Hcp4Harten = parsePbnHand('8754.J984.642.73');
    const resZwak = bepaalBieding(hand4Hcp4Harten, ctxH);
    expect(resZwak.bod.type).toBe(BodType.Pas);
  });

  it('6. Systeemkaart, Validatie & PDF: toont Truscott (Jordan 2SA) in Hoofdstuk 4 in NL, EN en FR', () => {
    const profielAan = maakTruscottProfiel(true);
    const validatie = valideerBiedSysteemData({
      systeem: profielAan,
      regels: ALLE_BASIS_REGELS,
      families: ALLE_BASIS_FAMILIES,
    });
    expect(validatie.isGeldig).toBe(true);
    expect(validatie.fouten).toEqual([]);

    const h4Def = SYSTEEMKAART_HOOFDSTUKKEN.find((h) => h.nummer === 4);
    expect(h4Def?.familieIds).toContain('truscott-jordan-2sa');

    const karNl = berekenSysteemKarakteristiek(profielAan, 'nl');
    const karEn = berekenSysteemKarakteristiek(profielAan, 'en');
    const karFr = berekenSysteemKarakteristiek(profielAan, 'fr');
    expect(karNl.belangrijksteConventies).toContain('Truscott (Jordan 2SA)');
    expect(karEn.belangrijksteConventies).toContain('Truscott (Jordan 2NT)');
    expect(karFr.belangrijksteConventies).toContain('Truscott (2SA Jordan)');

    const pdfDataNl = bouwSysteemkaartPdfData(profielAan, { taal: 'nl' });
    const hfd4Nl = pdfDataNl.hoofdstukken.find((h) => h.nummer === 4);
    const famNl = hfd4Nl?.families.find((f) => f.id === 'truscott-jordan-2sa');
    expect(famNl?.actief).toBe(true);
    expect(famNl?.naam).toContain('Truscott');
    expect(famNl?.regels.length).toBeGreaterThanOrEqual(15);

    const pdfDataEn = bouwSysteemkaartPdfData(profielAan, { taal: 'en' });
    const hfd4En = pdfDataEn.hoofdstukken.find((h) => h.nummer === 4);
    const famEn = hfd4En?.families.find((f) => f.id === 'truscott-jordan-2sa');
    expect(famEn?.actief).toBe(true);
    expect(famEn?.naam).toContain('Jordan 2NT');

    const pdfDataFr = bouwSysteemkaartPdfData(profielAan, { taal: 'fr' });
    const hfd4Fr = pdfDataFr.hoofdstukken.find((h) => h.nummer === 4);
    const famFr = hfd4Fr?.families.find((f) => f.id === 'truscott-jordan-2sa');
    expect(famFr?.actief).toBe(true);
    expect(famFr?.naam).toContain('2SA Jordan');
  });
});
