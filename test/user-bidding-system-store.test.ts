import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  ALLE_BASIS_FAMILIES,
  INGEBOUWDE_JSON_SYSTEMEN,
  resolveBiedSysteemRegels,
} from '../src/data/bidding';
import type { BiedSysteemProfiel } from '../src/engine/biddingSchema';
import {
  UserBiddingSystemStore,
  USER_BIDDING_SYSTEMS_STORAGE_KEY,
} from '../src/storage/userBiddingSystemStore';
import {
  bepaalBieding,
  getActiefSysteemIdNZ,
  getActiefSysteemIdOW,
  setActiefSysteemIdNZ,
  setActiefSysteemIdOW,
  setActiefJsonSysteem,
  setActiefBiedSysteem,
  STANDAARD_BIEDERMEIJER_ROOD,
} from '../src/engine/biddingEngine';
import { GameTable } from '../src/engine/table/gameTable';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { BodType, Kleur as BiedKleur, type BiedCall, type BiedContext } from '../src/types/bidding';
import { Kleur, Rang, type Deal, type Hand, type Kaart } from '../src/types/cards';

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

function maakHand(kaarten: Array<[Kleur, Rang]>): Hand {
  return kaarten.map(([kleur, rang]) => k(kleur, rang));
}

function maak13Kaarten(basis: Array<[Kleur, Rang]>): Hand {
  if (basis.length === 13) return maakHand(basis);
  throw new Error(`Verwacht 13 kaarten, kreeg ${basis.length}`);
}

describe('Sessie 129 — Fase 7: Externe opslag gebruikerssystemen, JSON import/export & NZ/OW-profielen', () => {
  const localStorageMock = (() => {
    let opslag: Record<string, string> = {};
    return {
      getItem: (sleutel: string) => opslag[sleutel] ?? null,
      setItem: (sleutel: string, waarde: string) => {
        opslag[sleutel] = waarde;
      },
      removeItem: (sleutel: string) => {
        delete opslag[sleutel];
      },
      clear: () => {
        opslag = {};
      },
      key: (index: number) => Object.keys(opslag)[index] ?? null,
      get length() {
        return Object.keys(opslag).length;
      },
    } as Storage;
  })();

  let store: UserBiddingSystemStore;

  beforeEach(() => {
    const doel = typeof window !== 'undefined' ? window : globalThis;
    Object.defineProperty(doel, 'localStorage', {
      value: localStorageMock,
      writable: true,
      configurable: true,
    });
    localStorageMock.clear();
    store = new UserBiddingSystemStore(localStorageMock);
    setActiefBiedSysteem(STANDAARD_BIEDERMEIJER_ROOD);
    setActiefJsonSysteem('nbb-biedermeijer-groen');
    setActiefSysteemIdNZ('nbb-biedermeijer-groen');
    setActiefSysteemIdOW('nbb-biedermeijer-groen');
  });

  afterEach(() => {
    setActiefBiedSysteem(STANDAARD_BIEDERMEIJER_ROOD);
    setActiefJsonSysteem('nbb-biedermeijer-groen');
  });

  describe('1. Datamodel & Delta-resolver (resolveBiedSysteemRegels)', () => {
    it('markeert ingebouwde systemen als alleen-lezen standaardsjablonen met schemaVersie', () => {
      expect(INGEBOUWDE_JSON_SYSTEMEN.length).toBeGreaterThanOrEqual(3);
      for (const sys of INGEBOUWDE_JSON_SYSTEMEN) {
        expect(sys.isStandaard).toBe(true);
        expect(sys.isReadOnly).toBe(true);
        expect(sys.schemaVersie).toBe(1);
        expect(typeof sys.laatstGewijzigd).toBe('string');
      }
    });

    it('voegt basisregels, disabledRuleIds, ruleOverrides en customRules samen en valideert resultaat', () => {
      const basis = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-groen')!;
      const profiel: BiedSysteemProfiel = {
        ...basis,
        id: 'mijn-delta-systeem',
        naam: 'Mijn Delta Systeem',
        ingebouwd: false,
        isStandaard: false,
        isReadOnly: false,
        bronSysteemId: basis.id,
        schemaVersie: 1,
        laatstGewijzigd: '2026-11-14T10:00:00.000Z',
        ruleOverrides: {
          'opening-1sa-15-17': {
            naam: '1SA Zwak (12-14 HCP)',
            condities: {
              hcp: { min: 12, max: 14 },
            },
          },
        },
        customRules: [
          {
            id: 'custom-2sa-sterk',
            naam: 'Eigen 2SA opening (20-21)',
            familieId: 'opening-1sa',
            biedFase: 'opening',
            prioriteit: 99,
            condities: {
              hcp: { min: 20, max: 21 },
              verdeling: ['4333', '4432', '5332'],
              biedverloopPatroon: '^(PAS(-PAS)*)?$',
            },
            bod: '2SA',
            standaardActief: true,
          },
        ],
      };

      const { regels, validatie } = resolveBiedSysteemRegels(profiel);
      expect(validatie.isGeldig).toBe(true);
      expect(validatie.fouten).toEqual([]);

      const saRegel = regels.find((r) => r.id === 'opening-1sa-15-17');
      expect(saRegel).toBeDefined();
      expect(saRegel?.condities.hcp).toEqual({ min: 12, max: 14 });
      // Originele verdeling blijft behouden bij delta-override
      expect(saRegel?.condities.verdeling).toEqual(['4333', '4432', '5332']);
      // Disabled rule uit Groen zit niet in de effectieve regelset
      expect(regels.some((r) => r.id === 'opening-1sa-12-14')).toBe(false);
      // Custom regel zit wel in de effectieve regelset
      expect(regels.some((r) => r.id === 'custom-2sa-sterk')).toBe(true);
    });

    it('detecteert ongeldige ruleOverrides of customRules via valideerBiedSysteemData', () => {
      const basis = INGEBOUWDE_JSON_SYSTEMEN[0];
      const ongeldigProfiel: BiedSysteemProfiel = {
        ...basis,
        id: 'fout-systeem',
        naam: 'Fout Systeem',
        ingebouwd: false,
        isStandaard: false,
        isReadOnly: false,
        ruleOverrides: {
          'opening-1sa-15-17': {
            condities: {
              hcp: { min: 20, max: 12 },
            },
          },
        },
        customRules: [
          {
            id: 'custom-onbekende-familie',
            naam: 'Onbekende familie',
            familieId: 'bestaat-niet',
            biedFase: 'opening',
            prioriteit: 50,
            condities: { hcp: { min: 10, max: 12 } },
            bod: '1C',
            standaardActief: true,
          },
        ],
      };

      const { validatie } = resolveBiedSysteemRegels(ongeldigProfiel);
      expect(validatie.isGeldig).toBe(false);
      expect(validatie.fouten.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('2. UserBiddingSystemStore (localStorage, klonen, opslaan, herstellen, JSON import/export)', () => {
    it('kloont een ingebouwd systeem naar localStorage met bewerkbare metadata en herstelt naar standaard', () => {
      const gekloond = store.kloneBiedSysteem('nbb-biedermeijer-groen', 'Club Groen Zwakke 1SA');
      expect(gekloond.id).not.toBe('nbb-biedermeijer-groen');
      expect(gekloond.naam).toBe('Club Groen Zwakke 1SA');
      expect(gekloond.bronSysteemId).toBe('nbb-biedermeijer-groen');
      expect(gekloond.ingebouwd).toBe(false);
      expect(gekloond.isStandaard).toBe(false);
      expect(gekloond.isReadOnly).toBe(false);
      expect(gekloond.schemaVersie).toBe(1);
      expect(Date.parse(gekloond.laatstGewijzigd!)).not.toBeNaN();

      // Staat opgeslagen in localStorage buiten src/data/bidding
      const raw = localStorageMock.getItem(USER_BIDDING_SYSTEMS_STORAGE_KEY);
      expect(raw).toBeTruthy();

      // Pas aan met ruleOverrides + familie toggle
      const aangepast: BiedSysteemProfiel = {
        ...gekloond,
        actieveFamilies: { ...gekloond.actieveFamilies, 'multi-landy': true },
        ruleOverrides: {
          'opening-1sa-15-17': {
            condities: { hcp: { min: 12, max: 14 } },
          },
        },
      };
      store.slaGebruikersSysteemOp(aangepast);

      // Lees opnieuw uit nieuwe store-instantie
      const verseStore = new UserBiddingSystemStore(localStorageMock);
      const geladen = verseStore.haalSysteemOp(gekloond.id);
      expect(geladen?.ruleOverrides?.['opening-1sa-15-17']?.condities?.hcp).toEqual({
        min: 12,
        max: 14,
      });
      expect(geladen?.actieveFamilies['multi-landy']).toBe(true);

      // Herstel naar standaard van bronSysteemId
      const hersteld = verseStore.herstelNaarStandaard(gekloond.id);
      expect(hersteld.ruleOverrides).toBeUndefined();
      expect(hersteld.customRules).toBeUndefined();
      expect(hersteld.actieveFamilies['multi-landy']).toBe(false);

      // Verwijder gebruikerssysteem
      verseStore.verwijderGebruikersSysteem(gekloond.id);
      expect(verseStore.haalSysteemOp(gekloond.id)).toBeUndefined();
    });

    it('beschermt ingebouwde standaardsystemen tegen overschrijven of verwijderen', () => {
      const groen = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-groen')!;
      expect(() => store.slaGebruikersSysteemOp({ ...groen, naam: 'Hack' })).toThrow(/alleen-lezen/i);
      expect(() => store.verwijderGebruikersSysteem('nbb-biedermeijer-groen')).toThrow(
        /standaardsystemen/i
      );
    });

    it('exporteert en importeert een systeem via JSON met strikte Nederlandse foutmeldingen bij foutieve invoer', () => {
      const kloon = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Export Test Systeem');
      const metOverride = store.slaGebruikersSysteemOp({
        ...kloon,
        ruleOverrides: {
          'opening-1sa-15-17': {
            condities: { hcp: { min: 14, max: 16 } },
          },
        },
      });

      const jsonStr = store.exporteerSysteemNaarJson(metOverride.id);
      store.verwijderGebruikersSysteem(metOverride.id);
      expect(store.haalSysteemOp(metOverride.id)).toBeUndefined();

      const geimporteerd = store.importeerSysteemUitJson(jsonStr);
      expect(geimporteerd.naam).toBe('Export Test Systeem');
      expect(geimporteerd.isReadOnly).toBe(false);
      expect(geimporteerd.ruleOverrides?.['opening-1sa-15-17']?.condities?.hcp).toEqual({
        min: 14,
        max: 16,
      });

      // Ongeldige JSON syntax
      expect(() => store.importeerSysteemUitJson('{ geen json')).toThrow(/Ongeldige JSON/i);

      // Ongeldig schema (ontbrekende verplichte velden)
      expect(() => store.importeerSysteemUitJson('{"id":"x"}')).toThrow(/verplicht/i);

      // Schemafout (min > max of onbekende familie)
      const kapotSysteem = JSON.stringify({
        id: 'kapot',
        naam: 'Kapot',
        ingebouwd: false,
        actieveFamilies: ALLE_BASIS_FAMILIES.reduce<Record<string, boolean>>((acc, f) => {
          acc[f.id] = f.standaardActief;
          return acc;
        }, {}),
        ruleOverrides: {
          'opening-1sa-15-17': {
            condities: { hcp: { min: 18, max: 12 } },
          },
        },
      });
      expect(() => store.importeerSysteemUitJson(kapotSysteem)).toThrow(/Ongeldig biedsysteem/i);
    });
  });

  describe('3. Aparte NZ- en OW-systeemprofielen (biddingEngine & GameTable)', () => {
    // 13 HCP, 4♠-3♥-3♦-3♣ evenwichtig: in 12-14 1SA opent dit 1SA; in Blauw (15-17) opent dit 1♣
    const hand13Evenwichtig = maak13Kaarten([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
    ]);

    it('kiest automatisch het NZ- vs OW-systeem op basis van de speler en legt systeemId/systeemNaam vast in BiedHerkomst', () => {
      const nzZwak1SA = store.kloneBiedSysteem('nbb-biedermeijer-groen', 'NZ Zwak 1SA');
      store.slaGebruikersSysteemOp({
        ...nzZwak1SA,
        ruleOverrides: {
          'opening-1sa-15-17': {
            naam: '1SA Zwak (12-14 HCP)',
            condities: { hcp: { min: 12, max: 14 } },
          },
        },
      });

      setActiefSysteemIdNZ(nzZwak1SA.id);
      setActiefSysteemIdOW('nbb-biedermeijer-blauw');

      expect(getActiefSysteemIdNZ()).toBe(nzZwak1SA.id);
      expect(getActiefSysteemIdOW()).toBe('nbb-biedermeijer-blauw');

      const ctxZuid: BiedContext = {
        biedverloop: [],
        isAanBod: true,
        isGedoubleerd: false,
        isRegedoubleerd: false,
        speler: 'south',
      };
      const resZuid = bepaalBieding(hand13Evenwichtig, ctxZuid);
      expect(resZuid.bod.type).toBe(BodType.Bod);
      expect(resZuid.bod.niveau).toBe(1);
      expect(resZuid.bod.kleur).toBe(BiedKleur.SansAtout);
      expect(resZuid.analyse.herkomst.systeemId).toBe(nzZwak1SA.id);
      expect(resZuid.analyse.herkomst.systeemNaam).toBe('NZ Zwak 1SA');

      const ctxOost: BiedContext = {
        biedverloop: [{ type: BodType.Pas }],
        isAanBod: true,
        isGedoubleerd: false,
        isRegedoubleerd: false,
        speler: 'east',
      };
      const resOost = bepaalBieding(hand13Evenwichtig, ctxOost);
      expect(resOost.bod.type).toBe(BodType.Bod);
      expect(resOost.bod.niveau).toBe(1);
      expect(resOost.bod.kleur).toBe(BiedKleur.Klaveren);
      expect(resOost.analyse.herkomst.systeemId).toBe('nbb-biedermeijer-blauw');
      expect(resOost.analyse.herkomst.systeemNaam).toBe('NBB Biedermeijer Blauw');
    });

    it('valt veilig terug op NBB Standaard Hoog voor clubspelers als een opgeslagen NZ/OW gebruikerssysteem ontbreekt of ongeldig is', () => {
      setActiefSysteemIdNZ('bestaat-niet-meer');
      localStorageMock.setItem(USER_BIDDING_SYSTEMS_STORAGE_KEY, '{corrupte json');

      const ctxNoord: BiedContext = {
        biedverloop: [],
        isAanBod: true,
        isGedoubleerd: false,
        isRegedoubleerd: false,
        speler: 'north',
      };
      const res = bepaalBieding(hand13Evenwichtig, ctxNoord);
      // NBB Standaard Hoog voor clubspelers (15-17 1SA, 5-kaart hoog) opent 1♣ met 4♠-3♥-3♦-3♣ en 13 HCP
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(1);
      expect(res.bod.kleur).toBe(BiedKleur.Klaveren);
      expect(res.analyse.herkomst.systeemId).toBe('nbb-standaard-hoog-clubspelers');
      expect(res.analyse.herkomst.systeemNaam).toBe('NBB Standaard Hoog voor clubspelers');
    });

    it('gebruikt aparte NZ- en OW-systemen per speler in GameTable met RobotSpeler', async () => {
      const nzZwak1SA = store.kloneBiedSysteem('nbb-biedermeijer-groen', 'NZ Eigen 12-14');
      store.slaGebruikersSysteemOp({
        ...nzZwak1SA,
        ruleOverrides: {
          'opening-1sa-15-17': {
            condities: { hcp: { min: 12, max: 14 } },
          },
        },
      });

      const zwakkeHand = maak13Kaarten([
        [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Vier], [Kleur.Klaveren, Rang.Drie],
      ]);

      const deal: Deal = {
        north: hand13Evenwichtig, // NZ -> opent 1SA met 13 HCP
        east: [
          k(Kleur.Schoppen, Rang.Heer), k(Kleur.Schoppen, Rang.Vrouw), k(Kleur.Schoppen, Rang.Tien), k(Kleur.Schoppen, Rang.Vier),
          k(Kleur.Harten, Rang.Vijf), k(Kleur.Harten, Rang.Vier),
          k(Kleur.Ruiten, Rang.Aas), k(Kleur.Ruiten, Rang.Boer), k(Kleur.Ruiten, Rang.Acht),
          k(Kleur.Klaveren, Rang.Aas), k(Kleur.Klaveren, Rang.Tien), k(Kleur.Klaveren, Rang.Acht), k(Kleur.Klaveren, Rang.Vijf),
        ], // 13 HCP, past op 1SA met Blauw
        south: zwakkeHand,
        west: [
          k(Kleur.Schoppen, Rang.Acht), k(Kleur.Schoppen, Rang.Zes), k(Kleur.Schoppen, Rang.Vijf),
          k(Kleur.Harten, Rang.Aas), k(Kleur.Harten, Rang.Vrouw), k(Kleur.Harten, Rang.Boer), k(Kleur.Harten, Rang.Negen), k(Kleur.Harten, Rang.Zeven), k(Kleur.Harten, Rang.Tien),
          k(Kleur.Ruiten, Rang.Heer), k(Kleur.Ruiten, Rang.Zeven), k(Kleur.Ruiten, Rang.Zes),
          k(Kleur.Klaveren, Rang.Boer),
        ],
      };

      const gemaakteBiedingen: BiedCall[] = [];
      const tafel = new GameTable({
        dealer: 'north',
        deal,
        systeemIdNZ: nzZwak1SA.id,
        systeemIdOW: 'nbb-biedermeijer-blauw',
        spelers: {
          north: new RobotSpeler('n', 'Noord', 'north', { hand: deal.north }),
          east: new RobotSpeler('e', 'Oost', 'east', { hand: deal.east }),
          south: new RobotSpeler('s', 'Zuid', 'south', { hand: deal.south }),
          west: new RobotSpeler('w', 'West', 'west', { hand: deal.west }),
        },
        events: {
          onBodGedaan: (call) => {
            gemaakteBiedingen.push(call);
          },
        },
      });

      await tafel.startBiedfase();

      const bodNoord = gemaakteBiedingen[0];
      expect(bodNoord.bieder).toBe('north');
      expect(bodNoord.callType).toBe('bid');
      expect(bodNoord.bod?.niveau).toBe(1);
      expect(bodNoord.bod?.kleur).toBe('notrump');
      expect(bodNoord.analyse?.herkomst.systeemId).toBe(nzZwak1SA.id);
      expect(bodNoord.analyse?.herkomst.systeemNaam).toBe('NZ Eigen 12-14');

      const bodOost = gemaakteBiedingen[1];
      expect(bodOost.bieder).toBe('east');
      expect(bodOost.analyse?.herkomst.systeemId).toBe('nbb-biedermeijer-blauw');
      expect(bodOost.analyse?.herkomst.systeemNaam).toBe('NBB Biedermeijer Blauw');
    });
  });
});
