import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  berekenGarandeerdeSlagen,
  detecteerRobotClaim,
} from '../src/engine/bridge/claimEngine';
import { GameTable as EngineGameTable } from '../src/engine/table/gameTable';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { GameTable } from '../src/ui/components/GameTable';
import { PlayTable, isHandOpenOpTafel } from '../src/ui/components/PlayTable';
import { Kleur, Rang, type Deal, type Kaart } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

describe('Sessie 134 — Eerlijke Robot-Claims (WBF Law 68) & Single-Dummy Bewijs', () => {
  it('1. Robot-leider claimt bij 2 <= R <= 6 met waterdichte topkaarten en levert topKaarten + redenCode', () => {
    // R = 3 kaarten per speler. West is leider in Sans Atout en is aan slag met ♠A, ♠H, ♦A.
    const deal: Deal = {
      west: [k(Kleur.Schoppen, Rang.Aas), k(Kleur.Schoppen, Rang.Heer), k(Kleur.Ruiten, Rang.Aas)],
      east: [k(Kleur.Klaveren, Rang.Twee), k(Kleur.Klaveren, Rang.Drie), k(Kleur.Klaveren, Rang.Vier)],
      north: [k(Kleur.Schoppen, Rang.Vrouw), k(Kleur.Harten, Rang.Heer), k(Kleur.Ruiten, Rang.Heer)],
      south: [k(Kleur.Schoppen, Rang.Boer), k(Kleur.Harten, Rang.Vrouw), k(Kleur.Ruiten, Rang.Vrouw)],
    };

    const claim = detecteerRobotClaim({
      robotSpeler: 'west',
      leider: 'west',
      mensPositie: 'south',
      huidigeSlagLengte: 0,
      reedsBehaaldeSlagen: { ns: 3, ew: 7 },
      troef: 'sans_atout',
      aanZet: 'west',
      resterendeHanden: deal,
    });

    expect(claim).not.toBeNull();
    expect(claim?.claimendeSpeler).toBe('west');
    expect(claim?.geclaimdeSlagen).toBe(3);
    expect(claim?.redenCode).toBe('top_winners_no_trump');
    expect(claim?.topKaarten).toBeDefined();
    expect(claim?.topKaarten?.length).toBeGreaterThanOrEqual(3);
  });

  it('2. Robot-tegenspeler aan slag claimt bij 2 <= R <= 6 wanneer hij alle resterende slagen met topkaarten incasseert', () => {
    // Zuid (mens) is leider in SA, maar Robot West is aan slag met ♠A, ♠H, ♠V (R = 3)
    const deal: Deal = {
      west: [k(Kleur.Schoppen, Rang.Aas), k(Kleur.Schoppen, Rang.Heer), k(Kleur.Schoppen, Rang.Vrouw)],
      east: [k(Kleur.Klaveren, Rang.Twee), k(Kleur.Klaveren, Rang.Drie), k(Kleur.Klaveren, Rang.Vier)],
      north: [k(Kleur.Harten, Rang.Twee), k(Kleur.Harten, Rang.Drie), k(Kleur.Harten, Rang.Vier)],
      south: [k(Kleur.Ruiten, Rang.Aas), k(Kleur.Ruiten, Rang.Heer), k(Kleur.Ruiten, Rang.Vrouw)],
    };

    const claim = detecteerRobotClaim({
      robotSpeler: 'west',
      leider: 'south',
      mensPositie: 'south',
      huidigeSlagLengte: 0,
      reedsBehaaldeSlagen: { ns: 6, ew: 4 },
      troef: 'sans_atout',
      aanZet: 'west',
      resterendeHanden: deal,
    });

    expect(claim).not.toBeNull();
    expect(claim?.claimendeSpeler).toBe('west');
    expect(claim?.geclaimdeSlagen).toBe(3);
  });

  it('3. Geen "Glazen Bol": Robot claimt NIET wanneer een snit op een ontbrekende heer/vrouw nodig is (zelfs als DDS 100% zegt)', () => {
    // R = 2, Sans Atout.
    // Robot West is leider, Oost (dummy) is aan slag met ♠B, ♠10.
    // West heeft ♠A, ♠V.
    // Zuid heeft ♠H, ♠4 (ligt tussen Oost en West in: Oost -> Zuid -> West -> Noord, dus in Double Dummy slaagt de snit altijd!).
    // Noord heeft ♥2, ♦2.
    const snitDeal: Deal = {
      east: [k(Kleur.Schoppen, Rang.Boer), k(Kleur.Schoppen, Rang.Tien)],
      west: [k(Kleur.Schoppen, Rang.Aas), k(Kleur.Schoppen, Rang.Vrouw)],
      south: [k(Kleur.Schoppen, Rang.Heer), k(Kleur.Schoppen, Rang.Vier)],
      north: [k(Kleur.Harten, Rang.Twee), k(Kleur.Ruiten, Rang.Twee)],
    };

    // Bewijs dat Double Dummy (met glazen bol) hier inderdaad 2 slagen voor EW garandeert:
    const ddsEw = berekenGarandeerdeSlagen(snitDeal, 'sans_atout', 'EW', 'east');
    expect(ddsEw).toBe(2);

    // Maar Single-Dummy weet Robot West/Oost niet of Noord of Zuid ♠H heeft!
    // Daarom mag detecteerRobotClaim hier NIET claimen:
    const claim = detecteerRobotClaim({
      robotSpeler: 'east',
      leider: 'west',
      mensPositie: 'south',
      huidigeSlagLengte: 0,
      reedsBehaaldeSlagen: { ns: 3, ew: 8 },
      troef: 'sans_atout',
      aanZet: 'east',
      resterendeHanden: snitDeal,
    });

    expect(claim).toBeNull();
  });

  it('4. Robot concedeert NIET ongevraagd wanneer de menselijke speler leider is en claimt niet bij R === 1 of R > 6', () => {
    // Zuid (mens) is leider en heeft alle topkaarten, maar Robot West mag het spel van de mens niet ongevraagd afbreken
    const dealR3: Deal = {
      south: [k(Kleur.Schoppen, Rang.Aas), k(Kleur.Schoppen, Rang.Heer), k(Kleur.Schoppen, Rang.Vrouw)],
      north: [k(Kleur.Harten, Rang.Twee), k(Kleur.Harten, Rang.Drie), k(Kleur.Harten, Rang.Vier)],
      west: [k(Kleur.Schoppen, Rang.Twee), k(Kleur.Schoppen, Rang.Drie), k(Kleur.Schoppen, Rang.Vier)],
      east: [k(Kleur.Klaveren, Rang.Twee), k(Kleur.Klaveren, Rang.Drie), k(Kleur.Klaveren, Rang.Vier)],
    };

    const geenConcessie = detecteerRobotClaim({
      robotSpeler: 'west',
      leider: 'south',
      mensPositie: 'south',
      huidigeSlagLengte: 0,
      reedsBehaaldeSlagen: { ns: 8, ew: 2 },
      troef: 'sans_atout',
      aanZet: 'south',
      resterendeHanden: dealR3,
    });
    expect(geenConcessie).toBeNull();

    // Bij R === 1 (laatste slag) gewoon de laatste kaart spelen i.p.v. claim-popup
    const dealR1: Deal = {
      west: [k(Kleur.Schoppen, Rang.Aas)],
      east: [k(Kleur.Klaveren, Rang.Twee)],
      north: [k(Kleur.Schoppen, Rang.Heer)],
      south: [k(Kleur.Schoppen, Rang.Vrouw)],
    };
    const geenLaatsteSlagClaim = detecteerRobotClaim({
      robotSpeler: 'west',
      leider: 'west',
      mensPositie: 'south',
      huidigeSlagLengte: 0,
      reedsBehaaldeSlagen: { ns: 3, ew: 9 },
      troef: 'sans_atout',
      aanZet: 'west',
      resterendeHanden: dealR1,
    });
    expect(geenLaatsteSlagClaim).toBeNull();
  });

  it('5. EngineGameTable ondersteunt pauzeerVoorClaim, hervatNaClaimWeigering en stopSpelfaseVoorClaim', async () => {
    const rangen: Rang[] = [
      Rang.Aas, Rang.Heer, Rang.Vrouw, Rang.Boer, Rang.Tien,
      Rang.Negen, Rang.Acht, Rang.Zeven, Rang.Zes, Rang.Vijf,
      Rang.Vier, Rang.Drie, Rang.Twee,
    ];
    const deal: Deal = {
      north: rangen.map((r) => k(Kleur.Schoppen, r)),
      east: rangen.map((r) => k(Kleur.Harten, r)),
      south: rangen.map((r) => k(Kleur.Ruiten, r)),
      west: rangen.map((r) => k(Kleur.Klaveren, r)),
    };

    let voorSlagStartCalls = 0;

    // Scenario A: Claim geaccepteerd bij begin slag 9 -> stopt direct op 8 gespeelde slagen en eindstand 13-0
    const tafelAccept = new EngineGameTable({
      dealer: 'north',
      deal,
      spelers: {
        north: new RobotSpeler('n', 'N', 'north', { hand: deal.north, thinkingDelayMs: 0 }),
        east: new RobotSpeler('e', 'O', 'east', { hand: deal.east, thinkingDelayMs: 0 }),
        south: new RobotSpeler('s', 'Z', 'south', { hand: deal.south, thinkingDelayMs: 0 }),
        west: new RobotSpeler('w', 'W', 'west', { hand: deal.west, thinkingDelayMs: 0 }),
      },
      events: {
        onVoorSlagStart: (slagNummer) => {
          voorSlagStartCalls++;
          if (slagNummer === 9) {
            tafelAccept.pauzeerVoorClaim();
            // Simuleer gebruiker die op "Accepteer claim" klikt:
            setTimeout(() => {
              tafelAccept.stopSpelfaseVoorClaim(13, 0);
            }, 5);
          }
        },
      },
    });

    tafelAccept.contract = {
      bod: { bieder: 'north', niveau: 6, kleur: 'spades' },
      declarer: 'north',
      level: 6,
      suit: 'spades',
      isDouble: false,
      isRedouble: false,
    };
    tafelAccept.leider = 'north';
    tafelAccept.dummy = 'south';

    await tafelAccept.speelSpelfase();

    expect(voorSlagStartCalls).toBe(9);
    expect(tafelAccept.slagen.length).toBe(8);
    expect(tafelAccept.slagenNs).toBe(13);
    expect(tafelAccept.slagenEw).toBe(0);
    expect(tafelAccept.huidigeFase).toBe('voltooid');

    // Scenario B: Claim geweigerd bij begin slag 9 -> speelt alle 13 slagen netjes uit
    let geweigerd = false;
    const tafelWeiger = new EngineGameTable({
      dealer: 'north',
      deal,
      spelers: {
        north: new RobotSpeler('n2', 'N', 'north', { hand: deal.north, thinkingDelayMs: 0 }),
        east: new RobotSpeler('e2', 'O', 'east', { hand: deal.east, thinkingDelayMs: 0 }),
        south: new RobotSpeler('s2', 'Z', 'south', { hand: deal.south, thinkingDelayMs: 0 }),
        west: new RobotSpeler('w2', 'W', 'west', { hand: deal.west, thinkingDelayMs: 0 }),
      },
      events: {
        onVoorSlagStart: (slagNummer) => {
          if (slagNummer === 9 && !geweigerd) {
            tafelWeiger.pauzeerVoorClaim();
            setTimeout(() => {
              geweigerd = true;
              tafelWeiger.hervatNaClaimWeigering();
            }, 5);
          }
        },
      },
    });

    tafelWeiger.contract = {
      bod: { bieder: 'north', niveau: 6, kleur: 'spades' },
      declarer: 'north',
      level: 6,
      suit: 'spades',
      isDouble: false,
      isRedouble: false,
    };
    tafelWeiger.leider = 'north';
    tafelWeiger.dummy = 'south';

    await tafelWeiger.speelSpelfase();
    expect(tafelWeiger.slagen.length).toBe(13);
    expect(tafelWeiger.slagenNs).toBe(13); // Noord troeft slag 1 in en maakt alle 13 slagen
  });

  it('6. UI (PlayTable & GameTable): Robot-claim legt alle 4 handen open (WBF Law 68C) en toont Robot-Claim Banner met geformatteerde topkaarten', () => {
    // 1. Controleer dat isHandOpenOpTafel met alleHandenOpen = true altijd true teruggeeft
    expect(
      isHandOpenOpTafel({
        speler: 'West',
        mensPositie: 'Zuid',
        leider: 'West',
        dummy: 'Oost',
        isDummyOpen: true,
        alleHandenOpen: true,
      })
    ).toBe(true);

    // 2. Render GameTable bij R = 3 (slagenStand: nz=6, ow=4) waar Robot West aan slag is met ♠A, ♠H, ♠V
    const initialHanden = {
      West: [k(Kleur.Schoppen, Rang.Aas), k(Kleur.Schoppen, Rang.Heer), k(Kleur.Schoppen, Rang.Vrouw)],
      Oost: [k(Kleur.Klaveren, Rang.Twee), k(Kleur.Klaveren, Rang.Drie), k(Kleur.Klaveren, Rang.Vier)],
      Noord: [k(Kleur.Harten, Rang.Twee), k(Kleur.Harten, Rang.Drie), k(Kleur.Harten, Rang.Vier)],
      Zuid: [k(Kleur.Ruiten, Rang.Heer), k(Kleur.Ruiten, Rang.Vrouw), k(Kleur.Ruiten, Rang.Boer)],
    };

    const geslotenVeiling: Bid[] = [
      { type: BodType.Pas, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
      { type: BodType.Bod, niveau: 3, kleur: BiedKleur.SansAtout, isSansAtout: true, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
      { type: BodType.Pas, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
    ];

    const html = renderToStaticMarkup(
      <GameTable
        initialHanden={initialHanden}
        initialBiedingen={geslotenVeiling}
        gever="Noord"
        mensPositie="Zuid"
        autoStartVeiling={false}
        initialSlagenStand={{ nz: 6, ow: 4 }}
      />
    );

    // Robot-claim banner en topbar-indicator moeten zichtbaar zijn op de speeltafel
    expect(html).toContain('data-testid="topbar-robot-claim-indicator"');
    expect(html).toContain('data-testid="robot-claim-banner"');
    expect(html).toContain('data-testid="accepteer-robot-claim-btn"');
    expect(html).toContain('data-testid="weiger-robot-claim-btn"');
    expect(html).toContain('Robot West claimt de resterende 3 slagen');
    // Geformatteerde kaarten via formatKaart (♠A, ♠H, ♠V)
    expect(html).toContain('♠A');
    expect(html).toContain('♠H');
    expect(html).toContain('♠V');

    // Alle 4 handen liggen open op tafel tijdens de claim (geen dichte kaarten)
    expect(html).not.toContain('data-testid="dichte-kaart"');

    // En verifieer dat PlayTable bij alleHandenOpen=false wél dichte kaarten toont voor West/Oost
    const htmlGesloten = renderToStaticMarkup(
      <PlayTable
        huidigeSlag={[]}
        handSpeler={initialHanden.Zuid}
        aanDeBeurt="West"
        onSpeelKaart={vi.fn()}
        alleHanden={initialHanden}
        slagenStand={{ nz: 6, ow: 4 }}
        leider="Zuid"
        dummy="Noord"
        isDummyOpen={true}
        alleHandenOpen={false}
      />
    );
    expect(htmlGesloten).toContain('data-testid="dichte-kaart"');
  });
});
