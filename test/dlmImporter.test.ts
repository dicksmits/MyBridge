import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  decodeDlmBytes,
  parseDuplimateDlm,
  importeerAlleVanDuplimateDlm,
} from '../src/engine/dlm';
import { analyseerEnParseImportBestand } from '../src/engine/tournament/historicalTournament';
import { detecteerBestandsFormaat } from '../src/utils/importers/detectImporter';
import { PbnModal, routeerImportBestand } from '../src/ui/components/PbnModal';
import { TournamentView } from '../src/ui/TournamentView';
import { HandComposer } from '../src/ui/components/HandComposer';
import { stelActieveTaalIn } from '../src/i18n';
import { Kleur, Rang, type Deal } from '../src/types/cards';

const DUPLIMATE_SAMPLE = `[Document]
Headline=E_1001 2010.01.27
Crypto key=0
Board 01=hijpkeffpjinohklamjhlaemac000
Board 02=mglbdmbgahjphjklfidlembbko023
`;

function verzamelUniekeKaartSleutels(deal: Deal): Set<string> {
  const keys = new Set<string>();
  for (const speler of ['north', 'east', 'south', 'west'] as const) {
    for (const kaart of deal[speler]) {
      keys.add(`${kaart.kleur}:${kaart.rang}`);
    }
  }
  return keys;
}

describe('Opdracht 185 — Duplimate .dlm-Parser & Centrale Importer', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  it('1) decodeert echte Duplimate .dlm-regels naar complete 4x13 handen met 52 unieke kaarten, Headline, Dealer en Vulnerable', () => {
    expect(detecteerBestandsFormaat(DUPLIMATE_SAMPLE)).toBe('dlm');

    const doc = parseDuplimateDlm(DUPLIMATE_SAMPLE);
    expect(doc.title).toBe('E_1001 2010.01.27');
    expect(doc.eventName).toBe('E_1001 2010.01.27');
    expect(doc.cryptoKey).toBe('0');
    expect(doc.boards).toHaveLength(2);

    const b1 = doc.boards[0];
    expect(b1.boardNumber).toBe(1);
    expect(b1.dealer).toBe('N');
    expect(b1.vulnerable).toBe('None');
    expect(b1.deal.north).toHaveLength(13);
    expect(b1.deal.east).toHaveLength(13);
    expect(b1.deal.south).toHaveLength(13);
    expect(b1.deal.west).toHaveLength(13);
    expect(verzamelUniekeKaartSleutels(b1.deal).size).toBe(52);

    // Eerste twee tekens van Board 01: 'h' (7 = 01_11 -> ♠A naar Oost, ♠K naar West) en 'i' (8 = 10_00 -> ♠Q naar Zuid, ♠J naar Noord)
    expect(b1.deal.east.some((k) => k.kleur === Kleur.Schoppen && k.rang === Rang.Aas)).toBe(true);
    expect(b1.deal.west.some((k) => k.kleur === Kleur.Schoppen && k.rang === Rang.Heer)).toBe(true);
    expect(b1.deal.south.some((k) => k.kleur === Kleur.Schoppen && k.rang === Rang.Vrouw)).toBe(true);
    expect(b1.deal.north.some((k) => k.kleur === Kleur.Schoppen && k.rang === Rang.Boer)).toBe(true);

    const b2 = doc.boards[1];
    expect(b2.boardNumber).toBe(2);
    expect(b2.dealer).toBe('E');
    expect(b2.vulnerable).toBe('NS');
    expect(b2.deal.north).toHaveLength(13);
    expect(b2.deal.east).toHaveLength(13);
    expect(b2.deal.south).toHaveLength(13);
    expect(b2.deal.west).toHaveLength(13);
    expect(verzamelUniekeKaartSleutels(b2.deal).size).toBe(52);

    const states = importeerAlleVanDuplimateDlm(DUPLIMATE_SAMPLE);
    expect(states).toHaveLength(2);
    expect(states[0].event).toBe('E_1001 2010.01.27');
    expect(states[1].board).toBe(2);
  });

  it('2) detecteert Windows-1252 en UTF-8 bytes correct voor Headline met accenten', () => {
    const win1252Text = '[Document]\r\nHeadline=Toernooi Caf\xE9 & Bridgeliga\r\nCrypto key=0\r\nBoard 01=hijpkeffpjinohklamjhlaemac000\r\n';
    const bytes = Uint8Array.from(Array.from(win1252Text, (ch) => ch.charCodeAt(0) & 0xff));

    const decoded = decodeDlmBytes(bytes);
    expect(decoded).toContain('Headline=Toernooi Café & Bridgeliga');

    const doc = parseDuplimateDlm(bytes);
    expect(doc.title).toBe('Toernooi Café & Bridgeliga');
  });

  it('3) geeft een duidelijke meertalige foutmelding via t(...) bij versleutelde Duplimate-bestanden (Crypto key != 0) en ongeldige verdelingen', () => {
    const encryptedDlm = `[Document]
Headline=Encrypted Event
Crypto key=42
Board 01=hijpkeffpjinohklamjhlaemac000
`;

    stelActieveTaalIn('nl');
    expect(() => parseDuplimateDlm(encryptedDlm)).toThrow(/versleuteld|Crypto key/i);

    stelActieveTaalIn('en');
    expect(() => parseDuplimateDlm(encryptedDlm)).toThrow(/encrypted|Crypto key/i);

    stelActieveTaalIn('nl');
    const ongeldigeVerdeling = `[Document]
Headline=Corrupt Board
Crypto key=0
Board 01=aaaaaaaaaaaaaaaaaaaaaaaaaa000
`;
    expect(() => parseDuplimateDlm(ongeldigeVerdeling)).toThrow(/13 kaarten|verdeling|ongeldig/i);
  });

  it('4) koppelt Duplimate .dlm aan analyseerEnParseImportBestand als Scenario 1 zonder zaaluitslagen met Headline als toernooititel', () => {
    const result = analyseerEnParseImportBestand(DUPLIMATE_SAMPLE, {
      bestandsnaam: 'clubavond-e1001.dlm',
    });

    expect(result.formaat).toBe('dlm');
    expect(result.heeftResultaten).toBe(false);
    expect(result.aantalSpellen).toBe(2);
    expect(result.aantalUitslagen).toBe(0);
    expect(result.alleSpelStates).toHaveLength(2);
    expect(result.eersteSpelState.event).toBe('E_1001 2010.01.27');
    expect(result.tournament.title).toBe('E_1001 2010.01.27');
    expect(result.tournament.sourceFormat).toBe('dlm');
    expect(result.tournament.boards).toHaveLength(2);
    expect(result.tournament.boards[1].dealer).toBe('E');
    expect(result.tournament.boards[1].vulnerability).toBe('NS');

    const onImporteerSpelState = vi.fn();
    const onImporteerToernooi = vi.fn();
    const route = routeerImportBestand(DUPLIMATE_SAMPLE, {
      bestandsnaam: 'clubavond-e1001.dlm',
      onImporteerSpelState,
      onImporteerToernooi,
    });
    expect(route.actie).toBe('direct-speeltafel');
    expect(onImporteerSpelState).toHaveBeenCalledTimes(1);
    expect(onImporteerSpelState.mock.calls[0][1]).toHaveLength(2);

    route.kiesToernooischerm();
    expect(onImporteerToernooi).toHaveBeenCalledTimes(1);
    expect(onImporteerToernooi.mock.calls[0][0].title).toBe('E_1001 2010.01.27');
  });

  it('5) biedt .dlm aan in alle uploadknoppen en ondersteunt Scenario 1 UI-acties in PbnModal, TournamentView en HandComposer', () => {
    const modalHtml = renderToStaticMarkup(
      React.createElement(PbnModal, {
        isOpen: true,
        onClose: () => {},
        initieleImportTekst: DUPLIMATE_SAMPLE,
        initieleBestandsnaam: 'e1001.dlm',
        onImporteerSpelState: () => {},
        onImporteerToernooi: () => {},
      })
    );
    expect(modalHtml).toContain('accept=".pbn,.lin,.rrs,.dlm,.txt"');
    expect(modalHtml).toContain('data-testid="import-alleen-handen-info"');
    expect(modalHtml).toContain('2 spellen');
    expect(modalHtml).toContain('data-testid="importeer-direct-speeltafel-btn"');
    expect(modalHtml).toContain('data-testid="importeer-nieuw-toernooi-btn"');

    const tourHtml = renderToStaticMarkup(React.createElement(TournamentView));
    expect(tourHtml).toContain('accept=".pbn,.lin,.rrs,.dlm,.txt"');

    const composerHtml = renderToStaticMarkup(React.createElement(HandComposer));
    expect(composerHtml).toContain('accept=".pbn,.lin,.rrs,.dlm,.txt"');
  });
});
