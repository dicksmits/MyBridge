import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as fs from 'fs';
import * as path from 'path';
import {
  decodeRrsBytes,
  detecteerRrsScoringType,
  parseRrsTournament,
} from '../src/engine/rrsParser';
import { isViertallenTournament } from '../src/engine/tournament/teamsImpTournament';
import { TournamentView } from '../src/ui/TournamentView';

describe('Opdracht 178 — Lokale .rrs-Bestandslader & Parser', () => {
  const rrsFixturePath = path.join(__dirname, 'fixtures', '100813R_1108.rrs');
  const rrsContent = fs.readFileSync(rrsFixturePath, 'utf-8');

  it('1. Parseert een standaard .rrs paren-toernooi (kaartverdelingen, contracten, scores en frequentiestaat)', () => {
    expect(detecteerRrsScoringType(rrsContent)).toBe('matchpoints');
    const tournament = parseRrsTournament(rrsContent, { id: 'rrs-simultaan-08' });

    expect(tournament.id).toBe('rrs-simultaan-08');
    expect(tournament.title).toBe('Roy René Simultané 08');
    expect(tournament.date).toBe('13-08-2010');
    expect(tournament.numBoards).toBe(40);
    expect(tournament.pairsCount).toBe(497);
    expect(tournament.scoringType).toBe('matchpoints');
    expect(tournament.sourceFormat).toBe('rrs');
    expect(tournament.heeftResultaten).toBe(true);

    // Bord 1
    const b1 = tournament.boards[0];
    expect(b1.boardNumber).toBe(1);
    expect(b1.dealer).toBe('N');
    expect(b1.vulnerability).toBe('None');
    expect(b1.contract).toBe('3NT');
    expect(b1.declarer).toBe('E');
    expect(b1.tricksMade).toBe(10);
    expect(b1.scoreNs).toBe(-430);
    expect(b1.frequencies.length).toBe(8);
    expect(b1.frequencies[0].pctNs).toBe(98.6);
    expect(b1.deal.north).toHaveLength(13);
    expect(b1.deal.east).toHaveLength(13);
    expect(b1.deal.south).toHaveLength(13);
    expect(b1.deal.west).toHaveLength(13);
  });

  it('2. Parseert een .rrs viertallentoernooi (IMP-telling) met Open en Gesloten kamerresultaten', () => {
    const rrsViertallen = `[Tour]
Event=NBB Viertallen Beker
Date=18-11-2026
Scoring=IMP
Pairs=16
Num Board=2
[Board 1]
deal=N:AKQ.AKQ.AKQ.AKQ2 T98.T98.T98.JT98 765.765.765.7654 J432.J432.J432.3
Dealer=N
vulnab=None
Contract=7NT
Declarer=N
NrTricks=13
DateScorNS=1520
Open_Contract=7NT
Open_Declarer=N
Open_ScoreNS=1520
Closed_Contract=6NT
Closed_Declarer=N
Closed_ScoreNS=990
[Board 2]
deal=N:AKQ.AKQ.AKQ.AKQ2 T98.T98.T98.JT98 765.765.765.7654 J432.J432.J432.3
Dealer=E
vulnab=NS
Open_Contract=4S
Open_Declarer=S
Open_ScoreNS=620
Closed_Contract=4S
Closed_Declarer=S
Closed_ScoreNS=650
`;

    expect(detecteerRrsScoringType(rrsViertallen)).toBe('imp');
    const tournament = parseRrsTournament(rrsViertallen, { id: 'viertallen-rrs' });
    expect(tournament.scoringType).toBe('imp');
    expect(isViertallenTournament(tournament)).toBe(true);
    expect(tournament.boards).toHaveLength(2);

    const b1 = tournament.boards[0];
    expect(b1.tableResults).toBeDefined();
    expect(b1.tableResults).toHaveLength(2);
    // Open Kamer
    expect(b1.tableResults![0].contract).toBe('7NT');
    expect(b1.tableResults![0].scoreNs).toBe(1520);
    // Gesloten Kamer
    expect(b1.tableResults![1].contract).toBe('6NT');
    expect(b1.tableResults![1].scoreNs).toBe(990);
  });

  it('3. Herkent automatische tekencodering: decodeert Windows-1252 met trema\'s en accenten', () => {
    // Windows-1252 bytes voor:
    // Event=Café René & Coördinator
    // C a f [0xE9]   R e n [0xE9]   &   C o [0xF6] r d i n a t o r
    const textOriginal = 'Event=Café René & Coördinator\r\nComment=Geëerd en geïnspireerd\r\n';
    // Bouw handmatig een Uint8Array met Windows-1252 bytes die ongeldige UTF-8 sequenties bevatten:
    const bytes: number[] = [];
    for (let i = 0; i < textOriginal.length; i++) {
      const char = textOriginal[i];
      if (char === 'é') bytes.push(0xe9);
      else if (char === 'ö') bytes.push(0xf6);
      else if (char === 'ë') bytes.push(0xeb);
      else if (char === 'ï') bytes.push(0xef);
      else bytes.push(char.charCodeAt(0));
    }
    const buffer = new Uint8Array(bytes).buffer;

    const decoded = decodeRrsBytes(buffer);
    expect(decoded).toContain('Café René & Coördinator');
    expect(decoded).toContain('Geëerd en geïnspireerd');

    // UTF-8 test
    const utf8Bytes = new TextEncoder().encode('Event=UTF-8 Trema: Geëerd\r\n');
    const decodedUtf8 = decodeRrsBytes(utf8Bytes);
    expect(decodedUtf8).toContain('Geëerd');
  });

  it('4. Valideert en geeft duidelijke foutmeldingen bij ongeldige invoer', () => {
    expect(() => parseRrsTournament('')).toThrow(/geen spellen gevonden/i);
    expect(() => parseRrsTournament('willekeurige tekst zonder boards')).toThrow(/geen spellen gevonden/i);
  });

  it('5. Toont knop "Laad .rrs-bestand van schijf" en bestandsinput op het Toernooischerm', () => {
    const html = renderToStaticMarkup(createElement(TournamentView, {}));

    expect(html).toContain('data-testid="btn-laad-rrs-bestand"');
    expect(html).toContain('Laad .rrs-bestand van schijf');
    expect(html).toContain('data-testid="rrs-file-input"');
    expect(html).toContain('accept=".rrs,.txt"');
  });
});
