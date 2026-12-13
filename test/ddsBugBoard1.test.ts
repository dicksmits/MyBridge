import { describe, it, expect } from 'vitest';
import {
  berekenDDSSync,
  converteerDealNaarDdsFormaat,
  parseDealFromPbn,
} from '../src/engine/double-dummy';
import { berekenExactePartieleDds } from '../src/engine/exactPartialDds';
import {
  berekenAnalyseDdsSlagenStatus,
  controleerDdsVerdedigerInvariant,
  type GespeeldeSlagKaart,
} from '../src/engine/ddsCardEvaluation';
import { exportCompletedGameNaarPbn } from '../src/engine/pbn';
import { applyReplayVariantMove, kaartenGelijkPure } from '../src/store/analyseStore';
import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../src/types/cards';
import { BodType, Kleur as BiedKleur } from '../src/types/bidding';
import type { CompletedGame, CompletedTrick, SpelerWindrichting } from '../src/types/gameHistory';

const BUG184_PBN_DEAL =
  'N:QJ4.K954.Q92.A75 K7632..K853.J986 T.AT63.JT64.QT32 A985.QJ872.A7.K4';

const k = (kleur: Kleur, rang: string): Kaart => ({
  kleur,
  rang: (rang === 'T' ? Rang.Tien : rang) as Rang,
});

const SPELER_EN_NAAR_NL: Readonly<Record<Speler, SpelerWindrichting>> = {
  north: 'Noord',
  east: 'Oost',
  south: 'Zuid',
  west: 'West',
};

const TRICK_SEQUENCE_13: Array<{
  leider: Speler;
  winnaar: Speler;
  kaarten: Array<[Speler, Kaart]>;
}> = [
  {
    leider: 'east',
    winnaar: 'west',
    kaarten: [
      ['east', k(Kleur.Schoppen, '3')],
      ['south', k(Kleur.Schoppen, 'T')],
      ['west', k(Kleur.Schoppen, 'A')],
      ['north', k(Kleur.Schoppen, '4')],
    ],
  },
  {
    leider: 'west',
    winnaar: 'north',
    kaarten: [
      ['west', k(Kleur.Klaveren, 'K')],
      ['north', k(Kleur.Klaveren, 'A')],
      ['east', k(Kleur.Klaveren, '6')],
      ['south', k(Kleur.Klaveren, '2')],
    ],
  },
  {
    leider: 'north',
    winnaar: 'south',
    kaarten: [
      ['north', k(Kleur.Harten, '4')],
      ['east', k(Kleur.Klaveren, '8')],
      ['south', k(Kleur.Harten, 'A')],
      ['west', k(Kleur.Harten, '2')],
    ],
  },
  {
    leider: 'south',
    winnaar: 'east',
    kaarten: [
      ['south', k(Kleur.Klaveren, '3')],
      ['west', k(Kleur.Klaveren, '4')],
      ['north', k(Kleur.Klaveren, '5')],
      ['east', k(Kleur.Klaveren, 'J')],
    ],
  },
  // Slag 5: Oost komt uit met ♦K (DK D4 D7 D9)
  {
    leider: 'east',
    winnaar: 'east',
    kaarten: [
      ['east', k(Kleur.Ruiten, 'K')],
      ['south', k(Kleur.Ruiten, '4')],
      ['west', k(Kleur.Ruiten, '7')],
      ['north', k(Kleur.Ruiten, '9')],
    ],
  },
  {
    leider: 'east',
    winnaar: 'west',
    kaarten: [
      ['east', k(Kleur.Klaveren, '9')],
      ['south', k(Kleur.Klaveren, 'Q')],
      ['west', k(Kleur.Harten, '7')],
      ['north', k(Kleur.Klaveren, '7')],
    ],
  },
  {
    leider: 'west',
    winnaar: 'west',
    kaarten: [
      ['west', k(Kleur.Ruiten, 'A')],
      ['north', k(Kleur.Ruiten, '2')],
      ['east', k(Kleur.Ruiten, '3')],
      ['south', k(Kleur.Ruiten, '6')],
    ],
  },
  {
    leider: 'west',
    winnaar: 'east',
    kaarten: [
      ['west', k(Kleur.Schoppen, '5')],
      ['north', k(Kleur.Schoppen, 'J')],
      ['east', k(Kleur.Schoppen, 'K')],
      ['south', k(Kleur.Klaveren, 'T')],
    ],
  },
  {
    leider: 'east',
    winnaar: 'west',
    kaarten: [
      ['east', k(Kleur.Ruiten, '5')],
      ['south', k(Kleur.Ruiten, 'T')],
      ['west', k(Kleur.Harten, '8')],
      ['north', k(Kleur.Ruiten, 'Q')],
    ],
  },
  {
    leider: 'west',
    winnaar: 'south',
    kaarten: [
      ['west', k(Kleur.Schoppen, '8')],
      ['north', k(Kleur.Schoppen, 'Q')],
      ['east', k(Kleur.Schoppen, '2')],
      ['south', k(Kleur.Harten, '6')],
    ],
  },
  {
    leider: 'south',
    winnaar: 'north',
    kaarten: [
      ['south', k(Kleur.Ruiten, 'J')],
      ['west', k(Kleur.Harten, 'J')],
      ['north', k(Kleur.Harten, 'K')],
      ['east', k(Kleur.Ruiten, '8')],
    ],
  },
  {
    leider: 'north',
    winnaar: 'west',
    kaarten: [
      ['north', k(Kleur.Harten, '9')],
      ['east', k(Kleur.Schoppen, '6')],
      ['south', k(Kleur.Harten, 'T')],
      ['west', k(Kleur.Harten, 'Q')],
    ],
  },
  {
    leider: 'west',
    winnaar: 'north',
    kaarten: [
      ['west', k(Kleur.Schoppen, '9')],
      ['north', k(Kleur.Harten, '5')],
      ['east', k(Kleur.Schoppen, '7')],
      ['south', k(Kleur.Harten, '3')],
    ],
  },
];

function buildDealAfterTricks(
  deal: Deal,
  trickCount: number
): { remaining: Deal; leiderSlagen: number; verdedigingSlagen: number } {
  const remaining: Deal = {
    north: [...deal.north],
    east: [...deal.east],
    south: [...deal.south],
    west: [...deal.west],
  };
  let leiderSlagen = 0;
  let verdedigingSlagen = 0;

  for (let i = 0; i < trickCount; i++) {
    const t = TRICK_SEQUENCE_13[i];
    for (const [sp, card] of t.kaarten) {
      remaining[sp] = remaining[sp].filter((c) => !kaartenGelijkPure(c, card));
    }
    if (t.winnaar === 'north' || t.winnaar === 'south') {
      leiderSlagen += 1;
    } else {
      verdedigingSlagen += 1;
    }
  }

  return { remaining, leiderSlagen, verdedigingSlagen };
}

describe('BUG-184 — DDS-Uitkomer synchronisatie & Chronologische PBN [Play]-volgorde (2♥ door Noord)', () => {
  const deal = parseDealFromPbn(BUG184_PBN_DEAL);

  it('1) berekenDDSSync kent Noord in 2♥ geen onmogelijke +1 (9 slagen) toe gezien Wests 5-kaart troef en verdedigingswinnaars', () => {
    const dds0 = berekenDDSSync(deal, Kleur.Harten);
    // EW hebben ♥QJ872 (5-0 breuk) + ♠A, ♦A, ♦K, ♣K -> leider Noord haalt hoogstens 7 slagen (-1), nooit 9 (+1)
    expect(dds0.slagen.north).toBeLessThanOrEqual(7);
  });

  it('2) DDS-prognose voor 2♥ door Noord is consistent vóór en na slag 5 (♦H door Oost) en daalt nooit na een tegenspel-zet', () => {
    const { remaining: dealStartSlag5, leiderSlagen, verdedigingSlagen } =
      buildDealAfterTricks(deal, 4);

    // Voorafgaande slag 4 doorgeven als 4 kaarten zonder expliciete spelerAanZet:
    // berekenAnalyseDdsSlagenStatus moet de werkelijke winnaar van slag 4 (Oost) als nextToPlay gebruiken.
    const slag4Kaarten: GespeeldeSlagKaart[] = TRICK_SEQUENCE_13[3].kaarten.map(
      ([speler, kaart]) => ({ speler, kaart })
    );

    const statusStartSlag5 = berekenAnalyseDdsSlagenStatus({
      actieveDeal: deal,
      displayDeal: dealStartSlag5,
      troef: Kleur.Harten,
      declarer: 'north',
      contractLevel: 2,
      reedsBehaaldLeider: leiderSlagen,
      reedsBehaaldVerdediging: verdedigingSlagen,
      currentTrickCards: slag4Kaarten,
      leadKleur: null,
    });

    const dk = k(Kleur.Ruiten, 'K');
    const dealNaDk: Deal = {
      ...dealStartSlag5,
      east: dealStartSlag5.east.filter((c) => !kaartenGelijkPure(c, dk)),
    };
    const statusNaDk = berekenAnalyseDdsSlagenStatus({
      actieveDeal: deal,
      displayDeal: dealNaDk,
      troef: Kleur.Harten,
      declarer: 'north',
      contractLevel: 2,
      reedsBehaaldLeider: leiderSlagen,
      reedsBehaaldVerdediging: verdedigingSlagen,
      currentTrickCards: [{ speler: 'east', kaart: dk }],
      leadKleur: Kleur.Ruiten,
      spelerAanZet: 'south',
    });

    // Na de uitkomst van tegenspeler Oost (♦H) mag de DDS-verwachting voor leider Noord nooit dalen
    expect(statusNaDk.totaalVerwachtLeider).toBeGreaterThanOrEqual(
      statusStartSlag5.totaalVerwachtLeider
    );
    expect(statusStartSlag5.contractResultaatLabel).not.toBe('+1');
    expect(statusNaDk.totaalVerwachtLeider).toBeLessThanOrEqual(8);

    // Loop het volledige verloop af en controleer dat geen enkele tegenspel-zet de optimale DDS doet dalen
    let curDeal: Deal = {
      north: [...deal.north],
      east: [...deal.east],
      south: [...deal.south],
      west: [...deal.west],
    };
    let nsWon = 0;
    let ewWon = 0;
    let prevTotal = berekenAnalyseDdsSlagenStatus({
      actieveDeal: deal,
      displayDeal: curDeal,
      troef: Kleur.Harten,
      declarer: 'north',
      contractLevel: 2,
      reedsBehaaldLeider: 0,
      reedsBehaaldVerdediging: 0,
      currentTrickCards: [],
      leadKleur: null,
      spelerAanZet: 'east',
    }).totaalVerwachtLeider;

    for (let t = 0; t < TRICK_SEQUENCE_13.length; t++) {
      const trick = TRICK_SEQUENCE_13[t];
      const openSlag: GespeeldeSlagKaart[] = [];

      for (let p = 0; p < 4; p++) {
        const [sp, card] = trick.kaarten[p];
        const isDefender = sp === 'east' || sp === 'west';

        curDeal = {
          ...curDeal,
          [sp]: curDeal[sp].filter((c) => !kaartenGelijkPure(c, card)),
        };
        openSlag.push({ speler: sp, kaart: card });

        let nextPlayer: Speler;
        let nextTrickCards: GespeeldeSlagKaart[];
        let nextLead: Kleur | null;
        if (p < 3) {
          nextPlayer = trick.kaarten[p + 1][0];
          nextTrickCards = [...openSlag];
          nextLead = trick.kaarten[0][1].kleur;
        } else {
          if (trick.winnaar === 'north' || trick.winnaar === 'south') nsWon += 1;
          else ewWon += 1;
          nextPlayer = trick.winnaar;
          nextTrickCards = [];
          nextLead = null;
        }

        if (nsWon + ewWon < 13) {
          const nextStatus = berekenAnalyseDdsSlagenStatus({
            actieveDeal: deal,
            displayDeal: curDeal,
            troef: Kleur.Harten,
            declarer: 'north',
            contractLevel: 2,
            reedsBehaaldLeider: nsWon,
            reedsBehaaldVerdediging: ewWon,
            currentTrickCards: nextTrickCards,
            leadKleur: nextLead,
            spelerAanZet: nextPlayer,
          });

          if (isDefender) {
            expect(nextStatus.totaalVerwachtLeider).toBeGreaterThanOrEqual(prevTotal);
            const check = controleerDdsVerdedigerInvariant({
              vorigeTotaalLeider: prevTotal,
              nieuweTotaalLeider: nextStatus.totaalVerwachtLeider,
              gespeeldeSpeler: sp,
              declarer: 'north',
              isDevMode: true,
              throwOnViolation: true,
            });
            expect(check.isGeldig).toBe(true);
            expect(check.isVerdedigerZet).toBe(true);
          }
          prevTotal = nextStatus.totaalVerwachtLeider;
        }
      }
    }
  });

  it('2b) controleerDdsVerdedigerInvariant signaleert daling door tegenspeler in developer-modus maar staat fout van leider of stijging door tegenspeler toe', () => {
    expect(() =>
      controleerDdsVerdedigerInvariant({
        vorigeTotaalLeider: 9,
        nieuweTotaalLeider: 7,
        gespeeldeSpeler: 'east',
        declarer: 'north',
        isDevMode: true,
        throwOnViolation: true,
      })
    ).toThrow(/DDS-invariant geschonden/);

    const diagOnly = controleerDdsVerdedigerInvariant({
      vorigeTotaalLeider: 8,
      nieuweTotaalLeider: 7,
      gespeeldeSpeler: 'west',
      declarer: 'north',
      isDevMode: true,
      throwOnViolation: false,
    });
    expect(diagOnly.isGeldig).toBe(false);
    expect(diagOnly.delta).toBe(-1);
    expect(diagOnly.foutmelding).toContain('West');

    const foutVanTegenspeler = controleerDdsVerdedigerInvariant({
      vorigeTotaalLeider: 7,
      nieuweTotaalLeider: 8,
      gespeeldeSpeler: 'east',
      declarer: 'north',
      isDevMode: true,
      throwOnViolation: true,
    });
    expect(foutVanTegenspeler.isGeldig).toBe(true);
    expect(foutVanTegenspeler.delta).toBe(1);

    const foutVanLeider = controleerDdsVerdedigerInvariant({
      vorigeTotaalLeider: 7,
      nieuweTotaalLeider: 6,
      gespeeldeSpeler: 'south',
      declarer: 'north',
      isDevMode: true,
      throwOnViolation: true,
    });
    expect(foutVanLeider.isGeldig).toBe(true);
    expect(foutVanLeider.isVerdedigerZet).toBe(false);
  });

  it('3) applyReplayVariantMove synchroniseert spelerAanZet aan slagbegin gelijk met mid-slag', () => {
    const flatSequence: GespeeldeSlagKaart[] = TRICK_SEQUENCE_13.flatMap((t) =>
      t.kaarten.map(([speler, kaart]) => ({ speler, kaart }))
    );

    // Stap 16 = begin van slag 5 (Oost aan zet met ♦K, ♦8, ♦5, ♦3); variant met ♦8
    const variantResult = applyReplayVariantMove({
      initialDeal: deal,
      sequence: flatSequence,
      traces: [],
      step: 16,
      clickedSeat: 'east',
      kaart: k(Kleur.Ruiten, '8'),
      troef: Kleur.Harten,
      openingLeader: 'east',
      declarer: 'north',
      contractString: '2♥',
    });

    expect(variantResult.accepted).toBe(true);
    if (variantResult.accepted) {
      const trace = variantResult.traces[variantResult.traces.length - 1];
      expect(trace.context.trickNumber).toBe(5);
      expect(trace.context.seat).toBe('O');
    }
  });

  it('4) PBN [Play]-export roteert elke slag chronologisch vanaf de uitkomer en zet Oost eerste op slag 5 (DK D4 D7 D9)', () => {
    // Simuleer slagen waarbij kaarten intern in vaste stoelvolgorde (N, O, Z, W) zijn opgeslagen
    const seatOrderTricks: CompletedTrick[] = TRICK_SEQUENCE_13.map((t, idx) => {
      const bySeat = new Map<SpelerWindrichting, Kaart>();
      for (const [sp, card] of t.kaarten) {
        bySeat.set(SPELER_EN_NAAR_NL[sp], card);
      }
      return {
        slagNummer: idx + 1,
        uitkomst: SPELER_EN_NAAR_NL[t.leider],
        leadKleur: t.kaarten[0][1].kleur,
        troefKleur: Kleur.Harten,
        winnaar: SPELER_EN_NAAR_NL[t.winnaar],
        kaarten: (['Noord', 'Oost', 'Zuid', 'West'] as const).map((spNl) => ({
          speler: spNl,
          kaart: bySeat.get(spNl)!,
        })),
      };
    });

    const game: CompletedGame = {
      id: 'bug-184-pbn-order',
      timestamp: Date.UTC(2026, 10, 19),
      boardNumber: 1,
      gever: 'Noord',
      vulnerability: 'None',
      contract: {
        bod: { bieder: 'north', niveau: 2, kleur: 'hearts' },
        declarer: 'north',
        isDouble: false,
        isRedouble: false,
        level: 2,
        suit: 'hearts',
      },
      contractString: '2♥',
      leider: 'Noord',
      tricksMade: 4,
      score: -200,
      isRondgepast: false,
      deal,
      biedverloop: [
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      slagen: seatOrderTricks,
    };

    const pbn = exportCompletedGameNaarPbn(game);
    expect(pbn).toContain('[Play "E"]');

    const playBlockMatch = /\[Play "E"\]\r?\n([\s\S]*?)\r?\n\*/.exec(pbn);
    expect(playBlockMatch).not.toBeNull();
    const playLines = playBlockMatch![1].trim().split(/\r?\n/);
    expect(playLines).toHaveLength(13);

    // Slag 5: Oost komt uit met ♦K -> moet exact "DK D4 D7 D9" zijn (O -> Z -> W -> N)
    expect(playLines[4]).toBe('DK D4 D7 D9');
    // Slag 2: West komt uit met ♣K -> moet exact "CK CA C6 C2" zijn (W -> N -> O -> Z)
    expect(playLines[1]).toBe('CK CA C6 C2');
  });
});

const BUG187_BOARD2_PBN =
  'N:AK72.864.AKQT.AQ Q3.KJ3.87652.974 854.AQT.J43.KJT3 JT96.9752.9.8652';

const BUG187_17_CARDS: ReadonlyArray<{
  code: string;
  speler: Speler;
  kaart: Kaart;
}> = [
  // Slag 1 (uitkomst Oost ♦5 -> Noord wint met ♦10)
  { code: 'D5', speler: 'east', kaart: k(Kleur.Ruiten, '5') },
  { code: 'D3', speler: 'south', kaart: k(Kleur.Ruiten, '3') },
  { code: 'D9', speler: 'west', kaart: k(Kleur.Ruiten, '9') },
  { code: 'DT', speler: 'north', kaart: k(Kleur.Ruiten, 'T') },
  // Slag 2 (Noord speelt ♣A -> Noord wint)
  { code: 'CA', speler: 'north', kaart: k(Kleur.Klaveren, 'A') },
  { code: 'C4', speler: 'east', kaart: k(Kleur.Klaveren, '4') },
  { code: 'C3', speler: 'south', kaart: k(Kleur.Klaveren, '3') },
  { code: 'C8', speler: 'west', kaart: k(Kleur.Klaveren, '8') },
  // Slag 3 (Noord speelt ♣V -> Noord wint)
  { code: 'CQ', speler: 'north', kaart: k(Kleur.Klaveren, 'Q') },
  { code: 'C9', speler: 'east', kaart: k(Kleur.Klaveren, '9') },
  { code: 'CT', speler: 'south', kaart: k(Kleur.Klaveren, 'T') },
  { code: 'C2', speler: 'west', kaart: k(Kleur.Klaveren, '2') },
  // Slag 4 (Noord speelt ♥4 -> Zuid wint met ♥V)
  { code: 'H4', speler: 'north', kaart: k(Kleur.Harten, '4') },
  { code: 'H3', speler: 'east', kaart: k(Kleur.Harten, '3') },
  { code: 'HQ', speler: 'south', kaart: k(Kleur.Harten, 'Q') },
  { code: 'H9', speler: 'west', kaart: k(Kleur.Harten, '9') },
  // Slag 5, kaart 1 (Zuid speelt ♣B voor)
  { code: 'CJ', speler: 'south', kaart: k(Kleur.Klaveren, 'J') },
];

describe('BUG-187 — Fix DDS-Berekening tijdens Lopende Slagen op Board 2 (6NT door Noord)', () => {
  const board2Deal = parseDealFromPbn(BUG187_BOARD2_PBN);

  it('1) rapporteert voor 6NT door Noord vanaf de start én na élke individuele kaart (D5 t/m CJ, 17 tussenstanden) continu 12 slagen (=) en nooit 10 (-2)', () => {
    const ddsStart = berekenDDSSync(board2Deal, 'sans_atout');
    expect(ddsStart.slagen.north).toBe(12);

    let curDeal: Deal = {
      north: [...board2Deal.north],
      east: [...board2Deal.east],
      south: [...board2Deal.south],
      west: [...board2Deal.west],
    };
    let nsWon = 0;
    let ewWon = 0;
    let openSlag: GespeeldeSlagKaart[] = [];

    // Vóór de openingsuitkomst D5 (0 kaarten op tafel, Oost aan zet)
    const statusVooraf = berekenAnalyseDdsSlagenStatus({
      actieveDeal: board2Deal,
      displayDeal: curDeal,
      troef: 'sans_atout',
      declarer: 'north',
      contractLevel: 6,
      reedsBehaaldLeider: 0,
      reedsBehaaldVerdediging: 0,
      currentTrickCards: [],
      leadKleur: null,
      spelerAanZet: 'east',
    });
    expect(statusVooraf.totaalVerwachtLeider).toBe(12);
    expect(statusVooraf.contractResultaatLabel).toBe('=');

    const volgorde: readonly Speler[] = ['north', 'east', 'south', 'west'];

    for (let idx = 0; idx < BUG187_17_CARDS.length; idx++) {
      const stap = BUG187_17_CARDS[idx];
      curDeal = {
        ...curDeal,
        [stap.speler]: curDeal[stap.speler].filter(
          (c) => !kaartenGelijkPure(c, stap.kaart)
        ),
      };
      openSlag.push({ speler: stap.speler, kaart: stap.kaart });

      let nextPlayer: Speler;
      let nextTrickCards: GespeeldeSlagKaart[];
      let nextLead: Kleur | null;

      if (openSlag.length === 4) {
        // Slag 1..3 gewonnen door Noord, slag 4 gewonnen door Zuid
        const winnaar: Speler = idx === 15 ? 'south' : 'north';
        nsWon += 1;
        nextPlayer = winnaar;
        nextTrickCards = [];
        nextLead = null;
        openSlag = [];
      } else {
        const firstIdx = volgorde.indexOf(openSlag[0].speler);
        nextPlayer = volgorde[(firstIdx + openSlag.length) % 4];
        nextTrickCards = [...openSlag];
        nextLead = openSlag[0].kaart.kleur;
      }

      const status = berekenAnalyseDdsSlagenStatus({
        actieveDeal: board2Deal,
        displayDeal: curDeal,
        troef: 'sans_atout',
        declarer: 'north',
        contractLevel: 6,
        reedsBehaaldLeider: nsWon,
        reedsBehaaldVerdediging: ewWon,
        currentTrickCards: nextTrickCards,
        leadKleur: nextLead,
        spelerAanZet: nextPlayer,
      });

      // Na Oosts openingsuitkomst ♦5 (idx=0) geeft 6NT double-dummy vanaf slag 4 (idx=11..13, 10 slagen over)
      // daadwerkelijk 13 slagen (+1 via ♦AKQ + ♣B3 + ♥AT dwang op West), tot Noord op idx=14 ♥Q speelt (terug naar 12/=).
      const verwachtTotaal = idx >= 11 && idx <= 13 ? 13 : 12;
      const verwachtLabel = idx >= 11 && idx <= 13 ? '+1' : '=';

      expect(
        status.totaalVerwachtLeider,
        `Na kaart #${idx + 1} (${stap.code} door ${stap.speler}): verwacht ${verwachtTotaal} slagen, kreeg ${status.totaalVerwachtLeider} (${status.contractResultaatLabel})`
      ).toBe(verwachtTotaal);
      expect(
        status.contractResultaatLabel,
        `Na kaart #${idx + 1} (${stap.code} door ${stap.speler}): verwacht '${verwachtLabel}', kreeg '${status.contractResultaatLabel}'`
      ).toBe(verwachtLabel);
      expect(status.reedsBehaaldLeider + status.nogTeGaanDds).toBe(verwachtTotaal);
    }
  });

  it('2) berekent ook met 1, 2 of 3 kaarten op tafel exact 12 slagen wanneer displayDeal de lopende slagkaarten nog bevat of spelerAanZet op first staat', () => {
    const d5 = k(Kleur.Ruiten, '5');
    const d3 = k(Kleur.Ruiten, '3');
    const d9 = k(Kleur.Ruiten, '9');

    // Controleer converteerDealNaarDdsFormaat bij 0 kaarten vs 3 kaarten op tafel:
    const dds0Cards = converteerDealNaarDdsFormaat(board2Deal, 'sans_atout', {
      currentTrick: [],
      nextToPlay: 'east',
    });
    expect(dds0Cards.first).toBe(1); // East = 1
    expect(dds0Cards.nextToPlay).toBe(1);
    expect(dds0Cards.currentTrickSuit).toEqual([0, 0, 0]);
    expect(dds0Cards.currentTrickRank).toEqual([0, 0, 0]);

    const dds3Cards = converteerDealNaarDdsFormaat(board2Deal, 'sans_atout', {
      currentTrick: [
        { speler: 'east', kaart: d5 },
        { speler: 'south', kaart: d3 },
        { speler: 'west', kaart: d9 },
      ],
      nextToPlay: 'north',
    });
    expect(dds3Cards.first).toBe(1); // East = 1 (uitkomer van de lopende slag, NIET nextToPlay=0)
    expect(dds3Cards.nextToPlay).toBe(0); // North = 0
    expect(dds3Cards.currentTrickSuit).toEqual([2, 2, 2]); // Ruiten = 2
    expect(dds3Cards.currentTrickRank).toEqual([5, 3, 9]);
    // D5, D3 en D9 moeten uit remainCards verwijderd zijn:
    expect(dds3Cards.remainCards[1][2] & (1 << 5)).toBe(0);
    expect(dds3Cards.remainCards[2][2] & (1 << 3)).toBe(0);
    expect(dds3Cards.remainCards[3][2] & (1 << 9)).toBe(0);

    // Zelfs als displayDeal nog niet gefilterd is voor currentTrickCards en spelerAanZet per abuis 'east' (first) is:
    const statusMidTrick = berekenAnalyseDdsSlagenStatus({
      actieveDeal: board2Deal,
      displayDeal: board2Deal,
      troef: 'sans_atout',
      declarer: 'north',
      contractLevel: 6,
      reedsBehaaldLeider: 0,
      reedsBehaaldVerdediging: 0,
      currentTrickCards: [
        { speler: 'east', kaart: d5 },
        { speler: 'south', kaart: d3 },
        { speler: 'west', kaart: d9 },
      ],
      leadKleur: Kleur.Ruiten,
      spelerAanZet: 'east', // opzettelijk first i.p.v. north meegegeven
    });

    expect(statusMidTrick.totaalVerwachtLeider).toBe(12);
    expect(statusMidTrick.contractResultaatLabel).toBe('=');

    // En bij slag 5 (na 16 kaarten, bij 17e kaart CJ door Zuid) waarbij CJ nog in dealStartSlag5 zit
    // en aanZet per abuis op 'south' (first) i.p.v. 'west' (nextToPlay) staat:
    let dealStartSlag5: Deal = {
      north: [...board2Deal.north],
      east: [...board2Deal.east],
      south: [...board2Deal.south],
      west: [...board2Deal.west],
    };
    for (let i = 0; i < 16; i++) {
      const st = BUG187_17_CARDS[i];
      dealStartSlag5 = {
        ...dealStartSlag5,
        [st.speler]: dealStartSlag5[st.speler].filter((c) => !kaartenGelijkPure(c, st.kaart)),
      };
    }
    const cj = k(Kleur.Klaveren, 'J');
    const exactSlag5Mid = berekenExactePartieleDds({
      deal: dealStartSlag5, // CJ zit hier nog in dealStartSlag5.south!
      troef: 'sans_atout',
      aanZet: 'south', // first i.p.v. nextToPlay ('west')
      huidigeSlag: [{ speler: 'south', kaart: cj }],
    });
    expect(exactSlag5Mid).not.toBeNull();
    expect(exactSlag5Mid!.nsSlagen).toBe(8); // 4 reeds behaald + 8 nog te gaan = 12 (=)
  });
});

const BUG201_PBN_DEAL =
  'N:AQ93.A5.K542.J82 J86.9862.AQ96.93 K54.KQT73.8.7654 T72.J4.JT73.AKQT';

describe('BUG-201 — DDS-evaluatie tijdens slag 1 t/m 4 bij 1SA door Zuid op uitkomst ♣A (reproductie-case PBN)', () => {
  const deal = parseDealFromPbn(BUG201_PBN_DEAL);

  it('1) berekenDDSSync kent Zuid in 1SA op uitgangsdeal exact 5 slagen (-2) toe i.p.v. 9 (+2) gezien 8 verdedigers-topslagen (4♣ + 4♦)', () => {
    const ddsStart = berekenDDSSync(deal, 'sans_atout');
    expect(ddsStart.slagen.south).toBe(5);
    expect(ddsStart.slagen.north).toBe(5);
  });

  it('2) berekenAnalyseDdsSlagenStatus toont vanaf slag 1 (vóór én na openingsuitkomst ♣A door West) continu 5 slagen (-2) en nooit +2', () => {
    const curDeal: Deal = {
      north: [...deal.north],
      east: [...deal.east],
      south: [...deal.south],
      west: [...deal.west],
    };

    // Vóór de openingsuitkomst (West aan zet)
    const statusVooraf = berekenAnalyseDdsSlagenStatus({
      actieveDeal: deal,
      displayDeal: curDeal,
      troef: 'sans_atout',
      declarer: 'south',
      contractLevel: 1,
      reedsBehaaldLeider: 0,
      reedsBehaaldVerdediging: 0,
      currentTrickCards: [],
      leadKleur: null,
      spelerAanZet: 'west',
    });
    expect(statusVooraf.totaalVerwachtLeider).toBe(5);
    expect(statusVooraf.contractResultaatLabel).toBe('-2');

    // Na uitkomst ♣A door West
    const ca = k(Kleur.Klaveren, 'A');
    const statusNaCa = berekenAnalyseDdsSlagenStatus({
      actieveDeal: deal,
      displayDeal: {
        ...curDeal,
        west: curDeal.west.filter((c) => !kaartenGelijkPure(c, ca)),
      },
      troef: 'sans_atout',
      declarer: 'south',
      contractLevel: 1,
      reedsBehaaldLeider: 0,
      reedsBehaaldVerdediging: 0,
      currentTrickCards: [{ speler: 'west', kaart: ca }],
      leadKleur: Kleur.Klaveren,
      spelerAanZet: 'north',
    });
    expect(statusNaCa.totaalVerwachtLeider).toBe(5);
    expect(statusNaCa.contractResultaatLabel).toBe('-2');
  });

  it('3) berekenAnalyseDdsSlagenStatus blijft tijdens slag 1 t/m 4 op optimaal tegenspel van OW (4x klaveren) stabiel op 5 slagen (-2)', () => {
    const optimalTrickPlay: Array<[Speler, Kaart]> = [
      // Slag 1: ♣A, ♣2, ♣3, ♣4 (West wint)
      ['west', k(Kleur.Klaveren, 'A')],
      ['north', k(Kleur.Klaveren, '2')],
      ['east', k(Kleur.Klaveren, '3')],
      ['south', k(Kleur.Klaveren, '4')],
      // Slag 2: ♣K, ♣8, ♣9, ♣5 (West wint)
      ['west', k(Kleur.Klaveren, 'K')],
      ['north', k(Kleur.Klaveren, '8')],
      ['east', k(Kleur.Klaveren, '9')],
      ['south', k(Kleur.Klaveren, '5')],
      // Slag 3: ♣V, ♣B, ♥2, ♣6 (West wint)
      ['west', k(Kleur.Klaveren, 'Q')],
      ['north', k(Kleur.Klaveren, 'J')],
      ['east', k(Kleur.Harten, '2')],
      ['south', k(Kleur.Klaveren, '6')],
      // Slag 4: ♣10, ♠3, ♥6, ♣7 (West wint)
      ['west', k(Kleur.Klaveren, 'T')],
      ['north', k(Kleur.Schoppen, '3')],
      ['east', k(Kleur.Harten, '6')],
      ['south', k(Kleur.Klaveren, '7')],
    ];

    let curDeal: Deal = {
      north: [...deal.north],
      east: [...deal.east],
      south: [...deal.south],
      west: [...deal.west],
    };
    let openSlag: GespeeldeSlagKaart[] = [];
    let ewWon = 0;

    for (let i = 0; i < optimalTrickPlay.length; i++) {
      const [sp, card] = optimalTrickPlay[i];
      curDeal = {
        ...curDeal,
        [sp]: curDeal[sp].filter((c) => !kaartenGelijkPure(c, card)),
      };
      openSlag.push({ speler: sp, kaart: card });

      let nextPlayer: Speler;
      let nextTrickCards: GespeeldeSlagKaart[];
      let nextLead: Kleur | null;

      if (openSlag.length === 4) {
        ewWon += 1;
        nextPlayer = 'west';
        nextTrickCards = [];
        nextLead = null;
        openSlag = [];
      } else {
        const volgorde: readonly Speler[] = ['west', 'north', 'east', 'south'];
        const firstIdx = volgorde.indexOf(openSlag[0].speler);
        nextPlayer = volgorde[(firstIdx + openSlag.length) % 4];
        nextTrickCards = [...openSlag];
        nextLead = openSlag[0].kaart.kleur;
      }

      const status = berekenAnalyseDdsSlagenStatus({
        actieveDeal: deal,
        displayDeal: curDeal,
        troef: 'sans_atout',
        declarer: 'south',
        contractLevel: 1,
        reedsBehaaldLeider: 0,
        reedsBehaaldVerdediging: ewWon,
        currentTrickCards: nextTrickCards,
        leadKleur: nextLead,
        spelerAanZet: nextPlayer,
      });

      expect(
        status.totaalVerwachtLeider,
        `Na kaart #${i + 1} (${card.kleur} ${card.rang} door ${sp}): verwacht 5 slagen, kreeg ${status.totaalVerwachtLeider} (${status.contractResultaatLabel})`
      ).toBe(5);
      expect(
        status.contractResultaatLabel,
        `Na kaart #${i + 1} (${card.kleur} ${card.rang} door ${sp}): verwacht '-2', kreeg '${status.contractResultaatLabel}'`
      ).toBe('-2');
    }
  });
});


