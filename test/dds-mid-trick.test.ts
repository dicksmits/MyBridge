import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  berekenAnalyseDdsSlagenStatus,
  evalueerSpeelbareKaartenMetDds,
  type GespeeldeSlagKaart,
} from '../src/engine/ddsCardEvaluation';
import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../src/types/cards';
import { BodType, Kleur as BiedKleur } from '../src/types/bidding';
import type { CompletedGame, CompletedTrick, SpelerWindrichting } from '../src/types/gameHistory';
import { parseDealFromPbn } from '../src/engine/double-dummy';
import { BoardTable, type BoardTableProps } from '../src/ui/BoardTable';
import {
  addCompletedGame,
  clearGameHistory,
  setActiveGameId,
} from '../src/store/gameHistoryStore';
import { gaNaarBegin, gaNaarSlag, resetAnalyse } from '../src/store/analyseStore';

const REPRO_PBN_DEAL =
  'N:63.9865.Q97.QJ53 AKQ82.T72.865.A4 T75.KQ4.AT42.986 J94.AJ3.KJ3.KT72';

function normRang(rang: Rang | string): string {
  return rang === '10' ? 'T' : String(rang);
}

function verwijderKaartUitDeal(deal: Deal, speler: Speler, kaart: Kaart): Deal {
  return {
    ...deal,
    [speler]: deal[speler].filter(
      (k) => !(k.kleur === kaart.kleur && normRang(k.rang) === normRang(kaart.rang))
    ),
  };
}

describe('DDS mid-trick consistentie op de Analysetafel (reproductie 2♣ door West)', () => {
  const actieveDeal = parseDealFromPbn(REPRO_PBN_DEAL);
  const troef = Kleur.Klaveren;
  const declarer: Speler = 'west';
  const contractLevel = 2; // 2C -> doel = 8 slagen

  const harten5: Kaart = { kleur: Kleur.Harten, rang: Rang.Vijf };
  const harten2: Kaart = { kleur: Kleur.Harten, rang: Rang.Twee };
  const harten7: Kaart = { kleur: Kleur.Harten, rang: Rang.Zeven };
  const harten10: Kaart = { kleur: Kleur.Harten, rang: Rang.Tien };
  const hartenVrouw: Kaart = { kleur: Kleur.Harten, rang: Rang.Vrouw };
  const hartenHeer: Kaart = { kleur: Kleur.Harten, rang: Rang.Heer };
  const harten4: Kaart = { kleur: Kleur.Harten, rang: Rang.Vier };
  const hartenAas: Kaart = { kleur: Kleur.Harten, rang: Rang.Aas };
  const hartenBoer: Kaart = { kleur: Kleur.Harten, rang: Rang.Boer };
  const harten3: Kaart = { kleur: Kleur.Harten, rang: Rang.Drie };

  it('Situatie 0 (vóór uitkomst Noord, 0 kaarten in slag): geeft 7 slagen (-1) voor leider West en op uitkomst ♥5', () => {
    const status0 = berekenAnalyseDdsSlagenStatus({
      actieveDeal,
      displayDeal: actieveDeal,
      troef,
      declarer,
      contractLevel,
      reedsBehaaldLeider: 0,
      reedsBehaaldVerdediging: 0,
      currentTrickCards: [],
      leadKleur: null,
    });

    expect(status0.nogTeGaanDds).toBe(7);
    expect(status0.totaalVerwachtLeider).toBe(7);
    expect(status0.contractVerschil).toBe(-1);
    expect(status0.contractResultaatLabel).toBe('-1');

    const evalNoord = evalueerSpeelbareKaartenMetDds({
      deal: actieveDeal,
      spelerAanZet: 'north',
      leadKleur: null,
      huidigeSlag: [],
      troef,
      declarer,
      reedsBehaaldLeider: 0,
      nogTeGaanBaseline: status0.nogTeGaanDds,
      contractDoelSlagen: 8,
    });

    const evalH5 = evalNoord.evaluaties.find(
      (e) => e.kaart.kleur === Kleur.Harten && e.kaart.rang === Rang.Vijf
    );
    expect(evalH5).toBeDefined();
    expect(evalH5?.totaalSlagenLeider).toBe(7);
    expect(evalH5?.badgeTekst).toBe('-1');
  });

  it('Situatie 1 (na uitkomst Noord ♥5, 1 kaart in lopende slag): Oost (dummy) hartenkaarten blijven op 7 slagen (-1) en springen NIET naar = (8)', () => {
    const slag1: GespeeldeSlagKaart[] = [{ speler: 'north', kaart: harten5 }];
    const displayDeal1 = verwijderKaartUitDeal(actieveDeal, 'north', harten5);

    const status1 = berekenAnalyseDdsSlagenStatus({
      actieveDeal,
      displayDeal: displayDeal1,
      troef,
      declarer,
      contractLevel,
      reedsBehaaldLeider: 0,
      reedsBehaaldVerdediging: 0,
      currentTrickCards: slag1,
      leadKleur: Kleur.Harten,
    });

    // Geen wiskundig onmogelijke sprong van 7 (-1) naar 8 (=)!
    expect(status1.nogTeGaanDds).toBe(7);
    expect(status1.totaalVerwachtLeider).toBe(7);
    expect(status1.contractVerschil).toBe(-1);
    expect(status1.contractResultaatLabel).toBe('-1');

    const evalOost = evalueerSpeelbareKaartenMetDds({
      deal: displayDeal1,
      spelerAanZet: 'east',
      leadKleur: Kleur.Harten,
      huidigeSlag: slag1,
      troef,
      declarer,
      reedsBehaaldLeider: 0,
      nogTeGaanBaseline: status1.nogTeGaanDds,
      contractDoelSlagen: 8,
    });

    const evalHT = evalOost.evaluaties.find(
      (e) =>
        e.kaart.kleur === harten10.kleur &&
        (e.kaart.rang === harten10.rang || (e.kaart.rang as string) === 'T')
    );
    const evalH7 = evalOost.evaluaties.find(
      (e) => e.kaart.kleur === harten7.kleur && e.kaart.rang === harten7.rang
    );
    const evalH2 = evalOost.evaluaties.find(
      (e) => e.kaart.kleur === harten2.kleur && e.kaart.rang === harten2.rang
    );

    // Beste kaarten van Oost mogen hoogstens 7 slagen (-1) opleveren voor leider West
    expect(evalHT?.isLegaal).toBe(true);
    expect(evalH7?.isLegaal).toBe(true);
    expect(evalH2?.isLegaal).toBe(true);

    const maxSlagenOost = Math.max(
      evalHT!.totaalSlagenLeider!,
      evalH7!.totaalSlagenLeider!,
      evalH2!.totaalSlagenLeider!
    );
    expect(maxSlagenOost).toBe(7);
    expect(evalH2?.badgeTekst).toBe('-1');

    // Niet-harten kaarten van Oost zijn illegaal wegens bekenplicht (Law 44C)
    const evalSchoppenAas = evalOost.evaluaties.find(
      (e) => e.kaart.kleur === Kleur.Schoppen && e.kaart.rang === Rang.Aas
    );
    expect(evalSchoppenAas?.isLegaal).toBe(false);
    expect(evalSchoppenAas?.badgeTekst).toBe('—');
  });

  it('Situatie 2 (2 kaarten in lopende slag: N ♥5, O ♥2): Zuid (3e hand) houdt leider op 7 slagen (-1) met ♥V of ♥H', () => {
    const slag2: GespeeldeSlagKaart[] = [
      { speler: 'north', kaart: harten5 },
      { speler: 'east', kaart: harten2 },
    ];
    let displayDeal2 = verwijderKaartUitDeal(actieveDeal, 'north', harten5);
    displayDeal2 = verwijderKaartUitDeal(displayDeal2, 'east', harten2);

    const status2 = berekenAnalyseDdsSlagenStatus({
      actieveDeal,
      displayDeal: displayDeal2,
      troef,
      declarer,
      contractLevel,
      reedsBehaaldLeider: 0,
      reedsBehaaldVerdediging: 0,
      currentTrickCards: slag2,
      leadKleur: Kleur.Harten,
    });

    expect(status2.nogTeGaanDds).toBe(7);
    expect(status2.totaalVerwachtLeider).toBe(7);
    expect(status2.contractResultaatLabel).toBe('-1');

    const evalZuid = evalueerSpeelbareKaartenMetDds({
      deal: displayDeal2,
      spelerAanZet: 'south',
      leadKleur: Kleur.Harten,
      huidigeSlag: slag2,
      troef,
      declarer,
      reedsBehaaldLeider: 0,
      nogTeGaanBaseline: status2.nogTeGaanDds,
      contractDoelSlagen: 8,
    });

    const evalHQ = evalZuid.evaluaties.find(
      (e) => e.kaart.kleur === hartenVrouw.kleur && e.kaart.rang === hartenVrouw.rang
    );
    const evalHK = evalZuid.evaluaties.find(
      (e) => e.kaart.kleur === hartenHeer.kleur && e.kaart.rang === hartenHeer.rang
    );
    const evalH4 = evalZuid.evaluaties.find(
      (e) => e.kaart.kleur === harten4.kleur && e.kaart.rang === harten4.rang
    );

    // Zuid moet in 3e hand hoog bijspelen (♥V of ♥H) om Wests ♥B te kloppen en ♥A te dwingen:
    // dat houdt West op 7 slagen (-1). Duiken met ♥4 geeft West een gratis slag met ♥B (8 slagen, =).
    expect(evalHQ?.totaalSlagenLeider).toBe(7);
    expect(evalHQ?.badgeTekst).toBe('-1');
    expect(evalHK?.totaalSlagenLeider).toBe(7);
    expect(evalHK?.badgeTekst).toBe('-1');
    expect(evalH4?.totaalSlagenLeider).toBe(8);
    expect(evalH4?.badgeTekst).toBe('=');
  });

  it('Situatie 3 (3 kaarten in lopende slag: N ♥5, O ♥2, Z ♥V): West (4e hand) haalt 7 slagen (-1) met ♥A en verliest een slag (-2) met ♥B of ♥3', () => {
    const slag3: GespeeldeSlagKaart[] = [
      { speler: 'north', kaart: harten5 },
      { speler: 'east', kaart: harten2 },
      { speler: 'south', kaart: hartenVrouw },
    ];
    let displayDeal3 = verwijderKaartUitDeal(actieveDeal, 'north', harten5);
    displayDeal3 = verwijderKaartUitDeal(displayDeal3, 'east', harten2);
    displayDeal3 = verwijderKaartUitDeal(displayDeal3, 'south', hartenVrouw);

    const status3 = berekenAnalyseDdsSlagenStatus({
      actieveDeal,
      displayDeal: displayDeal3,
      troef,
      declarer,
      contractLevel,
      reedsBehaaldLeider: 0,
      reedsBehaaldVerdediging: 0,
      currentTrickCards: slag3,
      leadKleur: Kleur.Harten,
    });

    expect(status3.nogTeGaanDds).toBe(7);
    expect(status3.totaalVerwachtLeider).toBe(7);
    expect(status3.contractResultaatLabel).toBe('-1');

    const evalWest = evalueerSpeelbareKaartenMetDds({
      deal: displayDeal3,
      spelerAanZet: 'west',
      leadKleur: Kleur.Harten,
      huidigeSlag: slag3,
      troef,
      declarer,
      reedsBehaaldLeider: 0,
      nogTeGaanBaseline: status3.nogTeGaanDds,
      contractDoelSlagen: 8,
    });

    const evalHA = evalWest.evaluaties.find(
      (e) => e.kaart.kleur === hartenAas.kleur && e.kaart.rang === hartenAas.rang
    );
    const evalHJ = evalWest.evaluaties.find(
      (e) => e.kaart.kleur === hartenBoer.kleur && e.kaart.rang === hartenBoer.rang
    );
    const evalH3 = evalWest.evaluaties.find(
      (e) => e.kaart.kleur === harten3.kleur && e.kaart.rang === harten3.rang
    );

    expect(evalHA?.totaalSlagenLeider).toBe(7);
    expect(evalHA?.badgeTekst).toBe('-1');
    expect(evalHJ?.totaalSlagenLeider).toBe(6);
    expect(evalHJ?.badgeTekst).toBe('-2');
    expect(evalH3?.totaalSlagenLeider).toBe(6);
    expect(evalH3?.badgeTekst).toBe('-2');
  });
});

describe('DDS consistentie tussen opeenvolgende slagen (reproductie 3♠ door Noord)', () => {
  const DEAL_3S_NOORD =
    'N:Q98754.A95.KQ.A6 3.6.A8762.KQJT83 KJ62.KQ.JT95.975 AT.JT87432.43.42';
  const actieveDeal = parseDealFromPbn(DEAL_3S_NOORD);
  const troef = Kleur.Schoppen;
  const declarer: Speler = 'north';
  const contractLevel = 3; // 3S -> doel = 9 slagen

  it('geeft vóór de uitkomst (♣H) én nadat Noord slag 1 met ♣A wint consistent 10 slagen (+1) en valt NIET terug naar 8 (-1)', () => {
    // 1. Vóór de uitkomst van Oost (0 slagen gespeeld)
    const statusVoorUitkomst = berekenAnalyseDdsSlagenStatus({
      actieveDeal,
      displayDeal: actieveDeal,
      troef,
      declarer,
      contractLevel,
      reedsBehaaldLeider: 0,
      reedsBehaaldVerdediging: 0,
      currentTrickCards: [],
      leadKleur: null,
    });

    // NZ missen ♠A, ♦A en een klaverenslag -> 10 slagen (+1)
    expect(statusVoorUitkomst.nogTeGaanDds).toBe(10);
    expect(statusVoorUitkomst.totaalVerwachtLeider).toBe(10);
    expect(statusVoorUitkomst.contractResultaatLabel).toBe('+1');

    // 2. Nadat slag 1 (O: ♣H, Z: ♣5, W: ♣2, N: ♣A) door Noord is gewonnen
    let dealNaSlag1 = verwijderKaartUitDeal(actieveDeal, 'east', {
      kleur: Kleur.Klaveren,
      rang: Rang.Heer,
    });
    dealNaSlag1 = verwijderKaartUitDeal(dealNaSlag1, 'south', {
      kleur: Kleur.Klaveren,
      rang: Rang.Vijf,
    });
    dealNaSlag1 = verwijderKaartUitDeal(dealNaSlag1, 'west', {
      kleur: Kleur.Klaveren,
      rang: Rang.Twee,
    });
    dealNaSlag1 = verwijderKaartUitDeal(dealNaSlag1, 'north', {
      kleur: Kleur.Klaveren,
      rang: Rang.Aas,
    });

    const statusNaSlag1 = berekenAnalyseDdsSlagenStatus({
      actieveDeal,
      displayDeal: dealNaSlag1,
      troef,
      declarer,
      contractLevel,
      reedsBehaaldLeider: 1,
      reedsBehaaldVerdediging: 0,
      currentTrickCards: [],
      leadKleur: null,
    });

    // Na het winnen van slag 1 met ♣A moet het totaal op 10 (+1) blijven (1 behaald + 9 nog te gaan)
    // en mag het absoluut NIET naar 8 (-1) springen!
    expect(statusNaSlag1.reedsBehaaldLeider).toBe(1);
    expect(statusNaSlag1.nogTeGaanDds).toBe(9);
    expect(statusNaSlag1.totaalVerwachtLeider).toBe(10);
    expect(statusNaSlag1.contractResultaatLabel).toBe('+1');

    // 3. Nadat slag 2 (N: ♠4, O: ♠3, Z: ♠B, W: ♠A) door West met ♠A is gewonnen
    let dealNaSlag2 = verwijderKaartUitDeal(dealNaSlag1, 'north', {
      kleur: Kleur.Schoppen,
      rang: Rang.Vier,
    });
    dealNaSlag2 = verwijderKaartUitDeal(dealNaSlag2, 'east', {
      kleur: Kleur.Schoppen,
      rang: Rang.Drie,
    });
    dealNaSlag2 = verwijderKaartUitDeal(dealNaSlag2, 'south', {
      kleur: Kleur.Schoppen,
      rang: Rang.Boer,
    });
    dealNaSlag2 = verwijderKaartUitDeal(dealNaSlag2, 'west', {
      kleur: Kleur.Schoppen,
      rang: Rang.Aas,
    });

    const statusNaSlag2 = berekenAnalyseDdsSlagenStatus({
      actieveDeal,
      displayDeal: dealNaSlag2,
      troef,
      declarer,
      contractLevel,
      reedsBehaaldLeider: 1,
      reedsBehaaldVerdediging: 1,
      currentTrickCards: [],
      leadKleur: null,
    });

    expect(statusNaSlag2.reedsBehaaldLeider).toBe(1);
    expect(statusNaSlag2.nogTeGaanDds).toBe(9);
    expect(statusNaSlag2.totaalVerwachtLeider).toBe(10);
    expect(statusNaSlag2.contractResultaatLabel).toBe('+1');
  });
});

describe('DDS consistentie over alle 13 slagen (reproductie 2♥ door Noord, Result 8)', () => {
  const DEAL_2H_NOORD =
    'N:52.AJ952.96.A654 643.863.432.JT72 A9.T.QJT87.KQ983 KQJT87.KQ74.AK5.';
  const actieveDeal = parseDealFromPbn(DEAL_2H_NOORD);
  const troef = Kleur.Harten;
  const declarer: Speler = 'north';
  const contractLevel = 2; // 2H -> doel = 8 slagen

  const pbnKaart = (token: string): Kaart => {
    const suitChar = token[0];
    const rankChar = token.slice(1);
    const kleurMap: Record<string, Kleur> = {
      S: Kleur.Schoppen,
      H: Kleur.Harten,
      D: Kleur.Ruiten,
      C: Kleur.Klaveren,
    };
    const rangMap: Record<string, Rang> = {
      A: Rang.Aas,
      K: Rang.Heer,
      Q: Rang.Vrouw,
      J: Rang.Boer,
      T: Rang.Tien,
      '9': Rang.Negen,
      '8': Rang.Acht,
      '7': Rang.Zeven,
      '6': Rang.Zes,
      '5': Rang.Vijf,
      '4': Rang.Vier,
      '3': Rang.Drie,
      '2': Rang.Twee,
    };
    return { kleur: kleurMap[suitChar], rang: rangMap[rankChar] };
  };

  // Exact spelverloop uit PBN ([Play "E"] ... *)
  const slagenPlay: { leider: Speler; kaarten: [Speler, string][] }[] = [
    { leider: 'east', kaarten: [['east', 'C2'], ['south', 'CK'], ['west', 'H4'], ['north', 'C4']] }, // Slag 1 -> W
    { leider: 'west', kaarten: [['west', 'DA'], ['north', 'D6'], ['east', 'D2'], ['south', 'D7']] }, // Slag 2 -> W
    { leider: 'west', kaarten: [['west', 'SK'], ['north', 'S2'], ['east', 'S3'], ['south', 'SA']] }, // Slag 3 -> S
    { leider: 'south', kaarten: [['south', 'HT'], ['west', 'H7'], ['north', 'H2'], ['east', 'H3']] }, // Slag 4 -> S
    { leider: 'south', kaarten: [['south', 'DQ'], ['west', 'DK'], ['north', 'D9'], ['east', 'D3']] }, // Slag 5 -> W
    { leider: 'west', kaarten: [['west', 'SQ'], ['north', 'S5'], ['east', 'S4'], ['south', 'S9']] }, // Slag 6 -> W
    { leider: 'west', kaarten: [['west', 'SJ'], ['north', 'H5'], ['east', 'S6'], ['south', 'D8']] }, // Slag 7 -> N
    { leider: 'north', kaarten: [['north', 'HA'], ['east', 'H6'], ['south', 'DT'], ['west', 'HQ']] }, // Slag 8 -> N
    { leider: 'north', kaarten: [['north', 'HJ'], ['east', 'H8'], ['south', 'DJ'], ['west', 'HK']] }, // Slag 9 -> W
    { leider: 'west', kaarten: [['west', 'D5'], ['north', 'H9'], ['east', 'D4'], ['south', 'C3']] }, // Slag 10 -> N
    { leider: 'north', kaarten: [['north', 'C5'], ['east', 'C7'], ['south', 'C9'], ['west', 'S7']] }, // Slag 11 -> S
    { leider: 'south', kaarten: [['south', 'CQ'], ['west', 'S8'], ['north', 'C6'], ['east', 'CT']] }, // Slag 12 -> S
    { leider: 'south', kaarten: [['south', 'C8'], ['west', 'ST'], ['north', 'CA'], ['east', 'CJ']] }, // Slag 13 -> N
  ];

  const slagWinnaars: Speler[] = [
    'west', 'west', 'south', 'south', 'west', 'west', 'north',
    'north', 'west', 'north', 'south', 'south', 'north',
  ];

  // Exacte DD-totaalverwachting aan het begin van elke slag (1 t/m 13):
  // Slag 1..8: 8 (=)
  // Slag 9 start: 8 (=) -> nadat S ♦B afgooit verliest NZ naar 7 (-1)
  // Slag 10 start: 7 (-1)
  // Slag 11 start: 7 (-1) -> nadat O ♣7 speelt i.p.v. ♣T/♣B herstelt NZ naar 8 (=)
  // Slag 12..13: 8 (=)
  const verwachtTotaalBijSlagStart = [8, 8, 8, 8, 8, 8, 8, 8, 8, 7, 7, 8, 8];

  it('geeft over alle 13 slagen (start, midden en eindspel) de exacte DD-verwachting weer en géén -2', () => {
    let curDeal: Deal = {
      north: [...actieveDeal.north],
      east: [...actieveDeal.east],
      south: [...actieveDeal.south],
      west: [...actieveDeal.west],
    };
    let behaaldLeider = 0;
    let behaaldVerdediging = 0;

    for (let t = 0; t < slagenPlay.length; t++) {
      const slag = slagenPlay[t];
      const slagStartStatus = berekenAnalyseDdsSlagenStatus({
        actieveDeal,
        displayDeal: curDeal,
        troef,
        declarer,
        contractLevel,
        reedsBehaaldLeider: behaaldLeider,
        reedsBehaaldVerdediging: behaaldVerdediging,
        currentTrickCards: [],
        leadKleur: null,
        spelerAanZet: slag.leider,
      });

      const verwachtTotaal = verwachtTotaalBijSlagStart[t];
      const verwachtLabel = verwachtTotaal === 8 ? '=' : '-1';
      expect(slagStartStatus.totaalVerwachtLeider).toBe(verwachtTotaal);
      expect(slagStartStatus.contractResultaatLabel).toBe(verwachtLabel);
      expect(slagStartStatus.contractResultaatLabel).not.toBe('-2');

      const lopendeSlag: GespeeldeSlagKaart[] = [];
      let midDeal = curDeal;
      const leadKleur = pbnKaart(slag.kaarten[0][1]).kleur;

      for (let p = 0; p < 4; p++) {
        const [sp, tok] = slag.kaarten[p];
        const kaart = pbnKaart(tok);

        // Controleer bij slag 11 (R=3) de exacte per-kaart badges van Oost (CT/CJ -> -1 optimaal, C7 -> = uitschot)
        if (t === 10 && p === 1) {
          const evalOostSlag11 = evalueerSpeelbareKaartenMetDds({
            deal: midDeal,
            spelerAanZet: 'east',
            leadKleur,
            huidigeSlag: lopendeSlag,
            troef,
            declarer,
            reedsBehaaldLeider: behaaldLeider,
            nogTeGaanBaseline: 2,
            contractDoelSlagen: 8,
          });
          const evalCT = evalOostSlag11.evaluaties.find(
            (e) => e.kaart.kleur === Kleur.Klaveren && normRang(e.kaart.rang) === 'T'
          );
          const evalC7 = evalOostSlag11.evaluaties.find(
            (e) => e.kaart.kleur === Kleur.Klaveren && normRang(e.kaart.rang) === '7'
          );
          expect(evalCT?.isOptimaal).toBe(true);
          expect(evalCT?.badgeTekst).toBe('-1');
          expect(evalC7?.isUitschot).toBe(true);
          expect(evalC7?.badgeTekst).toBe('=');
        }

        midDeal = verwijderKaartUitDeal(midDeal, sp, kaart);
        lopendeSlag.push({ speler: sp, kaart });

        if (p < 3 && t >= 6) {
          const volgendeSpeler = slag.kaarten[p + 1][0];
          const midStatus = berekenAnalyseDdsSlagenStatus({
            actieveDeal,
            displayDeal: midDeal,
            troef,
            declarer,
            contractLevel,
            reedsBehaaldLeider: behaaldLeider,
            reedsBehaaldVerdediging: behaaldVerdediging,
            currentTrickCards: lopendeSlag,
            leadKleur,
            spelerAanZet: volgendeSpeler,
          });
          let expectedMid = verwachtTotaal;
          if (t === 8 && p === 2) expectedMid = 7; // Slag 9 na Z ♦B
          if (t === 10 && p >= 1) expectedMid = 8; // Slag 11 na O ♣7
          expect(midStatus.totaalVerwachtLeider).toBe(expectedMid);
          expect(midStatus.contractResultaatLabel).toBe(expectedMid === 8 ? '=' : '-1');
        }
      }

      curDeal = midDeal;
      const winnaar = slagWinnaars[t];
      if (winnaar === 'north' || winnaar === 'south') {
        behaaldLeider += 1;
      } else {
        behaaldVerdediging += 1;
      }
    }
  });

  it('toont in BoardTable (Analysetafel) bij 2♥ door Noord aan de start, slag 8, slag 11 na ♣7 en slag 12 "=" in de DDS-balk', () => {
    clearGameHistory();
    resetAnalyse();

    const spelerEnNaarNl: Record<Speler, SpelerWindrichting> = {
      north: 'Noord',
      east: 'Oost',
      south: 'Zuid',
      west: 'West',
    };

    const slagen: CompletedTrick[] = slagenPlay.map((s, idx) => ({
      slagNummer: idx + 1,
      uitkomst: spelerEnNaarNl[s.leider],
      leadKleur: pbnKaart(s.kaarten[0][1]).kleur,
      troefKleur: Kleur.Harten,
      winnaar: spelerEnNaarNl[slagWinnaars[idx]],
      kaarten: s.kaarten.map(([sp, tok]) => ({
        speler: spelerEnNaarNl[sp],
        kaart: pbnKaart(tok),
      })),
    }));

    const game: CompletedGame = {
      id: 'repro-2h-noord-ui',
      timestamp: 1700000900000,
      boardNumber: 1,
      contract: {
        bod: { bieder: 'north', niveau: 2, kleur: 'hearts' },
        level: 2,
        suit: 'hearts',
        declarer: 'north',
        isDouble: false,
        isRedouble: false,
      },
      contractString: '2♥ door Noord',
      leider: 'Noord',
      tricksMade: 8,
      score: 110,
      vulnerability: 'None',
      isRondgepast: false,
      deal: actieveDeal,
      biedverloop: [
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Pas, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ],
      slagen,
      gever: 'Noord',
    };

    addCompletedGame(game);
    setActiveGameId(game.id);

    // Start (kaart 0/52)
    gaNaarBegin();
    const htmlStart = renderToStaticMarkup(React.createElement<BoardTableProps>(BoardTable, { initialAnalyseModus: 'trainer' }));
    expect(htmlStart).toContain('Contract 2♥ door Noord: =');
    expect(htmlStart).not.toContain('Contract 2♥ door Noord: -2');

    // Einde slag 7 / start slag 8 (R = 6) -> =
    gaNaarSlag(7, 4);
    const htmlSlag8 = renderToStaticMarkup(React.createElement<BoardTableProps>(BoardTable, { initialAnalyseModus: 'trainer' }));
    expect(htmlSlag8).toContain('Contract 2♥ door Noord: =');

    // Slag 11, zet 2 (na N ♣5 en O ♣7 -> Zuid aan zet met C9/CQ voor 8 slagen =)
    gaNaarSlag(11, 2);
    const htmlSlag11NaC7 = renderToStaticMarkup(React.createElement<BoardTableProps>(BoardTable, { initialAnalyseModus: 'trainer' }));
    expect(htmlSlag11NaC7).toContain('Contract 2♥ door Noord: =');
    expect(htmlSlag11NaC7).toMatch(/Aan de beurt:\s*<strong[^>]*>Zuid<\/strong>/);

    // Einde slag 11 / start slag 12 -> =
    gaNaarSlag(11, 4);
    const htmlSlag12 = renderToStaticMarkup(React.createElement<BoardTableProps>(BoardTable, { initialAnalyseModus: 'trainer' }));
    expect(htmlSlag12).toContain('Contract 2♥ door Noord: =');
  });
});


