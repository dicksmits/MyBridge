import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { parsePBN, importeerVanPbn } from '../src/engine/pbn';
import { importeerVanLin } from '../src/utils/importers/linImporter';
import { GameTable } from '../src/ui/components/GameTable';
import { Kleur, Rang, type Card } from '../src/types/cards';
import * as fs from 'fs';
import * as path from 'path';

function maakKleurHand(kleur: Kleur): Card[] {
  return [
    { kleur, rang: Rang.Aas },
    { kleur, rang: Rang.Heer },
    { kleur, rang: Rang.Vrouw },
    { kleur, rang: Rang.Boer },
    { kleur, rang: Rang.Tien },
    { kleur, rang: Rang.Negen },
    { kleur, rang: Rang.Acht },
    { kleur, rang: Rang.Zeven },
    { kleur, rang: Rang.Zes },
    { kleur, rang: Rang.Vijf },
    { kleur, rang: Rang.Vier },
    { kleur, rang: Rang.Drie },
    { kleur, rang: Rang.Twee },
  ];
}

describe('Bugfix — Deal-integriteit & Law 2 (hand voor east heeft 2 kaarten)', () => {
  it('1) parsePBN en importeerVanPbn laten speler-naamtags ([East "Christiansen"]) na [Deal] de hand niet overschrijven', () => {
    const pbn = `
[Event "Clubwedstrijd"]
[Board "1"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:AKQJ.T98.765.432 T987.AKQ.432.765 654.J76.AKQJ.T98 32.5432.T98.AKQJ"]
[West "Blakset"]
[North "Sun"]
[East "Christiansen"]
[South "Wang"]
[Contract "3NT"]
`;
    const deals = parsePBN(pbn);
    expect(deals).toHaveLength(1);
    expect(deals[0].hands.east).toBe('T987.AKQ.432.765');

    const state = importeerVanPbn(pbn);
    expect(state.deal.north).toHaveLength(13);
    expect(state.deal.east).toHaveLength(13);
    expect(state.deal.south).toHaveLength(13);
    expect(state.deal.west).toHaveLength(13);
  });

  it('2) parsePBN negeert spelersnamen in [North/East/South/West] als kaarten wanneer [Deal] ontbreekt', () => {
    const pbnZonderDeal = `
[Event "Alleen namen"]
[Board "1"]
[Dealer "N"]
[North "P. Jansen"]
[East "S. de Korte"]
[South "K. Bakker"]
[West "W. Hendriks"]
`;
    const deals = parsePBN(pbnZonderDeal);
    expect(deals).toHaveLength(1);
    expect(deals[0].hands.east).toBe('');
    expect(() => importeerVanPbn(pbnZonderDeal)).toThrow(/ontbreekt Deal-tag/);
  });

  it('3) importeerVanLin leidt de ontbrekende 4e hand af uit de overige 39 kaarten bij BBO .lin zonder 4e hand', () => {
    // md|3 = dealer North (players start met North: N, E, S, W of volgens linImporter startIdx)
    const linZonderVierdeHand = `
qx|o1|
md|3SAKQJ.HT98.D765.C432,ST987.HAKQ.D432.C765,S654.HJ76.DAKQJ.CT98,|
sv|0|
mb|1N|mb|P|mb|3N|mb|P|mb|P|mb|P|
`;
    const state = importeerVanLin(linZonderVierdeHand);
    expect(state.deal.north).toHaveLength(13);
    expect(state.deal.east).toHaveLength(13);
    expect(state.deal.south).toHaveLength(13);
    expect(state.deal.west).toHaveLength(13);
  });

  it('4) GameTable gebruikt voor EngineGameTable-initialisatie de volledige 13-kaarten deal-snapshot i.p.v. muterende handen', () => {
    const source = fs.readFileSync(
      path.resolve(__dirname, '../src/ui/components/GameTable.tsx'),
      'utf-8'
    );
    const dealEnMatch = source.match(/const dealEn:\s*Deal\s*=\s*\{[\s\S]*?\};/);
    expect(dealEnMatch).not.toBeNull();
    const dealEnBlock = dealEnMatch![0];
    // dealEn mag niet uit het tijdens het spelen slinkende `handen` object opgebouwd worden
    expect(dealEnBlock).not.toContain('handen.Oost');
    expect(dealEnBlock).toContain('east: [...deal.east]');
  });

  it('5) GameTable vangt een ongeldige initialHanden (bijv. east met 2 kaarten) netjes op in de UI zonder ongehandelde crash', () => {
    const ongeldigeHanden = {
      Noord: maakKleurHand(Kleur.Schoppen),
      Oost: [
        { kleur: Kleur.Klaveren, rang: Rang.Aas },
        { kleur: Kleur.Klaveren, rang: Rang.Tien },
      ],
      Zuid: maakKleurHand(Kleur.Ruiten),
      West: maakKleurHand(Kleur.Klaveren),
    };

    const html = renderToStaticMarkup(
      <GameTable initialHanden={ongeldigeHanden} gever="Noord" />
    );

    expect(html).toContain('Ongeldige deal');
    expect(html).toContain('Oost heeft 2 kaarten');
    expect(html).toContain('Nieuw spel');
  });
});
