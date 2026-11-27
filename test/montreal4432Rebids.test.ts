import { describe, it, expect, beforeEach } from 'vitest';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  INGEBOUWDE_JSON_SYSTEMEN,
} from '../src/data/bidding';
import { bepaalBiedingMetJSON } from '../src/engine/jsonBiddingEngine';
import type { BiedSysteemProfiel } from '../src/engine/biddingSchema';
import { BodType, Kleur as BiedKleur, type BiedContext } from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Kaart } from '../src/types/cards';
import { UserBiddingSystemStore } from '../src/storage/userBiddingSystemStore';
import { wisselFamilieInProfiel } from '../src/ui/components/ConventionManagerView';

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

function maakHand(kaarten: Array<[Kleur, Rang]>): Hand {
  return kaarten.map(([kleur, rang]) => k(kleur, rang));
}

function basisContext(biedverloop: BiedContext['biedverloop'] = []): BiedContext {
  return {
    biedverloop,
    isAanBod: true,
    isGedoubleerd: false,
    isRegedoubleerd: false,
    kwetsbaarheid: { wij: false, zij: false },
    speler: 'north',
  };
}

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

describe('Sessie 242 — Bied-engine Fix: Montreal 4432 rebid na 1♣ - 1♦ relay (1SA i.p.v. 2♦)', () => {
  let store: UserBiddingSystemStore;
  let montrealSysteem: BiedSysteemProfiel;

  beforeEach(() => {
    store = new UserBiddingSystemStore(new InMemoryStorage());
    const eigen = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Montreal 4432');
    montrealSysteem = wisselFamilieInProfiel(eigen, 'opening-1-montreal-4432', true, store);
  });

  const veilingBoard2Na1D: BiedContext['biedverloop'] = [
    { type: BodType.Pas },
    { type: BodType.Pas },
    { type: BodType.Pas },
    { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren },
    { type: BodType.Pas },
    { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
    { type: BodType.Pas },
  ];

  it('1. Board 2: Noord (♠ V82 ♥ H32 ♦ AB98 ♣ A102, 13 HCP 4-3-3-3 met 4♦) kiest na Pas-Pas-Pas-1♣-Pas-1♦-Pas 1SA en NIET 2♦', () => {
    const noordBoard2 = maakHand([
      [Kleur.Schoppen, Rang.Vrouw],
      [Kleur.Schoppen, Rang.Acht],
      [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Heer],
      [Kleur.Harten, Rang.Drie],
      [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Aas],
      [Kleur.Ruiten, Rang.Boer],
      [Kleur.Ruiten, Rang.Negen],
      [Kleur.Ruiten, Rang.Acht],
      [Kleur.Klaveren, Rang.Aas],
      [Kleur.Klaveren, Rang.Tien],
      [Kleur.Klaveren, Rang.Twee],
    ]);

    const resultaat = bepaalBiedingMetJSON(
      montrealSysteem,
      ALLE_BASIS_REGELS,
      ALLE_BASIS_FAMILIES,
      basisContext(veilingBoard2Na1D),
      noordBoard2
    );

    expect(resultaat.bod).toBe('1SA');
    expect(resultaat.bod).not.toBe('2D');
    expect(resultaat.gekozenRegel?.id).toBe('montreal-rebid-1sa');
  });

  it('2. Opener met 4-kaart ♥ (♠ V82 ♥ HB32 ♦ AB9 ♣ A102) kiest na 1♣ - 1♦ 1♥', () => {
    const openerMet4H = maakHand([
      [Kleur.Schoppen, Rang.Vrouw],
      [Kleur.Schoppen, Rang.Acht],
      [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Heer],
      [Kleur.Harten, Rang.Boer],
      [Kleur.Harten, Rang.Drie],
      [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Aas],
      [Kleur.Ruiten, Rang.Boer],
      [Kleur.Ruiten, Rang.Negen],
      [Kleur.Klaveren, Rang.Aas],
      [Kleur.Klaveren, Rang.Tien],
      [Kleur.Klaveren, Rang.Twee],
    ]);

    const resultaat = bepaalBiedingMetJSON(
      montrealSysteem,
      ALLE_BASIS_REGELS,
      ALLE_BASIS_FAMILIES,
      basisContext(veilingBoard2Na1D),
      openerMet4H
    );

    expect(resultaat.bod).toBe('1H');
    expect(resultaat.gekozenRegel?.id).toBe('montreal-rebid-1h');
  });

  it('3. Opener met 4-kaart ♠ zonder 4-kaart ♥ (♠ VB82 ♥ H32 ♦ AB9 ♣ A102) kiest na 1♣ - 1♦ 1♠', () => {
    const openerMet4S = maakHand([
      [Kleur.Schoppen, Rang.Vrouw],
      [Kleur.Schoppen, Rang.Boer],
      [Kleur.Schoppen, Rang.Acht],
      [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Heer],
      [Kleur.Harten, Rang.Drie],
      [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Aas],
      [Kleur.Ruiten, Rang.Boer],
      [Kleur.Ruiten, Rang.Negen],
      [Kleur.Klaveren, Rang.Aas],
      [Kleur.Klaveren, Rang.Tien],
      [Kleur.Klaveren, Rang.Twee],
    ]);

    const resultaat = bepaalBiedingMetJSON(
      montrealSysteem,
      ALLE_BASIS_REGELS,
      ALLE_BASIS_FAMILIES,
      basisContext(veilingBoard2Na1D),
      openerMet4S
    );

    expect(resultaat.bod).toBe('1S');
    expect(resultaat.gekozenRegel?.id).toBe('montreal-rebid-1s');
  });

  it('4. Algemene 1♣-opening (buiten Montreal) met gebalanceerde 4-3-3-3 hand (13 HCP) verkiest na 1♣ - 1♦ eveneens 1SA boven 2♦', () => {
    const blauwSysteem = JSON.parse(
      JSON.stringify(INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-blauw')!)
    ) as BiedSysteemProfiel;

    const noordBoard2 = maakHand([
      [Kleur.Schoppen, Rang.Vrouw],
      [Kleur.Schoppen, Rang.Acht],
      [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Heer],
      [Kleur.Harten, Rang.Drie],
      [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Aas],
      [Kleur.Ruiten, Rang.Boer],
      [Kleur.Ruiten, Rang.Negen],
      [Kleur.Ruiten, Rang.Acht],
      [Kleur.Klaveren, Rang.Aas],
      [Kleur.Klaveren, Rang.Tien],
      [Kleur.Klaveren, Rang.Twee],
    ]);

    const resultaat = bepaalBiedingMetJSON(
      blauwSysteem,
      ALLE_BASIS_REGELS,
      ALLE_BASIS_FAMILIES,
      basisContext(veilingBoard2Na1D),
      noordBoard2
    );

    expect(resultaat.bod).toBe('1SA');
    expect(resultaat.bod).not.toBe('2D');
  });
});
