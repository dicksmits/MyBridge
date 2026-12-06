import { describe, it, expect } from 'vitest';
import { Kleur, Rang, type Hand } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type BiedContext } from '../src/types/bidding';
import {
  STANDAARD_BIEDERMEIJER_ROOD,
  bepaalBieding,
  getActiefBiedSysteem,
} from '../src/engine/biddingEngine';
import { berekenHcp, evaluerenHand } from '../src/engine/evaluator';
import { bepaalBiedHerkomst, genereerBiedAnalyse } from '../src/engine/biddingAnalysis';

describe('Sessie 62 — Bugfix Biedmotor: Zwakke Twee / Openingslogica', () => {
  const legeContext: BiedContext = {
    biedverloop: [],
    isAanBod: true,
    isGedoubleerd: false,
    isRegedoubleerd: false,
    ronde: 'opening',
    fase: 'opening',
  };

  /**
   * Hand uit BUGS.md:
   * 10 HCP, 5-3-3-2 verdeling met 5-kaart Schoppen
   * ♠ A, K, 8, 4, 2 (7 HCP)
   * ♥ Q, 7, 3 (2 HCP)
   * ♦ J, 5, 3 (1 HCP)
   * ♣ 6, 2 (0 HCP)
   */
  const hand10Hcp5332: Hand = [
    { kleur: Kleur.Schoppen, rang: Rang.Aas },
    { kleur: Kleur.Schoppen, rang: Rang.Heer },
    { kleur: Kleur.Schoppen, rang: Rang.Acht },
    { kleur: Kleur.Schoppen, rang: Rang.Vier },
    { kleur: Kleur.Schoppen, rang: Rang.Twee },
    { kleur: Kleur.Harten, rang: Rang.Vrouw },
    { kleur: Kleur.Harten, rang: Rang.Zeven },
    { kleur: Kleur.Harten, rang: Rang.Drie },
    { kleur: Kleur.Ruiten, rang: Rang.Boer },
    { kleur: Kleur.Ruiten, rang: Rang.Vijf },
    { kleur: Kleur.Ruiten, rang: Rang.Drie },
    { kleur: Kleur.Klaveren, rang: Rang.Zes },
    { kleur: Kleur.Klaveren, rang: Rang.Twee },
  ];

  it('1. Valideert dat de hand exact 10 HCP heeft en een 5-3-3-2 verdeling', () => {
    expect(berekenHcp(hand10Hcp5332)).toBe(10);
    const beoordeling = evaluerenHand(hand10Hcp5332);
    expect(beoordeling.vorm).toBe('5332');
    expect(beoordeling.evenwichtig).toBe(true);
  });

  it('2. Biedmotor opent NIET met 2♠ op 10 HCP met 5-3-3-2 verdeling (geen 4+ minor)', () => {
    const bod = bepaalBieding(hand10Hcp5332, legeContext).bod;

    // Het bod moet een PAS zijn (onvoldoende openingskracht < 12 HCP / < 26 Zar, en geen 4+ minor voor Muiderberg)
    expect(bod.type).toBe(BodType.Pas);
    expect(bod).not.toEqual({
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Schoppen,
    });
  });

  it('3. BepaalBiedHerkomst geeft een Pas (Law 18A) herkomst voor de 10 HCP 5-3-3-2 hand', () => {
    const bod = bepaalBieding(hand10Hcp5332, legeContext).bod;
    const beoordeling = evaluerenHand(hand10Hcp5332);
    const herkomst = bepaalBiedHerkomst(
      bod,
      hand10Hcp5332,
      legeContext,
      getActiefBiedSysteem(),
      beoordeling
    );

    expect(herkomst.type).toBe('pas');
    expect(herkomst.regelNaam).toBe('Pas (Law 18A)');
  });

  it('4. Muiderberg 2♠ opent WEL bij 8 HCP met 5-kaart Schoppen én een 4+ minor (5-2-4-2)', () => {
    // ♠ A, K, 8, 4, 2 (7 HCP), ♥ 7, 3 (0 HCP), ♦ J, 5, 3, 2 (1 HCP), ♣ 6, 2 (0 HCP) -> 8 HCP, 5♠ 4♦
    const handMuiderberg: Hand = [
      { kleur: Kleur.Schoppen, rang: Rang.Aas },
      { kleur: Kleur.Schoppen, rang: Rang.Heer },
      { kleur: Kleur.Schoppen, rang: Rang.Acht },
      { kleur: Kleur.Schoppen, rang: Rang.Vier },
      { kleur: Kleur.Schoppen, rang: Rang.Twee },
      { kleur: Kleur.Harten, rang: Rang.Zeven },
      { kleur: Kleur.Harten, rang: Rang.Drie },
      { kleur: Kleur.Ruiten, rang: Rang.Boer },
      { kleur: Kleur.Ruiten, rang: Rang.Vijf },
      { kleur: Kleur.Ruiten, rang: Rang.Drie },
      { kleur: Kleur.Ruiten, rang: Rang.Twee },
      { kleur: Kleur.Klaveren, rang: Rang.Zes },
      { kleur: Kleur.Klaveren, rang: Rang.Twee },
    ];

    const bod = bepaalBieding(
      handMuiderberg,
      legeContext,
      STANDAARD_BIEDERMEIJER_ROOD
    ).bod;

    expect(bod.type).toBe(BodType.Bod);
    expect(bod.niveau).toBe(2);
    expect(bod.kleur).toBe(BiedKleur.Schoppen);
    expect(bod.alert).toBe(true);

    const analyse = genereerBiedAnalyse(
      bod,
      handMuiderberg,
      legeContext,
      'Noord',
      STANDAARD_BIEDERMEIJER_ROOD
    );
    expect(analyse.herkomst.regelId).toBe('muiderberg_2s');
    expect(analyse.uitleg).toContain('Muiderberg 2♠');
  });

  it('5. Hand met 14 HCP en 5-3-3-2 verdeling opent 1♠ op de 1-lijn', () => {
    // ♠ A, K, Q, 4, 2 (9 HCP), ♥ Q, 7, 3 (2 HCP), ♦ K, 5, 3 (3 HCP), ♣ 6, 2 (0 HCP) -> 14 HCP
    const hand14Hcp: Hand = [
      { kleur: Kleur.Schoppen, rang: Rang.Aas },
      { kleur: Kleur.Schoppen, rang: Rang.Heer },
      { kleur: Kleur.Schoppen, rang: Rang.Vrouw },
      { kleur: Kleur.Schoppen, rang: Rang.Vier },
      { kleur: Kleur.Schoppen, rang: Rang.Twee },
      { kleur: Kleur.Harten, rang: Rang.Vrouw },
      { kleur: Kleur.Harten, rang: Rang.Zeven },
      { kleur: Kleur.Harten, rang: Rang.Drie },
      { kleur: Kleur.Ruiten, rang: Rang.Heer },
      { kleur: Kleur.Ruiten, rang: Rang.Vijf },
      { kleur: Kleur.Ruiten, rang: Rang.Drie },
      { kleur: Kleur.Klaveren, rang: Rang.Zes },
      { kleur: Kleur.Klaveren, rang: Rang.Twee },
    ];

    const bod = bepaalBieding(hand14Hcp, legeContext).bod;

    expect(bod.type).toBe(BodType.Bod);
    expect(bod.niveau).toBe(1);
    expect(bod.kleur).toBe(BiedKleur.Schoppen);
    expect(bod.alert).toBeFalsy();
  });
});
