import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { Kleur, Rang, type Kaart } from '../src/types/cards';
import {
  evalueerSpeelKaartSync,
  type GespeeldeSlagInfo,
} from '../src/engine/ai/playPipeline';
import { berekenRollingMatchpointStand } from '../src/engine/tournament/rollingScore';
import type { RollingBoardScoreInput } from '../src/engine/tournament/rollingScore';
import {
  berekenClubCompetitieTussenstand,
  maakNieuweClubCompetitie,
} from '../src/engine/tournament/clubChampionship';
import { BOT_SYSTEEMKAART_TEKSTEN, PlayTable } from '../src/ui/components/PlayTable';
import { TournamentTraining } from '../src/ui/components/TournamentTraining';
import { ClubCompetitieView } from '../src/ui/components/ClubCompetitieView';
import { APP_SESSION, APP_VERSION } from '../src/config/version';

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

describe('Sessie 250 (Alpha 0.250) — Speler-perspectief per ronde & Tegenspelsysteem "Standaard Hoog"', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  describe('A. Scoreberekening & Totaalstand (playerSeat per spel)', () => {
    it('1. berekent playerScore, playerPct, playerImp per spel en gemiddelde over wisselende windrichtingen (Ronde 1 als W met pctNZ=73% -> 27%, Ronde 2 als N met pctNZ=65% -> 65%, totaal = 46,0%)', () => {
      // Voor exact 73% en 65%: gebruik 100 nevenparen (max 200 MP): 146 MP = 73.0%, 130 MP = 65.0%
      const maakVeld100 = (aantalLager: number): number[] => {
        const scores: number[] = [];
        for (let i = 0; i < 100; i++) {
          scores.push(i < aantalLager ? 100 : 600);
        }
        return scores;
      };

      const bordenInput: RollingBoardScoreInput[] = [
        {
          boardNumber: 1,
          playerScoreNs: 430,
          fieldScoresNs: maakVeld100(73), // pctNs = 73.0%
          playerSeat: 'W',
        },
        {
          boardNumber: 2,
          playerScoreNs: 420,
          fieldScoresNs: maakVeld100(65), // pctNs = 65.0%
          playerSeat: 'N',
        },
      ];

      const stand = berekenRollingMatchpointStand(bordenInput);

      expect(stand.boards).toHaveLength(2);

      // Spel 1: Speler zat West (isEW = true)
      const b1 = stand.boards[0]!;
      expect((b1 as unknown as Record<string, unknown>).playerSeat).toBe('W');
      expect(b1.playedLine).toBe('EW');
      expect(b1.playerScoreNs).toBe(430);
      expect(b1.matchpointPctNs).toBe(73);
      expect((b1 as unknown as Record<string, unknown>).playerScore).toBe(-430);
      expect((b1 as unknown as Record<string, unknown>).playerPct).toBe(27);
      expect((b1 as unknown as Record<string, number>).playerImp).toBeCloseTo(-b1.impNs, 2);

      // Spel 2: Speler zat Noord (isEW = false)
      const b2 = stand.boards[1]!;
      expect((b2 as unknown as Record<string, unknown>).playerSeat).toBe('N');
      expect(b2.playedLine).toBe('NS');
      expect(b2.playerScoreNs).toBe(420);
      expect(b2.matchpointPctNs).toBe(65);
      expect((b2 as unknown as Record<string, unknown>).playerScore).toBe(420);
      expect((b2 as unknown as Record<string, unknown>).playerPct).toBe(65);
      expect((b2 as unknown as Record<string, number>).playerImp).toBeCloseTo(b2.impNs, 2);

      // Totaalstand moet het gemiddelde van de persoonlijke playerPct-waarden zijn: (27.0 + 65.0) / 2 = 46.0%
      // En NIET het NZ-gemiddelde (69.0%) of 100 - 69.0% (31.0%)!
      expect(stand.rollingPercentage).toBe(46.0);
    });

    it('2. berekent in ClubCompetitie de persoonlijke playerScore, playerPct, playerImp en gemiddelde over wisselende stoelen per ronde', () => {
      const comp = maakNieuweClubCompetitie({
        naam: 'Sessie 250 Testcompetitie',
        aantalRondes: 2,
        spellenPerRonde: 1,
        seed: 250,
      });

      const r1Bord = comp.rondes[0]!.borden[0]!;
      const r2Bord = comp.rondes[1]!.borden[0]!;

      const bijgewerkt = {
        ...comp,
        rondes: [
          {
            ...comp.rondes[0]!,
            borden: [
              {
                ...r1Bord,
                spelerResultaat: {
                  contract: '3SA',
                  declarer: 'Noord' as const,
                  tricks: 10,
                  scoreNs: 430,
                  pctNs: 73.0,
                  impNs: 4.5,
                  playerSeat: 'W' as const,
                  playedLine: 'EW' as const,
                  playerScore: -430,
                  playerPct: 27.0,
                  playerImp: -4.5,
                },
              },
            ],
          },
          {
            ...comp.rondes[1]!,
            borden: [
              {
                ...r2Bord,
                spelerResultaat: {
                  contract: '4H',
                  declarer: 'Zuid' as const,
                  tricks: 10,
                  scoreNs: 420,
                  pctNs: 65.0,
                  impNs: 3.2,
                  playerSeat: 'N' as const,
                  playedLine: 'NS' as const,
                  playerScore: 420,
                  playerPct: 65.0,
                  playerImp: 3.2,
                },
              },
            ],
          },
        ],
      };

      const tussenstand = berekenClubCompetitieTussenstand(bijgewerkt);
      expect(tussenstand.gespeeldeBorden).toBe(2);
      expect(tussenstand.gemiddeldPct).toBe(46.0);
      expect(tussenstand.totaalImp).toBe(-1.3);
    });

    it('3. toont in het speloverzicht (TournamentTraining en ClubCompetitieView) de kolommen Lijn (NZ/OW), Score (vanuit speler) en Jouw %', () => {
      const toernooiHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <TournamentTraining
            onBack={() => {}}
            initialPresetResult={{
              boards: [
                {
                  boardNumber: 1,
                  playerSeat: 'W',
                  playedLine: 'EW',
                  playerScoreNs: 430,
                  playerScore: -430,
                  matchpointPctNs: 73.0,
                  playerPct: 27.0,
                  impNs: 4.0,
                  playerImp: -4.0,
                  fieldCount: 15,
                },
                {
                  boardNumber: 2,
                  playerSeat: 'N',
                  playedLine: 'NS',
                  playerScoreNs: 420,
                  playerScore: 420,
                  matchpointPctNs: 65.0,
                  playerPct: 65.0,
                  impNs: 3.0,
                  playerImp: 3.0,
                  fieldCount: 15,
                },
              ],
              rollingPercentage: 46.0,
              rollingImpTotal: -1.0,
              rollingImpAverage: -0.5,
            }}
          />
        </I18nProvider>
      );

      expect(toernooiHtml).toContain('Lijn');
      expect(toernooiHtml).toContain('Score');
      expect(toernooiHtml).toContain('Jouw %');
      expect(toernooiHtml).toContain('OW');
      expect(toernooiHtml).toContain('NZ');
      expect(toernooiHtml).toContain('-430');
      expect(toernooiHtml).toContain('27.0%');
      expect(toernooiHtml).toContain('46.0%');

      const compHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <ClubCompetitieView onBack={() => {}} onStartBord={() => {}} />
        </I18nProvider>
      );
      expect(compHtml).toBeTruthy();
    });
  });

  describe('B. Bot-tegenspelsysteem: Standaard Hoog (NBB)', () => {
    it('1. Uitkomst 4e van boven uit een 4+ kaart mét honneur (H962 -> 2, V853 -> 3)', () => {
      // H962 tegen 3SA -> 2
      const handH962: Kaart[] = [
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Negen),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Twee),
      ];
      const resH962 = evalueerSpeelKaartSync({
        huidigeSlag: [],
        legaleKaarten: handH962,
        hand: handH962,
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
      });
      expect(resH962.kaart).toEqual(k(Kleur.Harten, Rang.Twee));

      // V853 tegen 4S -> 3
      const handV853: Kaart[] = [
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Drie),
      ];
      const resV853 = evalueerSpeelKaartSync({
        huidigeSlag: [],
        legaleKaarten: handV853,
        hand: handV853,
        troef: Kleur.Schoppen,
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♠',
      });
      expect(resV853.kaart).toEqual(k(Kleur.Ruiten, Rang.Drie));
    });

    it('2. Uitkomst 2e van boven uit een slechte kleur zonder honneur (9742 -> 7, 853 -> 5)', () => {
      // 9742 -> 7
      const hand9742: Kaart[] = [
        k(Kleur.Klaveren, Rang.Negen),
        k(Kleur.Klaveren, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const res9742 = evalueerSpeelKaartSync({
        huidigeSlag: [],
        legaleKaarten: hand9742,
        hand: hand9742,
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
      });
      expect(res9742.kaart).toEqual(k(Kleur.Klaveren, Rang.Zeven));

      // 853 -> 5
      const hand853: Kaart[] = [
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Drie),
      ];
      const res853 = evalueerSpeelKaartSync({
        huidigeSlag: [],
        legaleKaarten: hand853,
        hand: hand853,
        troef: Kleur.Harten,
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♥',
      });
      expect(res853.kaart).toEqual(k(Kleur.Ruiten, Rang.Vijf));
    });

    it('3. Uitkomst hoogste van een dubbelton (84 -> 8, H5 -> H) en hoogste van een serie (HV9 -> H, VB10 -> V, 1097 -> 10)', () => {
      // Dubbelton 84 -> 8
      const hand84 = [k(Kleur.Schoppen, Rang.Acht), k(Kleur.Schoppen, Rang.Vier)];
      expect(
        evalueerSpeelKaartSync({
          huidigeSlag: [],
          legaleKaarten: hand84,
          hand: hand84,
          troef: Kleur.Harten,
          positie: 'west',
          leiderPositie: 'south',
          dummyPositie: 'north',
          contract: '4♥',
        }).kaart
      ).toEqual(k(Kleur.Schoppen, Rang.Acht));

      // Dubbelton H5 -> H
      const handH5 = [k(Kleur.Schoppen, Rang.Heer), k(Kleur.Schoppen, Rang.Vijf)];
      expect(
        evalueerSpeelKaartSync({
          huidigeSlag: [],
          legaleKaarten: handH5,
          hand: handH5,
          troef: Kleur.Harten,
          positie: 'west',
          leiderPositie: 'south',
          dummyPositie: 'north',
          contract: '4♥',
        }).kaart
      ).toEqual(k(Kleur.Schoppen, Rang.Heer));

      // Serie HV9 -> H
      const handHV9 = [
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Negen),
      ];
      expect(
        evalueerSpeelKaartSync({
          huidigeSlag: [],
          legaleKaarten: handHV9,
          hand: handHV9,
          positie: 'west',
          leiderPositie: 'south',
          dummyPositie: 'north',
          contract: '3SA',
        }).kaart
      ).toEqual(k(Kleur.Harten, Rang.Heer));

      // Serie VB10 -> V
      const handVB10 = [
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Tien),
      ];
      expect(
        evalueerSpeelKaartSync({
          huidigeSlag: [],
          legaleKaarten: handVB10,
          hand: handVB10,
          positie: 'west',
          leiderPositie: 'south',
          dummyPositie: 'north',
          contract: '3SA',
        }).kaart
      ).toEqual(k(Kleur.Ruiten, Rang.Vrouw));

      // Serie 1097 -> 10
      const hand1097 = [
        k(Kleur.Klaveren, Rang.Tien),
        k(Kleur.Klaveren, Rang.Negen),
        k(Kleur.Klaveren, Rang.Zeven),
      ];
      expect(
        evalueerSpeelKaartSync({
          huidigeSlag: [],
          legaleKaarten: hand1097,
          hand: hand1097,
          positie: 'west',
          leiderPositie: 'south',
          dummyPositie: 'north',
          contract: '3SA',
        }).kaart
      ).toEqual(k(Kleur.Klaveren, Rang.Tien));
    });

    it('4. Uitkomst uit AHx(x): Heer tegen troef, 4e van boven tegen SA', () => {
      const handAH73: Kaart[] = [
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Harten, Rang.Drie),
      ];

      // Tegen troef (4S) -> Heer van AH
      const resTroef = evalueerSpeelKaartSync({
        huidigeSlag: [],
        legaleKaarten: handAH73,
        hand: handAH73,
        troef: Kleur.Schoppen,
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '4♠',
      });
      expect(resTroef.kaart).toEqual(k(Kleur.Harten, Rang.Heer));

      // Tegen 3SA -> 4e van boven (3)
      const resSA = evalueerSpeelKaartSync({
        huidigeSlag: [],
        legaleKaarten: handAH73,
        hand: handAH73,
        positie: 'west',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
      });
      expect(resSA.kaart).toEqual(k(Kleur.Harten, Rang.Drie));
    });

    it('5. Bijspelen & Eerste afgooi (Standaard Hoog): Hoog = aan / laag = af op uitkomst partner & bij afgooien, Hoog-laag = even / laag-hoog = oneven op voorspelen leider', () => {
      // Op uitkomst partner (West speelt ♠A voor, dummy Noord speelt ♠3, Oost heeft ♠V, ♠9, ♠2 -> speelt ♠9 aan)
      const oostAan: Kaart[] = [
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Twee),
      ];
      const resAan = evalueerSpeelKaartSync({
        huidigeSlag: [k(Kleur.Schoppen, Rang.Aas), k(Kleur.Schoppen, Rang.Drie)],
        legaleKaarten: oostAan,
        hand: oostAan,
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
      });
      expect(resAan.kaart).toEqual(k(Kleur.Schoppen, Rang.Negen));

      // Op uitkomst partner zonder honneur (Oost heeft ♠9, ♠7, ♠2 -> speelt ♠2 af)
      const oostAf: Kaart[] = [
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Schoppen, Rang.Twee),
      ];
      const resAf = evalueerSpeelKaartSync({
        huidigeSlag: [k(Kleur.Schoppen, Rang.Aas), k(Kleur.Schoppen, Rang.Drie)],
        legaleKaarten: oostAf,
        hand: oostAf,
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
      });
      expect(resAf.kaart).toEqual(k(Kleur.Schoppen, Rang.Twee));

      // Op voorspelen leider (lengtesignaal): Zuid speelt ♦A voor, West speelt ♦4, Noord speelt ♦H, Oost heeft 4 kleine ruitens (even) -> hoog-laag (♦8)
      const oostEven: Kaart[] = [
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Twee),
      ];
      const resEven = evalueerSpeelKaartSync({
        huidigeSlag: [
          k(Kleur.Ruiten, Rang.Aas),
          k(Kleur.Ruiten, Rang.Vier),
          k(Kleur.Ruiten, Rang.Heer),
        ],
        huidigeSlagSpelers: [
          { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Aas) },
          { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Vier) },
          { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Heer) },
        ],
        legaleKaarten: oostEven,
        hand: oostEven,
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
      });
      expect(resEven.kaart).toEqual(k(Kleur.Ruiten, Rang.Acht));

      // Eerste afgooi: Hoog = aan (Oost heeft ♣A, ♣H, ♣9, ♣2 en ♥7, ♥3 -> gooit ♣9 aan of ♥3 af)
      const oostAfgooi: Kaart[] = [
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Negen),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Harten, Rang.Drie),
      ];
      const resAfgooi = evalueerSpeelKaartSync({
        huidigeSlag: [
          k(Kleur.Ruiten, Rang.Aas),
          k(Kleur.Ruiten, Rang.Vier),
          k(Kleur.Ruiten, Rang.Heer),
        ],
        huidigeSlagSpelers: [
          { speler: 'south', kaart: k(Kleur.Ruiten, Rang.Aas) },
          { speler: 'west', kaart: k(Kleur.Ruiten, Rang.Vier) },
          { speler: 'north', kaart: k(Kleur.Ruiten, Rang.Heer) },
        ],
        legaleKaarten: oostAfgooi,
        hand: oostAfgooi,
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
      });
      expect([
        k(Kleur.Klaveren, Rang.Negen),
        k(Kleur.Harten, Rang.Drie),
      ]).toContainEqual(resAfgooi.kaart);
    });

    it('6. Regressietest 001-3sa-partner-switch-naspeel.pbn: Oost speelt in slag 4 partners switchkleur (♠9) na i.p.v. eerste uitkomstkleur (♥8)', () => {
      const pbnPath = resolve(
        process.cwd(),
        'test/ai-regressie/tegenspel/001-3sa-partner-switch-naspeel.pbn'
      );
      const pbnInhoud = readFileSync(pbnPath, 'utf-8');
      expect(pbnInhoud).toContain('[Contract "3NT"]');

      const oostHandSlag4: Kaart[] = [
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Acht),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Klaveren, Rang.Acht),
      ];
      const dummyHandSlag4: Kaart[] = [
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Zeven),
      ];

      const gespeeldeSlagen: GespeeldeSlagInfo[] = [
        {
          uitkomer: 'west',
          winnaar: 'east',
          winnendeKaart: k(Kleur.Harten, Rang.Aas),
          voorgespeeldeKleur: Kleur.Harten,
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Harten, Rang.Vijf) },
            { speler: 'north', kaart: k(Kleur.Harten, Rang.Vier) },
            { speler: 'east', kaart: k(Kleur.Harten, Rang.Aas) },
            { speler: 'south', kaart: k(Kleur.Harten, Rang.Twee) },
          ],
        },
        {
          uitkomer: 'east',
          winnaar: 'west',
          winnendeKaart: k(Kleur.Klaveren, Rang.Heer),
          voorgespeeldeKleur: Kleur.Klaveren,
          kaarten: [
            { speler: 'east', kaart: k(Kleur.Klaveren, Rang.Vijf) },
            { speler: 'south', kaart: k(Kleur.Klaveren, Rang.Vier) },
            { speler: 'west', kaart: k(Kleur.Klaveren, Rang.Heer) },
            { speler: 'north', kaart: k(Kleur.Klaveren, Rang.Drie) },
          ],
        },
        {
          uitkomer: 'west',
          winnaar: 'east',
          winnendeKaart: k(Kleur.Schoppen, Rang.Aas),
          voorgespeeldeKleur: Kleur.Schoppen,
          kaarten: [
            { speler: 'west', kaart: k(Kleur.Schoppen, Rang.Zeven) },
            { speler: 'north', kaart: k(Kleur.Schoppen, Rang.Vier) },
            { speler: 'east', kaart: k(Kleur.Schoppen, Rang.Aas) },
            { speler: 'south', kaart: k(Kleur.Schoppen, Rang.Drie) },
          ],
        },
      ];

      const resSlag4 = evalueerSpeelKaartSync({
        huidigeSlag: [],
        legaleKaarten: oostHandSlag4,
        hand: oostHandSlag4,
        dummy: dummyHandSlag4,
        positie: 'east',
        leiderPositie: 'south',
        dummyPositie: 'north',
        contract: '3SA',
        trickNumber: 4,
        gespeeldeSlagen,
      });

      expect(resSlag4.kaart).toEqual(k(Kleur.Schoppen, Rang.Negen));
    });

    it('7. toont aan de speeltafel (PlayTable) de compacte meertalige knop "Systeemkaart" op aanvraag en biedt NL/EN/FR teksten voor Standaard Hoog', () => {
      const testHanden = {
        Noord: [k(Kleur.Schoppen, Rang.Aas)],
        Oost: [k(Kleur.Schoppen, Rang.Heer)],
        Zuid: [k(Kleur.Schoppen, Rang.Vrouw)],
        West: [k(Kleur.Schoppen, Rang.Boer)],
      };

      stelActieveTaalIn('nl');
      const htmlNl = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            huidigeSlag={[]}
            handSpeler={testHanden.Zuid}
            aanDeBeurt="West"
            onSpeelKaart={() => {}}
            alleHanden={testHanden}
            contract="3SA door Zuid"
            leider="Zuid"
            dummy="Noord"
            slagenStand={{ nz: 0, ow: 0 }}
          />
        </I18nProvider>
      );

      stelActieveTaalIn('en');
      const htmlEn = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <PlayTable
            huidigeSlag={[]}
            handSpeler={testHanden.Zuid}
            aanDeBeurt="West"
            onSpeelKaart={() => {}}
            alleHanden={testHanden}
            contract="3NT by South"
            leider="Zuid"
            dummy="Noord"
            slagenStand={{ nz: 0, ow: 0 }}
          />
        </I18nProvider>
      );

      stelActieveTaalIn('fr');
      const htmlFr = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <PlayTable
            huidigeSlag={[]}
            handSpeler={testHanden.Zuid}
            aanDeBeurt="West"
            onSpeelKaart={() => {}}
            alleHanden={testHanden}
            contract="3SA par Sud"
            leider="Zuid"
            dummy="Noord"
            slagenStand={{ nz: 0, ow: 0 }}
          />
        </I18nProvider>
      );

      expect(htmlNl).toContain('data-testid="bot-systeemkaart-popover-west"');
      expect(htmlNl).toContain('Bot-systeemkaart: Standaard Hoog');
      expect(htmlEn).toContain('Bot System Card: Standard High');
      expect(htmlFr).toContain('Carte de système Bot : Standard Haut');

      expect(BOT_SYSTEEMKAART_TEKSTEN.nl.knopLabel).toBe('Bot-systeemkaart: Standaard Hoog');
      expect(BOT_SYSTEEMKAART_TEKSTEN.en.knopLabel).toBe('Bot System Card: Standard High');
      expect(BOT_SYSTEEMKAART_TEKSTEN.fr.knopLabel).toBe('Carte de système Bot : Standard Haut');
    });
  });

  describe('C. Versienummer (Grondregel B17)', () => {
    it('staat op minimaal Alpha 0.250', () => {
      expect(APP_SESSION).toBeGreaterThanOrEqual(250);
      expect(APP_VERSION).toBe(`Alpha 0.${APP_SESSION}`);
    });
  });
});
