import { describe, it, expect } from 'vitest';
import { bepaalBieding, bepaalBiedContext } from '../src/engine/biddingEngine';
import { BodType, Kleur as BiedKleur, type Bieding } from '../src/types/bidding';
import { kiesBiedingMetTrace } from '../src/engine/bridge/tracing';
import { parseDealFromPbn } from '../src/engine/double-dummy';
import { ALLE_BASIS_REGELS } from '../src/data/bidding';

/**
 * Sessie 314 (na alpha v0.302.0) — Biedregressie oplossen:
 * Noord verzwijgt 6-kaart ♠ en blijft hangen in 2SA i.p.v. 4♠ (Board 10)
 *
 * PBN-reproductiegeval (Board 10):
 * - Dealer: E (Oost), Vulnerable: All (Allen)
 * - Deal: "N:JT6532.A7.54.Q92 A.KQJT53.QJ73.K3 K94.94.AKT82.AJT Q87.862.96.87654"
 *   - Noord: ♠ B 10 6 5 3 2, ♥ A 7, ♦ 5 4, ♣ V 9 2 (7 HCP, 6-kaart ♠)
 *   - Oost:  ♠ A, ♥ H V B 10 5 3, ♦ V B 7 3, ♣ H 3 (17 HCP, 6-kaart ♥)
 *   - Zuid:  ♠ H 9 4, ♥ 9 4, ♦ A H 10 8 2, ♣ A B 10 (15 HCP, 5-kaart ♦, 3-kaart ♠-steun)
 *   - West:  ♠ V 8 7, ♥ 8 6 2, ♦ 9 6, ♣ 8 7 6 5 4 (2 HCP)
 */
describe('Sessie 314 — Board 10: Noord toont 6-kaart ♠ richting 4♠ i.p.v. 2SA', () => {
  const BOARD_10_DEAL =
    'N:JT6532.A7.54.Q92 A.KQJT53.QJ73.K3 K94.94.AKT82.AJT Q87.862.96.87654';

  it('1. Na 1♥ (O) – 2♦ (Z) – Pas (W) biedt Noord 2♠ (6-kaart ♠) i.p.v. 2SA, waarna Zuid verhoogt naar 4♠', () => {
    const handen = parseDealFromPbn(BOARD_10_DEAL);

    // Simuleer exact zoals de live robotPlayer (via kiesBiedingMetTrace, waarbij Bieding in biedverloop geen .analyse draagt)
    const verloopNaarNoord: Bieding[] = [
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten }, // Oost: 1♥
      { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten }, // Zuid: 2♦
      { type: BodType.Pas }, // West: Pas
    ];

    const ctxNoord = bepaalBiedContext(verloopNaarNoord, {
      kwetsbaarheid: 'All',
      speler: 'north',
    });
    const { bid: bodNoord } = kiesBiedingMetTrace(handen.north, ctxNoord, { dealer: 'east' });

    // Noord mag zijn 6-kaart ♠ NIET verzwijgen met 2SA of Pas, maar moet 2♠ bieden
    expect(bodNoord).toMatchObject({
      type: BodType.Bod,
      niveau: 2,
      kleur: BiedKleur.Schoppen,
    });
    expect(bodNoord.analyse?.herkomst?.regelId).toBe('advancer-nieuwe-kleur-2s-6kaart');

    // Na 2♠ (N) – Pas (O) verhoogt Zuid (15 HCP, 3-kaart ♠ H94) naar 4♠
    const verloopNaarZuid: Bieding[] = [
      ...verloopNaarNoord,
      bodNoord,
      { type: BodType.Pas }, // Oost: Pas
    ];
    const ctxZuid = bepaalBiedContext(verloopNaarZuid, {
      kwetsbaarheid: 'All',
      speler: 'south',
    });
    const { bod: bodZuid, analyse: analyseZuid } = bepaalBieding(handen.south, ctxZuid);

    expect(bodZuid).toMatchObject({
      type: BodType.Bod,
      niveau: 4,
      kleur: BiedKleur.Schoppen,
    });
    expect(analyseZuid.herkomst?.regelId).toBe('overcall-rebid-4s-na-advancer-2s');
  });

  it('2. Volledige veiling vanaf deler Oost bereikt 4♠ door Noord/Zuid in alle 5 biedsystemen', () => {
    const handen = parseDealFromPbn(BOARD_10_DEAL);

    const systemen = [
      'standaard-vijfkaart-hoog',
      'nbb-standaard-hoog-clubspelers',
      'vijfkaart-hoog-2over1-gf',
      'vierkaart-hoog-accol',
      'precisie-1c-sterk',
    ];

    const volgorde = ['east', 'south', 'west', 'north'] as const;

    for (const sysId of systemen) {
      const verloop: Bieding[] = [];
      let pasTeller = 0;

      for (let i = 0; i < 24; i++) {
        const speler = volgorde[i % 4];
        const ctx = bepaalBiedContext(verloop, {
          kwetsbaarheid: 'All',
          speler,
        });
        const { bid } = kiesBiedingMetTrace(handen[speler], ctx, { dealer: 'east' }, sysId);
        verloop.push(bid);

        if (bid.type === BodType.Pas) {
          pasTeller++;
          if (verloop.length >= 4 && pasTeller >= 3) break;
        } else {
          pasTeller = 0;
        }
      }

      const laatsteBod = [...verloop].reverse().find((b) => b.type === BodType.Bod);
      expect(laatsteBod).toMatchObject({
        type: BodType.Bod,
        niveau: 4,
        kleur: BiedKleur.Schoppen,
      });
    }
  });

  it('3. Referentie-veiling na informatiedoublet 1♥ (O) – X (Z) – Pas (W): Noord springt met 6-kaart ♠ naar 3♠ i.p.v. 1SA, en Zuid verhoogt naar 4♠', () => {
    const handen = parseDealFromPbn(BOARD_10_DEAL);

    const verloopNaDoublet: Bieding[] = [
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten }, // Oost: 1♥
      { type: BodType.Double }, // Zuid: X (informatiedoublet)
      { type: BodType.Pas }, // West: Pas
    ];

    const ctxNoord = bepaalBiedContext(verloopNaDoublet, {
      kwetsbaarheid: 'All',
      speler: 'north',
    });
    const { bod: bodNoord, analyse: analyseNoord } = bepaalBieding(handen.north, ctxNoord);

    // Noord (7 HCP, 6-kaart ♠ B106532) mag NIET 1SA bieden, maar springt inviterend naar 3♠
    expect(bodNoord).toMatchObject({
      type: BodType.Bod,
      niveau: 3,
      kleur: BiedKleur.Schoppen,
    });
    expect(analyseNoord.herkomst?.regelId).toBe('info-double-antwoord-sprong-3s-6kaart');

    // Na 3♠ (N) – Pas (O) verhoogt Zuid (15 HCP, 3-kaart ♠ H94) naar 4♠
    const verloopNaarZuid: Bieding[] = [
      ...verloopNaDoublet,
      bodNoord,
      { type: BodType.Pas }, // Oost: Pas
    ];
    const ctxZuid = bepaalBiedContext(verloopNaarZuid, {
      kwetsbaarheid: 'All',
      speler: 'south',
    });
    const { bod: bodZuid, analyse: analyseZuid } = bepaalBieding(handen.south, ctxZuid);

    expect(bodZuid).toMatchObject({
      type: BodType.Bod,
      niveau: 4,
      kleur: BiedKleur.Schoppen,
    });
    expect(analyseZuid.herkomst?.regelId).toBe('info-double-opener-4s-na-3s');
  });

  it('4. Guardrail forcing-vangnet: een 2♦-volgbod van partner na vijandelijke 1♥-opening triggert GEEN vals forcing-vangnet-sa (2SA) bij een zwakke hand zonder fit', () => {
    // Noord met 7 HCP, 4-3-2-4 zonder ♦-fit en zonder 6-kaart ♠ mag na 1♥ (O) - 2♦ (Z) - Pas (W) NIET in forcing-vangnet-sa (2SA) belanden
    const dealZonderZeskaart =
      'N:JT65.A72.54.Q932 A.KQJT53.QJ73.K4 K9432.94.AKT82.A Q87.86.96.JT8765';
    const handen = parseDealFromPbn(dealZonderZeskaart);

    const verloopNaarNoord: Bieding[] = [
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
      { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten },
      { type: BodType.Pas },
    ];
    const ctxNoord = bepaalBiedContext(verloopNaarNoord, {
      kwetsbaarheid: 'All',
      speler: 'north',
    });
    const { bid: bodNoord } = kiesBiedingMetTrace(handen.north, ctxNoord, { dealer: 'east' });

    expect(bodNoord.type).toBe(BodType.Pas);
    expect(bodNoord.analyse?.herkomst?.regelId).not.toBe('forcing-vangnet-sa');
  });

  it('5. B16: Alle nieuwe biedregels voor Sessie 314 zijn volledig drietalig (NL/EN/FR)', () => {
    const verplichteIds = [
      'advancer-nieuwe-kleur-2s-6kaart',
      'advancer-nieuwe-kleur-2h-6kaart',
      'overcall-rebid-4s-na-advancer-2s',
      'overcall-rebid-3s-na-advancer-2s',
      'info-double-antwoord-sprong-3s-6kaart',
      'info-double-opener-4s-na-3s',
    ];

    for (const id of verplichteIds) {
      const regel = ALLE_BASIS_REGELS.find((r) => r.id === id);
      expect(regel, `Regel ${id} moet bestaan in ALLE_BASIS_REGELS`).toBeDefined();
      if (!regel) continue;
      expect(typeof regel.naam).toBe('object');
      expect(typeof regel.beschrijving).toBe('object');
      if (typeof regel.naam === 'object') {
        expect(regel.naam.nl.length).toBeGreaterThan(3);
        expect(regel.naam.en?.length ?? 0).toBeGreaterThan(3);
        expect(regel.naam.fr?.length ?? 0).toBeGreaterThan(3);
      }
      if (typeof regel.beschrijving === 'object') {
        expect(regel.beschrijving.nl.length).toBeGreaterThan(5);
        expect(regel.beschrijving.en?.length ?? 0).toBeGreaterThan(5);
        expect(regel.beschrijving.fr?.length ?? 0).toBeGreaterThan(5);
      }
    }
  });
});
