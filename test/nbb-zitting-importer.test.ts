import { describe, it, expect, vi } from 'vitest';
import {
  parseCliArgs,
  valideerDatumIso,
  normaliseerLijn,
  maakStandaardOutputBestand,
  matchZittingOpDatum,
  extraheerBeschikbareLijnen,
  parseContractEnSlagen,
  parseUitkomst,
  decodeHtmlEntities,
  verrijkPbnMetFrequenties,
  maakHelpTekst,
  importeerNbbZitting,
} from '../examples/nbb-zitting-importer/nbb-zitting-importer.mjs';
import { importeerAlleVanPbn } from '../src/engine/pbn';

describe('NBB Zitting Importer CLI (examples/nbb-zitting-importer)', () => {
  describe('1. CLI-argumentparser & help', () => {
    it('parset alle ondersteunde flags inclusief = syntax', () => {
      const parsed = parseCliArgs([
        '--club',
        '22011',
        '--datum=2026-11-12',
        '--lijn',
        'b',
        '--output',
        'uit/mijn-club.pbn',
        '--eigen',
        'Smits',
        '--delay',
        '1200',
        '--zichtbaar',
      ]);

      expect(parsed.club).toBe('22011');
      expect(parsed.datum).toBe('2026-11-12');
      expect(parsed.lijn).toBe('B');
      expect(parsed.output).toBe('uit/mijn-club.pbn');
      expect(parsed.eigen).toBe('Smits');
      expect(parsed.delayMs).toBe(1200);
      expect(parsed.headless).toBe(false);
      expect(parsed.help).toBe(false);
    });

    it('herkent --help en -h en genereert Nederlandse uitleg met voorbeelden', () => {
      expect(parseCliArgs(['--help']).help).toBe(true);
      expect(parseCliArgs(['-h']).help).toBe(true);

      const help = maakHelpTekst();
      expect(help).toContain('--club');
      expect(help).toContain('--datum');
      expect(help).toContain('--lijn');
      expect(help).toContain('--output');
      expect(help).toContain('JJJJ-MM-DD');
    });

    it('gooit een duidelijke foutmelding bij ontbrekende flagwaarde of ongeldige delay', () => {
      expect(() => parseCliArgs(['--club'])).toThrow(/--club/i);
      expect(() => parseCliArgs(['--datum', '--lijn', 'A'])).toThrow(/--datum/i);
      expect(() => parseCliArgs(['--delay', '-5'])).toThrow(/delay/i);
    });
  });

  describe('2. Validatie van datum, lijn, outputpad & NBB-datumherkenning', () => {
    it('valideert datums strikt als echte JJJJ-MM-DD kalenderdatum', () => {
      expect(valideerDatumIso('2026-11-12')).toBe('2026-11-12');
      expect(() => valideerDatumIso('12-11-2026')).toThrow(/JJJJ-MM-DD/);
      expect(() => valideerDatumIso('2026-02-30')).toThrow(/ongeldige datum/i);
      expect(() => valideerDatumIso('geen-datum')).toThrow(/JJJJ-MM-DD/);
    });

    it('normaliseert lijn-aanduidingen en bouwt het standaard output-bestandsnaamformaat', () => {
      expect(normaliseerLijn('b')).toBe('B');
      expect(normaliseerLijn(' C-lijn ')).toBe('C');
      expect(normaliseerLijn('Lijn a')).toBe('A');

      expect(
        maakStandaardOutputBestand({
          clubId: '22011',
          datum: '2026-11-12',
          lijn: 'b',
        })
      ).toBe('nbb-zitting-22011-2026-11-12-lijn-B.pbn');
    });

    it('herkent zittingen op Nederlandse en ISO-datumformaten', () => {
      const zittingen = [
        { naam: 'Competitie Ronde 3 - 05-11-2026', href: 'z1' },
        { naam: 'Donderdagavond 12-11-2026 (Paren)', href: 'z2' },
        { naam: 'Clubdrive 19 november 2026', href: 'z3' },
      ];

      expect(matchZittingOpDatum(zittingen, '2026-11-12')?.href).toBe('z2');
      expect(matchZittingOpDatum(zittingen, '2026-11-19')?.href).toBe('z3');
      expect(matchZittingOpDatum(zittingen, '2026-11-26')).toBeUndefined();
    });

    it('extraheert beschikbare lijnen uit NBB-kopteksten', () => {
      const lijnen = extraheerBeschikbareLijnen([
        'Uitslag (A-lijn)',
        'Uitslag (B-lijn)',
        'Uitslag C-lijn',
      ]);
      expect(lijnen).toEqual(['A', 'B', 'C']);
    });
  });

  describe('3. NBB-parsers & PBN-verrijking compatibel met MyBridge', () => {
    it('parset contracten, slagen, uitkomsten en HTML-entities correct', () => {
      expect(parseContractEnSlagen('4H +1')).toEqual({ contract: '4H', slagen: '11' });
      expect(parseContractEnSlagen('3SA C')).toEqual({ contract: '3NT', slagen: '9' });
      expect(parseContractEnSlagen('2Sx -2')).toEqual({ contract: '2SX', slagen: '6' });
      expect(parseContractEnSlagen('Pas')).toEqual({ contract: 'Pass', slagen: '-' });

      expect(parseUitkomst('S H')).toBe('SK');
      expect(parseUitkomst('H 10')).toBe('HT');
      expect(parseUitkomst('D V')).toBe('DQ');
      expect(parseUitkomst('C B')).toBe('CJ');
      expect(decodeHtmlEntities('[Board &quot;1&quot;]')).toBe('[Board "1"]');
    });

    it('genereert een verrijkte PBN 2.1 string die direct door MyBridge te importeren is', () => {
      const basisPbn = [
        '[Event "Clubzitting"]',
        '[Board "1"]',
        '[Dealer "N"]',
        '[Vulnerable "None"]',
        '[Deal "N:AKQ2.K43.J82.T94 J95.QJ9.A74.KQ82 874.AT82.K95.A73 T63.765.QT63.J65"]',
        '',
      ].join('\n');

      const frequentiesPerSpel = new Map([
        [
          1,
          [
            {
              nzId: 'B01',
              owId: 'B02',
              contract: '1NT',
              declarer: 'N',
              slagen: '8',
              lead: 'CK',
              scoreNz: '120',
              mpNz: '10.0',
              pctNz: '75.0',
              note: 'Jansen & Smits',
              eigenRichting: 'NS' as const,
              eigenNamen: 'Jansen & Smits',
            },
            {
              nzId: 'B03',
              owId: 'B04',
              contract: '1NT',
              declarer: 'N',
              slagen: '7',
              lead: 'C2',
              scoreNz: '90',
              mpNz: '4.0',
              pctNz: '30.0',
              note: '-',
              eigenRichting: null,
              eigenNamen: null,
            },
          ],
        ],
      ]);

      const pbnTekst = verrijkPbnMetFrequenties({
        basisPbn,
        frequentiesPerSpel,
        zittingNaam: 'Donderdagavond 12-11-2026',
        lijnLabel: 'B-lijn',
        clubId: '22011',
        datum: '2026-11-12',
      });

      expect(pbnTekst).toContain('% PBN 2.1');
      expect(pbnTekst).toContain('[North "Jansen"]');
      expect(pbnTekst).toContain('[South "Smits"]');
      expect(pbnTekst).toContain('[ScoreTable "PairId_NS');
      expect(pbnTekst).toContain('B01  B02  1NT   N  8 CK');
      expect(pbnTekst).toContain('B03  B04  1NT   N  7 C2');

      const geparsteSpellen = importeerAlleVanPbn(pbnTekst);
      expect(geparsteSpellen).toHaveLength(1);
      expect(geparsteSpellen[0].board).toBe(1);
      expect(geparsteSpellen[0].scoreTable).toHaveLength(2);
      expect(geparsteSpellen[0].scoreTable?.[0].pairNs).toBe('B01');
      expect(geparsteSpellen[0].scoreTable?.[0].rawColumns?.Note).toBe('Jansen & Smits');
    });
  });

  describe('4. Universele CLI-orkestratie (mock-adapters, rate-limiting & interactieve fallback)', () => {
    function maakMockAdapter() {
      const basisPbn = [
        '[Board "1"]',
        '[Dealer "N"]',
        '[Vulnerable "None"]',
        '[Deal "N:AKQ2.K43.J82.T94 J95.QJ9.A74.KQ82 874.AT82.K95.A73 T63.765.QT63.J65"]',
      ].join('\n');

      return {
        zoekClubs: vi.fn(async (zoekterm: string) => {
          if (zoekterm.toLowerCase().includes('utrecht')) {
            return [{ id: '22011', naam: 'BC Utrecht Centrum' }];
          }
          return [];
        }),
        haalCompetitiesOp: vi.fn(async () => [
          { naam: 'Najaarscompetitie 2026', href: 'https://uitslagen.bridge.nl/r1' },
        ]),
        haalZittingenOp: vi.fn(async () => [
          { naam: 'Zitting 12-11-2026', href: 'https://uitslagen.bridge.nl/z1', datumIso: '2026-11-12' },
        ]),
        haalBeschikbareLijnenOp: vi.fn(async () => ['A', 'B']),
        haalZittingDataOp: vi.fn(async (_zittingHref: string, lijn: string) => ({
          lijnLabel: `${lijn}-lijn`,
          basisPbn,
          frequentiesPerSpel: new Map([
            [
              1,
              [
                {
                  nzId: `${lijn}01`,
                  owId: `${lijn}02`,
                  contract: '1NT',
                  declarer: 'N',
                  slagen: '7',
                  lead: 'CK',
                  scoreNz: '90',
                  mpNz: '6.0',
                  pctNz: '50.0',
                  note: '-',
                  eigenRichting: null,
                  eigenNamen: null,
                },
              ],
            ],
          ]),
        })),
      };
    }

    it('zoekt club op naam, vindt zitting op datum, voert beleefde pauzes uit en schrijft PBN weg', async () => {
      const adapter = maakMockAdapter();
      const sleeps: number[] = [];
      const geschreven: Array<{ pad: string; inhoud: string }> = [];
      const logs: string[] = [];

      const resultaat = await importeerNbbZitting(
        {
          club: 'BC Utrecht',
          datum: '2026-11-12',
          lijn: 'b',
          delayMs: 250,
        },
        {
          adapter,
          sleep: async (ms: number) => {
            sleeps.push(ms);
          },
          schrijfBestand: (pad: string, inhoud: string) => {
            geschreven.push({ pad, inhoud });
          },
          log: (msg: string) => logs.push(msg),
        }
      );

      expect(adapter.zoekClubs).toHaveBeenCalledWith('BC Utrecht');
      expect(adapter.haalZittingDataOp).toHaveBeenCalledTimes(1);
      expect(resultaat.clubId).toBe('22011');
      expect(resultaat.lijn).toBe('B');
      expect(resultaat.outputPad).toBe('nbb-zitting-22011-2026-11-12-lijn-B.pbn');
      expect(geschreven).toHaveLength(1);
      expect(geschreven[0].inhoud).toContain('[ScoreTable');
      expect(sleeps.length).toBeGreaterThanOrEqual(3);
      expect(sleeps.every((ms) => ms === 250)).toBe(true);
      expect(logs.some((l) => l.includes('22011'))).toBe(true);
    });

    it('toont beschikbare lijnen als de gevraagde lijn niet bestaat in niet-interactieve modus', async () => {
      const adapter = maakMockAdapter();

      await expect(
        importeerNbbZitting(
          {
            club: '22011',
            datum: '2026-11-12',
            lijn: 'Z',
            delayMs: 0,
            nietInteractief: true,
          },
          {
            adapter,
            sleep: async () => {},
            schrijfBestand: () => {},
            log: () => {},
          }
        )
      ).rejects.toThrow(/Beschikbare lijnen.*A, B/i);
    });

    it('toont recente zittingen in foutmelding wanneer gevraagde datum niet voorkomt', async () => {
      const adapter = maakMockAdapter();

      await expect(
        importeerNbbZitting(
          {
            club: '22011',
            datum: '2026-11-26',
            lijn: 'B',
            delayMs: 0,
            nietInteractief: true,
          },
          {
            adapter,
            sleep: async () => {},
            schrijfBestand: () => {},
            log: () => {},
          }
        )
      ).rejects.toThrow(/Recente zittingen.*Zitting 12-11-2026/i);
    });

    it('ondersteunt interactieve keuze wanneer club, datum en lijn ontbreken', async () => {
      const adapter = maakMockAdapter();
      const antwoorden = ['BC Utrecht', '1', 'A'];
      const vragen: string[] = [];
      const geschreven: Array<{ pad: string; inhoud: string }> = [];

      const resultaat = await importeerNbbZitting(
        {
          delayMs: 0,
        },
        {
          adapter,
          sleep: async () => {},
          schrijfBestand: (pad: string, inhoud: string) => {
            geschreven.push({ pad, inhoud });
          },
          log: () => {},
          vraag: async (promptTekst: string) => {
            vragen.push(promptTekst);
            return antwoorden.shift() ?? '';
          },
        }
      );

      expect(vragen).toHaveLength(3);
      expect(resultaat.lijn).toBe('A');
      expect(resultaat.outputPad).toBe('nbb-zitting-22011-2026-11-12-lijn-A.pbn');
      expect(geschreven).toHaveLength(1);
    });
  });
});
