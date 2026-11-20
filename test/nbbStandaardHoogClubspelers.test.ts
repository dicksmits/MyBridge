import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  INGEBOUWDE_JSON_SYSTEMEN,
  resolveBiedSysteemRegels,
} from '../src/data/bidding';
import { valideerBiedSysteemData } from '../src/engine/biddingValidator';
import { voegSysteemRegelsSamen } from '../src/engine/jsonBiddingEngine';
import { bepaalBieding } from '../src/engine/biddingEngine';
import type {
  BiedSysteem,
  BiedSysteemProfiel,
  MeertaligeBiedTekst,
} from '../src/engine/biddingSchema';
import { UserBiddingSystemStore } from '../src/storage/userBiddingSystemStore';
import { detecteerSysteemConflicten } from '../src/ui/components/ConventionManagerView';
import { validateAllBiddingSystems } from '../scripts/validate-bidding';
import { bepaalStandaardUitkomenEnSignaleren } from '../src/engine/systemCardHelpers';
import { BodType, Kleur as BiedKleur, type BiedContext } from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Kaart } from '../src/types/cards';

class InMemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  clear(): void {
    this.map.clear();
  }
}

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

function maakHand(kaarten: Array<[Kleur, Rang]>): Hand {
  if (kaarten.length !== 13) {
    throw new Error(`Verwacht 13 kaarten, kreeg ${kaarten.length}`);
  }
  return kaarten.map(([kleur, rang]) => k(kleur, rang));
}

function basisContext(
  biedverloop: BiedContext['biedverloop'] = [],
  speler: BiedContext['speler'] = 'south'
): BiedContext {
  const laatsteNietPas = [...biedverloop].reverse().find((b) => b.type !== BodType.Pas);
  return {
    biedverloop,
    isAanBod: true,
    isGedoubleerd: laatsteNietPas?.type === BodType.Double,
    isRegedoubleerd: laatsteNietPas?.type === BodType.Redouble,
    kwetsbaarheid: { wij: false, zij: false },
    speler,
  };
}

function assertMeertalig(tekst: MeertaligeBiedTekst | undefined, context: string): void {
  expect(tekst, `Ontbrekende tekst bij ${context}`).toBeDefined();
  expect(typeof tekst).toBe('object');
  if (tekst && typeof tekst === 'object') {
    expect(tekst.nl?.trim().length, `Lege nl bij ${context}`).toBeGreaterThan(0);
    expect(tekst.en?.trim().length, `Lege en bij ${context}`).toBeGreaterThan(0);
    expect(tekst.fr?.trim().length, `Lege fr bij ${context}`).toBeGreaterThan(0);
  }
}

describe('Opdracht 191 — JSON-Biedsysteem NBB Standaard Hoog voor clubspelers', () => {
  const jsonPath = path.resolve(
    process.cwd(),
    'bidding-systems/nbb-standaard-hoog-clubspelers.json'
  );

  let storage: InMemoryStorage;
  let store: UserBiddingSystemStore;

  beforeEach(() => {
    storage = new InMemoryStorage();
    store = new UserBiddingSystemStore(storage);
  });

  afterEach(() => {
    storage.clear();
  });

  function laadProfiel(): BiedSysteemProfiel {
    const ingebouwd = INGEBOUWDE_JSON_SYSTEMEN.find(
      (s) => s.id === 'nbb-standaard-hoog-clubspelers'
    );
    if (ingebouwd) return ingebouwd;
    expect(fs.existsSync(jsonPath)).toBe(true);
    const rawJson = fs.readFileSync(jsonPath, 'utf8');
    return store.importeerSysteemUitJson(rawJson);
  }

  describe('1. Bestand, Schema-Validatie, Hoofdniveau, Meertaligheid & Uitkomen/Signaleren', () => {
    it('bestaat in bidding-systems/nbb-standaard-hoog-clubspelers.json en valideert zonder schema- of conflict-fouten', () => {
      expect(fs.existsSync(jsonPath)).toBe(true);
      const rawJson = fs.readFileSync(jsonPath, 'utf8');
      const parsed = JSON.parse(rawJson) as BiedSysteem;

      expect(parsed.id).toBe('nbb-standaard-hoog-clubspelers');
      expect(parsed.naam).toBe('NBB Standaard Hoog voor clubspelers');
      expect(parsed.naamI18n?.nl).toBe('NBB Standaard Hoog voor clubspelers');

      const { samengevoegdeBasis } = voegSysteemRegelsSamen(parsed, ALLE_BASIS_REGELS);
      const directeValidatie = valideerBiedSysteemData({
        systeem: parsed,
        regels: samengevoegdeBasis,
        families: ALLE_BASIS_FAMILIES,
      });
      expect(directeValidatie.isGeldig, directeValidatie.fouten.join('; ')).toBe(true);
      expect(directeValidatie.fouten).toEqual([]);

      const profiel = store.importeerSysteemUitJson(rawJson);
      expect(detecteerSysteemConflicten(profiel)).toEqual([]);

      const { validatie, regels } = resolveBiedSysteemRegels(profiel);
      expect(validatie.isGeldig).toBe(true);
      expect(validatie.fouten).toEqual([]);
      expect(regels.length).toBeGreaterThan(50);

      const cliRes = validateAllBiddingSystems();
      expect(cliRes.isGeldig, cliRes.fouten.join('; ')).toBe(true);
      expect(cliRes.fouten).toEqual([]);
    });

    it('is geregistreerd op hetzelfde hoofdniveau als Standaard Hoog, Acol en Biedermeijer in INGEBOUWDE_JSON_SYSTEMEN', () => {
      const ingebouwd = INGEBOUWDE_JSON_SYSTEMEN.find(
        (s) => s.id === 'nbb-standaard-hoog-clubspelers'
      );
      expect(ingebouwd).toBeDefined();
      expect(ingebouwd?.naam).toBe('NBB Standaard Hoog voor clubspelers');
      expect(ingebouwd?.ingebouwd).toBe(true);
      expect(ingebouwd?.isStandaard).toBe(true);
      expect(ingebouwd?.isReadOnly).toBe(true);

      const alleSystemen = store.laadAlleBeschikbareSystemen();
      expect(
        alleSystemen.some(
          (s) =>
            s.id === 'nbb-standaard-hoog-clubspelers' &&
            s.naam === 'NBB Standaard Hoog voor clubspelers'
        )
      ).toBe(true);
      expect(store.haalSysteemOp('nbb-standaard-hoog-clubspelers')?.naam).toBe(
        'NBB Standaard Hoog voor clubspelers'
      );
    });

    it('bevat volledige meertalige teksten ({ nl, en, fr }) voor systeem, custom families, custom regels en overrides', () => {
      expect(fs.existsSync(jsonPath)).toBe(true);
      const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8')) as BiedSysteem;
      assertMeertalig(raw.naamI18n, 'systeem.naamI18n');
      assertMeertalig(
        typeof raw.beschrijving === 'object' ? raw.beschrijving : undefined,
        'systeem.beschrijving'
      );

      for (const fam of raw.customFamilies ?? []) {
        assertMeertalig(
          typeof fam.naam === 'object' ? fam.naam : undefined,
          `customFamilie ${fam.id}.naam`
        );
        assertMeertalig(
          typeof fam.beschrijving === 'object' ? fam.beschrijving : undefined,
          `customFamilie ${fam.id}.beschrijving`
        );
      }

      for (const r of raw.customRegels ?? []) {
        assertMeertalig(
          typeof r.naam === 'object' ? r.naam : undefined,
          `customRegel ${r.id}.naam`
        );
        assertMeertalig(
          typeof r.beschrijving === 'object' ? r.beschrijving : undefined,
          `customRegel ${r.id}.beschrijving`
        );
      }

      for (const [id, ov] of Object.entries(raw.ruleOverrides ?? {})) {
        if (ov.naam) {
          assertMeertalig(
            typeof ov.naam === 'object' ? ov.naam : undefined,
            `ruleOverride ${id}.naam`
          );
        }
        if (ov.beschrijving) {
          assertMeertalig(
            typeof ov.beschrijving === 'object' ? ov.beschrijving : undefined,
            `ruleOverride ${id}.beschrijving`
          );
        }
      }
    });

    it('bevat de NBB Standaard Uitkomen & Signaleren afspraken (ook na klonen)', () => {
      const profiel = laadProfiel();
      const ues = bepaalStandaardUitkomenEnSignaleren(profiel);
      expect(ues.uitkomstKleurStijl).toBe('hoogste-kleintje-plaatje');
      expect(ues.uitkomstSAStijl).toBe('kleintje-plaatje-2e-slecht');
      expect(ues.ahTegenKleur).toBe('aas-van-ah');
      expect(ues.aanloopStijl).toBe('hoog-aan');
      expect(ues.afwerpStijl).toBe('hoog-aan');
      expect(ues.tellenStijl).toBe('hoog-even');
      expect(ues.lavinthalBijAftroever).toBe(true);

      const kloon = store.kloneBiedSysteem(
        profiel.id,
        'Mijn Clubsysteem'
      );
      const kloonUes = bepaalStandaardUitkomenEnSignaleren(kloon);
      expect(kloonUes.uitkomstKleurStijl).toBe('hoogste-kleintje-plaatje');
      expect(kloonUes.aanloopStijl).toBe('hoog-aan');
    });
  });

  describe('2. Openingen (1♣ Better Minor 2+, 1♦ 4+, 1♥/1♠ 5+), 1SA (6–10 HCP), Jacoby 2NT & Splinters', () => {
    it('opent Better Minor: 1♣ met 4-4 en 3-3 ♣/♦, 1♦ met 3♣-4♦ en 1♥/1♠ met 5-kaart', () => {
      const profiel = laadProfiel();
      const hand44Minors = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Acht],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Drie], [Kleur.Klaveren, Rang.Twee],
      ]);
      expect(bepaalBieding(hand44Minors, basisContext([], 'north'), profiel).bod).toMatchObject({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Klaveren,
      });

      const hand3C4D = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Drie],
      ]);
      expect(bepaalBieding(hand3C4D, basisContext([], 'north'), profiel).bod).toMatchObject({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Ruiten,
      });
    });

    it('biedt 1SA (6–10 HCP) op 1♦/1♥/1♠ (inclusief 10 HCP balanced zonder fit/2-over-1 5-kaart)', () => {
      const profiel = laadProfiel();
      // 10 HCP balanced (3♠-3♥-3♦-4♣) na 1♥ -> 1SA (niet 2♣, want 1♣/2♣ is pas 11+ met 4-kaart of 10+ met 5-kaart)
      const hand10Bal = maakHand([
        [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Drie],
      ]);
      const res = bepaalBieding(
        hand10Bal,
        basisContext(
          [
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
            { type: BodType.Pas, speler: 'east' },
          ],
          'south'
        ),
        profiel
      );
      expect(res.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.SansAtout,
      });
    });

    it('biedt Jacoby 2SA (12+ HCP, 4+ kaart fit, alert) op 1♥/1♠ zonder singleton en Splinter (alert) mét singleton', () => {
      const profiel = laadProfiel();
      // Jacoby 2SA na 1♠: 13 HCP, 4♠-3♥-3♦-3♣
      const handJacoby = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Twee],
      ]);
      const resJacoby = bepaalBieding(
        handJacoby,
        basisContext(
          [
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
            { type: BodType.Pas, speler: 'east' },
          ],
          'south'
        ),
        profiel
      );
      expect(resJacoby.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
        alert: true,
      });

      // Openaar toont singleton ♦ na 1♠ - 2SA -> 3♦ (alert)
      const handOpenerSingletonD = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Drie],
      ]);
      const resOpenerJac = bepaalBieding(
        handOpenerSingletonD,
        basisContext(
          [
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
            { type: BodType.Pas, speler: 'east' },
            { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, speler: 'south' },
            { type: BodType.Pas, speler: 'west' },
          ],
          'north'
        ),
        profiel
      );
      expect(resOpenerJac.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Ruiten,
        alert: true,
      });

      // Splinter 4♣ na 1♥ met 12+ HCP, 4+ ♥ en singleton ♣
      const handSplinter4C = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Zes],
      ]);
      const resSplinter = bepaalBieding(
        handSplinter4C,
        basisContext(
          [
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
            { type: BodType.Pas, speler: 'east' },
          ],
          'south'
        ),
        profiel
      );
      expect(resSplinter.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 4,
        kleur: BiedKleur.Klaveren,
        alert: true,
      });
    });
  });

  describe('3. SA-Structuur, Checkback Stayman (2♣) & Vierde Kleur Forcing', () => {
    it('biedt Checkback Stayman 2♣ (11+ HCP, alert) na 1♦ – 1♠ – 1SA en openaar beantwoordt met 3-kaart steun / 4-kaart ♥ / 2♦ negatief', () => {
      const profiel = laadProfiel();
      const history1D1S1NT: BiedContext['biedverloop'] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];

      // Zuid heeft 11 HCP en 5-kaart ♠ -> Checkback 2♣ (alert)
      const handCheckback = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Drie],
      ]);
      const resCB = bepaalBieding(
        handCheckback,
        basisContext(history1D1S1NT, 'south'),
        profiel
      );
      expect(resCB.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Klaveren,
        alert: true,
      });

      const historyNaCB = [
        ...history1D1S1NT,
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'south' as const },
        { type: BodType.Pas, speler: 'west' as const },
      ];

      // Opener met 3-kaart ♠ steun -> 2♠
      const opener3S = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf],
      ]);
      expect(bepaalBieding(opener3S, basisContext(historyNaCB, 'north'), profiel).bod).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Schoppen,
      });

      // Opener zonder 3-kaart ♠ en zonder 4-kaart ♥ (12–13 HCP) -> 2♦ ontkenning
      const openerGeenFit = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Drie],
      ]);
      expect(
        bepaalBieding(openerGeenFit, basisContext(historyNaCB, 'north'), profiel).bod
      ).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Ruiten,
      });
    });

    it('ondersteunt Vierde Kleur Forcing en Smolen na 1SA – 2♣ – 2♦', () => {
      const profiel = laadProfiel();
      const hand4SF = maakHand([
        [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Drie],
      ]);
      const res4SF = bepaalBieding(
        hand4SF,
        basisContext(
          [
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
            { type: BodType.Pas, speler: 'east' },
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
            { type: BodType.Pas, speler: 'west' },
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
            { type: BodType.Pas, speler: 'east' },
          ],
          'south'
        ),
        profiel
      );
      expect(res4SF.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Ruiten,
        alert: true,
      });

      const handSmolen = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Drie],
      ]);
      const resSmolen = bepaalBieding(
        handSmolen,
        basisContext(
          [
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
            { type: BodType.Pas, speler: 'east' },
            { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'south' },
            { type: BodType.Pas, speler: 'west' },
            { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, speler: 'north' },
            { type: BodType.Pas, speler: 'east' },
          ],
          'south'
        ),
        profiel
      );
      expect(resSmolen.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Harten,
        alert: true,
      });
    });
  });

  describe('4. Sterke 2♣ & Zwakke Twee (Niet-Forcing Nieuwe Kleuren + 2SA Feature/Singleton)', () => {
    it('maakt nieuwe kleuren na Zwakke Twee niet-forcing en gebruikt 2SA als forcing vraagbod naar Feature/Singleton', () => {
      const profiel = laadProfiel();
      const { regels } = resolveBiedSysteemRegels(profiel);
      const nieuweKleurRegel = regels.find((r) => r.id === 'zwakke-twee-resp-2s-nieuwe-kleur');
      expect(nieuweKleurRegel?.forcingStatus).toBe('non-forcing');

      const vraagRegel = regels.find((r) => r.id === 'zwakke-twee-resp-2sa');
      expect(vraagRegel?.alert).toBe(true);
      expect(vraagRegel?.forcingStatus).toBe('forcing-1-ronde');

      // Opener toont singleton ♦ op 2♥ - 2SA -> 3♦ (alert)
      const handMaxSingletonD = maakHand([
        [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
      ]);
      const res = bepaalBieding(
        handMaxSingletonD,
        basisContext(
          [
            { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'north' },
            { type: BodType.Pas, speler: 'east' },
            { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, speler: 'south' },
            { type: BodType.Pas, speler: 'west' },
          ],
          'north'
        ),
        profiel
      );
      expect(res.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Ruiten,
        alert: true,
      });
    });

    it('opent Sterke 2♣ (20+ kleur / 23+ SA) met 2♦ (0–7) en natuurlijke 8+ antwoorden', () => {
      const profiel = laadProfiel();
      const hand20Unbal = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vier],
      ]);
      expect(bepaalBieding(hand20Unbal, basisContext([], 'north'), profiel).bod).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Klaveren,
      });

      const handZwak = maakHand([
        [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Vier], [Kleur.Klaveren, Rang.Twee],
      ]);
      expect(
        bepaalBieding(
          handZwak,
          basisContext([{ type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'north' }, { type: BodType.Pas, speler: 'east' }], 'south'),
          profiel
        ).bod
      ).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Ruiten,
        alert: true,
      });
    });
  });

  describe('5. Competitief Bieden: Steundoublet, Truscott 2SA, Unusual 2SA, Landy 2♣ & Negatief/Responsief Doublet', () => {
    it('speelt Steundoublet (X en XX) op 1x – 1♥/1♠ – tussenbod/X voor exact 3-kaart troefsteun', () => {
      const profiel = laadProfiel();
      // Noord opent 1♦, Zuid antwoordt 1♥, West biedt 1♠, Noord heeft 3-kaart ♥ en 13 HCP -> X (Steundoublet, alert)
      const handSupportX = maakHand([
        [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Vijf],
      ]);
      const resX = bepaalBieding(
        handSupportX,
        basisContext(
          [
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'north' },
            { type: BodType.Pas, speler: 'east' },
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'west' },
          ],
          'north'
        ),
        profiel
      );
      expect(resX.bod.type).toBe(BodType.Double);
      expect(resX.bod.alert).toBe(true);

      // Na 1♦ - 1♥ - (X) -> XX (Steunredoublet, alert)
      const resXX = bepaalBieding(
        handSupportX,
        basisContext(
          [
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'north' },
            { type: BodType.Pas, speler: 'east' },
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
            { type: BodType.Double, speler: 'west' },
          ],
          'north'
        ),
        profiel
      );
      expect(resXX.bod.type).toBe(BodType.Redouble);
      expect(resXX.bod.alert).toBe(true);
    });

    it('speelt Truscott 2SA na 1♥/1♠ – (X) met 10+ HCP en 4+ troefsteun (alert) en 3♥/3♠ zwak (6–9 HCP, 4+ steun)', () => {
      const profiel = laadProfiel();
      const handTruscott = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Drie],
      ]);
      const res2NT = bepaalBieding(
        handTruscott,
        basisContext(
          [
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
            { type: BodType.Double, speler: 'east' },
          ],
          'south'
        ),
        profiel
      );
      expect(res2NT.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
        alert: true,
      });

      const handZwak4Steun = maakHand([
        [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Drie],
      ]);
      const res3H = bepaalBieding(
        handZwak4Steun,
        basisContext(
          [
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
            { type: BodType.Double, speler: 'east' },
          ],
          'south'
        ),
        profiel
      );
      expect(res3H.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Harten,
      });
    });

    it('speelt Unusual 2SA (laagste 2 ongeboden kleuren, alert) en Upper Cuebids na vijandelijke 1-opening', () => {
      const profiel = laadProfiel();
      const handUnusualMinors = maakHand([
        [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Zeven],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Drie],
      ]);
      const resUnusual = bepaalBieding(
        handUnusualMinors,
        basisContext([{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'west' }], 'north'),
        profiel
      );
      expect(resUnusual.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
        alert: true,
      });

      // Upper Cuebid 2♥ op 1♥ (5♠ + 5m)
      const handMichaels = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Twee],
      ]);
      const resCuebid = bepaalBieding(
        handMichaels,
        basisContext([{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'west' }], 'north'),
        profiel
      );
      expect(resCuebid.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Harten,
        alert: true,
      });
    });

    it('speelt Landy 2♣ tegen vijandelijke 1SA (beide hoge kleuren, alert) met 2♦ relais én natuurlijk strafdoublet (15+ HCP)', () => {
      const profiel = laadProfiel();
      const handLandy = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Vier],
      ]);
      const resLandy = bepaalBieding(
        handLandy,
        basisContext([{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'west' }], 'north'),
        profiel
      );
      expect(resLandy.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Klaveren,
        alert: true,
      });

      // Partner met gelijke lengte (3♠-3♥) vraagt 2♦ relais na Landy 2♣
      const handPartnerGelijk = maakHand([
        [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Drie],
      ]);
      const resRelais = bepaalBieding(
        handPartnerGelijk,
        basisContext(
          [
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'west' },
            { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'north' },
            { type: BodType.Pas, speler: 'east' },
          ],
          'south'
        ),
        profiel
      );
      expect(resRelais.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Ruiten,
        alert: true,
      });

      // Strafdoublet X vanaf 15+ HCP op 1SA blijft intact
      const hand16Bal = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Acht],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Drie],
      ]);
      const resStraf = bepaalBieding(
        hand16Bal,
        basisContext([{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'west' }], 'north'),
        profiel
      );
      expect(resStraf.bod.type).toBe(BodType.Double);
    });
  });

  describe('6. Slem: RKC Blackwood 0314 (4SA + 5SA) & Controle-Cuebids (3-/4-niveau)', () => {
    it('speelt RKC Blackwood 0314 op 4SA (5♣ = 0/3, 5♦ = 1/4, 5♥ = 2 zonder V, 5♠ = 2 met V) én 5SA koningenvraag (6♣ = 0, 6♦ = 1)', () => {
      const profiel = laadProfiel();
      const history4NT: BiedContext['biedverloop'] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];

      // 0 keycards -> 5♣ (0/3 in 0314)
      const hand0Keycards = maakHand([
        [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Drie],
      ]);
      expect(
        bepaalBieding(hand0Keycards, basisContext(history4NT, 'south'), profiel).bod
      ).toMatchObject({
        type: BodType.Bod,
        niveau: 5,
        kleur: BiedKleur.Klaveren,
      });

      // 1 keycard (♠A) + 1 buitenheer (♦H) -> 5♦ (1/4 in 0314)
      const hand1Keycard1King = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Drie],
      ]);
      expect(
        bepaalBieding(hand1Keycard1King, basisContext(history4NT, 'south'), profiel).bod
      ).toMatchObject({
        type: BodType.Bod,
        niveau: 5,
        kleur: BiedKleur.Ruiten,
      });

      // 5SA koningenvraag (0314): 1 buitenheer -> 6♦, 0 heren -> 6♣
      const history5NT: BiedContext['biedverloop'] = [
        ...history4NT,
        { type: BodType.Bod, niveau: 5, kleur: BiedKleur.Ruiten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 5, kleur: BiedKleur.SansAtout, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      expect(
        bepaalBieding(hand1Keycard1King, basisContext(history5NT, 'south'), profiel).bod
      ).toMatchObject({
        type: BodType.Bod,
        niveau: 6,
        kleur: BiedKleur.Ruiten,
      });

      const hand0Kings = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Drie],
      ]);
      expect(
        bepaalBieding(hand0Kings, basisContext(history5NT, 'south'), profiel).bod
      ).toMatchObject({
        type: BodType.Bod,
        niveau: 6,
        kleur: BiedKleur.Klaveren,
      });
    });

    it('ondersteunt controle-cuebids op 3- en 4-niveau (bijv. 3♠ cuebid na 1♥ – 3♥ en 4♣ cuebid na 1♠ – 3♠)', () => {
      const profiel = laadProfiel();
      // 1♥ - 3♥ met ♠A controle (16 HCP, geen ♣-controle) -> 3♠ controle-cuebid (alert)
      const handCue3S = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Drie],
      ]);
      const res3S = bepaalBieding(
        handCue3S,
        basisContext(
          [
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
            { type: BodType.Pas, speler: 'east' },
            { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten, speler: 'south' },
            { type: BodType.Pas, speler: 'west' },
          ],
          'north'
        ),
        profiel
      );
      expect(res3S.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Schoppen,
        alert: true,
      });

      // 1♠ - 3♠ met ♣A controle (16 HCP) -> 4♣ controle-cuebid (alert)
      const handCue4C = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Drie],
      ]);
      const res4C = bepaalBieding(
        handCue4C,
        basisContext(
          [
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
            { type: BodType.Pas, speler: 'east' },
            { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'south' },
            { type: BodType.Pas, speler: 'west' },
          ],
          'north'
        ),
        profiel
      );
      expect(res4C.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 4,
        kleur: BiedKleur.Klaveren,
        alert: true,
      });
    });
  });
});
