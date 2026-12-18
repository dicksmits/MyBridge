/**
 * Sessie 402 — Test-first regressietests voor de concrete bied- en spelfouten
 * uit de s1/s2/s3 s401-on benchmarkanalyse.
 */
import { describe, expect, it } from 'vitest';
import { ALLE_BASIS_REGELS, DEFAULT_BIDDING_SYSTEM_ID } from '../src/data/bidding';
import {
  draaiFullGameBenchmark,
  laadPbnBenchmarkSpellen,
} from '../src/engine/fullGameBenchmark';
import { evalueerSpeelKaartMetTrace, type SpeelContext } from '../src/engine/ai/playPipeline';
import { Kleur, Rang, type Kaart } from '../src/types/cards';

function maakEnkelSpelPbn(
  event: string,
  dealer: 'N' | 'E' | 'S' | 'W',
  vul: 'None' | 'NS' | 'EW' | 'All',
  deal: string
): string {
  return `[Event "${event}"]\n[Board "1"]\n[Dealer "${dealer}"]\n[Vulnerable "${vul}"]\n[Deal "${deal}"]\n`;
}

describe('Sessie 402 — Gerichte diagnose & conservatieve bijschaafactie (s1/s2/s3)', () => {
  it('s3#4: RKCB 4SA – 5♣ (3041) na 4♦-controlebod in ♥-fit mag nooit 7♦ bieden maar eindigt in ♥-slem', async () => {
    const pbn = maakEnkelSpelPbn(
      's3#4',
      'W',
      'All',
      'N:AQ7.AKQJT.AT62.A KT95.6.84.T76532 864.98742.KQ7.94 J32.53.J953.KQJ8'
    );
    const spellen = laadPbnBenchmarkSpellen(pbn);
    const rapport = await draaiFullGameBenchmark(spellen, {
      systeem: DEFAULT_BIDDING_SYSTEM_ID,
      aggressiveness: 'normal',
      thinking: 'standaard',
      gebruikWasmDds: false,
      rood0910Heuristieken: true,
    });
    const res = rapport.resultaten[0];
    expect(res.contractNorm).not.toBe('7D');
    expect(res.contractNorm).toBe('6H');
    expect(res.leider).toBe('north');
    expect(res.behaaldeSlagen).toBeGreaterThanOrEqual(11);
  });

  it('s2#13: na 1SA – 2♣ – 2♥ – 4SA – 5♣ (3041) mag Zuid (18 HCP, 2 keycards) niet op 5♥ stoppen maar vraagt ♥V en bereikt minstens 6♥', async () => {
    const pbn = maakEnkelSpelPbn(
      's2#13',
      'N',
      'All',
      'N:K75.KQ974.A2.AJ6 JT98.J86.J98.432 AQ3.AT32.K74.KQT 642.5.QT653.9875'
    );
    const spellen = laadPbnBenchmarkSpellen(pbn);
    const rapport = await draaiFullGameBenchmark(spellen, {
      systeem: DEFAULT_BIDDING_SYSTEM_ID,
      aggressiveness: 'normal',
      thinking: 'standaard',
      gebruikWasmDds: false,
      rood0910Heuristieken: true,
    });
    const res = rapport.resultaten[0];
    expect(res.contractNorm).not.toBe('5H');
    expect(['6H', '7H', '6NT', '7NT']).toContain(res.contractNorm);
    expect(res.behaaldeSlagen).toBeGreaterThanOrEqual(12);
  });

  it('s2#4a: na sterke 2♣ – 2♠ – 3♠ (vastgestelde ♠-fit) biedt West (5-5 met ♦A) geen 3SA maar verkent OW ♠-slem', async () => {
    const pbn = maakEnkelSpelPbn(
      's2#4a',
      'W',
      'All',
      'N:T64.QT9872.653.8 AKQ.AKJ5.Q8.AKJ9 95.64.K92.T76432 J8732.3.AJT74.Q5'
    );
    const spellen = laadPbnBenchmarkSpellen(pbn);
    const rapport = await draaiFullGameBenchmark(spellen, {
      systeem: DEFAULT_BIDDING_SYSTEM_ID,
      aggressiveness: 'normal',
      thinking: 'standaard',
      gebruikWasmDds: false,
      rood0910Heuristieken: true,
    });
    const res = rapport.resultaten[0];
    expect(res.contractNorm).not.toBe('3NT');
    expect(['6S', '7S', '6NT', '7NT']).toContain(res.contractNorm);
  });

  it('s1#10: na openaars inviterende sprongherbieding 1♣ – 1♥ – 3♣ past West met 11 HCP niet maar gaat naar manche', async () => {
    const pbn = maakEnkelSpelPbn(
      's1#10',
      'E',
      'All',
      'N:JT98.QJ97.KJT3.7 AQ.A3.94.AKJT982 K7642.T6.876.654 53.K8542.AQ52.Q3'
    );
    const spellen = laadPbnBenchmarkSpellen(pbn);
    const rapport = await draaiFullGameBenchmark(spellen, {
      systeem: DEFAULT_BIDDING_SYSTEM_ID,
      aggressiveness: 'normal',
      thinking: 'standaard',
      gebruikWasmDds: false,
      rood0910Heuristieken: true,
    });
    const res = rapport.resultaten[0];
    expect(res.contractNorm).not.toBe('3C');
    expect(['3NT', '5C', '6C', '6NT']).toContain(res.contractNorm);
  });

  it('s1#7: na zwakke 2♠ – Pas – 3♠ geeft Oost (18 HCP, singleton ♠, 4♥, 5♣) informatiedoublet en bereikt OW de ♥-manche', async () => {
    const pbn = maakEnkelSpelPbn(
      's1#7',
      'S',
      'All',
      'N:KT3.82.T9753.Q83 8.KQT4.AKJ.KJ964 AQJ765.963.842.7 942.AJ75.Q6.AT52'
    );
    const spellen = laadPbnBenchmarkSpellen(pbn);
    const rapport = await draaiFullGameBenchmark(spellen, {
      systeem: DEFAULT_BIDDING_SYSTEM_ID,
      aggressiveness: 'normal',
      thinking: 'standaard',
      gebruikWasmDds: false,
      rood0910Heuristieken: true,
    });
    const res = rapport.resultaten[0];
    expect(res.contractNorm).not.toBe('3S');
    expect(['4H', '5H', '6H', '5C', '6C']).toContain(res.contractNorm);
    expect(['east', 'west']).toContain(res.leider);
  });

  it('s1#29a (SA-afspel): leider in 3SA speelt in slag 7 niet de door tegenpartij aangevallen ♣ in (♣A nog uit) en maakt 3SA', async () => {
    const pbn = maakEnkelSpelPbn(
      's1#29a',
      'N',
      'All',
      'N:K8632.73.AT2.764 AT4.Q95.KQJ7.KQ3 95.KJT6.94.AT982 QJ7.A842.8653.J5'
    );
    const spellen = laadPbnBenchmarkSpellen(pbn);
    const rapport = await draaiFullGameBenchmark(spellen, {
      systeem: DEFAULT_BIDDING_SYSTEM_ID,
      aggressiveness: 'normal',
      thinking: 'standaard',
      gebruikWasmDds: false,
      rood0910Heuristieken: true,
    });
    const res = rapport.resultaten[0];
    expect(res.contractNorm).toBe('3NT');
    expect(res.leider).toBe('east');
    expect(res.behaaldeSlagen).toBeGreaterThanOrEqual(9);
  });

  it('s1#29b (slem-afspel slag 1): dummy met ♦A92 tegenover ♦VBT4 pakt in 6♣ direct ♦A op ♦7-start tegen introever', async () => {
    const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });
    const noordDummy: Kaart[] = [
      k(Kleur.Schoppen, Rang.Aas),
      k(Kleur.Schoppen, Rang.Vrouw),
      k(Kleur.Schoppen, Rang.Tien),
      k(Kleur.Schoppen, Rang.Negen),
      k(Kleur.Schoppen, Rang.Vijf),
      k(Kleur.Harten, Rang.Zes),
      k(Kleur.Ruiten, Rang.Aas),
      k(Kleur.Ruiten, Rang.Negen),
      k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Klaveren, Rang.Heer),
      k(Kleur.Klaveren, Rang.Tien),
      k(Kleur.Klaveren, Rang.Vier),
      k(Kleur.Klaveren, Rang.Drie),
    ];
    const zuidLeider: Kaart[] = [
      k(Kleur.Schoppen, Rang.Heer),
      k(Kleur.Schoppen, Rang.Boer),
      k(Kleur.Harten, Rang.Heer),
      k(Kleur.Harten, Rang.Negen),
      k(Kleur.Ruiten, Rang.Vrouw),
      k(Kleur.Ruiten, Rang.Boer),
      k(Kleur.Ruiten, Rang.Tien),
      k(Kleur.Ruiten, Rang.Vier),
      k(Kleur.Klaveren, Rang.Aas),
      k(Kleur.Klaveren, Rang.Negen),
      k(Kleur.Klaveren, Rang.Zes),
      k(Kleur.Klaveren, Rang.Vijf),
      k(Kleur.Klaveren, Rang.Twee),
    ];
    const ctx: SpeelContext = {
      positie: 'north',
      leiderPositie: 'south',
      dummyPositie: 'north',
      contract: '6♣',
      troef: Kleur.Klaveren,
      trickNumber: 1,
      huidigeSlag: [k(Kleur.Ruiten, Rang.Zeven)],
      gespeeldeSlagen: [],
      legaleKaarten: noordDummy.filter((c) => c.kleur === Kleur.Ruiten),
      hand: noordDummy,
      dummy: noordDummy,
      deal: {
        north: noordDummy,
        south: zuidLeider,
        east: [],
        west: [],
      },
      tactischeOpties: { rood0910Heuristieken: true },
    };
    const res = await evalueerSpeelKaartMetTrace(ctx);
    expect(res.kaart).toEqual(k(Kleur.Ruiten, Rang.Aas));
    expect(res.trace.matchedRuleId).toBe('DEC_CASH_WINNING_HONORS');
  });

  it('volledige meertaligheid (NL/EN/FR) op alle nieuwe S402-biedregels (Protocol B16)', () => {
    const s402Ids = [
      'rebid-responder-5c-na-sprong-3c',
      'rebid-responder-5d-na-sprong-3d',
      'rebid-responder-3sa-na-sprong-3m',
      'rebid-2c-pos-resp-cue-4c-na-fit-3m',
      'rebid-2c-pos-resp-cue-4d-na-fit-3m',
      'rebid-2c-pos-resp-4s-na-fit-3s',
      'rebid-2c-pos-resp-4h-na-fit-3h',
      'takeout-double-na-2s-3s',
      'takeout-double-na-2h-3h',
      'info-double-antwoord-na-2s-3s-x-4h',
      'info-double-antwoord-na-2h-3h-x-4s',
      'info-double-antwoord-na-2m-3m-x-3sa',
      'info-double-antwoord-na-2m-3m-x-4c',
      'info-double-antwoord-na-2m-3m-x-4d',
    ];
    for (const id of s402Ids) {
      const regel = ALLE_BASIS_REGELS.find((r) => r.id === id);
      expect(regel, `Regel ${id} ontbreekt`).toBeDefined();
      const naam = regel!.naam as { nl: string; en: string; fr: string };
      const beschr = regel!.beschrijving as { nl: string; en: string; fr: string };
      expect(naam.nl.trim().length).toBeGreaterThan(0);
      expect(naam.en.trim().length).toBeGreaterThan(0);
      expect(naam.fr.trim().length).toBeGreaterThan(0);
      expect(beschr.nl.trim().length).toBeGreaterThan(0);
      expect(beschr.en.trim().length).toBeGreaterThan(0);
      expect(beschr.fr.trim().length).toBeGreaterThan(0);
      expect(naam.en).not.toMatch(/\b\dSA\b/);
      expect(beschr.en).not.toMatch(/\b\dSA\b/);
    }
  });
});
