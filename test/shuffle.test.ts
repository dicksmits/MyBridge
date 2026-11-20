import { describe, it, expect, vi } from 'vitest';
import {
  shuffle,
  createDealWithAudit,
  calculateFnv1aHash,
  maakStandaardDeck,
} from '../src/engine/shuffle';
import { evaluerenHand } from '../src/engine/evaluator';
import type { Kaart } from '../src/types/cards';

describe('BigDeal v2.0 Compliance & Shuffle (WBF Law 6E4)', () => {
  const deck = maakStandaardDeck();

  // Test a: Independentity: 2 deals zijn volledig onafhankelijk
  it('a) Independentity: 2 opeenvolgende deals zijn onafhankelijk en verschillend in volgorde en seed', () => {
    const deal1 = createDealWithAudit(deck);
    const deal2 = createDealWithAudit(deck);

    const deal1Ids = deal1.deal.map((k) => k.id).join(',');
    const deal2Ids = deal2.deal.map((k) => k.id).join(',');

    expect(deal1Ids).not.toBe(deal2Ids);
    expect(deal1.audit.seed).not.toBe(deal2.audit.seed);
  });

  // Test b: Unique: elke deal bevat exact 52 unieke kaarten
  it('b) Unique: elke deal bevat exact 52 unieke kaarten', () => {
    const { deal } = createDealWithAudit(deck);
    expect(deal).toHaveLength(52);
    const uniqueIds = new Set(deal.map((k) => k.id));
    expect(uniqueIds.size).toBe(52);
  });

  // Test c: Per hand: elke hand bevat exact 13 kaarten
  it('c) Per hand: elke speler (N, O, Z, W) krijgt exact 13 kaarten', () => {
    const { deal } = createDealWithAudit(deck);
    const noord = deal.slice(0, 13);
    const oost = deal.slice(13, 26);
    const zuid = deal.slice(26, 39);
    const west = deal.slice(39, 52);

    expect(noord).toHaveLength(13);
    expect(oost).toHaveLength(13);
    expect(zuid).toHaveLength(13);
    expect(west).toHaveLength(13);
  });

  // Test d: No duplicates: geen enkele kaart komt dubbel voor over 4 handen
  it('d) No duplicates: geen enkele kaart overlap tussen de 4 handen', () => {
    const { deal } = createDealWithAudit(deck);
    const noordIds = new Set(deal.slice(0, 13).map((k) => k.id));
    const oost = deal.slice(13, 26);
    const zuid = deal.slice(26, 39);
    const west = deal.slice(39, 52);

    for (const k of oost) expect(noordIds.has(k.id)).toBe(false);
    for (const k of zuid) expect(noordIds.has(k.id)).toBe(false);
    for (const k of west) expect(noordIds.has(k.id)).toBe(false);
  });

  // Test e: Immutable: origineel deck niet gemuteerd na shuffle
  it('e) Immutable: origineel deck blijft onaangetast na shuffle', () => {
    const origineel = maakStandaardDeck();
    const origineleKopie = [...origineel];

    shuffle(origineel);

    expect(origineel).toHaveLength(52);
    for (let i = 0; i < origineel.length; i++) {
      expect(origineel[i].id).toBe(origineleKopie[i].id);
    }
  });

  // Test f: FNV-hash: zelfde deal = zelfde hash (deterministisch)
  it('f) FNV-hash: zelfde invoer levert exact dezelfde 32-bit FNV-1a hash', () => {
    const data = new TextEncoder().encode('schoppen-A;harten-K;ruiten-Q;klaveren-J');
    const hash1 = calculateFnv1aHash(data);
    const hash2 = calculateFnv1aHash(data);

    expect(hash1).toBe(hash2);
    expect(hash1).toHaveLength(8);
  });

  // Test g: FNV-hash: ander deal = ander hash
  it('g) FNV-hash: verschillende invoer levert verschillende hashes', () => {
    const data1 = new TextEncoder().encode('deal-1-schoppen-A');
    const data2 = new TextEncoder().encode('deal-2-schoppen-K');

    const hash1 = calculateFnv1aHash(data1);
    const hash2 = calculateFnv1aHash(data2);

    expect(hash1).not.toBe(hash2);
  });

  // Test h: Distribution: 10000 deals levert ~gelijke verdeling (Chi-square test)
  it('h) Distribution: 10000 deals levert uniforme verdeling over posities conform Chi-kwadraat', () => {
    const numDeals = 10000;
    // We monitoren in welk kwadrant (speler N, O, Z, W: 0..3) de eerste kaart van het deck belandt
    const waarnemingen = [0, 0, 0, 0];
    const kaartId = deck[0].id;

    for (let i = 0; i < numDeals; i++) {
      const geschud = shuffle(deck);
      const index = geschud.findIndex((k) => k.id === kaartId);
      const speler = Math.floor(index / 13);
      waarnemingen[speler]++;
    }

    // Verwachte frequentie per speler: 10000 * (13 / 52) = 2500
    const verwacht = numDeals / 4;
    let chiKwadraat = 0;
    for (const o of waarnemingen) {
      chiKwadraat += Math.pow(o - verwacht, 2) / verwacht;
    }

    // Voor 3 vrijheidsgraden (df = 3) is de kritieke waarde bij p=0.001 gelijk aan 16.27
    // Ruime veiligheidsgrens op 20 om valse negatieven uit te sluiten
    expect(chiKwadraat).toBeLessThan(20);
  }, 15000);

  // Test i: Pure: geen zij-effecten bij shuffle
  it('i) Pure: opeenvolgende shuffles muteren interne staat of input niet', () => {
    const input: Kaart[] = [deck[0], deck[1], deck[2], deck[3]];
    const kopie = [...input];

    const out1 = shuffle(input);
    const out2 = shuffle(input);

    expect(input).toEqual(kopie);
    expect(out1).not.toBe(input);
    expect(out2).not.toBe(input);
    expect(out1).not.toBe(out2);
  });

  // Test j: CSPRNG: geen gebruik van Math.random()
  it('j) CSPRNG: gebruikt uitsluitend cryptografische entropy, nooit Math.random()', () => {
    const randomSpy = vi.spyOn(Math, 'random');
    createDealWithAudit(deck);
    expect(randomSpy).not.toHaveBeenCalled();
    randomSpy.mockRestore();
  });

  // Test k: Audit complete: seed + hash + timestamp aanwezig
  it('k) Audit complete: audit trail bevat seed (>=96 bits/12 bytes hex), hash, timestamp en referentie', () => {
    const { audit } = createDealWithAudit(deck);

    // Minimaal 12 bytes hex = 24 karakters (96 bits)
    expect(audit.seed).toMatch(/^[0-9a-f]{24,}$/);
    expect(audit.verificationHash).toMatch(/^[0-9a-f]{8}$/);
    expect(audit.algorithm).toBe('Fisher-Yates CSPRNG (BigDeal v2.0 compliant)');
    expect(Date.parse(audit.timestamp)).not.toBeNaN();
    expect(audit.legalReference).toBe('WBF Law 6E4');
  });

  // Test l: Law 6E4: geen constraints op handverdeling (geen forced balance)
  it('l) Law 6E4: er is geen bias/constraint richting evenwichtige handen (onevenwichtig komt natuurlijk voor)', () => {
    // In een echt willekeurige bridge deal is ca. 52-53% van de handen onevenwichtig
    let onevenwichtigeHanden = 0;
    const testDeals = 300;

    for (let i = 0; i < testDeals; i++) {
      const geschud = shuffle(deck);
      const noordHand = geschud.slice(0, 13);
      const beoordeling = evaluerenHand(noordHand);
      if (!beoordeling.evenwichtig) {
        onevenwichtigeHanden++;
      }
    }

    // Zonder forced balance moeten er ruim onevenwichtige handen optreden (normaal ~150 uit 300)
    expect(onevenwichtigeHanden).toBeGreaterThan(80);
    expect(onevenwichtigeHanden).toBeLessThan(230);
  });
});
