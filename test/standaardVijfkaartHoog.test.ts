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
import type { BiedSysteem, BiedSysteemProfiel, MeertaligeBiedTekst } from '../src/engine/biddingSchema';
import { UserBiddingSystemStore } from '../src/storage/userBiddingSystemStore';
import { detecteerSysteemConflicten } from '../src/ui/components/ConventionManagerView';
import {
  VOORBEELD_BIEDSYSTEMEN,
  haalVoorbeeldBiedSysteem,
} from '../src/data/examplesRegistry';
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

describe('Opdracht 189 — JSON-Biedsysteem Standaard Hoog', () => {
  const jsonPath = path.resolve(
    process.cwd(),
    'bidding-systems/standaard-vijfkaart-hoog.json'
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
      (s) => s.id === 'standaard-vijfkaart-hoog'
    );
    if (ingebouwd) return ingebouwd;
    expect(fs.existsSync(jsonPath)).toBe(true);
    const rawJson = fs.readFileSync(jsonPath, 'utf8');
    return store.importeerSysteemUitJson(rawJson);
  }

  describe('1. Bestand, Schema-Validatie, Meertaligheid & Systeemkaart-Metadata', () => {
    it('bestaat in bidding-systems/standaard-vijfkaart-hoog.json met naam "NBB Standaard Hoog" en subtekst "Systeem met 5-kaart hoog openingen en 15-17 HCP SA" en valideert zonder schema- of conflict-fouten', () => {
      expect(fs.existsSync(jsonPath)).toBe(true);
      const rawJson = fs.readFileSync(jsonPath, 'utf8');
      const parsed = JSON.parse(rawJson) as BiedSysteem;

      expect(parsed.naam).toBe('NBB Standaard Hoog');
      expect(parsed.naamI18n?.nl).toBe('NBB Standaard Hoog');
      const nlBeschrijving =
        typeof parsed.beschrijving === 'string'
          ? parsed.beschrijving
          : parsed.beschrijving?.nl;
      expect(nlBeschrijving).toBe('Systeem met 5-kaart hoog openingen en 15-17 HCP SA');
      expect(parsed.attributie).toBeUndefined();
      expect(parsed.metadata?.attributie).toBeUndefined();

      const { samengevoegdeBasis } = voegSysteemRegelsSamen(parsed, ALLE_BASIS_REGELS);
      const directeValidatie = valideerBiedSysteemData({
        systeem: parsed,
        regels: samengevoegdeBasis,
        families: ALLE_BASIS_FAMILIES,
      });
      expect(directeValidatie.isGeldig, directeValidatie.fouten.join('; ')).toBe(true);
      expect(directeValidatie.fouten).toEqual([]);

      const profiel = store.importeerSysteemUitJson(rawJson);
      expect(profiel.naam).toBe('NBB Standaard Hoog');
      expect(detecteerSysteemConflicten(profiel)).toEqual([]);

      const { validatie, regels } = resolveBiedSysteemRegels(profiel);
      expect(validatie.isGeldig).toBe(true);
      expect(validatie.fouten).toEqual([]);
      expect(regels.length).toBeGreaterThan(45);

      const cliRes = validateAllBiddingSystems();
      expect(cliRes.isGeldig, cliRes.fouten.join('; ')).toBe(true);
      expect(cliRes.fouten).toEqual([]);
    });

    it('is een vast ingebouwd standaardsysteem in INGEBOUWDE_JSON_SYSTEMEN (op hetzelfde niveau als Acol en Biedermeijer) en NIET in VOORBEELD_BIEDSYSTEMEN', () => {
      const ingebouwd = INGEBOUWDE_JSON_SYSTEMEN.find(
        (s) => s.id === 'standaard-vijfkaart-hoog'
      );
      expect(ingebouwd).toBeDefined();
      expect(ingebouwd?.naam).toBe('NBB Standaard Hoog');
      expect(ingebouwd?.naamI18n?.nl).toBe('NBB Standaard Hoog');
      const nlBeschrijving =
        typeof ingebouwd?.beschrijving === 'string'
          ? ingebouwd.beschrijving
          : ingebouwd?.beschrijving?.nl;
      expect(nlBeschrijving).toBe('Systeem met 5-kaart hoog openingen en 15-17 HCP SA');
      expect(ingebouwd?.ingebouwd).toBe(true);
      expect(ingebouwd?.isStandaard).toBe(true);
      expect(ingebouwd?.isReadOnly).toBe(true);

      const alleSystemen = store.laadAlleBeschikbareSystemen();
      expect(alleSystemen.some((s) => s.id === 'standaard-vijfkaart-hoog' && s.naam === 'NBB Standaard Hoog')).toBe(true);
      expect(store.haalSysteemOp('standaard-vijfkaart-hoog')?.naam).toBe('NBB Standaard Hoog');

      // Niet meer in VOORBEELD_BIEDSYSTEMEN
      const voorbeeldEntry = VOORBEELD_BIEDSYSTEMEN.find(
        (v) =>
          v.id === 'standaard-vijfkaart-hoog' ||
          v.naam === 'NBB Standaard Hoog' ||
          v.naam === 'Standaard Hoog' ||
          v.naam === 'Standaard Vijfkaart Hoog'
      );
      expect(voorbeeldEntry).toBeUndefined();
      expect(haalVoorbeeldBiedSysteem('standaard-vijfkaart-hoog')).toBeUndefined();
    });

    it('bevat volledige meertalige teksten ({ nl, en, fr }) voor systeem, custom families, regels en overrides', () => {
      expect(fs.existsSync(jsonPath)).toBe(true);
      const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8')) as BiedSysteem;
      assertMeertalig(raw.naamI18n, 'systeem.naamI18n');
      assertMeertalig(
        typeof raw.beschrijving === 'object' ? raw.beschrijving : undefined,
        'systeem.beschrijving'
      );

      if (raw.customFamilies) {
        for (const fam of raw.customFamilies) {
          assertMeertalig(
            typeof fam.naam === 'object' ? fam.naam : undefined,
            `customFamilie ${fam.id}.naam`
          );
          assertMeertalig(
            typeof fam.beschrijving === 'object' ? fam.beschrijving : undefined,
            `customFamilie ${fam.id}.beschrijving`
          );
        }
      }

      if (raw.customRegels) {
        for (const r of raw.customRegels) {
          assertMeertalig(
            typeof r.naam === 'object' ? r.naam : undefined,
            `customRegel ${r.id}.naam`
          );
          assertMeertalig(
            typeof r.beschrijving === 'object' ? r.beschrijving : undefined,
            `customRegel ${r.id}.beschrijving`
          );
        }
      }

      if (raw.ruleOverrides) {
        for (const [id, ov] of Object.entries(raw.ruleOverrides)) {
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
      }
    });

    it('bevat de vereiste Uitkomen & Signaleren metadata (hoogste van een serie, kleintje belooft plaatje, 1 na hoogste / 2e van boven uit xxx/xxxx, hoog aan / laag af)', () => {
      const profiel = laadProfiel();
      const ues = bepaalStandaardUitkomenEnSignaleren(profiel);

      expect(ues).toBeDefined();
      expect(ues.aanloopStijl).toBe('hoog-aan');
      expect(ues.afwerpStijl).toBe('hoog-aan');
      expect(ues.uitkomstKleurStijl).toBe('hoogste-kleintje-plaatje');
      expect(ues.uitkomstTegenKleur.toLowerCase()).toContain('hoogste van een serie');
      expect(ues.uitkomstTegenKleur.toLowerCase()).toContain('kleintje belooft plaatje');
      expect(ues.uitkomstTegenKleur.toLowerCase()).toMatch(/1 na hoogste|2e van boven/);
      expect(ues.aanloopSignaal.toLowerCase()).toContain('hoog = aan');
      expect(ues.aanloopSignaal.toLowerCase()).toContain('laag = af');
    });
  });

  describe('2. 1-Openingen (12–19 HCP): 1♣ (2+ kaart, 4-4, 3-3, 4-4-4-1 niet in ♣), 1♦ (4+ kaart, 3-4 ♣/♦), 1♥/1♠ (5+ kaart)', () => {
    it('opent 1♣ met 4-4 in ♣/♦ (bijv. ♠H72 ♥V84 ♦AB84 ♣H932, 13 HCP)', () => {
      const profiel = laadProfiel();
      const hand = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Acht],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Drie], [Kleur.Klaveren, Rang.Twee],
      ]);
      const res = bepaalBieding(hand, basisContext([], 'north'), profiel);
      expect(res.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Klaveren,
      });
    });

    it('opent 1♣ met 3-3 in ♣/♦ (4♠-3♥-3♦-3♣, 13 HCP)', () => {
      const profiel = laadProfiel();
      const hand = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Drie],
      ]);
      const res = bepaalBieding(hand, basisContext([], 'north'), profiel);
      expect(res.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Klaveren,
      });
    });

    it('opent 1♣ met 4-4-4-1 wanneer de singleton NIET in ♣ zit (1♠-4♥-4♦-4♣, 14 HCP)', () => {
      const profiel = laadProfiel();
      const hand = maakHand([
        [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Drie],
      ]);
      const res = bepaalBieding(hand, basisContext([], 'north'), profiel);
      expect(res.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Klaveren,
      });
    });

    it('opent 1♦ met 3-kaart ♣ en 4-kaart ♦ (3♠-3♥-4♦-3♣, 13 HCP)', () => {
      const profiel = laadProfiel();
      const hand = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Drie],
      ]);
      const res = bepaalBieding(hand, basisContext([], 'north'), profiel);
      expect(res.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Ruiten,
      });
    });

    it('opent 1♦ met 4-4-4-1 wanneer de singleton WEL in ♣ zit (4♠-4♥-4♦-1♣, 14 HCP)', () => {
      const profiel = laadProfiel();
      const hand = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Twee],
      ]);
      const res = bepaalBieding(hand, basisContext([], 'north'), profiel);
      expect(res.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Ruiten,
      });
    });

    it('opent 1♥ en 1♠ met een 5-kaart hoog (12–19 HCP)', () => {
      const profiel = laadProfiel();
      const handH = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Drie],
      ]);
      const resH = bepaalBieding(handH, basisContext([], 'north'), profiel);
      expect(resH.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Harten,
      });

      const handS = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Drie],
      ]);
      const resS = bepaalBieding(handS, basisContext([], 'north'), profiel);
      expect(resS.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Schoppen,
      });
    });
  });

  describe('3. Antwoorden & Herbiedingen (Steun, Limiet-sprong 10–11 HCP, 1SA, 2SA 18–19, Vierde Kleur Forcing)', () => {
    it('biedt enkele steun 2♥ op 1♥ met 3-kaart en 6–9 HCP, en 2♣ op 1♣ met 4-kaart en 6–9 HCP', () => {
      const profiel = laadProfiel();
      const hand2H = maakHand([
        [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Drie],
      ]);
      const res2H = bepaalBieding(
        hand2H,
        basisContext(
          [
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
            { type: BodType.Pas, speler: 'east' },
          ],
          'south'
        ),
        profiel
      );
      expect(res2H.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Harten,
      });

      const hand2C = maakHand([
        [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Drie],
      ]);
      const res2C = bepaalBieding(
        hand2C,
        basisContext(
          [
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
            { type: BodType.Pas, speler: 'east' },
          ],
          'south'
        ),
        profiel
      );
      expect(res2C.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Klaveren,
      });
    });

    it('biedt limiet-sprong 3♥/3♠ met 3+ kaart en 10–11 HCP, en 3♣/3♦ met 4+ kaart en 10–11 HCP', () => {
      const profiel = laadProfiel();
      const hand3H = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Drie],
      ]);
      const res3H = bepaalBieding(
        hand3H,
        basisContext(
          [
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
            { type: BodType.Pas, speler: 'east' },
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

      const hand3C = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Drie],
      ]);
      const res3C = bepaalBieding(
        hand3C,
        basisContext(
          [
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
            { type: BodType.Pas, speler: 'east' },
          ],
          'south'
        ),
        profiel
      );
      expect(res3C.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Klaveren,
      });
    });

    it('biedt 1SA op 1♥/1♠ met 6–9 HCP zonder fit en 2SA-herbieding door openaar met 18–19 HCP balanced', () => {
      const profiel = laadProfiel();
      const hand1NT = maakHand([
        [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Drie],
      ]);
      const res1NT = bepaalBieding(
        hand1NT,
        basisContext(
          [
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
            { type: BodType.Pas, speler: 'east' },
          ],
          'south'
        ),
        profiel
      );
      expect(res1NT.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.SansAtout,
      });

      const handOpener18 = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Acht],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Vier],
      ]);
      const res2NT = bepaalBieding(
        handOpener18,
        basisContext(
          [
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
            { type: BodType.Pas, speler: 'east' },
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'south' },
            { type: BodType.Pas, speler: 'west' },
          ],
          'north'
        ),
        profiel
      );
      expect(res2NT.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
      });
    });

    it('biedt Vierde Kleur Forcing (bijv. 2♦ na 1♣ - 1♥ - 1♠ met 13 HCP)', () => {
      const profiel = laadProfiel();
      const hand4SF = maakHand([
        [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Drie],
      ]);
      const res = bepaalBieding(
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
      expect(res.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Ruiten,
      });
    });
  });

  describe('4. SA-Structuur (1SA 15–17, 2SA 20–22): Stayman, Jacoby, Zwak vervolg 2♥/2♠ en optionele Smolen', () => {
    it('ondersteunt zwak vervolg 2♥ na 1SA - 2♣ - 2♦ met 5-kaart ♥ + 4-kaart ♠ en 0–7 HCP', () => {
      const profiel = laadProfiel();
      const handZwak54 = maakHand([
        [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vier], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Drie],
      ]);
      const res = bepaalBieding(
        handZwak54,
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
      expect(res.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Harten,
      });
    });

    it('ondersteunt Smolen (3♥ = 4♥ + 5♠ GF) als optionele, inschakelbare conventiemodule', () => {
      const profiel = laadProfiel();
      const handSmolen = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Drie],
      ]);
      const ctx = basisContext(
        [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
        ],
        'south'
      );

      // Met Smolen AAN:
      const profielMetSmolen: BiedSysteemProfiel = {
        ...profiel,
        actieveFamilies: { ...profiel.actieveFamilies, 'svh-smolen': true },
      };
      const resAan = bepaalBieding(handSmolen, ctx, profielMetSmolen);
      expect(resAan.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Harten,
        alert: true,
      });

      // Met Smolen UIT:
      const profielZonderSmolen: BiedSysteemProfiel = {
        ...profiel,
        actieveFamilies: { ...profiel.actieveFamilies, 'svh-smolen': false },
      };
      const resUit = bepaalBieding(handSmolen, ctx, profielZonderSmolen);
      expect(
        resUit.bod.type === BodType.Bod &&
          resUit.bod.niveau === 3 &&
          resUit.bod.kleur === BiedKleur.Harten
      ).toBe(false);
    });
  });

  describe('5. Zwakke Twee (6–10 HCP, 6-kaart) & 2SA Feature/Singleton Vraagbod + Sterke 2♣', () => {
    it('toont na 2♠ - 2SA met maximum (8–10 HCP) zowel een Feature (A/K) als een Singleton in een zijkleur', () => {
      const profiel = laadProfiel();
      const ctx2S2NT = basisContext(
        [
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
        ],
        'north'
      );

      // Geval A: 9 HCP, 6-kaart ♠, ♥H (Feature in ♥), geen singleton -> 3♥
      const handFeatureH = maakHand([
        [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Zeven],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Vier],
      ]);
      const resFeature = bepaalBieding(handFeatureH, ctx2S2NT, profiel);
      expect(resFeature.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Harten,
      });

      // Geval B: 9 HCP, 6-kaart ♠ (♠AHB952 = 8 HCP + ♥B = 9 HCP), géén A/H erbuiten, maar singleton ♦4 -> 3♦
      const handSingletonD = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
      ]);
      const resSingleton = bepaalBieding(handSingletonD, ctx2S2NT, profiel);
      expect(resSingleton.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Ruiten,
      });

      // Geval C: 6 HCP (minimum), 6-kaart ♠ -> herhaalt 3♠
      const handMin = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vier],
      ]);
      const resMin = bepaalBieding(handMin, ctx2S2NT, profiel);
      expect(resMin.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Schoppen,
      });
    });

    it('opent Sterke 2♣ met 20+ HCP kleurhand of 23+ HCP SA-hand (en 2SA met 20–22 balanced)', () => {
      const profiel = laadProfiel();
      const hand21Unbal = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vier],
      ]);
      const res2C = bepaalBieding(hand21Unbal, basisContext([], 'north'), profiel);
      expect(res2C.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Klaveren,
      });

      const hand21Bal = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Vier],
      ]);
      const res2NT = bepaalBieding(hand21Bal, basisContext([], 'north'), profiel);
      expect(res2NT.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
      });
    });
  });

  describe('6. Competitief Bieden (Negatief Doublet t/m 2♠, Geen Truscott, System On t/m 2♣) & RKC 1430 (4SA + 5SA)', () => {
    it('speelt Negatief Doublet t/m 2♠ (wel X na 1♣ - (2♠) met 4-kaart ♥, géén negatief doublet op 3-niveau)', () => {
      const profiel = laadProfiel();
      const handNeg2S = maakHand([
        [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Drie],
      ]);
      const res2S = bepaalBieding(
        handNeg2S,
        basisContext(
          [
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
            { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'east' },
          ],
          'south'
        ),
        profiel
      );
      expect(res2S.bod.type).toBe(BodType.Double);

      // Na 1♣ - (3♦) -> GEEN negatief doublet (t/m 2♠!)
      const res3D = bepaalBieding(
        handNeg2S,
        basisContext(
          [
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
            { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Ruiten, speler: 'east' },
          ],
          'south'
        ),
        profiel
      );
      expect(res3D.bod.type).not.toBe(BodType.Double);
    });

    it('speelt géén Truscott/Jordan na informatiedoublet (1♥ - (X) - 3♥ met 10–11 HCP en 4-kaart steun)', () => {
      const profiel = laadProfiel();
      const handLimitNaX = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Drie],
      ]);
      const res = bepaalBieding(
        handLimitNaX,
        basisContext(
          [
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
            { type: BodType.Double, speler: 'east' },
          ],
          'south'
        ),
        profiel
      );
      expect(res.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Harten,
      });
    });

    it('speelt System On t/m 2♣ na tussenbod op 1SA (bijv. 1SA - (2♣) - X = Stayman en 2♦ = Jacoby transfer naar ♥)', () => {
      const profiel = laadProfiel();
      const handStaymanOn2C = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Drie],
      ]);
      const resStayman = bepaalBieding(
        handStaymanOn2C,
        basisContext(
          [
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
            { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'east' },
          ],
          'south'
        ),
        profiel
      );
      expect(resStayman.bod.type).toBe(BodType.Double);
      expect(resStayman.bod.alert).toBe(true);

      const handTransferOn2C = maakHand([
        [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Drie],
      ]);
      const resTransfer = bepaalBieding(
        handTransferOn2C,
        basisContext(
          [
            { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
            { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'east' },
          ],
          'south'
        ),
        profiel
      );
      expect(resTransfer.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Ruiten,
        alert: true,
      });
    });

    it('speelt RKC Blackwood 1430 op 4SA (5♣ = 1/4, 5♦ = 3/0) én 5SA koningenvraag in 1430-stijl (6♣ = 1/4, 6♦ = 3/0, 6♥ = 2)', () => {
      const profiel = laadProfiel();
      const history4NT: BiedContext['biedverloop'] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];

      // 1 keycard in ♠ (♠A, geen ♠H, geen andere Azen) + 1 heer buiten troef (♦H)
      const hand1Keycard1King = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Drie],
      ]);
      const res5C = bepaalBieding(
        hand1Keycard1King,
        basisContext(history4NT, 'south'),
        profiel
      );
      expect(res5C.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 5,
        kleur: BiedKleur.Klaveren,
      });

      // 0 keycards in ♠ (geen Azen, geen ♠H) -> 5♦ (1430: 3 of 0)
      const hand0Keycards = maakHand([
        [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Drie],
      ]);
      const res5D = bepaalBieding(
        hand0Keycards,
        basisContext(history4NT, 'south'),
        profiel
      );
      expect(res5D.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 5,
        kleur: BiedKleur.Ruiten,
      });

      // 5SA koningenvraag in 1430-stijl:
      const history5NT: BiedContext['biedverloop'] = [
        ...history4NT,
        { type: BodType.Bod, niveau: 5, kleur: BiedKleur.Klaveren, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 5, kleur: BiedKleur.SansAtout, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      // Hand met 1 heer buiten troef (♦H) -> 6♣ (1 of 4 heren)
      const res6C = bepaalBieding(
        hand1Keycard1King,
        basisContext(history5NT, 'south'),
        profiel
      );
      expect(res6C.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 6,
        kleur: BiedKleur.Klaveren,
      });

      // Hand met 0 heren buiten troef -> 6♦ (3 of 0 heren)
      const hand0Kings = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Drie],
      ]);
      const res6D = bepaalBieding(
        hand0Kings,
        basisContext(history5NT, 'south'),
        profiel
      );
      expect(res6D.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 6,
        kleur: BiedKleur.Ruiten,
      });
    });
  });
});
