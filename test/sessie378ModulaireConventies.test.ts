import { describe, it, expect, afterEach } from 'vitest';
import {
  Kleur as CardsKleur,
  Rang,
  type Hand,
  type Kaart,
} from '../src/types/cards';
import {
  BodType,
  Kleur as BiedKleur,
  type Bieding,
} from '../src/types/bidding';
import {
  bepaalBiedContext,
  bepaalBieding,
  getActieveCustomConventions,
  setActieveCustomConventions,
} from '../src/engine/biddingEngine';
import {
  validateConventionJson,
  type ConventionDefinition,
} from '../src/types/customConventions';
import {
  evaluateCustomConventions,
} from '../src/engine/customConventionsEvaluator';
import { APP_SESSION } from '../src/config/version';

function kaart(kleur: CardsKleur, rang: Rang): Kaart {
  return { kleur, rang };
}

/**
 * Bouwt een hand vanuit compacte kleurstrings, bijv. ('AKQ2', 'J43', 'K87', '654').
 */
function maakHand(s: string, h: string, d: string, c: string): Hand {
  const mapRang = (ch: string): Rang => {
    switch (ch.toUpperCase()) {
      case 'A': return Rang.Aas;
      case 'K': return Rang.Heer;
      case 'Q': return Rang.Vrouw;
      case 'J': return Rang.Boer;
      case 'T': return Rang.Tien;
      case '9': return Rang.Negen;
      case '8': return Rang.Acht;
      case '7': return Rang.Zeven;
      case '6': return Rang.Zes;
      case '5': return Rang.Vijf;
      case '4': return Rang.Vier;
      case '3': return Rang.Drie;
      case '2': return Rang.Twee;
      default: throw new Error(`Onbekende rang: ${ch}`);
    }
  };
  return [
    ...s.split('').map((r) => kaart(CardsKleur.Schoppen, mapRang(r))),
    ...h.split('').map((r) => kaart(CardsKleur.Harten, mapRang(r))),
    ...d.split('').map((r) => kaart(CardsKleur.Ruiten, mapRang(r))),
    ...c.split('').map((r) => kaart(CardsKleur.Klaveren, mapRang(r))),
  ];
}

const STAYMAN_JSON = JSON.stringify({
  id: 'custom-stayman',
  name: 'Stayman (Eigen Conventie)',
  description: 'Vraagt met 2♣ naar een 4-kaart hoog na partners 1SA-opening.',
  author: 'MyBridge Architect',
  version: '1.0.0',
  enabled: true,
  priority: 100,
  rules: [
    {
      id: 'stayman-2c',
      name: 'Stayman 2♣ vraagbod',
      when: {
        auctionSequence: ['1NT', 'Pass'],
        seatRole: 'responder',
        vulnerability: 'any',
        hcpMin: 8,
        suitLength: {
          anyMajor: { min: 4, max: 4 },
        },
      },
      then: {
        bid: '2C',
        alert: true,
        explanation: 'Stayman: vraagt naar een 4-kaart ♥ of ♠ bij de 1SA-opener.',
        forcing: 'one_round',
      },
    },
  ],
});

const VIERDE_KLEUR_FORCING_JSON = JSON.stringify({
  id: 'custom-fourth-suit-forcing',
  name: 'Vierde Kleur Forcing (Eigen Conventie)',
  description: 'Kunstmatig bod in de 4e ongeboden kleur, manche-forcing.',
  author: 'MyBridge Architect',
  version: '1.0.0',
  enabled: true,
  priority: 95,
  rules: [
    {
      id: 'fsf-2d-na-1c-1h-1s',
      name: '4e kleur 2♦ na 1♣–1♥–1♠',
      when: {
        auctionSequence: ['1C', 'Pass', '1H', 'Pass', '1S', 'Pass'],
        seatRole: 'responder',
        hcpMin: 11,
        suitLength: {
          H: { min: 4 },
          S: { max: 3 },
        },
      },
      then: {
        bid: '2D',
        alert: true,
        explanation: 'Vierde kleur forcing (kunstmatig): vraagt verdere handbeschrijving en ♥-steun of ♦-dekking.',
        forcing: 'game',
      },
    },
    {
      id: 'fsf-2c-na-1d-1h-1s',
      name: '4e kleur 2♣ na 1♦–1♥–1♠',
      when: {
        auctionSequence: ['1D', 'Pass', '1H', 'Pass', '1S', 'Pass'],
        seatRole: 'responder',
        hcpMin: 11,
        suitLength: {
          H: { min: 4 },
          S: { max: 3 },
        },
      },
      then: {
        bid: '2C',
        alert: true,
        explanation: 'Vierde kleur forcing (kunstmatig): vraagt verdere handbeschrijving en ♣-dekking.',
        forcing: 'game',
      },
    },
  ],
});

describe('Sessie 378 — Modulaire Eigen Conventies via JSON (Fase 1: Schema, Evaluator & Engine)', () => {
  afterEach(() => {
    setActieveCustomConventions([]);
  });

  describe('1. Strikte JSON-validatie (validateConventionJson)', () => {
    it('accepteert geldige JSON-definities voor Stayman en 4e kleur forcing', () => {
      const staymanRes = validateConventionJson(STAYMAN_JSON);
      expect(staymanRes.valid).toBe(true);
      if (staymanRes.valid) {
        expect(staymanRes.convention.id).toBe('custom-stayman');
        expect(staymanRes.convention.rules).toHaveLength(1);
        expect(staymanRes.convention.rules[0].then.bid).toBe('2C');
      }

      const fsfRes = validateConventionJson(VIERDE_KLEUR_FORCING_JSON);
      expect(fsfRes.valid).toBe(true);
      if (fsfRes.valid) {
        expect(fsfRes.convention.rules).toHaveLength(2);
      }
    });

    it('vangt ongeldige JSON-syntaxis af met duidelijke foutmelding in NL, EN en FR', () => {
      const nlRes = validateConventionJson('{ "id": "kapot", ', 'nl');
      const enRes = validateConventionJson('{ "id": "kapot", ', 'en');
      const frRes = validateConventionJson('{ "id": "kapot", ', 'fr');

      expect(nlRes.valid).toBe(false);
      expect(enRes.valid).toBe(false);
      expect(frRes.valid).toBe(false);
      if (!nlRes.valid && !enRes.valid && !frRes.valid) {
        expect(nlRes.errors[0].code).toBe('INVALID_JSON');
        expect(nlRes.errors[0].message).toMatch(/JSON/i);
        expect(enRes.errors[0].message).not.toBe(nlRes.errors[0].message);
        expect(frRes.errors[0].message).not.toBe(nlRes.errors[0].message);
      }
    });

    it('vangt ontbrekende verplichte velden, ongeldige bridge-biedingen en tegenstrijdige min/max af', () => {
      const ongeldigeDefinitie = {
        id: '',
        name: 'Foute conventie',
        // description ontbreekt
        enabled: true,
        priority: Number.NaN,
        rules: [
          {
            when: {
              auctionSequence: ['1NT', '9Z'],
              seatRole: 'captain',
              vulnerability: 'mars',
              hcpMin: 16,
              hcpMax: 12,
              totalPointsMin: 20,
              totalPointsMax: 14,
              suitLength: {
                S: { min: 6, max: 3 },
                unknownSuit: { min: 4 },
              },
            },
            then: {
              bid: '8S',
              alert: true,
              explanation: '',
              forcing: 'forever',
            },
          },
        ],
      };

      const res = validateConventionJson(ongeldigeDefinitie, 'nl');
      expect(res.valid).toBe(false);
      if (!res.valid) {
        const codes = res.errors.map((e) => e.code);
        expect(codes).toContain('REQUIRED_FIELD');
        expect(codes).toContain('INVALID_AUCTION_TOKEN');
        expect(codes).toContain('INVALID_SEAT_ROLE');
        expect(codes).toContain('INVALID_VULNERABILITY');
        expect(codes).toContain('CONTRADICTORY_RANGE');
        expect(codes).toContain('INVALID_SUIT_KEY');
        expect(codes).toContain('INVALID_BID');
        expect(codes).toContain('INVALID_FORCING');
      }
    });

    it('accepteert wildcards in auctionSequence maar weigert wildcards als concreet bod in then.bid', () => {
      const metWildcard = {
        id: 'wildcard-test',
        name: 'Wildcard test',
        description: 'Test wildcards in when.auctionSequence',
        enabled: true,
        priority: 50,
        rules: [
          {
            when: {
              auctionSequence: ['anyOpening', 'Pass'],
              seatRole: 'responder',
            },
            then: {
              bid: 'anyOpening',
              alert: false,
              explanation: 'Mag geen wildcard zijn in then.bid',
            },
          },
        ],
      };

      const res = validateConventionJson(metWildcard);
      expect(res.valid).toBe(false);
      if (!res.valid) {
        expect(res.errors.some((e) => e.path === 'rules[0].then.bid' && e.code === 'INVALID_BID')).toBe(
          true
        );
      }
    });
  });

  describe('2. Pure Rule-Evaluator (evaluateCustomConventions)', () => {
    it('herkent Stayman na 1SA – Pas (ook met voorafgaande Pas) en negeert handen zonder 4-kaart hoog', () => {
      const parsed = validateConventionJson(STAYMAN_JSON);
      expect(parsed.valid).toBe(true);
      if (!parsed.valid) return;

      const staymanHand = maakHand('KQ74', 'J83', 'A95', '842'); // 10 HCP, 4♠, 3♥
      const vlakZonderHoog = maakHand('KQ7', 'J83', 'A954', '842'); // 10 HCP, 3♠, 3♥

      // Directe veiling: N 1SA, O Pas -> Z aan bod
      const ctxDirect = bepaalBiedContext(
        [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, isSansAtout: true, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
        ],
        { speler: 'south' }
      );

      const matchDirect = evaluateCustomConventions([parsed.convention], staymanHand, ctxDirect);
      expect(matchDirect).not.toBeNull();
      expect(matchDirect?.bid.type).toBe(BodType.Bod);
      expect(matchDirect?.bid.niveau).toBe(2);
      expect(matchDirect?.bid.kleur).toBe(BiedKleur.Klaveren);
      expect(matchDirect?.alert).toBe(true);
      expect(matchDirect?.forcing).toBe('one_round');
      expect(matchDirect?.conventionName).toBe('Stayman (Eigen Conventie)');
      expect(matchDirect?.ruleName).toBe('Stayman 2♣ vraagbod');

      // Zonder 4-kaart hoog: geen match -> null
      const geenMatch = evaluateCustomConventions([parsed.convention], vlakZonderHoog, ctxDirect);
      expect(geenMatch).toBeNull();

      // Met voorafgaande Pas door West: W Pas, N 1SA, O Pas -> Z aan bod
      const ctxNaPas = bepaalBiedContext(
        [
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, isSansAtout: true, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
        ],
        { speler: 'south' }
      );
      const matchNaPas = evaluateCustomConventions([parsed.convention], staymanHand, ctxNaPas);
      expect(matchNaPas?.bidNotation).toBe('2C');
    });

    it('herkent 4e kleur forcing (2♦ na 1♣–1♥–1♠ en 2♣ na 1♦–1♥–1♠)', () => {
      const parsed = validateConventionJson(VIERDE_KLEUR_FORCING_JSON);
      expect(parsed.valid).toBe(true);
      if (!parsed.valid) return;

      const fsfHand = maakHand('J4', 'AKQ75', '964', 'K83'); // 13 HCP, 5♥, 2♠

      const ctx1c = bepaalBiedContext(
        [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
        ],
        { speler: 'south' }
      );

      const match2d = evaluateCustomConventions([parsed.convention], fsfHand, ctx1c);
      expect(match2d).not.toBeNull();
      expect(match2d?.bid.niveau).toBe(2);
      expect(match2d?.bid.kleur).toBe(BiedKleur.Ruiten);
      expect(match2d?.alert).toBe(true);
      expect(match2d?.forcing).toBe('game');

      const ctx1d = bepaalBiedContext(
        [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
        ],
        { speler: 'south' }
      );

      const match2c = evaluateCustomConventions([parsed.convention], fsfHand, ctx1d);
      expect(match2c?.bid.niveau).toBe(2);
      expect(match2c?.bid.kleur).toBe(BiedKleur.Klaveren);
      expect(match2c?.ruleId).toBe('fsf-2c-na-1d-1h-1s');
    });

    it('ondersteunt wildcards (anyOpening), partnerSuit/openedSuit, balanced, vulnerability en seatRole', () => {
      const bergenSteun: ConventionDefinition = {
        id: 'custom-bergen-wildcard',
        name: 'Wildcard Steun op Opening',
        description: 'Gebruikt anyOpening + partnerSuit + kwetsbaarheid',
        enabled: true,
        priority: 80,
        rules: [
          {
            id: 'steun-partner-suit-niet-kwetsbaar',
            name: 'Preëmptieve 3-steun niet kwetsbaar',
            when: {
              auctionSequence: ['anyOpening', 'Pass'],
              seatRole: 'responder',
              vulnerability: 'none',
              hcpMin: 5,
              hcpMax: 9,
              balanced: false,
              suitLength: {
                partnerSuit: { min: 4 },
                openedSuit: { min: 4 },
              },
            },
            then: {
              bid: '3H',
              alert: true,
              explanation: 'Preëmptieve 4-kaart steun in partners openingskleur.',
              forcing: 'none',
            },
          },
        ],
      };

      const steunHand = maakHand('83', 'J964', 'K8752', 'Q4'); // 6 HCP, 4♥, onevenwichtig (5422)
      const ctxNone = bepaalBiedContext(
        [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
        ],
        { speler: 'south', kwetsbaarheid: 'None' }
      );
      const ctxAll = bepaalBiedContext(
        [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
        ],
        { speler: 'south', kwetsbaarheid: 'All' }
      );

      expect(evaluateCustomConventions([bergenSteun], steunHand, ctxNone)?.bidNotation).toBe('3H');
      // Verkeerde kwetsbaarheid -> geen match
      expect(evaluateCustomConventions([bergenSteun], steunHand, ctxAll)).toBeNull();
      // Zelfde hand maar opener is tegenstander (overcaller i.p.v. responder) -> geen match
      const ctxOvercaller = bepaalBiedContext(
        [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'east' }],
        { speler: 'south', kwetsbaarheid: 'None' }
      );
      expect(evaluateCustomConventions([bergenSteun], steunHand, ctxOvercaller)).toBeNull();
    });

    it('respecteert prioriteitsvolgorde (hoog naar laag), negeert uitgeschakelde conventies en behoudt regelvolgorde', () => {
      const laag: ConventionDefinition = {
        id: 'conv-laag',
        name: 'Lage prioriteit',
        description: 'Prioriteit 10',
        enabled: true,
        priority: 10,
        rules: [
          {
            when: { auctionSequence: ['1NT', 'Pass'], seatRole: 'responder', hcpMin: 8 },
            then: { bid: '2D', alert: true, explanation: 'Laag bod' },
          },
        ],
      };
      const hoog: ConventionDefinition = {
        id: 'conv-hoog',
        name: 'Hoge prioriteit',
        description: 'Prioriteit 200',
        enabled: true,
        priority: 200,
        rules: [
          {
            when: { auctionSequence: ['1NT', 'Pass'], seatRole: 'responder', hcpMin: 8 },
            then: { bid: '2C', alert: true, explanation: 'Hoog bod' },
          },
        ],
      };
      const uitgeschakeld: ConventionDefinition = {
        id: 'conv-uit',
        name: 'Uitgeschakeld met 999',
        description: 'Uit',
        enabled: false,
        priority: 999,
        rules: [
          {
            when: { auctionSequence: ['1NT', 'Pass'], seatRole: 'responder', hcpMin: 8 },
            then: { bid: '3NT', alert: false, explanation: 'Mag niet vuren' },
          },
        ],
      };

      const hand = maakHand('KQ74', 'J83', 'A95', '842');
      const ctx = bepaalBiedContext(
        [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, isSansAtout: true, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
        ],
        { speler: 'south' }
      );

      // Bewust lage prioriteit eerst in de array meegeven
      const match = evaluateCustomConventions([laag, uitgeschakeld, hoog], hand, ctx);
      expect(match?.conventionId).toBe('conv-hoog');
      expect(match?.bidNotation).toBe('2C');
    });

    it('negeert illegale/onvoldoende voorgestelde biedingen en valt terug op volgende legale regel of null', () => {
      const illegaleEnLegale: ConventionDefinition = {
        id: 'conv-legaliteit',
        name: 'Legaliteitstest',
        description: 'Regel 1 biedt onvoldoende 2♣ na 2♥; regel 2 biedt legaal 3♣',
        enabled: true,
        priority: 150,
        rules: [
          {
            id: 'illegaal-2c',
            when: { auctionSequence: ['1NT', '2H'], seatRole: 'responder', hcpMin: 8 },
            then: { bid: '2C', alert: true, explanation: 'Onvoldoende bod na 2♥!' },
          },
          {
            id: 'legaal-3c',
            when: { auctionSequence: ['1NT', '2H'], seatRole: 'responder', hcpMin: 8 },
            then: { bid: '3C', alert: true, explanation: 'Legaal bod na 2♥' },
          },
        ],
      };

      const hand = maakHand('KQ74', 'J83', 'A95', '842');
      const ctx = bepaalBiedContext(
        [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, isSansAtout: true, speler: 'north' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'east' },
        ],
        { speler: 'south' }
      );

      const match = evaluateCustomConventions([illegaleEnLegale], hand, ctx);
      expect(match).not.toBeNull();
      expect(match?.ruleId).toBe('legaal-3c');
      expect(match?.bidNotation).toBe('3C');

      // Alleen de illegale regel -> moet netjes null teruggeven
      const alleenIllegaal: ConventionDefinition = {
        ...illegaleEnLegale,
        rules: [illegaleEnLegale.rules[0]],
      };
      expect(evaluateCustomConventions([alleenIllegaal], hand, ctx)).toBeNull();
    });
  });

  describe('3. Koppeling in bestaande biedengine-pipeline (bepaalBieding)', () => {
    it('geeft actieve custom conventie voorrang boven standaard biedengine en verrijkt BiedAnalyse', () => {
      const customOverrule: ConventionDefinition = {
        id: 'custom-puppet-3c',
        name: 'Puppet Stayman 3♣',
        description: 'Vraagt met 3♣ naar 4- of 5-kaart hoog na 1SA',
        enabled: true,
        priority: 120,
        rules: [
          {
            id: 'puppet-3c',
            name: 'Puppet 3♣',
            when: {
              auctionSequence: ['1NT', 'Pass'],
              seatRole: 'responder',
              hcpMin: 10,
              suitLength: { anyMajor: { min: 4 } },
            },
            then: {
              bid: '3C',
              alert: true,
              explanation: 'Puppet Stayman: vraagt naar 5-kaart of 4-kaart hoog.',
              forcing: 'game',
            },
          },
        ],
      };

      const hand = maakHand('AK74', 'Q83', 'J95', '842'); // 12 HCP, 4♠
      const ctx = bepaalBiedContext(
        [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, isSansAtout: true, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
        ],
        { speler: 'south' }
      );

      // Zonder custom conventie: standaard biedengine kiest 2♣ Stayman
      const standaardRes = bepaalBieding(hand, ctx);
      expect(standaardRes.bod.niveau).toBe(2);
      expect(standaardRes.bod.kleur).toBe(BiedKleur.Klaveren);

      // Met custom conventie via opties: krijgt voorrang en kiest 3♣ Puppet Stayman
      const customRes = bepaalBieding(hand, ctx, undefined, {
        customConventions: [customOverrule],
      });
      expect(customRes.bod.type).toBe(BodType.Bod);
      expect(customRes.bod.niveau).toBe(3);
      expect(customRes.bod.kleur).toBe(BiedKleur.Klaveren);
      expect(customRes.bod.alert).toBe(true);
      expect(customRes.bod.uitleg).toContain('Puppet Stayman');
      expect(customRes.analyse.herkomst.familieId).toBe('custom-puppet-3c');
      expect(customRes.analyse.herkomst.familieNaam).toBe('Puppet Stayman 3♣');
      expect(customRes.analyse.herkomst.regelId).toBe('puppet-3c');

      // Ook via actieve sessie-registratie (setActieveCustomConventions)
      setActieveCustomConventions([customOverrule]);
      expect(getActieveCustomConventions()).toHaveLength(1);
      const viaStoreRes = bepaalBieding(hand, ctx);
      expect(viaStoreRes.bod.niveau).toBe(3);
      expect(viaStoreRes.bod.kleur).toBe(BiedKleur.Klaveren);
    });

    it('veroorzaakt geen regressie wanneer er geen custom conventies actief zijn', () => {
      // 5-3-3-2 met 15 HCP opent in NBB Standaard Hoog 1SA
      const gebalanceerdeHand = maakHand('AKQ52', 'KJ4', 'Q83', '62');
      const ctx = bepaalBiedContext([], { speler: 'north' });
      const resSa = bepaalBieding(gebalanceerdeHand, ctx);
      expect(resSa.bod.type).toBe(BodType.Bod);
      expect(resSa.bod.niveau).toBe(1);
      expect(resSa.bod.kleur).toBe(BiedKleur.SansAtout);

      // Ongebalanceerde 5-4-3-1 met 15 HCP opent 1♠ (identiek met lege/uitgeschakelde customConventions)
      const hand = maakHand('AKQ52', 'KJ64', 'Q83', '6');
      const res = bepaalBieding(hand, ctx);
      const resMetLeeg = bepaalBieding(hand, ctx, undefined, { customConventions: [] });
      const verwachteOpening: Partial<Bieding> = {
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Schoppen,
      };
      expect(res.bod.type).toBe(verwachteOpening.type);
      expect(res.bod.niveau).toBe(verwachteOpening.niveau);
      expect(res.bod.kleur).toBe(verwachteOpening.kleur);
      expect(resMetLeeg.bod).toEqual(res.bod);
    });

    it('houdt versienummer synchroon op Sessie 378+', () => {
      expect(APP_SESSION).toBeGreaterThanOrEqual(378);
    });
  });
});
