import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { parseRRS, importeerVanRrs } from '../src/utils/importers/rrsImporter';
import { parseLIN, importeerVanLin } from '../src/utils/importers/linImporter';
import { parseDLM, importeerVanDlm } from '../src/utils/importers/dlmImporter';
import { detecteerBestandsFormaat } from '../src/utils/importers/detectImporter';
import { Kleur, Rang } from '../src/types/cards';

describe('Sessie 81 — Externe Importers (.rrs, .lin, .dlm)', () => {
  const rrsFixturePath = path.join(__dirname, 'fixtures', '100813R_1108.rrs');

  describe('1) RRS Importer (Franse Simultaan .rrs)', () => {
    it('a) parset het voorbeeldbestand 100813R_1108.rrs volledig', () => {
      const rrsContent = fs.readFileSync(rrsFixturePath, 'utf-8');
      const tour = parseRRS(rrsContent);

      expect(tour).toBeDefined();
      expect(tour.event).toBe('Roy René Simultané 08');
      expect(tour.date).toBe('13-08-2010');
      expect(tour.numBoards).toBe(40);
      expect(tour.boards).toHaveLength(40);

      // Board 1 controle
      const board1 = tour.boards[0];
      expect(board1.boardNumber).toBe(1);
      expect(board1.dealer).toBe('N');
      expect(board1.vulnerability).toBe('None');
      expect(board1.contract).toBe('3NT');
      expect(board1.declarer).toBe('E');
      expect(board1.nrTricks).toBe(10);
      expect(board1.scoreNs).toBe(-430);
      expect(board1.bids).toEqual(['Pass', '1NT', 'Pass', '2C', 'Pass', '2S', 'Pass', '3NT']);

      // Handen controle (13 kaarten per richting)
      expect(board1.deal.north).toHaveLength(13);
      expect(board1.deal.east).toHaveLength(13);
      expect(board1.deal.south).toHaveLength(13);
      expect(board1.deal.west).toHaveLength(13);

      // Noord kaarten: J9 in Schoppen
      const northSpades = board1.deal.north
        .filter((k) => k.kleur === Kleur.Schoppen)
        .map((k) => k.rang);
      expect(northSpades).toEqual([Rang.Boer, Rang.Negen]);

      // Frequentietabel controle
      expect(board1.frequencies).toHaveLength(8);
      expect(board1.frequencies[0]).toEqual({
        freq: 7,
        scoreNs: 100,
        scoreEw: -100,
        pctNs: 98.6,
        pctEw: 1.4,
        nsDimp: 11,
        ewDimp: -11,
        nsPimp: 11,
        ewPimp: -11,
      });

      // Board 2 controle
      const board2 = tour.boards[1];
      expect(board2.boardNumber).toBe(2);
      expect(board2.dealer).toBe('E');
      expect(board2.vulnerability).toBe('NS');
      expect(board2.contract).toBe('4S');
      expect(board2.declarer).toBe('E');
    });

    it('b) importeerVanRrs converteert RRS board naar MyBridge SpelState', () => {
      const rrsContent = fs.readFileSync(rrsFixturePath, 'utf-8');
      const spelState = importeerVanRrs(rrsContent, 0);

      expect(spelState).toBeDefined();
      expect(spelState.event).toBe('Roy René Simultané 08');
      expect(spelState.board).toBe(1);
      expect(spelState.dealer).toBe('N');
      expect(spelState.vulnerable).toBe('None');
      expect(spelState.contract).toBe('3NT');
      expect(spelState.declarer).toBe('E');
      expect(spelState.bids).toEqual(['Pass', '1NT', 'Pass', '2C', 'Pass', '2S', 'Pass', '3NT']);
      expect(spelState.deal.north).toHaveLength(13);
    });
  });

  describe('2) LIN Importer (BBO .lin)', () => {
    it('a) parset een BBO .lin string met md, sv, mb en pc naar SpelState', () => {
      const linContent = `
pn|Noord,Oost,Zuid,West|
qx|o1|
md|3SKQJ54.HT98.D765.C43,SA98.HA5.DAKQ2.CAKQ2,ST765.HKQJ.DJ98.CJ95,S32.H765432.DT43.CT8|
sv|0|
mb|P|mb|1C|mb|P|mb|1S|mb|P|mb|3N|mb|P|mb|P|mb|P|
pc|HK|
`;
      const deals = parseLIN(linContent);
      expect(deals.length).toBeGreaterThan(0);

      const deal1 = deals[0];
      expect(deal1.board).toBe(1);
      expect(deal1.dealer).toBe('N'); // md|3 -> 3 = North
      expect(deal1.vulnerable).toBe('None');
      expect(deal1.deal.north).toHaveLength(13);
      expect(deal1.deal.east).toHaveLength(13);
      expect(deal1.deal.south).toHaveLength(13);
      expect(deal1.deal.west).toHaveLength(13);
      expect(deal1.bids).toEqual(['Pass', '1C', 'Pass', '1S', 'Pass', '3NT', 'Pass', 'Pass', 'Pass']);

      const spelState = importeerVanLin(linContent);
      expect(spelState.board).toBe(1);
      expect(spelState.dealer).toBe('N');
      expect(spelState.contract).toBe('3NT');
    });
  });

  describe('3) DLM Importer (Dealmaster Pro .dlm)', () => {
    it('a) parset een Dealmaster Pro .dlm structuur naar SpelState', () => {
      const dlmContent = `
[Dealmaster Pro File]
Board=1
Dealer=N
Vulnerable=None
North=SA SK SQ SJ ST HA HK HQ HJ DA DK DQ CT
East=S9 S8 S7 H9 H8 H7 H6 D10 D9 D8 D7 D6 D5
South=S6 S5 S4 S3 S2 H5 H4 H3 D4 D3 D2 C10 C9
West=HT H2 CA CK CQ CJ C8 C7 C6 C5 C4 C3 C2
Contract=4S
Declarer=N
`;
      const rawDlm = parseDLM(dlmContent);
      expect(rawDlm.board).toBe(1);

      const state = importeerVanDlm(dlmContent);
      expect(state.board).toBe(1);
      expect(state.dealer).toBe('N');
      expect(state.vulnerable).toBe('None');
      expect(state.contract).toBe('4S');
      expect(state.declarer).toBe('N');
      expect(state.deal.north).toHaveLength(13);
      expect(state.deal.east).toHaveLength(13);
      expect(state.deal.south).toHaveLength(13);
      expect(state.deal.west).toHaveLength(13);
    });
  });

  describe('4) Auto-detectie van bestandsformaten', () => {
    it('detecteert rrs, lin, dlm en pbn automatisch op basis van inhoud', () => {
      expect(detecteerBestandsFormaat('[Tour]\nCapt=11.0')).toBe('rrs');
      expect(detecteerBestandsFormaat('qx|o1|md|3SKQJ...|')).toBe('lin');
      expect(detecteerBestandsFormaat('[Dealmaster Pro File]\nBoard=1')).toBe('dlm');
      expect(detecteerBestandsFormaat('[Event "Test"]\n[Deal "N:..."]')).toBe('pbn');
    });
  });
});
