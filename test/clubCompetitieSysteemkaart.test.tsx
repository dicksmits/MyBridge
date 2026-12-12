import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import {
  CLUB_COMPETITIE_STORAGE_KEY,
  maakNieuwClubSeizoen,
  laadClubCompetitieState,
  slaClubCompetitieStateOp,
  registreerClubSpelResultaat,
  startVolgendeClubZitting,
  promoveerEnStartVolgendeRonde,
  berekenLijnStand,
  exporteerClubCompetitieJson,
  importeerClubCompetitieJson,
  maakDeterministischeRng,
  bepaalClubTafelSystemen,
} from '../src/engine/tournament/clubChampionship';
import { INGEBOUWDE_JSON_SYSTEMEN } from '../src/data/bidding';
import {
  getActiefSysteemIdNZ,
  getActiefSysteemIdOW,
  setActiefSysteemIdNZ,
  setActiefSysteemIdOW,
} from '../src/engine/biddingEngine';
import { userBiddingSystemStore } from '../src/storage/userBiddingSystemStore';
import { GameTable as EngineGameTable } from '../src/engine/table/gameTable';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { ClubCompetitieView } from '../src/ui/components/ClubCompetitieView';
import { Kleur, Rang, type Deal, type Kaart } from '../src/types/cards';
import { BodType, type BiedCall } from '../src/types/bidding';

const storageMap = new Map<string, string>();
const localStorageMock = {
  getItem: (key: string) => storageMap.get(key) ?? null,
  setItem: (key: string, value: string) => {
    storageMap.set(key, String(value));
  },
  removeItem: (key: string) => {
    storageMap.delete(key);
  },
  clear: () => {
    storageMap.clear();
  },
};

Object.defineProperty(globalThis, 'localStorage', {
  value: localStorageMock,
  configurable: true,
  writable: true,
});

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

const INGEBOUWDE_IDS = new Set(INGEBOUWDE_JSON_SYSTEMEN.map((s) => s.id));

describe('Sessie 238 — Clubcompetitie Systeemkaart van Menselijk Paar & Vaste Willekeurige Robotparen', () => {
  beforeEach(() => {
    localStorageMock.clear();
    userBiddingSystemStore.vervangAlleGebruikersSystemen([]);
    setActiefSysteemIdNZ('nbb-biedermeijer-groen');
    setActiefSysteemIdOW('nbb-biedermeijer-groen');
    stelActieveTaalIn('nl');
  });

  it('1. wijst aan het menselijk paar de actieve systeemkaart (incl. gekloond eigen systeem) toe en aan elk robotpaar een willekeurig ingebouwd systeem', () => {
    const eigenSysteem = userBiddingSystemStore.kloneBiedSysteem(
      'nbb-biedermeijer-blauw',
      'Mijn Eigen 2026'
    );
    setActiefSysteemIdNZ(eigenSysteem.id);
    setActiefSysteemIdOW(eigenSysteem.id);

    const rng1 = maakDeterministischeRng(23801);
    const rng2 = maakDeterministischeRng(99877);

    const seizoen1 = maakNieuwClubSeizoen(
      {
        aantalLijnen: 3,
        zittingenPerRonde: 3,
        spellenPerZitting: 8,
        promotieDegradatiePlekken: 3,
      },
      rng1
    );
    const seizoen2 = maakNieuwClubSeizoen(
      {
        aantalLijnen: 3,
        zittingenPerRonde: 3,
        spellenPerZitting: 8,
        promotieDegradatiePlekken: 3,
      },
      rng2
    );

    const spelerPaar = seizoen1.paren.find((p) => p.isSpeler)!;
    expect(spelerPaar.systeemId).toBe(eigenSysteem.id);
    expect(spelerPaar.systeemKaart).toBe('Mijn Eigen 2026');

    const robotParen1 = seizoen1.paren.filter((p) => !p.isSpeler);
    const robotParen2 = seizoen2.paren.filter((p) => !p.isSpeler);
    expect(robotParen1).toHaveLength(35);

    // Alle robotparen gebruiken echte ingebouwde systeem-ID's
    for (const rp of robotParen1) {
      expect(rp.systeemId).toBeTruthy();
      expect(INGEBOUWDE_IDS.has(rp.systeemId!)).toBe(true);
    }

    // Willekeurige verdeling: meerdere systemen komen voor en twee seeds geven een andere toewijzing
    const uniekeRobotSystemen = new Set(robotParen1.map((p) => p.systeemId));
    expect(uniekeRobotSystemen.size).toBeGreaterThanOrEqual(3);
    expect(robotParen1.map((p) => p.systeemId)).not.toEqual(
      robotParen2.map((p) => p.systeemId)
    );

    // Borden & tafels nemen de gekoppelde systeem-ID's exact over
    for (const bord of seizoen1.huidigeZitting.borden) {
      expect(bord.tegenstanderSysteemId).toBeTruthy();
      expect(INGEBOUWDE_IDS.has(bord.tegenstanderSysteemId!)).toBe(true);
      const spelerTafel = bord.tafelResultatenPerLijn[seizoen1.spelerLijn].find(
        (t) => t.isSpelerTafel
      )!;
      if (spelerTafel.nsPaarId === 'speler-paar') {
        expect(spelerTafel.nsSysteemId).toBe(eigenSysteem.id);
        expect(spelerTafel.ewSysteemId).toBe(bord.tegenstanderSysteemId);
      } else {
        expect(spelerTafel.ewSysteemId).toBe(eigenSysteem.id);
        expect(spelerTafel.nsSysteemId).toBe(bord.tegenstanderSysteemId);
      }
    }
  });

  it('2. behoudt de vaste robotsystemen over herladen, zittingen en promotie/degradatie heen, terwijl wijziging van het eigen systeem direct doorwerkt', () => {
    setActiefSysteemIdNZ('nbb-biedermeijer-groen');
    setActiefSysteemIdOW('nbb-biedermeijer-groen');

    const rng = maakDeterministischeRng(23802);
    let state = maakNieuwClubSeizoen(
      {
        aantalLijnen: 3,
        zittingenPerRonde: 2,
        spellenPerZitting: 4,
        promotieDegradatiePlekken: 3,
      },
      rng
    );
    slaClubCompetitieStateOp(state);

    const initRobotSystemen = new Map(
      state.paren.filter((p) => !p.isSpeler).map((p) => [p.id, p.systeemId])
    );

    // Speel zitting 1 en sla op
    for (const bord of state.huidigeZitting.borden) {
      state = registreerClubSpelResultaat(state, {
        boardNumber: bord.boardNumber,
        contract: '4♠',
        declarer: bord.spelerLijn === 'NS' ? 'S' : 'W',
        openingLead: '♥A',
        tricksMade: 10,
        scoreNs: bord.spelerLijn === 'NS' ? 420 : -420,
      });
    }

    // Herlaad vanuit localStorage
    const herladen = laadClubCompetitieState();
    for (const p of herladen.paren.filter((x) => !x.isSpeler)) {
      expect(p.systeemId).toBe(initRobotSystemen.get(p.id));
    }

    // Speler wijzigt zijn/haar eigen systeem naar acol-standaard in het Biedsysteemscherm
    setActiefSysteemIdNZ('acol-standaard');
    setActiefSysteemIdOW('acol-standaard');

    // Standen tonen direct het nieuwe speler-systeem, robotparen blijven ongewijzigd
    const standC = berekenLijnStand(herladen, 'C');
    const spelerRij = standC.find((r) => r.isSpeler)!;
    expect(spelerRij.systeemId).toBe('acol-standaard');
    expect(spelerRij.systeemKaart).toBe('ACOL Standaard');

    // Volgende zitting en volgende ronde behouden alle robot-systeemkaarten
    let zitting2 = startVolgendeClubZitting(herladen, rng);
    expect(zitting2.paren.find((p) => p.isSpeler)?.systeemId).toBe('acol-standaard');
    for (const p of zitting2.paren.filter((x) => !x.isSpeler)) {
      expect(p.systeemId).toBe(initRobotSystemen.get(p.id));
    }

    for (const bord of zitting2.huidigeZitting.borden) {
      zitting2 = registreerClubSpelResultaat(zitting2, {
        boardNumber: bord.boardNumber,
        contract: '6SA',
        declarer: bord.spelerLijn === 'NS' ? 'S' : 'W',
        openingLead: '♣2',
        tricksMade: 12,
        scoreNs: bord.spelerLijn === 'NS' ? 1440 : -1440,
      });
    }

    const ronde2 = promoveerEnStartVolgendeRonde(zitting2, rng);
    for (const p of ronde2.paren.filter((x) => !x.isSpeler)) {
      expect(p.systeemId).toBe(initRobotSystemen.get(p.id));
    }
    expect(ronde2.paren.find((p) => p.isSpeler)?.systeemId).toBe('acol-standaard');

    // JSON Export & Import behouden eveneens alle robotparen en passen het actieve spelersysteem toe
    const json = exporteerClubCompetitieJson(ronde2);
    localStorageMock.clear();
    const geimporteerd = importeerClubCompetitieJson(json);
    for (const p of geimporteerd.paren.filter((x) => !x.isSpeler)) {
      expect(p.systeemId).toBe(initRobotSystemen.get(p.id));
    }
  });

  it('3. migreert oude opgeslagen competities zonder systeemId deterministisch en koppelt alsnog het actieve spelersysteem', () => {
    setActiefSysteemIdNZ('nbb-biedermeijer-blauw');
    setActiefSysteemIdOW('nbb-biedermeijer-blauw');

    const rng = maakDeterministischeRng(23803);
    const basis = maakNieuwClubSeizoen(
      {
        aantalLijnen: 3,
        zittingenPerRonde: 3,
        spellenPerZitting: 4,
        promotieDegradatiePlekken: 3,
      },
      rng
    );

    // Simuleer een legacy opgeslagen staat (zonder systeemId-velden en met verouderde poolnamen)
    const legacyState = {
      ...basis,
      paren: basis.paren.map((p, idx) => {
        const { systeemId: _drop, ...rest } = p;
        return {
          ...rest,
          systeemKaart: p.isSpeler
            ? 'NBB Standaard Hoog'
            : idx % 2 === 0
              ? 'Modern Standard Precision'
              : 'SEF (Frans Standaard)',
        };
      }),
      huidigeZitting: {
        ...basis.huidigeZitting,
        borden: basis.huidigeZitting.borden.map((b) => {
          const { tegenstanderSysteemId: _dropBord, ...restBord } = b;
          return {
            ...restBord,
            tegenstanderSysteemKaart: 'Modern Standard Precision',
            tafelResultatenPerLijn: {
              A: b.tafelResultatenPerLijn.A.map(({ nsSysteemId: _n, ewSysteemId: _e, ...rt }) => rt),
              B: b.tafelResultatenPerLijn.B.map(({ nsSysteemId: _n, ewSysteemId: _e, ...rt }) => rt),
              C: b.tafelResultatenPerLijn.C.map(({ nsSysteemId: _n, ewSysteemId: _e, ...rt }) => rt),
            },
          };
        }),
      },
    };

    localStorageMock.setItem(CLUB_COMPETITIE_STORAGE_KEY, JSON.stringify(legacyState));
    const gemigreerd1 = laadClubCompetitieState();
    const gemigreerd2 = laadClubCompetitieState();

    const spelerPaar = gemigreerd1.paren.find((p) => p.isSpeler)!;
    expect(spelerPaar.systeemId).toBe('nbb-biedermeijer-blauw');
    expect(spelerPaar.systeemKaart).toBe('NBB Biedermeijer Blauw');

    const robots1 = gemigreerd1.paren.filter((p) => !p.isSpeler);
    const robots2 = gemigreerd2.paren.filter((p) => !p.isSpeler);
    for (const rp of robots1) {
      expect(rp.systeemId).toBeTruthy();
      expect(INGEBOUWDE_IDS.has(rp.systeemId!)).toBe(true);
    }
    expect(robots1.map((p) => p.systeemId)).toEqual(robots2.map((p) => p.systeemId));
    expect(gemigreerd1.huidigeZitting.borden[0].tegenstanderSysteemId).toBeTruthy();
    expect(
      INGEBOUWDE_IDS.has(gemigreerd1.huidigeZitting.borden[0].tegenstanderSysteemId!)
    ).toBe(true);
  });

  it('4. past op de Speeltafel (zowel NZ als OW) het eigen systeem voor mens+partner en het vaste robotsysteem voor tegenstanders toe zonder gebruikersvoorkeuren te overschrijven', async () => {
    const eigenSysteem = userBiddingSystemStore.kloneBiedSysteem(
      'nbb-biedermeijer-groen',
      'Speler Zwakke 1SA'
    );
    userBiddingSystemStore.slaGebruikersSysteemOp({
      ...eigenSysteem,
      ruleOverrides: {
        'opening-1sa-15-17': {
          naam: '1SA Zwak (12-14 HCP)',
          condities: { hcp: { min: 12, max: 14 } },
        },
      },
    });
    setActiefSysteemIdNZ(eigenSysteem.id);
    setActiefSysteemIdOW(eigenSysteem.id);

    const rng = maakDeterministischeRng(23804);
    const state = maakNieuwClubSeizoen(
      {
        aantalLijnen: 3,
        zittingenPerRonde: 3,
        spellenPerZitting: 12,
        promotieDegradatiePlekken: 3,
      },
      rng
    );

    const bordNs = state.huidigeZitting.borden.find((b) => b.spelerLijn === 'NS')!;
    const bordEw = state.huidigeZitting.borden.find((b) => b.spelerLijn === 'EW')!;
    expect(bordNs).toBeDefined();
    expect(bordEw).toBeDefined();

    // Forceer opponent-systeem op bordEw naar nbb-biedermeijer-blauw voor heldere verificatie
    const aangepasteState = {
      ...state,
      paren: state.paren.map((p) =>
        !p.isSpeler &&
        p.huidigeLijn === state.spelerLijn &&
        p.paarNummerInLijn === bordEw.tegenstanderPaarNummer
          ? {
              ...p,
              systeemId: 'nbb-biedermeijer-blauw',
              systeemKaart: 'NBB Biedermeijer Blauw',
            }
          : p
      ),
      huidigeZitting: {
        ...state.huidigeZitting,
        borden: state.huidigeZitting.borden.map((b) =>
          b.boardNumber === bordEw.boardNumber
            ? {
                ...b,
                tegenstanderSysteemId: 'nbb-biedermeijer-blauw',
                tegenstanderSysteemKaart: 'NBB Biedermeijer Blauw',
              }
            : b
        ),
      },
    };

    const sysNsBord = bepaalClubTafelSystemen(aangepasteState, bordNs.boardNumber);
    expect(sysNsBord.systeemIdNZ).toBe(eigenSysteem.id);
    expect(sysNsBord.systeemIdOW).toBe(bordNs.tegenstanderSysteemId);

    const sysEwBord = bepaalClubTafelSystemen(aangepasteState, bordEw.boardNumber);
    expect(sysEwBord.systeemIdOW).toBe(eigenSysteem.id);
    expect(sysEwBord.systeemIdNZ).toBe('nbb-biedermeijer-blauw');

    // Simuleer een biedverloop waarin mens West zit (EW = speler's eigen systeem, NS = tegenstanders Blauw)
    const evenwichtig13Hcp: Kaart[] = [
      k(Kleur.Schoppen, Rang.Aas), k(Kleur.Schoppen, Rang.Boer), k(Kleur.Schoppen, Rang.Zeven), k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Harten, Rang.Heer), k(Kleur.Harten, Rang.Acht), k(Kleur.Harten, Rang.Drie),
      k(Kleur.Ruiten, Rang.Vrouw), k(Kleur.Ruiten, Rang.Negen), k(Kleur.Ruiten, Rang.Vier),
      k(Kleur.Klaveren, Rang.Heer), k(Kleur.Klaveren, Rang.Zes), k(Kleur.Klaveren, Rang.Twee),
    ]; // 13 HCP 4-3-3-3 -> Oost (partner van mens West) opent 1SA met eigenSysteem (12-14)
    const zwak: Kaart[] = [
      k(Kleur.Schoppen, Rang.Negen), k(Kleur.Schoppen, Rang.Zes), k(Kleur.Schoppen, Rang.Drie),
      k(Kleur.Harten, Rang.Tien), k(Kleur.Harten, Rang.Zeven), k(Kleur.Harten, Rang.Vijf), k(Kleur.Harten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Tien), k(Kleur.Ruiten, Rang.Zes), k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Klaveren, Rang.Tien), k(Kleur.Klaveren, Rang.Zeven), k(Kleur.Klaveren, Rang.Drie),
    ];
    const dealOostOpent: Deal = {
      north: zwak,
      east: evenwichtig13Hcp,
      south: [
        k(Kleur.Schoppen, Rang.Tien), k(Kleur.Schoppen, Rang.Acht), k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Harten, Rang.Boer), k(Kleur.Harten, Rang.Negen), k(Kleur.Harten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Boer), k(Kleur.Ruiten, Rang.Acht), k(Kleur.Ruiten, Rang.Vijf), k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vrouw), k(Kleur.Klaveren, Rang.Acht), k(Kleur.Klaveren, Rang.Vier),
      ],
      west: [
        k(Kleur.Schoppen, Rang.Heer), k(Kleur.Schoppen, Rang.Vrouw), k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Aas), k(Kleur.Harten, Rang.Vrouw), k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Aas), k(Kleur.Ruiten, Rang.Heer), k(Kleur.Ruiten, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Aas), k(Kleur.Klaveren, Rang.Boer), k(Kleur.Klaveren, Rang.Negen), k(Kleur.Klaveren, Rang.Vijf),
      ],
    };

    const gemaakteBiedingen: BiedCall[] = [];
    const tafel = new EngineGameTable({
      dealer: 'north',
      deal: dealOostOpent,
      systeemIdNZ: sysEwBord.systeemIdNZ,
      systeemIdOW: sysEwBord.systeemIdOW,
      spelers: {
        north: new RobotSpeler('n', 'Noord', 'north', { hand: dealOostOpent.north }),
        east: new RobotSpeler('e', 'Oost', 'east', { hand: dealOostOpent.east }),
        south: new RobotSpeler('s', 'Zuid', 'south', { hand: dealOostOpent.south }),
        west: new RobotSpeler('w', 'West', 'west', {
          kiesBod: async (_h, legale) => legale?.[0] ?? { type: BodType.Pas },
        }),
      },
      events: {
        onBodGedaan: (c) => gemaakteBiedingen.push(c),
      },
    });

    await tafel.startBiedfase();
    const oostBod = gemaakteBiedingen.find((b) => b.bieder === 'east')!;
    expect(oostBod.callType).toBe('bid');
    expect(oostBod.bod?.niveau).toBe(1);
    expect(oostBod.bod?.kleur).toBe('notrump');
    expect(oostBod.analyse?.herkomst.systeemId).toBe(eigenSysteem.id);

    // Globale spelerssystemen zijn NIET overschreven door het spelen op OW
    expect(getActiefSysteemIdNZ()).toBe(eigenSysteem.id);
    expect(getActiefSysteemIdOW()).toBe(eigenSysteem.id);
  });

  it('5. toont systeemkaarten meertalig in ClubCompetitieView voor NL, EN en FR (Grondregel B16)', () => {
    const eigenSysteem = userBiddingSystemStore.kloneBiedSysteem(
      'standaard-vijfkaart-hoog',
      'Club Profiel 2026'
    );
    setActiefSysteemIdNZ(eigenSysteem.id);
    setActiefSysteemIdOW(eigenSysteem.id);

    const rng = maakDeterministischeRng(23805);
    const state = maakNieuwClubSeizoen(
      {
        aantalLijnen: 3,
        zittingenPerRonde: 3,
        spellenPerZitting: 8,
        promotieDegradatiePlekken: 3,
      },
      rng
    );
    // Zorg dat een robotpaar in lijn C 'standaard-vijfkaart-hoog' speelt voor naamI18n-verificatie
    const aangepast = {
      ...state,
      paren: state.paren.map((p) =>
        !p.isSpeler && p.huidigeLijn === 'C' && p.paarNummerInLijn === 1
          ? { ...p, systeemId: 'standaard-vijfkaart-hoog', systeemKaart: 'NBB Standaard Hoog' }
          : p
      ),
    };
    slaClubCompetitieStateOp(aangepast);

    stelActieveTaalIn('nl');
    const htmlNl = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <ClubCompetitieView
          clubState={aangepast}
          initialBordIndex={0}
          initialDetailTab="standen"
        />
      </I18nProvider>
    );
    expect(htmlNl).toContain('Club Profiel 2026');
    expect(htmlNl).toContain('NBB Standaard Hoog');

    stelActieveTaalIn('en');
    const htmlEn = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <ClubCompetitieView
          clubState={aangepast}
          initialBordIndex={0}
          initialDetailTab="standen"
        />
      </I18nProvider>
    );
    expect(htmlEn).toContain('Club Profiel 2026');
    expect(htmlEn).toContain('NBB Standard Five-Card Majors');

    stelActieveTaalIn('fr');
    const htmlFr = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <ClubCompetitieView
          clubState={aangepast}
          initialBordIndex={0}
          initialDetailTab="standen"
        />
      </I18nProvider>
    );
    expect(htmlFr).toContain('Club Profiel 2026');
    expect(htmlFr).toContain('NBB Majeures Cinquièmes Standard');
  });
});
