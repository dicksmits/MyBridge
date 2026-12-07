import { describe, it, expect } from 'vitest';
import { INGEBOUWDE_JSON_SYSTEMEN } from '../src/data/bidding';
import { bepaalBiedContext, bepaalBieding } from '../src/engine/biddingEngine';
import type { BiedSysteem } from '../src/engine/biddingSchema';
import { BodType, Kleur as BiedKleur, type Bieding } from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Kaart, type Speler } from '../src/types/cards';
import bridgeTvJson from '../examples/bridge-tv/bridge-tv.json';
import preemptsAndSlamJson from '../src/data/bidding/rules/preempts-and-slam.json';
import opening2saJson from '../src/data/bidding/rules/opening-2sa.json';
import opening1sa1214Json from '../src/data/bidding/rules/opening-1sa-12-14.json';
import reverseAndFourthSuitJson from '../src/data/bidding/rules/reverse-and-fourth-suit.json';
import majorRaisesStandaardJson from '../src/data/bidding/rules/major-raises-standaard.json';
import rebidsJson from '../src/data/bidding/rules/rebids.json';

type BiedingMetSpeler = Bieding & { speler: Speler };

function parseHand(pbnHand: string): Hand {
  const suits = pbnHand.split('.');
  const kleuren = [Kleur.Schoppen, Kleur.Harten, Kleur.Ruiten, Kleur.Klaveren];
  const rangMap: Record<string, Rang> = {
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
  const hand: Kaart[] = [];
  suits.forEach((s, i) => {
    for (const ch of s) {
      if (rangMap[ch] !== undefined) {
        hand.push({ kleur: kleuren[i]!, rang: rangMap[ch]! });
      }
    }
  });
  return hand;
}

function maakBod(speler: Speler, str: string): BiedingMetSpeler {
  if (str === 'PAS') return { speler, type: BodType.Pas };
  if (str === 'DBL') return { speler, type: BodType.Double };
  if (str === 'RDBL') return { speler, type: BodType.Redouble };
  const niv = Number(str[0]) as 1 | 2 | 3 | 4 | 5 | 6 | 7;
  const klStr = str.slice(1);
  const klMap: Record<string, BiedKleur> = {
    C: BiedKleur.Klaveren,
    D: BiedKleur.Ruiten,
    R: BiedKleur.Ruiten,
    H: BiedKleur.Harten,
    S: BiedKleur.Schoppen,
    SA: BiedKleur.SansAtout,
    NT: BiedKleur.SansAtout,
  };
  return { speler, type: BodType.Bod, niveau: niv, kleur: klMap[klStr]! };
}

function maakVerloop(dealer: Speler, biedingen: string[]): BiedingMetSpeler[] {
  const volgorde: Speler[] = ['north', 'east', 'south', 'west'];
  const startIdx = volgorde.indexOf(dealer);
  return biedingen.map((b, i) => maakBod(volgorde[(startIdx + i) % 4]!, b));
}

function vraagBod(
  hand: Hand,
  dealer: Speler,
  biedingen: string[],
  speler: Speler,
  systeem: string | BiedSysteem
): { bod: string; regelId: string } {
  const calls = maakVerloop(dealer, biedingen);
  const ctx = bepaalBiedContext(calls, { speler, dealer });
  const res = bepaalBieding(hand, ctx, systeem);
  const { bod } = res;
  let bodStr = 'PAS';
  if (bod.type === BodType.Double) bodStr = 'DBL';
  else if (bod.type === BodType.Redouble) bodStr = 'RDBL';
  else if (bod.type === BodType.Bod || bod.niveau) {
    const klMap: Record<BiedKleur, string> = {
      [BiedKleur.Klaveren]: 'C',
      [BiedKleur.Ruiten]: 'D',
      [BiedKleur.Harten]: 'H',
      [BiedKleur.Schoppen]: 'S',
      [BiedKleur.SansAtout]: 'SA',
    };
    bodStr = `${bod.niveau}${klMap[bod.kleur!]}`;
  }
  return { bod: bodStr, regelId: res.analyse.herkomst.regelId ?? '' };
}

describe('Sessie 325: Structurele verbetering van het slembieden (klein en groot slem)', () => {
  const nbbHoog = 'nbb-standaard-hoog-clubspelers';
  const biedermeijer = 'nbb-biedermeijer-groen';
  const acol = 'acol-standaard';
  const bridgeTv = bridgeTvJson as unknown as BiedSysteem;

  describe('1. Kwantitatief 4SA & 6SA na 2SA (20-22) en na 1SA (sterk 15-17 vs. zwak 12-14)', () => {
    it('biedt kwantitatief 4SA met 11-12 HCP gebalanceerd na 2SA-opening en accepteert 6SA met 21-22 HCP', () => {
      // Bord #18 uit s324-500-gemistSlem-25.pbn: Oost 21 HCP 2SA, West 12 HCP 4333
      const westHand = parseHand('763.K76.KQ4.A853');
      const oostMaxHand = parseHand('AKQ4.A5.A653.A74'); // 21 HCP
      const oostMinHand = parseHand('AKQ4.A5.A653.K74'); // 20 HCP vlak 4243

      for (const sys of [nbbHoog, biedermeijer, acol, bridgeTv]) {
        const westAdvies = vraagBod(westHand, 'east', ['2SA', 'PAS'], 'west', sys);
        expect(westAdvies.bod).toBe('4SA');
        expect(westAdvies.regelId).toBe('kwantitatief-4sa');

        const oostMaxAdvies = vraagBod(
          oostMaxHand,
          'east',
          ['2SA', 'PAS', '4SA', 'PAS'],
          'east',
          sys
        );
        expect(oostMaxAdvies.bod).toBe('6SA');
        expect(oostMaxAdvies.regelId).toBe('kwantitatief-6sa-accept');

        const oostMinAdvies = vraagBod(
          oostMinHand,
          'east',
          ['2SA', 'PAS', '4SA', 'PAS'],
          'east',
          sys
        );
        expect(oostMinAdvies.bod).toBe('PAS');
      }
    });

    it('biedt direct 6SA met 13-14 HCP gebalanceerd zonder 4-kaart hoog na 2SA-opening', () => {
      const antw14Hcp = parseHand('K63.K76.KQ4.A853'); // 14 HCP 3334
      const advies = vraagBod(antw14Hcp, 'east', ['2SA', 'PAS'], 'west', nbbHoog);
      expect(advies.bod).toBe('6SA');
      expect(advies.regelId).toBe('antw-2sa-6sa-slem');
    });

    it('schaalt kwantitatief 4SA en 6SA-acceptatie op zwakke 1SA (12-14, Acol) naar 19-20 HCP voor antwoord en 14 HCP voor opener', () => {
      const acolBasis = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'acol-standaard')!;
      const acolZonderGerber: BiedSysteem = {
        ...acolBasis,
        actieveFamilies: { ...acolBasis.actieveFamilies, gerber: false },
      };
      const antw19Hcp = parseHand('AQ4.KQ6.KJ4.A853'); // 19 HCP 3334
      const acol4sa = vraagBod(antw19Hcp, 'north', ['1SA', 'PAS'], 'south', acolZonderGerber);
      expect(acol4sa.bod).toBe('4SA');
      expect(acol4sa.regelId).toBe('kwantitatief-4sa');

      const opener14Hcp = parseHand('K73.AJ5.AQ63.Q74'); // 14 HCP
      const opener12Hcp = parseHand('K73.AJ5.Q963.Q74'); // 12 HCP
      expect(
        vraagBod(opener14Hcp, 'north', ['1SA', 'PAS', '4SA', 'PAS'], 'north', acol).bod
      ).toBe('6SA');
      expect(
        vraagBod(opener12Hcp, 'north', ['1SA', 'PAS', '4SA', 'PAS'], 'north', acol).bod
      ).toBe('PAS');
    });
  });

  describe('2. Vierde kleur forcing (1C - 1D - 1S - 2H) zonder valse 3-kaart troefsteun en met ruitenslempoging', () => {
    it('beschouwt 2H vierde kleur na 1C - 1D - 1S niet als echte hartenkleur in het forcing-vangnet en bereikt 6D op bord #9', () => {
      const oostHand = parseHand('AKJ7.KJ2.Q92.743');
      const westHand = parseHand('95.A64.AKT763.AJ');

      const oost2sa = vraagBod(
        oostHand,
        'east',
        ['1C', 'PAS', '1D', 'PAS', '1S', 'PAS', '2H', 'PAS'],
        'east',
        nbbHoog
      );
      expect(oost2sa.bod).toBe('2SA');

      const west3d = vraagBod(
        westHand,
        'east',
        ['1C', 'PAS', '1D', 'PAS', '1S', 'PAS', '2H', 'PAS', '2SA', 'PAS'],
        'west',
        nbbHoog
      );
      expect(west3d.bod).toBe('3D');

      const oost4d = vraagBod(
        oostHand,
        'east',
        ['1C', 'PAS', '1D', 'PAS', '1S', 'PAS', '2H', 'PAS', '2SA', 'PAS', '3D', 'PAS'],
        'east',
        nbbHoog
      );
      expect(oost4d.bod).toBe('4D');

      const west4sa = vraagBod(
        westHand,
        'east',
        ['1C', 'PAS', '1D', 'PAS', '1S', 'PAS', '2H', 'PAS', '2SA', 'PAS', '3D', 'PAS', '4D', 'PAS'],
        'west',
        nbbHoog
      );
      expect(west4sa.bod).toBe('4SA');

      // Na 4SA - 5D (3041: 1/4 keycards) - 5H (Queen Ask) toont Oost ♦V + ♠H met 5♠ en rondt West af in 6♦
      const oost5s = vraagBod(
        oostHand,
        'east',
        ['1C', 'PAS', '1D', 'PAS', '1S', 'PAS', '2H', 'PAS', '2SA', 'PAS', '3D', 'PAS', '4D', 'PAS', '4SA', 'PAS', '5D', 'PAS', '5H', 'PAS'],
        'east',
        nbbHoog
      );
      expect(oost5s.bod).toBe('5S');
      expect(oost5s.regelId).toBe('rkcb-queen-resp-ruiten-met-5s');

      const west6d = vraagBod(
        westHand,
        'east',
        ['1C', 'PAS', '1D', 'PAS', '1S', 'PAS', '2H', 'PAS', '2SA', 'PAS', '3D', 'PAS', '4D', 'PAS', '4SA', 'PAS', '5D', 'PAS', '5H', 'PAS', '5S', 'PAS'],
        'west',
        nbbHoog
      );
      expect(west6d.bod).toBe('6D');
      expect(west6d.regelId).toBe('rkcb-6d-na-queen-ask-bevestigd');
    });
  });

  describe('3. Vervolg-cuebid 4S in hartenfit (1H - 3H - 4C/4D - 4S) en RKCB afronding met 6+ troeven', () => {
    it('biedt 4S controlebod na 1H - 3H - 4D bij slemgeschikte limit-raise en slaat af in 4H met vlakke 4333 10 HCP (8 verliezers)', () => {
      const oostHand = parseHand('9.AKJ8743.A85.Q5');
      const westSlemGeschikt = parseHand('AKT7.962.Q63.K74'); // 12 HCP / <=7 verliezers
      const westVlak4333Min = parseHand('AKT7.962.963.K74'); // 10 HCP 4333 met 8 verliezers

      const west4s = vraagBod(
        westSlemGeschikt,
        'east',
        ['1H', 'PAS', '3H', 'PAS', '4D', 'PAS'],
        'west',
        nbbHoog
      );
      expect(west4s.bod).toBe('4S');
      expect(west4s.regelId).toBe('cuebid-vervolg-4s-na-4cd');

      const west4hSignoff = vraagBod(
        westVlak4333Min,
        'east',
        ['1H', 'PAS', '3H', 'PAS', '4D', 'PAS'],
        'west',
        nbbHoog
      );
      expect(west4hSignoff.bod).toBe('4H');

      const oost4sa = vraagBod(
        oostHand,
        'east',
        ['1H', 'PAS', '3H', 'PAS', '4D', 'PAS', '4S', 'PAS'],
        'east',
        nbbHoog
      );
      expect(oost4sa.bod).toBe('4SA');

      const oost6h = vraagBod(
        oostHand,
        'east',
        ['1H', 'PAS', '3H', 'PAS', '4D', 'PAS', '4S', 'PAS', '4SA', 'PAS', '5C', 'PAS'],
        'east',
        nbbHoog
      );
      expect(oost6h.bod).toBe('6H');
    });
  });

  describe('4. Splinter-vervolg: 4-niveau cuebid zonder verspilde honneurs & RKCB door splinter-antwoorder', () => {
    it('laat opener 4D cuebieden na 1H - 4C met 5-kaart harten zonder klaverenhonneurs en laat antwoorder met 2 keycards + troefvrouw 4SA vragen (bord #18)', () => {
      const oostHand = parseHand('KJ6.AJ753.A63.32');
      const westHand = parseHand('AQ873.Q862.875.A');

      const oost4d = vraagBod(oostHand, 'east', ['1H', 'PAS', '4C', 'PAS'], 'east', nbbHoog);
      expect(oost4d.bod).toBe('4D');
      expect(oost4d.regelId).toBe('major-splinter-opener-4d-cue-na-1h-splinter');

      const west4sa = vraagBod(
        westHand,
        'east',
        ['1H', 'PAS', '4C', 'PAS', '4D', 'PAS'],
        'west',
        nbbHoog
      );
      expect(west4sa.bod).toBe('4SA');
      expect(west4sa.regelId).toBe('major-splinter-resp-4sa-rkcb-na-4cue-1h');
    });
  });

  describe('5. Slempoging door sterke antwoorder (17+ HCP) na 1m - 1S - 2S', () => {
    it('doet met 17+ HCP en 4-kaart steun na 1C/1D - 1S - 2S een 4C cuebid, waarna opener met singleton meewerkt naar 6S (borden #36 en #21)', () => {
      const noordHand = parseHand('A964.JT32.K.A643');
      const zuidHand = parseHand('KQJT.K4.A84.KJ95');

      const zuid4c = vraagBod(
        zuidHand,
        'north',
        ['1C', 'PAS', '1S', 'PAS', '2S', 'PAS'],
        'south',
        nbbHoog
      );
      expect(zuid4c.bod).toBe('4C');
      expect(zuid4c.regelId).toBe('rebid-responder-cue-4c-na-1x-1s-2s');

      const noord4d = vraagBod(
        noordHand,
        'north',
        ['1C', 'PAS', '1S', 'PAS', '2S', 'PAS', '4C', 'PAS'],
        'north',
        nbbHoog
      );
      expect(noord4d.bod).toBe('4D');
      expect(noord4d.regelId).toBe('rebid-opener-cue-4d-na-1x-1s-2s-4c');

      const noordVlak = parseHand('A964.JT3.K52.A64');
      const noordSignoff = vraagBod(
        noordVlak,
        'north',
        ['1C', 'PAS', '1S', 'PAS', '2S', 'PAS', '4C', 'PAS'],
        'north',
        nbbHoog
      );
      expect(noordSignoff.bod).toBe('4S');

      // Bord #21: Zuid met 16 HCP, 3 keycards (♥A, ♦A, ♣A) én ♠V doet eveneens een 4♣ slempoging
      const zuid16Met3KcEnTroefV = parseHand('Q872.A74.A4.AQ74');
      const zuid21Advies = vraagBod(
        zuid16Met3KcEnTroefV,
        'north',
        ['1D', 'PAS', '1S', 'PAS', '2S', 'PAS'],
        'south',
        nbbHoog
      );
      expect(zuid21Advies.bod).toBe('4C');
      expect(zuid21Advies.regelId).toBe('rebid-responder-cue-4c-na-1x-1s-2s');
    });
  });

  describe('6. Jacoby-transfer slemvervolg met 7-kaart hoge kleur en hoog speelpotentieel', () => {
    it('vraagt 4SA na 1SA - 2H - 2S met 13+ HCP, 7-kaart schoppen met 3 honneurs, <= 5 verliezers en Zar >= 31 (bord #8)', () => {
      const westHand = parseHand('KQJT985.6.A76.65');
      const west4sa = vraagBod(
        westHand,
        'east',
        ['1SA', 'PAS', '2H', 'PAS', '2S', 'PAS'],
        'west',
        nbbHoog
      );
      expect(west4sa.bod).toBe('4SA');
      expect(west4sa.regelId).toBe('rebid-jacoby-na-2s-4sa-slem');

      const west6s = vraagBod(
        westHand,
        'east',
        ['1SA', 'PAS', '2H', 'PAS', '2S', 'PAS', '4SA', 'PAS', '5D', 'PAS'],
        'west',
        nbbHoog
      );
      expect(west6s.bod).toBe('6S');
    });
  });

  describe('7. Kwantitatief 4SA na 2C - 2D - 3SA (25-27 HCP) met 5 HCP', () => {
    it('nodigt met 5 HCP uit via 4SA na 2C - 2D - 3SA, waarna opener met 27 HCP (of 26+5k) 6SA biedt en met 25-26 HCP vlak past (bord #19)', () => {
      const oost5Hcp = parseHand('74.863.KJ52.J864'); // 5 HCP
      const west27Hcp = parseHand('AKQ2.AJ5.AQ63.AK'); // 27 HCP
      const west26VlakHcp = parseHand('AKQ2.A95.AQ63.AK'); // 26 HCP vlak 4342

      const oost4sa = vraagBod(
        oost5Hcp,
        'west',
        ['2C', 'PAS', '2D', 'PAS', '3SA', 'PAS'],
        'east',
        nbbHoog
      );
      expect(oost4sa.bod).toBe('4SA');

      expect(
        vraagBod(
          west27Hcp,
          'west',
          ['2C', 'PAS', '2D', 'PAS', '3SA', 'PAS', '4SA', 'PAS'],
          'west',
          nbbHoog
        ).bod
      ).toBe('6SA');
      expect(
        vraagBod(
          west26VlakHcp,
          'west',
          ['2C', 'PAS', '2D', 'PAS', '3SA', 'PAS', '4SA', 'PAS'],
          'west',
          nbbHoog
        ).bod
      ).toBe('PAS');
    });
  });

  describe('8. Meertaligheid (B16): NL/EN/FR op alle nieuwe en bijgewerkte slemregels zonder SA-lekkage in EN', () => {
    it('heeft volledige NL/EN/FR naam en beschrijving en geen SA in Engelse teksten', () => {
      const alleRegels = [
        ...preemptsAndSlamJson,
        ...opening2saJson,
        ...opening1sa1214Json,
        ...reverseAndFourthSuitJson,
        ...majorRaisesStandaardJson,
        ...rebidsJson,
      ];
      const doelIds = [
        'kwantitatief-4sa',
        'kwantitatief-6sa-accept',
        'antw-2sa-6sa-slem',
        'antw-1sa-12-14-6sa-slem',
        'fsf-resp-3d-na-1c-1d-1s-2h-2sa',
        'fsf-opener-4d-na-2sa-3d',
        'cuebid-vervolg-4s-na-4cd',
        'major-splinter-resp-4sa-rkcb-na-4cue-1h',
        'major-splinter-resp-4sa-rkcb-na-4cue-1s',
        'rebid-responder-cue-4c-na-1x-1s-2s',
        'rebid-opener-cue-4d-na-1x-1s-2s-4c',
        'rebid-2c-2d-3sa-4sa-kwant',
        'rebid-2c-2d-3sa-4sa-6sa',
      ];
      for (const id of doelIds) {
        const regel = alleRegels.find((r) => r.id === id);
        expect(regel, `Regel ${id} moet bestaan`).toBeDefined();
        const naam = regel!.naam as unknown as Record<string, string>;
        const beschr = regel!.beschrijving as unknown as Record<string, string>;
        expect(typeof naam.nl).toBe('string');
        expect(typeof naam.en).toBe('string');
        expect(typeof naam.fr).toBe('string');
        expect(typeof beschr.nl).toBe('string');
        expect(typeof beschr.en).toBe('string');
        expect(typeof beschr.fr).toBe('string');
        expect(naam.en).not.toMatch(/\b[1-7]?SA\b/);
        expect(beschr.en).not.toMatch(/\b[1-7]?SA\b/);
      }
    });
  });
});
