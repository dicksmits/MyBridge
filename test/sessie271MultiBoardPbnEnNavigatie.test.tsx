import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import { BoardTable } from '../src/ui/BoardTable';
import { I18nProvider } from '../src/i18n';
import {
  clearGameHistory,
  laadPbnZittingInGameHistory,
  getGameHistory,
  getActiveHistoryGame,
  selectGameForAnalysis,
} from '../src/store/gameHistoryStore';
import {
  importeerPbnZittingVoorAnalyse,
  exportCompletedGamesNaarPbn,
} from '../src/engine/pbn';
import { APP_SESSION, APP_VERSION } from '../src/config/version';

const MULTI_BOARD_PBN_ZITTING = `[Event "Clubavond Zitting 1"]
[Site "MyBridge Club"]
[Date "2026.12.01"]
[Board "1"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:AKQ2.AKQ2.A2.A32 JT9.JT9.KQT.KQT9 8765.8765.876.87 43.43.J9543.J654"]
[Auction "N"]
2C Pass 2D Pass
2NT Pass 3NT Pass
Pass Pass
[Contract "3NT"]
[Declarer "N"]
[Result "9"]
[Play "E"]
DK D6 D3 DA
SA S9 S5 S3

[Event "Clubavond Zitting 1"]
[Site "MyBridge Club"]
[Date "2026.12.01"]
[Board "2"]
[Dealer "E"]
[Vulnerable "NS"]
[Deal "E:T98.T98.KQT9.KQT AKQ765.AKQ.A2.A2 J43.J765.J876.J9 2.432.543.876543"]
[Auction "E"]
Pass 2C Pass 2D
Pass 2S Pass 4S
Pass Pass Pass
[Contract "4S"]
[Declarer "S"]
[Result "11"]
[Play "W"]
C8 CQ CA C9
SA S3 S2 S8

[Event "Clubavond Zitting 1"]
[Site "MyBridge Club"]
[Date "2026.12.01"]
[Board "3"]
[Dealer "S"]
[Vulnerable "EW"]
[Deal "S:876.876.8765.876 543.543.KQJ9.KQJ AKQ2.AKQ92.A2.A2 JT9.JT.T43.T9543"]
[Auction "S"]
Pass Pass 2C Pass
2D Pass 2H Pass
4H Pass Pass Pass
[Contract "4H"]
[Declarer "N"]
[Result "11"]
[Play "E"]
CT C6 CJ CA
HA HT H6 H3
`;

describe('Sessie 271 — Analysescherm: Multi-board PBN Import/Export & Spelnavigatie (Hele Zitting)', () => {
  beforeEach(() => {
    clearGameHistory();
  });

  describe('1. Multi-board PBN-parser & Zitting-import/export (src/engine/pbn.ts & gameHistoryStore)', () => {
    it('parseert een PBN-zittingsbestand met 3 spellen volledig naar CompletedGame[] inclusief handen, bieding, contract, score en slagen', () => {
      const games = importeerPbnZittingVoorAnalyse(MULTI_BOARD_PBN_ZITTING);
      expect(games).toHaveLength(3);

      // Spel 1: Board 1, 3SA door Noord, 9 slagen, 2 gespeelde slagen in [Play]
      expect(games[0].boardNumber).toBe(1);
      expect(games[0].gever).toBe('Noord');
      expect(games[0].vulnerability).toBe('None');
      expect(games[0].deal.north).toHaveLength(13);
      expect(games[0].deal.east).toHaveLength(13);
      expect(games[0].deal.south).toHaveLength(13);
      expect(games[0].deal.west).toHaveLength(13);
      expect(games[0].contract?.level).toBe(3);
      expect(games[0].contract?.strain).toBe('SA');
      expect(games[0].leider).toBe('Noord');
      expect(games[0].tricksMade).toBe(9);
      expect(games[0].score).toBe(400);
      expect(games[0].biedverloop.length).toBeGreaterThanOrEqual(8);
      expect(games[0].slagen).toHaveLength(2);
      expect(games[0].slagen[0].winnaar).toBe('Noord');
      expect(games[0].slagen[1].winnaar).toBe('Noord');

      // Spel 2: Board 2, 4♠ door Zuid, 11 slagen
      expect(games[1].boardNumber).toBe(2);
      expect(games[1].gever).toBe('Oost');
      expect(games[1].vulnerability).toBe('NS');
      expect(games[1].contract?.level).toBe(4);
      expect(games[1].contract?.strain).toBe('schoppen');
      expect(games[1].leider).toBe('Zuid');
      expect(games[1].tricksMade).toBe(11);
      expect(games[1].slagen).toHaveLength(2);
      expect(games[1].slagen[0].winnaar).toBe('Zuid');

      // Spel 3: Board 3, 4♥ door Noord, 11 slagen
      expect(games[2].boardNumber).toBe(3);
      expect(games[2].gever).toBe('Zuid');
      expect(games[2].vulnerability).toBe('EW');
      expect(games[2].contract?.level).toBe(4);
      expect(games[2].contract?.strain).toBe('harten');
      expect(games[2].leider).toBe('Noord');
      expect(games[2].tricksMade).toBe(11);
      expect(games[2].slagen).toHaveLength(2);
      expect(games[2].slagen[0].winnaar).toBe('Noord');
    });

    it('laadt een geïmporteerde zitting in natuurlijke bordvolgorde (Spel 1..N) in gameHistoryStore en exporteert alle spellen terug naar multi-board PBN', () => {
      const games = importeerPbnZittingVoorAnalyse(MULTI_BOARD_PBN_ZITTING);
      laadPbnZittingInGameHistory(games);

      const history = getGameHistory();
      expect(history).toHaveLength(3);
      expect(history[0].boardNumber).toBe(1);
      expect(history[1].boardNumber).toBe(2);
      expect(history[2].boardNumber).toBe(3);
      expect(getActiveHistoryGame()?.boardNumber).toBe(1);

      const exportedPbn = exportCompletedGamesNaarPbn(history);
      expect(exportedPbn).toContain('[Board "1"]');
      expect(exportedPbn).toContain('[Board "2"]');
      expect(exportedPbn).toContain('[Board "3"]');
      expect(exportedPbn).toContain('[Contract "3NT"]');
      expect(exportedPbn).toContain('[Contract "4S"]');
      expect(exportedPbn).toContain('[Contract "4H"]');

      const roundTripped = importeerPbnZittingVoorAnalyse(exportedPbn);
      expect(roundTripped).toHaveLength(3);
      expect(roundTripped[0].boardNumber).toBe(1);
      expect(roundTripped[1].boardNumber).toBe(2);
      expect(roundTripped[2].boardNumber).toBe(3);
    });

    it('geeft een duidelijke foutmelding wanneer een PBN-bestand leeg of ongeldig is', () => {
      expect(() => importeerPbnZittingVoorAnalyse('')).toThrow();
      expect(() => importeerPbnZittingVoorAnalyse('Dit is geen geldig PBN-bestand')).toThrow();
      expect(() => importeerPbnZittingVoorAnalyse('[Event "Test"]\n[Deal "N:invalid"]')).toThrow();
    });
  });

  describe('2. Gecombineerde PBN-actie (Importeer PBN / Exporteer PBN) & Foutmelding op Analysetafel', () => {
    it('toont in de kopstrook een gecombineerde PBN-actiegroep met zowel Importeer PBN als Exporteer PBN (NL/EN/FR)', () => {
      const games = importeerPbnZittingVoorAnalyse(MULTI_BOARD_PBN_ZITTING);
      laadPbnZittingInGameHistory(games);

      const htmlNl = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable userRole="speler" />
        </I18nProvider>
      );

      expect(htmlNl).toContain('data-testid="analysetafel-kopstrook"');
      expect(htmlNl).toContain('data-testid="analysetafel-pbn-actie-groep"');
      expect(htmlNl).toContain('data-testid="import-pbn-btn"');
      expect(htmlNl).toContain('Importeer PBN');
      expect(htmlNl).toContain('data-testid="export-pbn-btn"');
      expect(htmlNl).toContain('Exporteer PBN');
      expect(htmlNl).toContain('data-testid="analysetafel-pbn-file-input"');

      const htmlEn = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <BoardTable userRole="speler" />
        </I18nProvider>
      );
      expect(htmlEn).toContain('Import PBN');
      expect(htmlEn).toContain('Export PBN');

      const htmlFr = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <BoardTable userRole="speler" />
        </I18nProvider>
      );
      expect(htmlFr).toContain('Importer PBN');
      expect(htmlFr).toContain('Exporter PBN');
    });

    it('toont in het geopende PBN-menu opties voor bestand/tekst-import, zitting-export en een rustige foutmelding bij ongeldig bestand (Zero Layout Shift)', () => {
      const games = importeerPbnZittingVoorAnalyse(MULTI_BOARD_PBN_ZITTING);
      laadPbnZittingInGameHistory(games);

      const htmlMenuOpen = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable
            userRole="speler"
            initialPbnMenuOpen={true}
            initialPbnFoutmelding="Ongeldig PBN-bestand of geen geldige spellen gevonden."
          />
        </I18nProvider>
      );

      expect(htmlMenuOpen).toContain('data-testid="analysetafel-pbn-popover"');
      expect(htmlMenuOpen).toContain('data-testid="analysetafel-pbn-plak-textarea"');
      expect(htmlMenuOpen).toContain('data-testid="analysetafel-pbn-laad-tekst-btn"');
      expect(htmlMenuOpen).toContain('data-testid="analysetafel-pbn-export-zitting-btn"');
      expect(htmlMenuOpen).toContain('data-testid="analysetafel-pbn-foutmelding"');
      expect(htmlMenuOpen).toContain('Ongeldig PBN-bestand of geen geldige spellen gevonden.');
    });
  });

  describe('3. Navigatieknoppen om door spellen van een zitting te bladeren', () => {
    it('toont ‹ Vorig spel, Spel X / N kiezer en Volgend spel › in de kopstrook en wisselt kaarten, bieding en slagen bij bladeren', () => {
      const games = importeerPbnZittingVoorAnalyse(MULTI_BOARD_PBN_ZITTING);
      laadPbnZittingInGameHistory(games);

      const htmlSpel1 = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable userRole="speler" />
        </I18nProvider>
      );

      expect(htmlSpel1).toContain('data-testid="analysetafel-vorig-spel-btn"');
      expect(htmlSpel1).toContain('‹ Vorig spel');
      expect(htmlSpel1).toContain('data-testid="spelhistorie-selector"');
      expect(htmlSpel1).toContain('Spel 1 / 3');
      expect(htmlSpel1).toContain('Spel 2 / 3');
      expect(htmlSpel1).toContain('Spel 3 / 3');
      expect(htmlSpel1).toContain('data-testid="analysetafel-volgend-spel-btn"');
      expect(htmlSpel1).toContain('Volgend spel ›');
      expect(htmlSpel1).toContain('3SA');

      // Blader naar Spel 2 / 3
      selectGameForAnalysis(games[1].id);
      const htmlSpel2 = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable userRole="speler" />
        </I18nProvider>
      );
      expect(htmlSpel2).toContain('4♠');

      // Blader naar Spel 3 / 3
      selectGameForAnalysis(games[2].id);
      const htmlSpel3 = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable userRole="speler" />
        </I18nProvider>
      );
      expect(htmlSpel3).toContain('4♥');
    });

    it('vermeldt NIETS (geen "Rondgepast") op de PBN-navigatie als er geen biedinfo in de PBN zit, en toont bij aanwezige auction het eindcontract of Rondgepast', () => {
      const pbnZonderEnMetAuction = `[Event "Zitting Zonder en Met Biedinfo"]
[Board "1"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:AKQ2.AKQ2.A2.A32 JT9.JT9.KQT.KQT9 8765.8765.876.87 43.43.J9543.J654"]

[Event "Zitting Zonder en Met Biedinfo"]
[Board "2"]
[Dealer "E"]
[Vulnerable "NS"]
[Deal "E:T98.T98.KQT9.KQT AKQ765.AKQ.A2.A2 J43.J765.J876.J9 2.432.543.876543"]
[Auction "E"]
Pass Pass Pass Pass

[Event "Zitting Zonder en Met Biedinfo"]
[Board "3"]
[Dealer "S"]
[Vulnerable "EW"]
[Deal "S:AKQ2.AKQ92.A2.A2 543.543.KQJ9.KQJ 876.876.8765.876 JT9.JT.T43.T9543"]
[Auction "S"]
1NT Pass 3NT Pass
Pass Pass
`;

      const games = importeerPbnZittingVoorAnalyse(pbnZonderEnMetAuction);
      expect(games).toHaveLength(3);

      // Spel 1 heeft geen [Auction] en geen [Contract] -> geen biedinfo, NIET rondgepast
      expect(games[0].isRondgepast).toBe(false);
      expect(games[0].contract).toBeNull();
      expect(games[0].contractString).toBe('');

      // Spel 2 heeft [Auction] met 4x Pass -> wel rondgepast
      expect(games[1].isRondgepast).toBe(true);
      expect(games[1].contract).toBeNull();
      expect(games[1].contractString).toBe('Rondgepast');

      // Spel 3 heeft [Auction] 1NT - Pass - 3NT - Pass - Pass - Pass -> eindcontract 3SA door Zuid
      expect(games[2].isRondgepast).toBe(false);
      expect(games[2].contract?.level).toBe(3);
      expect(games[2].contract?.strain).toBe('SA');
      expect(games[2].leider).toBe('Zuid');
      expect(games[2].contractString).toBe('3SA door Zuid');

      laadPbnZittingInGameHistory(games);

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BoardTable userRole="speler" />
        </I18nProvider>
      );

      // Op de PBN-navigatie staat voor Spel 1 alleen "Spel 1 / 3" zonder "Rondgepast"
      expect(html).toContain('>Spel 1 / 3</option>');
      expect(html).not.toContain('Spel 1 / 3: Rondgepast');
      // Voor Spel 2 (met 4x Pass auction) staat wel "Spel 2 / 3: Rondgepast"
      expect(html).toContain('>Spel 2 / 3: Rondgepast</option>');
      // Voor Spel 3 (met auction tot 3NT) staat het eindcontract
      expect(html).toContain('Spel 3 / 3: 3SA door Zuid');
    });
  });

  describe('4. Versie & UI-standaard documentatie (Grondregel B8 & B17)', () => {
    it('zet versienummer op >= Alpha 0.271 en documenteert Sessie 271 in docs/ui-standaard.md', () => {
      expect(APP_SESSION).toBeGreaterThanOrEqual(271);
      expect(APP_VERSION).toBe(`Alpha 0.${APP_SESSION}`);

      const uiStandaard = fs.readFileSync(
        path.resolve(__dirname, '../docs/ui-standaard.md'),
        'utf-8'
      );
      expect(uiStandaard).toContain('Sessie 271');
      expect(uiStandaard).toContain('analysetafel-pbn-actie-groep');
    });
  });
});
