import { describe, it, expect, afterEach } from 'vitest';
import {
  bepaalBiedContext,
  bepaalBieding,
  setActiefJsonSysteem,
  setActiefBiedSysteem,
  STANDAARD_BIEDERMEIJER_ROOD,
} from '../src/engine/biddingEngine';
import { bepaalBiederRol } from '../src/engine/jsonBiddingEngine';
import { BodType, Kleur as BiedKleur, type BiedCall, type Bieding, type Speler } from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Kaart } from '../src/types/cards';

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

function maakHand(kaarten: Array<[Kleur, Rang]>): Hand {
  return kaarten.map(([kleur, rang]) => k(kleur, rang));
}

describe('Sessie 134 — Bugfix: Voorkom verwisseling van partner en tegenstander bij biedregelmatching', () => {
  afterEach(() => {
    setActiefBiedSysteem(STANDAARD_BIEDERMEIJER_ROOD);
    setActiefJsonSysteem('nbb-biedermeijer-groen');
  });

  // Hand voor Oost (of antwoorder): 4-kaart schoppen, 8 HCP (♠ A B 7 4, ♥ 8 5 2, ♦ 9 3, ♣ H 8 6 2)
  const hand4Schoppen8Hcp = maakHand([
    [Kleur.Schoppen, Rang.Aas],
    [Kleur.Schoppen, Rang.Boer],
    [Kleur.Schoppen, Rang.Zeven],
    [Kleur.Schoppen, Rang.Vier],
    [Kleur.Harten, Rang.Acht],
    [Kleur.Harten, Rang.Vijf],
    [Kleur.Harten, Rang.Twee],
    [Kleur.Ruiten, Rang.Negen],
    [Kleur.Ruiten, Rang.Drie],
    [Kleur.Klaveren, Rang.Heer],
    [Kleur.Klaveren, Rang.Acht],
    [Kleur.Klaveren, Rang.Zes],
    [Kleur.Klaveren, Rang.Twee],
  ]);

  it('reproductie W: 1♦, N: X, O: ? -> Oost antwoordt 1♠ op partners 1♦-opening en matcht GEEN informatiedoublet-antwoord', () => {
    const calls: BiedCall[] = [
      {
        callType: 'bid',
        bieder: 'west',
        bod: { bieder: 'west', kleur: 'diamonds', niveau: 1 },
      },
      {
        callType: 'double',
        bieder: 'north',
      },
    ];

    const ctx = bepaalBiedContext(calls, { speler: 'east' });
    const res = bepaalBieding(hand4Schoppen8Hcp, ctx, 'nbb-biedermeijer-groen');

    expect(res.bod.type).toBe(BodType.Bod);
    expect(res.bod.niveau).toBe(1);
    expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
    // Mag absoluut NIET matchen op een regel voor antwoord op partners informatiedoublet
    expect(res.analyse.herkomst.regelId).not.toBe('info-double-antwoord-1s');
    expect(res.analyse.herkomst.familieId).not.toBe('informatiedoublet');
    expect((res.analyse.uitleg ?? '').toLowerCase()).not.toContain('informatiedoublet');
    // Moet matchen op regulier 1♠ antwoord op partners 1♦ opening
    expect(res.analyse.herkomst.regelId).toBe('antw-1s-na-1cdh');
    expect(res.analyse.herkomst.familieId).toBe('opening-1-vierkaart-hoog');
  });

  it('werkt voor alle 4 windrichtingen met correct relatief perspectief (partner opent 1♦, tegenstander doubleert)', () => {
    const scenarioPosities: Array<{ opener: Speler; doubler: Speler; bieder: Speler }> = [
      { opener: 'west', doubler: 'north', bieder: 'east' },
      { opener: 'north', doubler: 'east', bieder: 'south' },
      { opener: 'east', doubler: 'south', bieder: 'west' },
      { opener: 'south', doubler: 'west', bieder: 'north' },
    ];

    for (const { opener, doubler, bieder } of scenarioPosities) {
      const calls: BiedCall[] = [
        {
          callType: 'bid',
          bieder: opener,
          bod: { bieder: opener, kleur: 'diamonds', niveau: 1 },
        },
        {
          callType: 'double',
          bieder: doubler,
        },
      ];

      const ctx = bepaalBiedContext(calls, { speler: bieder });
      const res = bepaalBieding(hand4Schoppen8Hcp, ctx, 'nbb-biedermeijer-groen');

      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(1);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
      expect(res.analyse.herkomst.regelId).toBe('antw-1s-na-1cdh');
      expect(res.analyse.herkomst.familieId).toBe('opening-1-vierkaart-hoog');
    }
  });

  it('herkent positie ook zonder expliciete speler-tags op individuele biedingen (puur op volgorde in veiling)', () => {
    const biedingenZonderSpeler: Bieding[] = [
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten }, // Partner (2 stappen terug)
      { type: BodType.Double }, // Tegenstander (1 stap terug)
    ];

    const ctx = bepaalBiedContext(biedingenZonderSpeler, { speler: 'east' });
    const res = bepaalBieding(hand4Schoppen8Hcp, ctx, 'nbb-biedermeijer-groen');

    expect(res.bod.type).toBe(BodType.Bod);
    expect(res.bod.niveau).toBe(1);
    expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
    expect(res.analyse.herkomst.regelId).toBe('antw-1s-na-1cdh');
    expect(res.analyse.herkomst.familieId).not.toBe('informatiedoublet');
  });

  it('matcht WEL info-double-antwoord-1s wanneer tegenstander 1♦ opent, partner X biedt en rechtertegenstander past (W: 1♦, N: X, O: Pas, Z: ?)', () => {
    const calls: BiedCall[] = [
      {
        callType: 'bid',
        bieder: 'west',
        bod: { bieder: 'west', kleur: 'diamonds', niveau: 1 },
      },
      {
        callType: 'double',
        bieder: 'north',
      },
      {
        callType: 'pass',
        bieder: 'east',
      },
    ];

    const ctx = bepaalBiedContext(calls, { speler: 'south' });
    const res = bepaalBieding(hand4Schoppen8Hcp, ctx, 'nbb-biedermeijer-groen');

    expect(res.bod.type).toBe(BodType.Bod);
    expect(res.bod.niveau).toBe(1);
    expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
    expect(res.analyse.herkomst.regelId).toBe('info-double-antwoord-1s');
    expect(res.analyse.herkomst.familieId).toBe('informatiedoublet');
  });

  it('normaliseert biederrollen (eigen, partner, lho, rho) exact vanuit het perspectief van elke windrichting', () => {
    const verloop: Bieding[] = [
      { type: BodType.Pas, speler: 'south' },
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'west' },
      { type: BodType.Double, speler: 'north' },
    ];

    expect(bepaalBiederRol(verloop, 0, 'east')).toBe('lho');
    expect(bepaalBiederRol(verloop, 1, 'east')).toBe('partner');
    expect(bepaalBiederRol(verloop, 2, 'east')).toBe('rho');
  });
});
