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
  berekenPromotieDegradatieOverzicht,
  exporteerClubCompetitieJson,
  importeerClubCompetitieJson,
  bepaalEersteOngespeeldBordIndex,
  maakDeterministischeRng,
  type LijnLetter,
} from '../src/engine/tournament/clubChampionship';
import { TournamentView } from '../src/ui/TournamentView';
import { ClubCompetitieView } from '../src/ui/components/ClubCompetitieView';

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

describe('Sessie 216 — Clubcompetitie met 3–5 Lijnen, Promotie/Degradatie & Voortgangsopslag (NL / EN / FR)', () => {
  beforeEach(() => {
    localStorageMock.clear();
    stelActieveTaalIn('nl');
  });

  describe('1. Instelbare Competitie-parameters (3–5 lijnen, 2–6 zittingen, 4–24 spellen, 2–4 promotieplekken)', () => {
    it('ondersteunt 3, 4 en 5 lijnen waarbij de speler altijd in de onderste lijn (C, D of E) start met 12 paren per lijn', () => {
      const rng = maakDeterministischeRng(21601);

      const s3 = maakNieuwClubSeizoen(
        {
          aantalLijnen: 3,
          zittingenPerRonde: 3,
          spellenPerZitting: 8,
          promotieDegradatiePlekken: 3,
        },
        rng
      );
      expect(s3.actieveLijnen).toEqual(['A', 'B', 'C']);
      expect(s3.spelerLijn).toBe('C');
      expect(s3.paren).toHaveLength(36);
      expect(s3.paren.filter((p) => !p.isSpeler)).toHaveLength(35);
      expect(s3.paren.filter((p) => p.isSpeler)).toHaveLength(1);
      for (const lijn of ['A', 'B', 'C'] as const) {
        expect(s3.paren.filter((p) => p.huidigeLijn === lijn)).toHaveLength(12);
      }

      const s4 = maakNieuwClubSeizoen(
        {
          aantalLijnen: 4,
          zittingenPerRonde: 2,
          spellenPerZitting: 4,
          promotieDegradatiePlekken: 2,
        },
        rng
      );
      expect(s4.actieveLijnen).toEqual(['A', 'B', 'C', 'D']);
      expect(s4.spelerLijn).toBe('D');
      expect(s4.paren).toHaveLength(48);
      expect(s4.paren.filter((p) => !p.isSpeler)).toHaveLength(47);

      const s5 = maakNieuwClubSeizoen(
        {
          aantalLijnen: 5,
          zittingenPerRonde: 6,
          spellenPerZitting: 24,
          promotieDegradatiePlekken: 4,
        },
        rng
      );
      expect(s5.actieveLijnen).toEqual(['A', 'B', 'C', 'D', 'E']);
      expect(s5.spelerLijn).toBe('E');
      expect(s5.paren).toHaveLength(60);
      expect(s5.paren.filter((p) => !p.isSpeler)).toHaveLength(59);
      expect(s5.huidigeZitting.borden).toHaveLength(24);
    });

    it('accepteert alle geldige zittinglengtes (4, 8, 12, 16, 20, 24) en weigert ongeldige parameters', () => {
      const rng = maakDeterministischeRng(21602);
      for (const spellen of [4, 8, 12, 16, 20, 24] as const) {
        const state = maakNieuwClubSeizoen(
          {
            aantalLijnen: 3,
            zittingenPerRonde: 2,
            spellenPerZitting: spellen,
            promotieDegradatiePlekken: 3,
          },
          rng
        );
        expect(state.huidigeZitting.borden).toHaveLength(spellen);
      }

      expect(() =>
        maakNieuwClubSeizoen({
          aantalLijnen: 2 as 3,
          zittingenPerRonde: 3,
          spellenPerZitting: 8,
          promotieDegradatiePlekken: 3,
        })
      ).toThrow(RangeError);

      expect(() =>
        maakNieuwClubSeizoen({
          aantalLijnen: 3,
          zittingenPerRonde: 7 as 6,
          spellenPerZitting: 8,
          promotieDegradatiePlekken: 3,
        })
      ).toThrow(RangeError);

      expect(() =>
        maakNieuwClubSeizoen({
          aantalLijnen: 3,
          zittingenPerRonde: 3,
          spellenPerZitting: 10 as 8,
          promotieDegradatiePlekken: 3,
        })
      ).toThrow(RangeError);
    });
  });

  describe('2. Opslag per afzonderlijk spel in localStorage, hervatten & JSON Export/Import', () => {
    it('slaat na elk gespeeld spel direct op in localStorage en hervat op het eerstvolgende ongespeelde spel', () => {
      const rng = maakDeterministischeRng(21603);
      const initState = maakNieuwClubSeizoen(
        {
          aantalLijnen: 3,
          zittingenPerRonde: 3,
          spellenPerZitting: 8,
          promotieDegradatiePlekken: 3,
        },
        rng
      );
      slaClubCompetitieStateOp(initState);

      expect(bepaalEersteOngespeeldBordIndex(initState)).toBe(0);

      // Speel Spel 1 en Spel 2
      const naSpel1 = registreerClubSpelResultaat(initState, {
        boardNumber: 1,
        contract: '3SA',
        declarer: 'S',
        openingLead: '♠4',
        tricksMade: 10,
        scoreNs: 430,
        timestamp: 1700000001000,
      });

      const uitStorage1 = laadClubCompetitieState();
      expect(uitStorage1.huidigeZitting.borden[0].spelerResultaat).not.toBeNull();
      expect(uitStorage1.huidigeZitting.borden[0].spelerResultaat?.contract).toBe('3SA');
      expect(uitStorage1.huidigeZitting.borden[0].spelerResultaat?.openingLead).toBe('♠4');
      expect(uitStorage1.huidigeZitting.borden[0].spelerResultaat?.tricksMade).toBe(10);
      expect(bepaalEersteOngespeeldBordIndex(uitStorage1)).toBe(1);

      const naSpel2 = registreerClubSpelResultaat(naSpel1, {
        boardNumber: 2,
        contract: '4♥',
        declarer: 'N',
        openingLead: '♦H',
        tricksMade: 10,
        scoreNs: 620,
        timestamp: 1700000002000,
      });

      // Herlaad uit localStorage (simuleert afsluiten en dagen later heropenen)
      const herladen = laadClubCompetitieState();
      expect(bepaalEersteOngespeeldBordIndex(herladen)).toBe(2); // Bord 3 (0-indexed = 2)
      expect(herladen.huidigeZitting.borden[1].spelerResultaat?.scoreNs).toBe(620);
      // Deterministische vastlegging: de 5 overige tafels op Bord 3 zijn exact gelijk gebleven
      expect(herladen.huidigeZitting.borden[2].tafelResultatenPerLijn.C).toEqual(
        naSpel2.huidigeZitting.borden[2].tafelResultatenPerLijn.C
      );

      // JSON Export en Import
      const jsonBackup = exporteerClubCompetitieJson(herladen);
      localStorageMock.clear();
      const hersteldViaJson = importeerClubCompetitieJson(jsonBackup);
      expect(bepaalEersteOngespeeldBordIndex(hersteldViaJson)).toBe(2);
      expect(hersteldViaJson.huidigeZitting.borden[0].spelerResultaat?.contract).toBe('3SA');
      expect(localStorageMock.getItem(CLUB_COMPETITIE_STORAGE_KEY)).toBeTruthy();
    });
  });

  describe('3. NBB 12-paren Multiplex-rotatie & DDS-gedreven Veldsimulatie per lijn (A t/m E)', () => {
    it('wisselt de speler per ronde van 4 spellen af tussen NZ (Zuid) en OW (West) en berekent officiële Matchpoint-%', () => {
      const rng = maakDeterministischeRng(21604);
      const state = maakNieuwClubSeizoen(
        {
          aantalLijnen: 5,
          zittingenPerRonde: 2,
          spellenPerZitting: 12,
          promotieDegradatiePlekken: 3,
        },
        rng
      );

      const borden = state.huidigeZitting.borden;
      expect(borden).toHaveLength(12);

      // Controleer dat elk blok van 4 spellen dezelfde lijn (NS of EW) heeft en dat er zowel NS als EW voorkomt
      const lijnenPerBlok = [borden[0].spelerLijn, borden[4].spelerLijn, borden[8].spelerLijn];
      expect(borden.slice(0, 4).every((b) => b.spelerLijn === lijnenPerBlok[0])).toBe(true);
      expect(borden.slice(4, 8).every((b) => b.spelerLijn === lijnenPerBlok[1])).toBe(true);
      expect(borden.slice(8, 12).every((b) => b.spelerLijn === lijnenPerBlok[2])).toBe(true);
      expect(new Set(lijnenPerBlok).size).toBe(2);

      // Controleer dat de DDS-veldsimulatie in lijn A dichter rond het DDS Par-resultaat ligt dan in lijn E
      let somAfwijkingA = 0;
      let somAfwijkingE = 0;
      let aantalTafelsA = 0;
      let aantalTafelsE = 0;

      for (const bord of borden) {
        const parNs = bord.ddsParScoreNs;
        for (const tA of bord.tafelResultatenPerLijn.A) {
          if (tA.scoreNs !== null) {
            somAfwijkingA += Math.abs(tA.scoreNs - parNs);
            aantalTafelsA++;
          }
        }
        for (const tE of bord.tafelResultatenPerLijn.E) {
          if (tE.scoreNs !== null) {
            somAfwijkingE += Math.abs(tE.scoreNs - parNs);
            aantalTafelsE++;
          }
        }
      }

      const gemAfwijkingA = somAfwijkingA / Math.max(1, aantalTafelsA);
      const gemAfwijkingE = somAfwijkingE / Math.max(1, aantalTafelsE);
      expect(gemAfwijkingA).toBeLessThan(gemAfwijkingE);
    });
  });

  describe('4. Promotie & Degradatie na afronding van alle zittingen in een competitieronde', () => {
    it('promoveert de top-P en degradeert de onderste-P paren per lijn en verplaatst de speler naar de nieuwe lijn', () => {
      const rng = maakDeterministischeRng(21605);
      let state = maakNieuwClubSeizoen(
        {
          aantalLijnen: 3,
          zittingenPerRonde: 2,
          spellenPerZitting: 4,
          promotieDegradatiePlekken: 3,
        },
        rng
      );

      // Zitting 1: speler scoort 4 topscores zodat speler #1 staat in de C-lijn
      for (const bord of state.huidigeZitting.borden) {
        const topScoreNs = bord.spelerLijn === 'NS' ? 1440 : -1440;
        state = registreerClubSpelResultaat(state, {
          boardNumber: bord.boardNumber,
          contract: '6SA',
          declarer: bord.spelerLijn === 'NS' ? 'S' : 'W',
          openingLead: '♣2',
          tricksMade: 12,
          scoreNs: topScoreNs,
        });
      }

      state = startVolgendeClubZitting(state, rng);
      expect(state.huidigeZittingIndex).toBe(1);

      // Zitting 2: speler scoort opnieuw 4 topscores
      for (const bord of state.huidigeZitting.borden) {
        const topScoreNs = bord.spelerLijn === 'NS' ? 1440 : -1440;
        state = registreerClubSpelResultaat(state, {
          boardNumber: bord.boardNumber,
          contract: '6SA',
          declarer: bord.spelerLijn === 'NS' ? 'S' : 'W',
          openingLead: '♣2',
          tricksMade: 12,
          scoreNs: topScoreNs,
        });
      }

      expect(state.isRondeVoltooid).toBe(true);

      const standC = berekenLijnStand(state, 'C');
      const spelerRij = standC.find((r) => r.isSpeler)!;
      expect(spelerRij.rang).toBe(1);
      expect(spelerRij.zone).toBe('promotie');

      const standA = berekenLijnStand(state, 'A');
      expect(standA.filter((r) => r.zone === 'promotie')).toHaveLength(0);
      expect(standA.filter((r) => r.zone === 'degradatie')).toHaveLength(3);

      const overzicht = berekenPromotieDegradatieOverzicht(state);
      expect(overzicht.spelerMutatie).toBe('promotie');
      expect(overzicht.nieuweSpelerLijn).toBe('B');

      const volgendeRonde = promoveerEnStartVolgendeRonde(state, rng);
      expect(volgendeRonde.competitieRonde).toBe(2);
      expect(volgendeRonde.spelerLijn).toBe('B');
      expect(volgendeRonde.rondeHistorie).toHaveLength(1);
      expect(volgendeRonde.rondeHistorie[0].uitkomst).toBe('promotie');
      for (const lijn of ['A', 'B', 'C'] as LijnLetter[]) {
        expect(volgendeRonde.paren.filter((p) => p.huidigeLijn === lijn)).toHaveLength(12);
      }
    });
  });

  describe('5. UI & Volledige Meertaligheid (NL / EN / FR) conform Grondregel B16', () => {
    it('toont het tabblad Clubcompetitie / Club Championship / Championnat de Club en rendert standen en frequentiestaat in NL, EN en FR', () => {
      const rng = maakDeterministischeRng(21606);
      let state = maakNieuwClubSeizoen(
        {
          aantalLijnen: 3,
          zittingenPerRonde: 3,
          spellenPerZitting: 8,
          promotieDegradatiePlekken: 3,
        },
        rng
      );
      state = registreerClubSpelResultaat(state, {
        boardNumber: 1,
        contract: '3SA',
        declarer: 'S',
        openingLead: '♠7',
        tricksMade: 9,
        scoreNs: 400,
      });
      slaClubCompetitieStateOp(state);

      // 1. Nederlands
      stelActieveTaalIn('nl');
      const topBarNl = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <TournamentView initialSubTab="clubcompetitie" />
        </I18nProvider>
      );
      expect(topBarNl).toContain('Clubcompetitie');
      expect(topBarNl).toContain('C-lijn');
      expect(topBarNl).toContain('Zitting 1 / 3');
      expect(topBarNl).toContain('Exporteer Stand (.json)');
      expect(topBarNl).toContain('Importeer Stand');

      const bord1Nl = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <ClubCompetitieView initialBordIndex={0} />
        </I18nProvider>
      );
      expect(bord1Nl).toContain('Naspelen in Analysetafel');
      expect(bord1Nl).toContain('3SA');

      // 2. Engels
      stelActieveTaalIn('en');
      const viewEn = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <ClubCompetitieView initialBordIndex={0} />
        </I18nProvider>
      );
      expect(viewEn).toContain('Club Championship');
      expect(viewEn).toContain('Division C');
      expect(viewEn).toContain('Session 1 / 3');
      expect(viewEn).toContain('Export Standings (.json)');
      expect(viewEn).toContain('Import Standings');
      expect(viewEn).toContain('Replay at Analysis Table');
      expect(viewEn).toContain('3NT');
      expect(viewEn).not.toContain('Exporteer Stand');
      expect(viewEn).not.toContain('Naspelen in Analysetafel');

      // 3. Frans
      stelActieveTaalIn('fr');
      const viewFr = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <ClubCompetitieView initialBordIndex={0} />
        </I18nProvider>
      );
      expect(viewFr).toContain('Championnat de Club');
      expect(viewFr).toContain('Division C');
      expect(viewFr).toContain('Séance 1 / 3');
      expect(viewFr).toContain('Exporter le classement (.json)');
      expect(viewFr).toContain('Importer le classement');
      expect(viewFr).toContain('Rejouer sur la table d’analyse');
      expect(viewFr).toContain('3SA');
      expect(viewFr).not.toContain('Exporteer Stand');
      expect(viewFr).not.toContain('Naspelen in Analysetafel');
    });
  });
});
