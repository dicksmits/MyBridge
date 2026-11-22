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
} from '../src/engine/systemCardHelpers';
import type { BiedSysteemProfiel } from '../src/engine/biddingSchema';
import { createBiddingTrace } from '../src/engine/bridge/tracing';
import { resolveBiddingRuleAndFamilyInfo } from '../src/engine/bridge/biddingRuleCatalog';
import { BodType, Kleur as BiedKleur, type Bieding } from '../src/types/bidding';

function maakGamblingProfiel(actief = true): BiedSysteemProfiel {
  const basis = INGEBOUWDE_JSON_SYSTEMEN[0];
  return {
    ...basis,
    id: 'test-nbb-gambling-3sa',
    actieveFamilies: {
      ...basis.actieveFamilies,
      'gambling-3sa': actief,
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

describe('Sessie 219 — Implementatie losse conventie: Gambling 3SA (3NT) (NL / EN / FR)', () => {
  afterEach(() => {
    setActiefBiedSysteem(STANDAARD_BIEDERMEIJER_ROOD);
    setActiefJsonSysteem('nbb-biedermeijer-groen');
  });

  it('1. 1e/2e hand opening 3SA: dichte 7-kaart ♣ of ♦ zonder neven-Aas/Heer opent 3SA wanneer Gambling 3SA actief is, maar niet wanneer de conventie uit staat', () => {
    // ♠54 ♥63 ♦42 ♣AKQJ987 (10 HCP, dichte 7-kaart ♣, geen neven-Aas of -Heer)
    const dichteKlaverenHand = parsePbnHand('54.63.42.AKQJ987');
    // ♠54 ♥63 ♦AKQT987 ♣42 (9 HCP, dichte 7-kaart ♦ met AHV109xx, geen neven-Aas of -Heer)
    const dichteRuitenHand = parsePbnHand('54.63.AKQT987.42');

    // 1a. Conventie UIT (standaard in NBB Basis): mag GEEN 3SA openen
    setActiefJsonSysteem('nbb-biedermeijer-groen');
    const ctxOpen = bepaalBiedContext([], { speler: 'north', kwetsbaarheid: 'None' });
    const bodUitKlaveren = bepaalBieding(dichteKlaverenHand, ctxOpen).bod;
    expect(bodUitKlaveren.type === BodType.Bod && bodUitKlaveren.niveau === 3 && bodUitKlaveren.kleur === BiedKleur.SansAtout).toBe(false);

    // 1b. Conventie AAN: schakel gambling-3sa in op het profiel
    const gamblingProfiel = maakGamblingProfiel(true);
    setActiefJsonSysteem(gamblingProfiel);

    const bodAanKlaveren = bepaalBieding(dichteKlaverenHand, ctxOpen).bod;
    expect(bodAanKlaveren.type).toBe(BodType.Bod);
    expect(bodAanKlaveren.niveau).toBe(3);
    expect(bodAanKlaveren.kleur).toBe(BiedKleur.SansAtout);
    expect(bodAanKlaveren.alert).toBe(true);
    expect(bodAanKlaveren.analyse?.herkomst.regelId).toBe('GAMBLING_3NT_OPEN_C');

    const bodAanRuiten = bepaalBieding(dichteRuitenHand, ctxOpen).bod;
    expect(bodAanRuiten.type).toBe(BodType.Bod);
    expect(bodAanRuiten.niveau).toBe(3);
    expect(bodAanRuiten.kleur).toBe(BiedKleur.SansAtout);
    expect(bodAanRuiten.alert).toBe(true);
    expect(bodAanRuiten.analyse?.herkomst.regelId).toBe('GAMBLING_3NT_OPEN_D');
  });

  it('2. Afwijzing in 1e/2e hand bij neven-Aas of neven-Heer, maar toegestaan in 3e/4e hand met één neven-Heer (zonder neven-Aas)', () => {
    const gamblingProfiel = maakGamblingProfiel(true);
    setActiefJsonSysteem(gamblingProfiel);

    // Hand met dichte 7-kaart ♣ + neven-Heer in ♠ (♠K5 ♥63 ♦42 ♣AKQJ987, 13 HCP)
    const handMetNevenHeer = parsePbnHand('K5.63.42.AKQJ987');
    // Hand met dichte 7-kaart ♣ + neven-Aas in ♠ (♠A5 ♥63 ♦42 ♣AKQJ987, 14 HCP)
    const handMetNevenAas = parsePbnHand('A5.63.42.AKQJ987');

    // In 1e hand: afgewezen voor Gambling 3SA (opent 1♣)
    const ctx1eHand = bepaalBiedContext([], { speler: 'north', kwetsbaarheid: 'None' });
    const bod1eMetHeer = bepaalBieding(handMetNevenHeer, ctx1eHand).bod;
    expect(bod1eMetHeer.niveau === 3 && bod1eMetHeer.kleur === BiedKleur.SansAtout).toBe(false);
    expect(bod1eMetHeer.niveau).toBe(1);
    expect(bod1eMetHeer.kleur).toBe(BiedKleur.Klaveren);

    const bod1eMetAas = bepaalBieding(handMetNevenAas, ctx1eHand).bod;
    expect(bod1eMetAas.niveau === 3 && bod1eMetAas.kleur === BiedKleur.SansAtout).toBe(false);

    // In 3e hand (na Pas - Pas): hand met één neven-Heer (zonder neven-Aas) opent WÉL Gambling 3SA!
    const verloop3eHand: Bieding[] = [
      { type: BodType.Pas, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
    ];
    const ctx3eHand = bepaalBiedContext(verloop3eHand, { speler: 'south', kwetsbaarheid: 'None' });
    const bod3eMetHeer = bepaalBieding(handMetNevenHeer, ctx3eHand).bod;
    expect(bod3eMetHeer.type).toBe(BodType.Bod);
    expect(bod3eMetHeer.niveau).toBe(3);
    expect(bod3eMetHeer.kleur).toBe(BiedKleur.SansAtout);
    expect(bod3eMetHeer.analyse?.herkomst.regelId).toBe('GAMBLING_3NT_OPEN_34_C');

    // Zelfs in 3e hand wordt een neven-Aas nog steeds afgewezen voor Gambling 3SA
    const bod3eMetAas = bepaalBieding(handMetNevenAas, ctx3eHand).bod;
    expect(bod3eMetAas.niveau === 3 && bod3eMetAas.kleur === BiedKleur.SansAtout).toBe(false);
  });

  it('3. Antwoorden op Gambling 3SA (Pas, 4♣ pass-or-correct, 4♦ slemvraag, 4♥/4♠ natuurlijk, 4SA kwantitatief) en vervolgbiedingen van openaar', () => {
    const gamblingProfiel = maakGamblingProfiel(true);
    setActiefJsonSysteem(gamblingProfiel);

    const verloopNa3SaPas: Bieding[] = [
      { type: BodType.Bod, niveau: 3, kleur: BiedKleur.SansAtout, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
    ];
    const ctxAntwoorder = bepaalBiedContext(verloopNa3SaPas, { speler: 'south', kwetsbaarheid: 'None' });

    // 3a. Antwoorder met dekking in de nevenkleuren (♠AQ4 ♥KJ83 ♦K95 ♣642, 13 HCP) -> Pas (GAMBLING_3NT_PASS)
    const handMetDekking = parsePbnHand('AQ4.KJ83.K95.642');
    const bodPas = bepaalBieding(handMetDekking, ctxAntwoorder).bod;
    expect(bodPas.type).toBe(BodType.Pas);
    expect(bodPas.analyse?.herkomst.regelId).toBe('GAMBLING_3NT_PASS');

    // 3b. Antwoorder zonder dekking in de nevenkleuren (♠854 ♥Q73 ♦K964 ♣642, 5 HCP) -> 4♣ Pass-or-correct (GAMBLING_3NT_4C_POC)
    const handZonderDekking = parsePbnHand('854.Q73.K964.642');
    const bod4c = bepaalBieding(handZonderDekking, ctxAntwoorder).bod;
    expect(bod4c.type).toBe(BodType.Bod);
    expect(bod4c.niveau).toBe(4);
    expect(bod4c.kleur).toBe(BiedKleur.Klaveren);
    expect(bod4c.alert).toBe(true);
    expect(bod4c.analyse?.herkomst.regelId).toBe('GAMBLING_3NT_4C_POC');

    // Vervolg openaar na 3SA - Pas - 4♣ - Pas:
    const verloopNa4c: Bieding[] = [
      ...verloopNa3SaPas,
      { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Klaveren, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
    ];
    const ctxOpenaarNa4c = bepaalBiedContext(verloopNa4c, { speler: 'north', kwetsbaarheid: 'None' });

    // Openaar met ♣AKQJ987 past op 4♣ (GAMBLING_3NT_PASS_4C)
    const openaarKlaveren = parsePbnHand('54.63.42.AKQJ987');
    const rebidPasOp4c = bepaalBieding(openaarKlaveren, ctxOpenaarNa4c).bod;
    expect(rebidPasOp4c.type).toBe(BodType.Pas);
    expect(rebidPasOp4c.analyse?.herkomst.regelId).toBe('GAMBLING_3NT_PASS_4C');

    // Openaar met ♦AKQJ987 corrigeert naar 4♦ (GAMBLING_3NT_CORRECT_4D)
    const openaarRuiten = parsePbnHand('54.63.AKQJ987.42');
    const rebid4dOp4c = bepaalBieding(openaarRuiten, ctxOpenaarNa4c).bod;
    expect(rebid4dOp4c.type).toBe(BodType.Bod);
    expect(rebid4dOp4c.niveau).toBe(4);
    expect(rebid4dOp4c.kleur).toBe(BiedKleur.Ruiten);
    expect(rebid4dOp4c.analyse?.herkomst.regelId).toBe('GAMBLING_3NT_CORRECT_4D');

    // Antwoorder past daarna op 4♦ (GAMBLING_3NT_PASS_AFTER_4D)
    const verloopNaCorrectie4d: Bieding[] = [
      ...verloopNa4c,
      { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Ruiten, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
    ];
    const ctxAntwNa4d = bepaalBiedContext(verloopNaCorrectie4d, { speler: 'south', kwetsbaarheid: 'None' });
    const pasNa4d = bepaalBieding(handZonderDekking, ctxAntwNa4d).bod;
    expect(pasNa4d.type).toBe(BodType.Pas);
    expect(pasNa4d.analyse?.herkomst.regelId).toBe('GAMBLING_3NT_PASS_AFTER_4D');

    // 3c. Antwoorder met sleminteresse (♠A84 ♥AK73 ♦A964 ♣64, 16 HCP, 3 Azen) -> 4♦ (GAMBLING_3NT_4D_ASK)
    const handSlemVraag = parsePbnHand('A84.AK73.A964.64');
    const bod4d = bepaalBieding(handSlemVraag, ctxAntwoorder).bod;
    expect(bod4d.type).toBe(BodType.Bod);
    expect(bod4d.niveau).toBe(4);
    expect(bod4d.kleur).toBe(BiedKleur.Ruiten);
    expect(bod4d.alert).toBe(true);
    expect(bod4d.analyse?.herkomst.regelId).toBe('GAMBLING_3NT_4D_ASK');

    // Vervolg openaar na 3SA - Pas - 4♦ - Pas:
    const verloopNa4dAsk: Bieding[] = [
      ...verloopNa3SaPas,
      { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Ruiten, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
    ];
    const ctxOpenaarNa4d = bepaalBiedContext(verloopNa4dAsk, { speler: 'north', kwetsbaarheid: 'None' });

    // Openaar met singleton ♥ (♠543 ♥6 ♦42 ♣AKQJ987) toont kortheid met 4♥ (GAMBLING_3NT_REBID_4H_SHORT)
    const openaarKortHarten = parsePbnHand('543.6.42.AKQJ987');
    const rebid4hShort = bepaalBieding(openaarKortHarten, ctxOpenaarNa4d).bod;
    expect(rebid4hShort.type).toBe(BodType.Bod);
    expect(rebid4hShort.niveau).toBe(4);
    expect(rebid4hShort.kleur).toBe(BiedKleur.Harten);
    expect(rebid4hShort.analyse?.herkomst.regelId).toBe('GAMBLING_3NT_REBID_4H_SHORT');

    // Openaar met singleton ♠ (♠5 ♥632 ♦42 ♣AKQJ987) toont kortheid met 4♠ (GAMBLING_3NT_REBID_4S_SHORT)
    const openaarKortSchoppen = parsePbnHand('5.632.42.AKQJ987');
    const rebid4sShort = bepaalBieding(openaarKortSchoppen, ctxOpenaarNa4d).bod;
    expect(rebid4sShort.type).toBe(BodType.Bod);
    expect(rebid4sShort.niveau).toBe(4);
    expect(rebid4sShort.kleur).toBe(BiedKleur.Schoppen);
    expect(rebid4sShort.analyse?.herkomst.regelId).toBe('GAMBLING_3NT_REBID_4S_SHORT');

    // Openaar zonder kortheid in hoog (♠54 ♥63 ♦42 ♣AKQJ987) biedt 5♣ (GAMBLING_3NT_REBID_5C)
    const rebid5c = bepaalBieding(openaarKlaveren, ctxOpenaarNa4d).bod;
    expect(rebid5c.type).toBe(BodType.Bod);
    expect(rebid5c.niveau).toBe(5);
    expect(rebid5c.kleur).toBe(BiedKleur.Klaveren);
    expect(rebid5c.analyse?.herkomst.regelId).toBe('GAMBLING_3NT_REBID_5C');

    // 3d. Antwoorder met eigen 6-kaart ♠ (♠KQJ984 ♥73 ♦964 ♣64, 6 HCP) -> 4♠ om te spelen (GAMBLING_3NT_4S_NAT)
    const handEigenSchoppen = parsePbnHand('KQJ984.73.964.64');
    const bod4s = bepaalBieding(handEigenSchoppen, ctxAntwoorder).bod;
    expect(bod4s.type).toBe(BodType.Bod);
    expect(bod4s.niveau).toBe(4);
    expect(bod4s.kleur).toBe(BiedKleur.Schoppen);
    expect(bod4s.analyse?.herkomst.regelId).toBe('GAMBLING_3NT_4S_NAT');

    // 3e. Verdediging door tegenpartij na vijandelijke 3SA-opening (Doublet met 15+ HCP, 4♠ volgbod met 6+ ♠ en 13+ HCP)
    const verloopTegen3Sa: Bieding[] = [
      { type: BodType.Bod, niveau: 3, kleur: BiedKleur.SansAtout, speler: 'north' },
    ];
    const ctxVolgbieder = bepaalBiedContext(verloopTegen3Sa, { speler: 'east', kwetsbaarheid: 'None' });
    const sterkeDoubletHand = parsePbnHand('AQ84.KJ73.K94.A2'); // 17 HCP
    const bodDoubletTegen3Sa = bepaalBieding(sterkeDoubletHand, ctxVolgbieder).bod;
    expect(bodDoubletTegen3Sa.type).toBe(BodType.Double);
    expect(bodDoubletTegen3Sa.analyse?.herkomst.regelId).toBe('overcall-x-na-3sa');

    const sterke4sVolgHand = parsePbnHand('AKQJ94.K73.94.82'); // 13 HCP, 6-krt ♠
    const bod4sTegen3Sa = bepaalBieding(sterke4sVolgHand, ctxVolgbieder).bod;
    expect(bod4sTegen3Sa.type).toBe(BodType.Bod);
    expect(bod4sTegen3Sa.niveau).toBe(4);
    expect(bod4sTegen3Sa.kleur).toBe(BiedKleur.Schoppen);
    expect(bod4sTegen3Sa.analyse?.herkomst.regelId).toBe('overcall-4s-na-3sa');
  });

  it('4. Systeemkaart, PDF & Biedinspector zijn volledig meertalig (NL / EN / FR — Grondregel B16)', () => {
    const familie = ALLE_BASIS_FAMILIES.find((f) => f.id === 'gambling-3sa');
    expect(familie).toBeDefined();
    expect(familie?.standaardActief).toBe(false);
    expect(typeof familie?.naam === 'object' && familie.naam.nl).toBe('Gambling 3SA');
    expect(typeof familie?.naam === 'object' && familie.naam.en).toBe('Gambling 3NT');
    expect(typeof familie?.naam === 'object' && familie.naam.fr).toBe('3SA Gambling');

    // Controleer systeemkarakteristiek en PDF in NL, EN en FR
    const gamblingProfiel = maakGamblingProfiel(true);

    const karNl = berekenSysteemKarakteristiek(gamblingProfiel, 'nl');
    const karEn = berekenSysteemKarakteristiek(gamblingProfiel, 'en');
    const karFr = berekenSysteemKarakteristiek(gamblingProfiel, 'fr');
    expect(karNl.belangrijksteConventies).toContain('Gambling 3SA');
    expect(karEn.belangrijksteConventies).toContain('Gambling 3NT');
    expect(karFr.belangrijksteConventies).toContain('3SA Gambling');

    const pdfNl = bouwSysteemkaartPdfData(gamblingProfiel, { taal: 'nl' });
    const pdfEn = bouwSysteemkaartPdfData(gamblingProfiel, { taal: 'en' });
    const pdfFr = bouwSysteemkaartPdfData(gamblingProfiel, { taal: 'fr' });

    const saHoofdstukNl = pdfNl.hoofdstukken.find((h) => h.id === 'sa-systeem');
    const saHoofdstukEn = pdfEn.hoofdstukken.find((h) => h.id === 'sa-systeem');
    const saHoofdstukFr = pdfFr.hoofdstukken.find((h) => h.id === 'sa-systeem');

    expect(saHoofdstukNl?.families.some((f) => f.id === 'gambling-3sa' && f.actief && f.naam === 'Gambling 3SA')).toBe(true);
    expect(saHoofdstukEn?.families.some((f) => f.id === 'gambling-3sa' && f.actief && f.naam === 'Gambling 3NT')).toBe(true);
    expect(saHoofdstukFr?.families.some((f) => f.id === 'gambling-3sa' && f.actief && f.naam === '3SA Gambling')).toBe(true);

    // Controleer Biedinspector / tracing en vertalingen van de regelcatalogus
    setActiefJsonSysteem(gamblingProfiel);
    const dichteKlaverenHand = parsePbnHand('54.63.42.AKQJ987');
    const ctxOpen = bepaalBiedContext([], { speler: 'north', kwetsbaarheid: 'None' });
    const gekozenBod = bepaalBieding(dichteKlaverenHand, ctxOpen, gamblingProfiel).bod;
    const trace = createBiddingTrace(dichteKlaverenHand, ctxOpen, gekozenBod, undefined, gamblingProfiel);
    expect(trace.selectedBid.bid).toBe('3SA');
    expect(trace.selectedBid.triggeringRuleId).toBe('GAMBLING_3NT_OPEN_C');

    const infoNl = resolveBiddingRuleAndFamilyInfo('GAMBLING_3NT_OPEN_C', gamblingProfiel, 'nl');
    const infoEn = resolveBiddingRuleAndFamilyInfo('GAMBLING_3NT_OPEN_C', gamblingProfiel, 'en');
    const infoFr = resolveBiddingRuleAndFamilyInfo('GAMBLING_3NT_OPEN_C', gamblingProfiel, 'fr');
    expect(infoNl?.familieNaam).toBe('Gambling 3SA');
    expect(infoEn?.familieNaam).toBe('Gambling 3NT');
    expect(infoFr?.familieNaam).toBe('3SA Gambling');
    expect(infoNl?.description).toContain('3SA');
    expect(infoEn?.description).toContain('3NT');
    expect(infoFr?.description).toContain('3SA');

    // Alle Gambling-3SA regels hebben meertalige naam & beschrijving
    const gamblingRegels = ALLE_BASIS_REGELS.filter((r) => r.familieId === 'gambling-3sa');
    expect(gamblingRegels.length).toBeGreaterThanOrEqual(11);
    for (const r of gamblingRegels) {
      expect(typeof r.naam === 'object' && Boolean(r.naam.nl && r.naam.en && r.naam.fr)).toBe(true);
      expect(
        typeof r.beschrijving === 'object' &&
          Boolean(r.beschrijving.nl && r.beschrijving.en && r.beschrijving.fr)
      ).toBe(true);
    }
  });
});
