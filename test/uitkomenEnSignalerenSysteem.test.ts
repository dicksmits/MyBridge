import { describe, it, expect } from 'vitest';
import {
  normaliseerUitkomenEnSignaleren,
  type UitkomenEnSignalerenConfig,
  type BiedSysteem,
} from '../src/engine/biddingSchema';
import {
  bepaalStandaardUitkomenEnSignaleren,
  werkSysteemMetadataBijInProfiel,
} from '../src/engine/systemCardHelpers';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { userBiddingSystemStore } from '../src/storage/userBiddingSystemStore';
import bridgeTvJson from '../examples/bridge-tv/bridge-tv.json';
import groenJson from '../src/data/bidding/systems/nbb-biedermeijer-groen.json';
import acolJson from '../src/data/bidding/systems/acol-standaard.json';
import { Kleur, Rang, type Card } from '../src/types/cards';

function c(kleur: Kleur, rang: Rang): Card {
  return { kleur, rang };
}

describe('Opdracht 162 — Modulaire Uitkomst- & Seinafspraken in het Biedsysteem', () => {
  it('1. normaliseerUitkomenEnSignaleren leidt gestructureerde velden af uit vrije tekst en genereert omgekeerd representatieve labels', () => {
    // 1a. Uit vrije tekst (zoals in bridge-tv v1.12 tekstdefinitie)
    const rawBridgeTvText: Partial<UitkomenEnSignalerenConfig> = {
      uitkomstTegenKleur: '1e / 3e / 5e (AH sec = Heer; van series hoogste)',
      uitkomstTegenSA: 'Kleintje plaatje, 2e van slechte kleuren, hoogste van (interne) series',
      aanloopSignaal: 'Laag = aan, Hoog = af',
      afwerpSignaal: 'Laag = aan, Hoog = af (Lavinthal bij aftroever)',
      tellenSignaal: 'Laag = even, Hoog = oneven (Lavinthal bij aftroever)',
    };

    const genormaliseerdBtv = normaliseerUitkomenEnSignaleren(rawBridgeTvText);
    expect(genormaliseerdBtv.uitkomstKleurStijl).toBe('1-3-5');
    expect(genormaliseerdBtv.ahTegenKleur).toBe('heer-van-ah-sec');
    expect(genormaliseerdBtv.uitkomstSAStijl).toBe('kleintje-plaatje-2e-slecht');
    expect(genormaliseerdBtv.aanloopStijl).toBe('laag-aan');
    expect(genormaliseerdBtv.afwerpStijl).toBe('laag-aan');
    expect(genormaliseerdBtv.tellenStijl).toBe('laag-even');
    expect(genormaliseerdBtv.lavinthalBijAftroever).toBe(true);

    // 1b. Vanuit gestructureerde velden genereert het de leesbare systeemkaart-tekst
    const gestructureerdAcol: Partial<UitkomenEnSignalerenConfig> = {
      uitkomstKleurStijl: '4e-van-boven',
      ahTegenKleur: 'heer-van-ah',
      uitkomstSAStijl: '4e-van-boven',
      aanloopStijl: 'hoog-aan',
      afwerpStijl: 'hoog-aan',
      tellenStijl: 'hoog-even',
      lavinthalBijAftroever: false,
    };

    const genormaliseerdAcol = normaliseerUitkomenEnSignaleren(gestructureerdAcol);
    expect(genormaliseerdAcol.uitkomstTegenKleur).toContain('4e van boven');
    expect(genormaliseerdAcol.uitkomstTegenKleur).toContain('Heer van AH');
    expect(genormaliseerdAcol.uitkomstTegenSA).toContain('4e van boven');
    expect(genormaliseerdAcol.aanloopSignaal).toContain('Hoog = aan');
    expect(genormaliseerdAcol.tellenSignaal).toContain('Hoog-laag = even');
    expect(genormaliseerdAcol.lavinthalBijAftroever).toBe(false);
  });

  it('2. JSON-systeembestanden (Bridge TV, Groen, Acol) bevatten de gespecificeerde gestructureerde waarden', () => {
    // 2a. Bridge TV v1.12
    const btvLeads = (bridgeTvJson as unknown as BiedSysteem).uitkomenEnSignaleren;
    expect(btvLeads).toBeDefined();
    expect(btvLeads?.uitkomstKleurStijl).toBe('1-3-5');
    expect(btvLeads?.ahTegenKleur).toBe('heer-van-ah-sec');
    expect(btvLeads?.uitkomstSAStijl).toBe('kleintje-plaatje-2e-slecht');
    expect(btvLeads?.aanloopStijl).toBe('laag-aan');
    expect(btvLeads?.afwerpStijl).toBe('laag-aan');
    expect(btvLeads?.tellenStijl).toBe('laag-even');
    expect(btvLeads?.lavinthalBijAftroever).toBe(true);

    // 2b. NBB Biedermeijer Groen
    const groenLeads = bepaalStandaardUitkomenEnSignaleren(groenJson as unknown as BiedSysteem);
    expect(groenLeads.uitkomstKleurStijl).toBe('4e-van-boven');
    expect(groenLeads.ahTegenKleur).toBe('aas-van-ah');
    expect(groenLeads.uitkomstSAStijl).toBe('4e-van-boven');
    expect(groenLeads.aanloopStijl).toBe('hoog-aan');
    expect(groenLeads.afwerpStijl).toBe('hoog-aan');
    expect(groenLeads.tellenStijl).toBe('hoog-even');
    expect(groenLeads.lavinthalBijAftroever).toBe(true);

    // 2c. Acol Standaard
    const acolLeads = bepaalStandaardUitkomenEnSignaleren(acolJson as unknown as BiedSysteem);
    expect(acolLeads.uitkomstKleurStijl).toBe('4e-van-boven');
    expect(acolLeads.ahTegenKleur).toBe('heer-van-ah');
    expect(acolLeads.uitkomstSAStijl).toBe('4e-van-boven');
    expect(acolLeads.aanloopStijl).toBe('hoog-aan');
    expect(acolLeads.afwerpStijl).toBe('hoog-aan');
    expect(acolLeads.tellenStijl).toBe('hoog-even');
    expect(acolLeads.lavinthalBijAftroever).toBe(false);
  });

  it('3. Conventiebeheer slaat uitkomst- en seinafspraken op in het BiedSysteem en geeft deze door aan RobotSpeler', async () => {
    // 3a. Opslag in BiedSysteem via werkSysteemMetadataBijInProfiel
    const testSysteem: BiedSysteem = {
      id: 'custom-btv-test',
      naam: 'Mijn Bridge TV Test',
      ingebouwd: false,
      actieveFamilies: {},
      uitkomenEnSignaleren: {
        uitkomstTegenKleur: '4e van boven',
        uitkomstTegenSA: '4e van boven',
        aanloopSignaal: 'Hoog = aan, laag = af',
        afwerpSignaal: 'Hoog = aan',
        tellenSignaal: 'Hoog = even',
        uitkomstKleurStijl: '4e-van-boven',
        uitkomstSAStijl: '4e-van-boven',
        ahTegenKleur: 'aas-van-ah',
        aanloopStijl: 'hoog-aan',
        afwerpStijl: 'hoog-aan',
        tellenStijl: 'hoog-even',
        lavinthalBijAftroever: false,
      },
    };

    userBiddingSystemStore.slaGebruikersSysteemOp(testSysteem);

    const bijgewerkt = werkSysteemMetadataBijInProfiel(testSysteem, {
      uitkomenEnSignaleren: {
        uitkomstKleurStijl: '1-3-5',
        aanloopStijl: 'laag-aan',
        afwerpStijl: 'laag-aan',
        tellenStijl: 'laag-even',
        lavinthalBijAftroever: true,
      },
    });

    expect(bijgewerkt.uitkomenEnSignaleren?.uitkomstKleurStijl).toBe('1-3-5');
    expect(bijgewerkt.uitkomenEnSignaleren?.aanloopStijl).toBe('laag-aan');
    expect(bijgewerkt.uitkomenEnSignaleren?.lavinthalBijAftroever).toBe(true);

    // 3b. RobotSpeler ontvangt uitkomenEnSignaleren van het actieve paar en leidt Schiedams/omgekeerd af
    const btvRobot = new RobotSpeler('bot-east', 'Robot Oost', 'east', {
      uitkomenEnSignaleren: bijgewerkt.uitkomenEnSignaleren,
    });

    const kaart = await btvRobot.kiesSpeelKaart(
      [c(Kleur.Schoppen, Rang.Aas), c(Kleur.Schoppen, Rang.Drie)],
      [
        c(Kleur.Schoppen, Rang.Twee),
        c(Kleur.Schoppen, Rang.Acht),
        c(Kleur.Schoppen, Rang.Vrouw),
      ],
      {
        positie: 'east',
        leiderPositie: 'south',
        trickNumber: 1,
        contract: '3SA',
      }
    );

    // Met laag-aan (omgekeerd zoals Bridge TV) legt Oost de lage Schoppen 2 als aanmoediging
    expect(kaart).toEqual(c(Kleur.Schoppen, Rang.Twee));
    const trace = btvRobot.getLaatsteSpeelTrace();
    expect(trace).toBeDefined();
    expect(trace?.context.activeSignalSystem).toBe('SCHIEDAMS_DISCARD');
    expect(trace?.matchedRuleId).toBe('SIG_SCHIEDAMS_ENCOURAGE_LOW');
  });
});
