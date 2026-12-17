import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  ZAR_DREMPELS,
  bepaalZarDoelNiveau,
  berekenPartnerZarBandbreedte,
  evalueerZarGrensgevalTieBreaker,
  kiesPartnerZarVoorAgressiviteit,
  minimaleZarVoorDoelNiveau,
  schatPartnerZarUitBiedverloop,
  type PartnerHandProfiel,
} from '../src/engine/ai/zarSchatting';
import {
  resetActiefRobotGedrag,
  type RobotBiedAgressiviteit,
} from '../src/engine/ai/robotGedrag';
import { bepaalBieding } from '../src/engine/biddingEngine';
import { bepaalBiedingMetJSON } from '../src/engine/jsonBiddingEngine';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  INGEBOUWDE_JSON_SYSTEMEN,
} from '../src/data/bidding';
import { berekenHcp, berekenZarPunten } from '../src/engine/evaluator';
import type { BiedSysteem } from '../src/engine/biddingSchema';
import { BodType, Kleur as BiedKleur, type BiedContext, type Bid } from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Kaart } from '../src/types/cards';

const maakHand = (def: { s: Rang[]; h: Rang[]; d: Rang[]; c: Rang[] }): Hand => [
  ...def.s.map((rang): Kaart => ({ kleur: Kleur.Schoppen, rang })),
  ...def.h.map((rang): Kaart => ({ kleur: Kleur.Harten, rang })),
  ...def.d.map((rang): Kaart => ({ kleur: Kleur.Ruiten, rang })),
  ...def.c.map((rang): Kaart => ({ kleur: Kleur.Klaveren, rang })),
];

const maakContext = (
  biedverloop: Bid[],
  kwetsbaarheid: { wij: boolean; zij: boolean } = { wij: false, zij: false }
): BiedContext => ({
  biedverloop,
  isAanBod: true,
  isGedoubleerd: false,
  isRegedoubleerd: false,
  kwetsbaarheid,
  speler: 'south',
});

const blauwSysteem = (): BiedSysteem => {
  const sys = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-blauw');
  if (!sys) throw new Error('nbb-biedermeijer-blauw ontbreekt');
  return sys;
};

describe('Sessie 397 — Zar-schatting als grensgeval-criterium voor biedAgressiviteit', () => {
  beforeEach(() => {
    resetActiefRobotGedrag();
  });

  afterEach(() => {
    resetActiefRobotGedrag();
  });

  describe('1. Zar-ladder drempels (52 / 57 / 62 / 67)', () => {
    it('classificeert gecombineerde Zar-punten exact volgens 52–56 (4), 57–61 (5), 62–66 (6) en 67+ (7)', () => {
      expect(ZAR_DREMPELS.MANCHE_4_NIVEAU).toBe(52);
      expect(ZAR_DREMPELS.VIJF_NIVEAU).toBe(57);
      expect(ZAR_DREMPELS.KLEIN_SLEM_6_NIVEAU).toBe(62);
      expect(ZAR_DREMPELS.GROOT_SLEM_7_NIVEAU).toBe(67);

      expect(minimaleZarVoorDoelNiveau(4)).toBe(52);
      expect(minimaleZarVoorDoelNiveau(5)).toBe(57);
      expect(minimaleZarVoorDoelNiveau(6)).toBe(62);
      expect(minimaleZarVoorDoelNiveau(7)).toBe(67);

      expect(bepaalZarDoelNiveau(51)).toEqual({
        gecombineerdeZar: 51,
        doelNiveau: 3,
        categorie: 'deelscore',
      });
      expect(bepaalZarDoelNiveau(52)).toEqual({
        gecombineerdeZar: 52,
        doelNiveau: 4,
        categorie: 'manche',
      });
      expect(bepaalZarDoelNiveau(56)).toEqual({
        gecombineerdeZar: 56,
        doelNiveau: 4,
        categorie: 'manche',
      });
      expect(bepaalZarDoelNiveau(57)).toEqual({
        gecombineerdeZar: 57,
        doelNiveau: 5,
        categorie: 'vijf_niveau',
      });
      expect(bepaalZarDoelNiveau(61)).toEqual({
        gecombineerdeZar: 61,
        doelNiveau: 5,
        categorie: 'vijf_niveau',
      });
      expect(bepaalZarDoelNiveau(62)).toEqual({
        gecombineerdeZar: 62,
        doelNiveau: 6,
        categorie: 'klein_slem',
      });
      expect(bepaalZarDoelNiveau(66)).toEqual({
        gecombineerdeZar: 66,
        doelNiveau: 6,
        categorie: 'klein_slem',
      });
      expect(bepaalZarDoelNiveau(67)).toEqual({
        gecombineerdeZar: 67,
        doelNiveau: 7,
        categorie: 'groot_slem',
      });
      expect(bepaalZarDoelNiveau(72).doelNiveau).toBe(7);
    });
  });

  describe('2. Hulpfunctie voor geschatte Zar-punten van partner', () => {
    it('berekent een geordende bandbreedte (min <= midden <= optimistisch <= max) voor 1-opening, 1SA, 2-kleurenspel en splinter/fit', () => {
      const profielen: PartnerHandProfiel[] = [
        { minHcp: 12, maxHcp: 19, verdeling: 'standaard', bron: '1-opening' },
        { minHcp: 15, maxHcp: 17, verdeling: 'evenwichtig', bron: '1SA-opening' },
        { minHcp: 10, maxHcp: 15, verdeling: 'tweekleuren', bron: '2-kleurenspel' },
        { minHcp: 12, maxHcp: 16, verdeling: 'splinter', bron: 'splinter-fit' },
        { minHcp: 10, maxHcp: 12, verdeling: 'fit', bron: 'limit-raise' },
      ];

      for (const profiel of profielen) {
        const schatting = berekenPartnerZarBandbreedte(profiel);
        expect(schatting.minZar).toBeLessThan(schatting.middenZar);
        expect(schatting.middenZar).toBeLessThan(schatting.optimistischZar);
        expect(schatting.optimistischZar).toBeLessThanOrEqual(schatting.maxZar);

        expect(kiesPartnerZarVoorAgressiviteit(schatting, 'defensive')).toBe(schatting.minZar);
        expect(kiesPartnerZarVoorAgressiviteit(schatting, 'normal')).toBe(schatting.middenZar);
        expect(kiesPartnerZarVoorAgressiviteit(schatting, 'aggressive')).toBe(
          schatting.optimistischZar
        );
      }

      // Distributionele handen (splinter / 2-kleurenspel) geven bij vergelijkbare HCP hogere Zar-schatting dan evenwichtig
      const bal = berekenPartnerZarBandbreedte({
        minHcp: 12,
        maxHcp: 16,
        verdeling: 'evenwichtig',
      });
      const splinter = berekenPartnerZarBandbreedte({
        minHcp: 12,
        maxHcp: 16,
        verdeling: 'splinter',
      });
      const tweekleuren = berekenPartnerZarBandbreedte({
        minHcp: 12,
        maxHcp: 16,
        verdeling: 'tweekleuren',
      });
      expect(splinter.middenZar).toBeGreaterThan(bal.middenZar);
      expect(tweekleuren.middenZar).toBeGreaterThan(bal.middenZar);
    });

    it('leidt partners Zar-bandbreedte correct af uit het biedverloop (1SA, 1SA-2SA, 1♠-3♠, splinter, 2-kleurenspel)', () => {
      const schat1SA = schatPartnerZarUitBiedverloop(
        maakContext([
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
          { type: BodType.Pas },
        ])
      );
      expect(schat1SA).not.toBeNull();
      expect(schat1SA!.profiel.verdeling).toBe('evenwichtig');
      expect(schat1SA!.profiel.minHcp).toBe(15);
      expect(schat1SA!.profiel.maxHcp).toBe(17);

      const schat2SAInvite = schatPartnerZarUitBiedverloop(
        maakContext([
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
          { type: BodType.Pas },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout },
          { type: BodType.Pas },
        ])
      );
      expect(schat2SAInvite).not.toBeNull();
      expect(schat2SAInvite!.profiel.minHcp).toBe(8);
      expect(schat2SAInvite!.profiel.maxHcp).toBe(9);

      const schatLimitRaise = schatPartnerZarUitBiedverloop(
        maakContext([
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
          { type: BodType.Pas },
          { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen },
          { type: BodType.Pas },
        ])
      );
      expect(schatLimitRaise).not.toBeNull();
      expect(schatLimitRaise!.profiel.verdeling).toBe('fit');
      expect(schatLimitRaise!.profiel.minHcp).toBe(10);
      expect(schatLimitRaise!.profiel.maxHcp).toBe(12);

      const schatSplinter = schatPartnerZarUitBiedverloop(
        maakContext([
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
          { type: BodType.Pas },
          { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Klaveren },
          { type: BodType.Pas },
        ])
      );
      expect(schatSplinter).not.toBeNull();
      expect(schatSplinter!.profiel.verdeling).toBe('splinter');

      const schatUnusual = schatPartnerZarUitBiedverloop(
        maakContext([
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout },
          { type: BodType.Pas },
        ])
      );
      expect(schatUnusual).not.toBeNull();
      expect(schatUnusual!.profiel.verdeling).toBe('tweekleuren');

      // Zonder voorgaand bod van partner: geen partner-schatting
      expect(schatPartnerZarUitBiedverloop(maakContext([]))).toBeNull();
    });

    it('laat op de drempels 52/57/62/67 zien dat defensive past, normal consistent kiest en aggressive doorbiedt', () => {
      // Partner limit raise: minZar=22, middenZar=26, optimistischZar=28
      const partnerFit = berekenPartnerZarBandbreedte({
        minHcp: 10,
        maxHcp: 12,
        verdeling: 'fit',
      });

      // Randgeval rond 52 (4-niveau manche): eigenZar = 25 -> def=47 (pas), norm=51 (pas), agg=53 (doorbieden)
      const def4 = evalueerZarGrensgevalTieBreaker(25, partnerFit, 4, 'defensive');
      const norm4 = evalueerZarGrensgevalTieBreaker(25, partnerFit, 4, 'normal');
      const agg4 = evalueerZarGrensgevalTieBreaker(25, partnerFit, 4, 'aggressive');
      expect(def4.beslissing).toBe('passen');
      expect(norm4.beslissing).toBe('passen');
      expect(agg4.beslissing).toBe('doorbieden');
      expect(agg4.gecombineerdeZar).toBeGreaterThanOrEqual(52);

      // Randgeval rond 52 met eigenZar = 26 -> def=48 (pas), norm=52 (doorbieden), agg=54 (doorbieden)
      expect(evalueerZarGrensgevalTieBreaker(26, partnerFit, 4, 'defensive').beslissing).toBe(
        'passen'
      );
      expect(evalueerZarGrensgevalTieBreaker(26, partnerFit, 4, 'normal').beslissing).toBe(
        'doorbieden'
      );
      expect(evalueerZarGrensgevalTieBreaker(26, partnerFit, 4, 'aggressive').beslissing).toBe(
        'doorbieden'
      );

      // Randgeval rond 57 (5-niveau), 62 (klein slem) en 67 (groot slem)
      const splinter = berekenPartnerZarBandbreedte({
        minHcp: 12,
        maxHcp: 16,
        verdeling: 'splinter',
      }); // min=28, mid=32, opt=35
      expect(evalueerZarGrensgevalTieBreaker(24, splinter, 5, 'defensive').beslissing).toBe(
        'passen'
      );
      expect(evalueerZarGrensgevalTieBreaker(24, splinter, 5, 'aggressive').beslissing).toBe(
        'doorbieden'
      );

      expect(evalueerZarGrensgevalTieBreaker(29, splinter, 6, 'defensive').beslissing).toBe(
        'passen'
      );
      expect(evalueerZarGrensgevalTieBreaker(29, splinter, 6, 'normal').beslissing).toBe('passen');
      expect(evalueerZarGrensgevalTieBreaker(29, splinter, 6, 'aggressive').beslissing).toBe(
        'doorbieden'
      );

      expect(evalueerZarGrensgevalTieBreaker(34, splinter, 7, 'defensive').beslissing).toBe(
        'passen'
      );
      expect(evalueerZarGrensgevalTieBreaker(34, splinter, 7, 'normal').beslissing).toBe('passen');
      expect(evalueerZarGrensgevalTieBreaker(34, splinter, 7, 'aggressive').beslissing).toBe(
        'doorbieden'
      );
    });
  });

  describe('3. Integratie met biedAgressiviteit op echte grensgevallen in de biedengine', () => {
    it('maakt op randgeval 1SA – 2SA onderscheid tussen defensive (pas), normal (consistent) en aggressive (3SA) op basis van Zar', () => {
      const ctx1SA2SA = maakContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ]);

      // 15 HCP met goede 5-kaart en controles (Zar = 30):
      // defensive (30+18=48) -> PAS, normal -> PAS (systeemregel 15 HCP), aggressive (30+22=52) -> 3SA
      const prime15Hand = maakHand({
        s: [Rang.Aas, Rang.Heer, Rang.Negen, Rang.Zes, Rang.Vier],
        h: [Rang.Vrouw, Rang.Boer, Rang.Drie],
        d: [Rang.Heer, Rang.Vrouw, Rang.Twee],
        c: [Rang.Zeven, Rang.Vier],
      });
      expect(berekenHcp(prime15Hand)).toBe(15);
      expect(berekenZarPunten(prime15Hand)).toBe(30);

      const def15 = bepaalBieding(prime15Hand, ctx1SA2SA, 'nbb-standaard-hoog', {
        biedAgressiviteit: 'defensive',
      });
      const norm15 = bepaalBieding(prime15Hand, ctx1SA2SA, 'nbb-standaard-hoog', {
        biedAgressiviteit: 'normal',
      });
      const agg15 = bepaalBieding(prime15Hand, ctx1SA2SA, 'nbb-standaard-hoog', {
        biedAgressiviteit: 'aggressive',
      });

      expect(def15.bod.type).toBe(BodType.Pas);
      expect(norm15.bod.type).toBe(BodType.Pas);
      expect(agg15.bod.type).toBe(BodType.Bod);
      expect(agg15.bod.niveau).toBe(3);
      expect(agg15.bod.kleur).toBe(BiedKleur.SansAtout);

      // Vlakke 15 HCP 4-3-3-3 zonder Azen (Zar = 25): zelfs aggressive blijft passen (25+22=47 < 52)!
      const zwakke15Hand = maakHand({
        s: [Rang.Heer, Rang.Vrouw, Rang.Acht, Rang.Vier],
        h: [Rang.Vrouw, Rang.Boer, Rang.Drie],
        d: [Rang.Heer, Rang.Vrouw, Rang.Zeven],
        c: [Rang.Vrouw, Rang.Zes, Rang.Twee],
      });
      expect(berekenHcp(zwakke15Hand)).toBe(15);
      expect(berekenZarPunten(zwakke15Hand)).toBe(25);
      expect(
        bepaalBieding(zwakke15Hand, ctx1SA2SA, 'nbb-standaard-hoog', {
          biedAgressiviteit: 'aggressive',
        }).bod.type
      ).toBe(BodType.Pas);

      // Vlakke 16 HCP 4-3-3-3 met weinig controles (Zar = 27):
      // defensive (27+18=45 < 52) -> PAS; normal en aggressive -> 3SA
      const vlakke16Hand = maakHand({
        s: [Rang.Heer, Rang.Vrouw, Rang.Acht, Rang.Vier],
        h: [Rang.Heer, Rang.Vrouw, Rang.Drie],
        d: [Rang.Vrouw, Rang.Boer, Rang.Zeven],
        c: [Rang.Heer, Rang.Zes, Rang.Twee],
      });
      expect(berekenHcp(vlakke16Hand)).toBe(16);
      expect(berekenZarPunten(vlakke16Hand)).toBe(27);

      expect(
        bepaalBieding(vlakke16Hand, ctx1SA2SA, 'nbb-standaard-hoog', {
          biedAgressiviteit: 'defensive',
        }).bod.type
      ).toBe(BodType.Pas);
      expect(
        bepaalBieding(vlakke16Hand, ctx1SA2SA, 'nbb-standaard-hoog', {
          biedAgressiviteit: 'normal',
        }).bod.niveau
      ).toBe(3);
      expect(
        bepaalBieding(vlakke16Hand, ctx1SA2SA, 'nbb-standaard-hoog', {
          biedAgressiviteit: 'aggressive',
        }).bod.niveau
      ).toBe(3);
    });

    it('stuurt randgeval op limit-raise 1♠ – 3♠ en krappe verhoging 1♥ – 2♥ via Zar-tie-breaker', () => {
      const ctxLimit3S = maakContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
      ]);

      // 13 HCP 5-3-3-2 met 7 verliezers en Zar = 27:
      // defensive (27+22=49) -> PAS; normal -> PAS; aggressive (27+28=55 >= 52) -> 4♠
      const rand13Hand = maakHand({
        s: [Rang.Heer, Rang.Vrouw, Rang.Boer, Rang.Zeven, Rang.Vier],
        h: [Rang.Aas, Rang.Zes, Rang.Drie],
        d: [Rang.Vrouw, Rang.Boer, Rang.Vier],
        c: [Rang.Acht, Rang.Twee],
      });
      expect(berekenHcp(rand13Hand)).toBe(13);
      expect(berekenZarPunten(rand13Hand)).toBe(27);

      expect(
        bepaalBieding(rand13Hand, ctxLimit3S, 'nbb-standaard-hoog', {
          biedAgressiviteit: 'defensive',
        }).bod.type
      ).toBe(BodType.Pas);
      expect(
        bepaalBieding(rand13Hand, ctxLimit3S, 'nbb-standaard-hoog', {
          biedAgressiviteit: 'normal',
        }).bod.type
      ).toBe(BodType.Pas);
      const agg4S = bepaalBieding(rand13Hand, ctxLimit3S, 'nbb-standaard-hoog', {
        biedAgressiviteit: 'aggressive',
      });
      expect(agg4S.bod.type).toBe(BodType.Bod);
      expect(agg4S.bod.niveau).toBe(4);
      expect(agg4S.bod.kleur).toBe(BiedKleur.Schoppen);

      // Krappe 14 HCP 5-3-3-2 met zachte honneurs (7 verliezers, Zar = 27):
      // defensive (27+22=49 < 52) -> PAS; normal & aggressive -> 4♠
      const zachte14Hand = maakHand({
        s: [Rang.Heer, Rang.Vrouw, Rang.Boer, Rang.Zeven, Rang.Vier],
        h: [Rang.Vrouw, Rang.Boer, Rang.Drie],
        d: [Rang.Heer, Rang.Zeven, Rang.Vier],
        c: [Rang.Vrouw, Rang.Twee],
      });
      expect(berekenHcp(zachte14Hand)).toBe(14);
      expect(berekenZarPunten(zachte14Hand)).toBe(27);

      expect(
        bepaalBieding(zachte14Hand, ctxLimit3S, 'nbb-standaard-hoog', {
          biedAgressiviteit: 'defensive',
        }).bod.type
      ).toBe(BodType.Pas);
      expect(
        bepaalBieding(zachte14Hand, ctxLimit3S, 'nbb-standaard-hoog', {
          biedAgressiviteit: 'normal',
        }).bod.niveau
      ).toBe(4);

      // Krappe verhoging 1♥ – 2♥ – ? (invite 3♥ vs. pas)
      const ctxNa2H = maakContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
      ]);
      // 15 HCP met 7 verliezers en Zar = 30: defensive & normal -> PAS; aggressive (30+24=54 >= 52) -> 3♥
      const rand15InviteH = maakHand({
        s: [Rang.Vrouw, Rang.Boer, Rang.Drie],
        h: [Rang.Aas, Rang.Heer, Rang.Acht, Rang.Zeven, Rang.Vier],
        d: [Rang.Heer, Rang.Acht, Rang.Vier],
        c: [Rang.Vrouw, Rang.Twee],
      });
      expect(berekenHcp(rand15InviteH)).toBe(15);
      expect(berekenZarPunten(rand15InviteH)).toBe(30);

      expect(
        bepaalBieding(rand15InviteH, ctxNa2H, 'nbb-standaard-hoog', {
          biedAgressiviteit: 'defensive',
        }).bod.type
      ).toBe(BodType.Pas);
      expect(
        bepaalBieding(rand15InviteH, ctxNa2H, 'nbb-standaard-hoog', {
          biedAgressiviteit: 'normal',
        }).bod.type
      ).toBe(BodType.Pas);
      const agg3H = bepaalBieding(rand15InviteH, ctxNa2H, 'nbb-standaard-hoog', {
        biedAgressiviteit: 'aggressive',
      });
      expect(agg3H.bod.type).toBe(BodType.Bod);
      expect(agg3H.bod.niveau).toBe(3);
      expect(agg3H.bod.kleur).toBe(BiedKleur.Harten);

      // Zachte 16 HCP 5-3-3-2 (Zar = 29): defensive (29+17=46 < 52) -> PAS; normal & aggressive -> 3♥
      const zachte16InviteH = maakHand({
        s: [Rang.Vrouw, Rang.Boer, Rang.Drie],
        h: [Rang.Heer, Rang.Vrouw, Rang.Boer, Rang.Zeven, Rang.Vier],
        d: [Rang.Heer, Rang.Vrouw, Rang.Vier],
        c: [Rang.Vrouw, Rang.Twee],
      });
      expect(berekenHcp(zachte16InviteH)).toBe(16);
      expect(berekenZarPunten(zachte16InviteH)).toBe(29);

      expect(
        bepaalBieding(zachte16InviteH, ctxNa2H, 'nbb-standaard-hoog', {
          biedAgressiviteit: 'defensive',
        }).bod.type
      ).toBe(BodType.Pas);
      expect(
        bepaalBieding(zachte16InviteH, ctxNa2H, 'nbb-standaard-hoog', {
          biedAgressiviteit: 'normal',
        }).bod.niveau
      ).toBe(3);
    });
  });

  describe('4. Harde conventieregels en het liftprincipe (S396) blijven ongewijzigd', () => {
    it('overschrijft nooit Stayman, Jacoby-transfer, Splinter of het liftprincipe uit S396 onder defensive, normal of aggressive', () => {
      const standen: RobotBiedAgressiviteit[] = ['defensive', 'normal', 'aggressive'];
      const sys = blauwSysteem();

      // 1. Stayman 2♣ na 1SA (harde conventie)
      const ctxNa1SA = maakContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ]);
      const staymanHand = maakHand({
        s: [Rang.Heer, Rang.Vrouw, Rang.Acht, Rang.Vier],
        h: [Rang.Boer, Rang.Negen, Rang.Vijf],
        d: [Rang.Vrouw, Rang.Zeven, Rang.Drie],
        c: [Rang.Boer, Rang.Zes, Rang.Twee],
      }); // 9 HCP, 4♠
      for (const stand of standen) {
        const res = bepaalBieding(staymanHand, ctxNa1SA, 'nbb-standaard-hoog', {
          biedAgressiviteit: stand,
        });
        expect(res.bod.type).toBe(BodType.Bod);
        expect(res.bod.niveau).toBe(2);
        expect(res.bod.kleur).toBe(BiedKleur.Klaveren);
      }

      // 2. Jacoby-transfer 2♦ na 1SA (harde conventie)
      const transferHand = maakHand({
        s: [Rang.Acht, Rang.Vier],
        h: [Rang.Heer, Rang.Boer, Rang.Negen, Rang.Zes, Rang.Twee],
        d: [Rang.Vrouw, Rang.Zeven, Rang.Drie],
        c: [Rang.Negen, Rang.Vijf, Rang.Twee],
      }); // 6 HCP, 5♥
      for (const stand of standen) {
        const res = bepaalBieding(transferHand, ctxNa1SA, 'nbb-standaard-hoog', {
          biedAgressiviteit: stand,
        });
        expect(res.bod.type).toBe(BodType.Bod);
        expect(res.bod.niveau).toBe(2);
        expect(res.bod.kleur).toBe(BiedKleur.Ruiten);
      }

      // 3. Splinter 4♣ na 1♥ (harde conventie)
      const ctxNa1H = maakContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
      ]);
      const splinterHand = maakHand({
        s: [Rang.Aas, Rang.Vrouw, Rang.Zes, Rang.Drie],
        h: [Rang.Heer, Rang.Boer, Rang.Negen, Rang.Vijf],
        d: [Rang.Aas, Rang.Acht, Rang.Vier, Rang.Twee],
        c: [Rang.Zeven],
      }); // 14 HCP, 4♥, 1♣
      for (const stand of standen) {
        const res = bepaalBieding(splinterHand, ctxNa1H, 'nbb-standaard-hoog', {
          biedAgressiviteit: stand,
        });
        expect(res.bod.type).toBe(BodType.Bod);
        expect(res.bod.niveau).toBe(4);
        expect(res.bod.kleur).toBe(BiedKleur.Klaveren);
      }

      // 4. Liftprincipe uit S396: 1♥ – Pas – 2♥ – Pas – Pas – 2♠ – 3♥ – Pas – Pas – ? blijft ALTIJD PAS
      const ctxLift = maakContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Pas },
      ]);
      const gewone5Kaart = maakHand({
        s: [Rang.Heer, Rang.Vrouw, Rang.Negen, Rang.Vijf, Rang.Twee],
        h: [Rang.Acht, Rang.Vier],
        d: [Rang.Aas, Rang.Zeven, Rang.Drie],
        c: [Rang.Boer, Rang.Zes, Rang.Twee],
      });
      for (const stand of standen) {
        const res = bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxLift,
          gewone5Kaart,
          { biedAgressiviteit: stand }
        );
        expect(res.bod).toBe('PAS');
      }

      // 5. Verantwoord Uitnemen (S396) blijft ongewijzigd onder alle agressiviteitsstanden
      const ctx4H = maakContext(
        [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
          { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Harten },
        ],
        { wij: false, zij: true }
      );
      const uitneemHand = maakHand({
        s: [Rang.Vrouw, Rang.Boer, Rang.Acht, Rang.Vier],
        h: [Rang.Zes],
        d: [Rang.Heer, Rang.Negen, Rang.Vijf, Rang.Twee],
        c: [Rang.Tien, Rang.Zeven, Rang.Drie, Rang.Twee],
      });
      for (const stand of standen) {
        const res = bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctx4H,
          uitneemHand,
          { biedAgressiviteit: stand }
        );
        expect(res.bod).toBe('4S');
      }
    });
  });
});
