import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

import { parsePBN, parseHand } from '../src/engine/pbn';
import { dealerForBoard, vulnerabilityForBoard } from '../src/engine/dealer';
import { parseCall, extractFinalContract } from '../src/engine/bidding';
import {
  volgendeSpeler,
  voltooideSlag,
  kanVolgenMetKleur,
  rangWaarde,
} from '../src/engine/play';
import { calculateScore } from '../src/engine/scoring';

import type { PbnDeal } from '../src/types/pbn';
import type { Kaart, Kleur, Rang, Speler, SlagSpeelbeurt } from '../src/types/play';
import type { BodKleur, FinalContract } from '../src/types/bidding';
import type { Vulnerability } from '../src/types/dealer';

// Law 2: The duplicate boards — markings for dealer and vulnerability
// Law 19: Doubling and redoubling — affects scoring but not contract
// Law 22: Auction concluded — 3 consecutive passes after a call
// Law 40: Partnership understandings — declarer determination
// Law 44: Sequence and Procedure of Play
// Law 44A: Lead to a Trick
// Law 44B: Subsequent Plays — clockwise turn, 4 cards = 1 trick
// Law 44C: Requirement to Follow Suit
// Law 44D: Inability to Follow Suit
// Law 44E: Tricks Containing Trumps — highest trump wins
// Law 44F: Tricks Not Containing Trumps — highest card of suit led wins
// Law 44G: Lead to Next Trick — winner of last trick leads next
// Law 77: Duplicate Bridge Scoring Table

/**
 * Converteert PBN hand parsing ({ s, h, d, c }) naar Kaart[] array.
 */
function handStringsToKaarten(parsed: { s: string; h: string; d: string; c: string }): Kaart[] {
  const kaarten: Kaart[] = [];
  const suits: Array<{ key: 's' | 'h' | 'd' | 'c'; kleur: Kleur }> = [
    { key: 's', kleur: 'schoppen' },
    { key: 'h', kleur: 'harten' },
    { key: 'd', kleur: 'ruiten' },
    { key: 'c', kleur: 'klaveren' },
  ];

  for (const { key, kleur } of suits) {
    for (const r of parsed[key]) {
      kaarten.push({ kleur, rang: r as Rang });
    }
  }

  return kaarten;
}

/**
 * Mapt BodKleur naar slagenspel Kleur (of undefined voor NT).
 */
function contractSuitNaarTroef(suit: BodKleur): Kleur | undefined {
  switch (suit) {
    case 'spades':
      return 'schoppen';
    case 'hearts':
      return 'harten';
    case 'diamonds':
      return 'ruiten';
    case 'clubs':
      return 'klaveren';
    case 'notrump':
      return undefined;
  }
}

/**
 * Converteert PBN dealer string ('N'|'S'|'E'|'W') naar Speler enum ('north'|'south'|'east'|'west').
 */
function pbnDealerToSpeler(dealer: 'N' | 'S' | 'E' | 'W'): Speler {
  switch (dealer) {
    case 'N':
      return 'north';
    case 'S':
      return 'south';
    case 'E':
      return 'east';
    case 'W':
      return 'west';
  }
}

/**
 * Converteert PBN auction biedingen naar BiedCall[] met automatische beurtvolgorde.
 */
function parseAuctionCalls(bids: string[], opener: Speler): ReturnType<typeof parseCall>[] {
  let currentSpeler = opener;
  const calls: ReturnType<typeof parseCall>[] = [];

  for (const bidStr of bids) {
    const call = parseCall(bidStr, currentSpeler);
    calls.push(call);
    currentSpeler = volgendeSpeler(currentSpeler);
  }

  return calls;
}

/**
 * Simuleert het spelen van 13 slagen met een deterministische speelstrategie conform Law 44.
 *
 * Strategie:
 * - Voorspeler: kiest laagste kaart in hand (laagste rangwaarde).
 * - Volgende spelers:
 *   - Indien kan bekennen (Law 44C): laagste kaart in voorgespeelde kleur.
 *   - Indien renonce (Law 44D): laagste kaart in gehele hand.
 */
function simuleer13Slagen(
  hands: Record<Speler, Kaart[]>,
  contract: FinalContract
): {
  tricksWon: { north: number; south: number; east: number; west: number };
  nsTricks: number;
  ewTricks: number;
  declarerTricks: number;
} {
  // Kopieer handen zodat invoer puur blijft
  const playerHands: Record<Speler, Kaart[]> = {
    north: [...hands.north],
    south: [...hands.south],
    east: [...hands.east],
    west: [...hands.west],
  };

  const troef = contractSuitNaarTroef(contract.suit);

  // Law 44A: Uitkomst naar slag 1 wordt gedaan door de speler links van de leider
  let leader: Speler = volgendeSpeler(contract.declarer);

  const tricksWon = { north: 0, south: 0, east: 0, west: 0 };

  for (let trickNum = 1; trickNum <= 13; trickNum++) {
    const trickPlays: SlagSpeelbeurt[] = [];

    // 1. Voorspeler leidt (Law 44A)
    const leaderHand = playerHands[leader];
    expect(leaderHand.length).toBe(14 - trickNum);

    // Kies laagste kaart in hand als opening
    leaderHand.sort((a, b) => rangWaarde(a.rang) - rangWaarde(b.rang));
    const leadCard = leaderHand.shift()!;
    trickPlays.push({ speler: leader, kaart: leadCard });

    const voorgespeeldeKleur = leadCard.kleur;
    let currentSpeler = volgendeSpeler(leader);

    // 2. Volgende 3 spelers spelen conform Law 44B/C/D
    for (let p = 0; p < 3; p++) {
      const currentHand = playerHands[currentSpeler];
      expect(currentHand.length).toBe(14 - trickNum);

      let chosenCard: Kaart;

      if (kanVolgenMetKleur(currentHand, voorgespeeldeKleur)) {
        // Law 44C: Requirement to follow suit — filter op voorgespeelde kleur en kies laagste
        const suitCards = currentHand.filter((c) => c.kleur === voorgespeeldeKleur);
        suitCards.sort((a, b) => rangWaarde(a.rang) - rangWaarde(b.rang));
        chosenCard = suitCards[0];
      } else {
        // Law 44D: Inability to follow suit — renonce: kies laagste kaart in hand
        currentHand.sort((a, b) => rangWaarde(a.rang) - rangWaarde(b.rang));
        chosenCard = currentHand[0];
      }

      // Verwijder gekozen kaart uit hand
      const cardIdx = currentHand.findIndex(
        (c) => c.kleur === chosenCard.kleur && c.rang === chosenCard.rang
      );
      currentHand.splice(cardIdx, 1);

      trickPlays.push({ speler: currentSpeler, kaart: chosenCard });
      currentSpeler = volgendeSpeler(currentSpeler);
    }

    // 3. Slag voltooien en winnaar bepalen (Law 44E / Law 44F)
    const slag = voltooideSlag(trickPlays, troef);
    tricksWon[slag.winnaar]++;

    // Law 44G: Winnaar van de slag leidt de volgende slag
    leader = slag.winnaar;
  }

  const nsTricks = tricksWon.north + tricksWon.south;
  const ewTricks = tricksWon.east + tricksWon.west;
  const isDeclarerNs = contract.declarer === 'north' || contract.declarer === 'south';
  const declarerTricks = isDeclarerNs ? nsTricks : ewTricks;

  return {
    tricksWon,
    nsTricks,
    ewTricks,
    declarerTricks,
  };
}

describe('MyBridge End-to-End Pipeline Integration', () => {
  // =========================================================================
  // Testgeval 1: Volledige deterministische pipeline op een inline mini-fixture
  // =========================================================================
  it('1) Inline pipeline: PBN -> Bidding -> Dealer/Vul -> 13 Slagen -> Law 77 Scoring', () => {
    // Mini-fixture PBN met board 1 (Dealer N, None vul)
    const miniPbn = `
[Event "Integration Mini Match"]
[Site "Amsterdam"]
[Date "2026.10.28"]
[Board "1"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:AKQJ.AKQ.AKQ.AKQ 5432.543.543.543 9876.876.876.876 T.JT92.JT92.JT92"]
[Auction "N"]
7NT Pass Pass Pass
`;

    // 1. PBN Parsing
    const deals = parsePBN(miniPbn);
    expect(deals).toHaveLength(1);
    const deal = deals[0];

    // 2. Board metadata & Law 2 verificatie
    expect(deal.board).toBe(1);
    const expectedDealer = dealerForBoard(deal.board!);
    const expectedVul = vulnerabilityForBoard(deal.board!);
    expect(deal.dealer).toBe(expectedDealer);
    expect(expectedDealer).toBe('N');
    expect(expectedVul).toBe('None');

    // 3. Hands parsing & verificatie
    const hands: Record<Speler, Kaart[]> = {
      north: handStringsToKaarten(parseHand(deal.hands.north)),
      east: handStringsToKaarten(parseHand(deal.hands.east)),
      south: handStringsToKaarten(parseHand(deal.hands.south)),
      west: handStringsToKaarten(parseHand(deal.hands.west)),
    };
    expect(hands.north).toHaveLength(13);
    expect(hands.east).toHaveLength(13);
    expect(hands.south).toHaveLength(13);
    expect(hands.west).toHaveLength(13);

    // 4. Bidding & FinalContract extractie (Law 19, Law 22, Law 40)
    expect(deal.bids).toBeDefined();
    const auctionOpener = pbnDealerToSpeler(deal.dealer!);
    const parsedCalls = parseAuctionCalls(deal.bids!, auctionOpener);
    const contract = extractFinalContract(parsedCalls);

    expect(contract.declarer).toBe('north');
    expect(contract.level).toBe(7);
    expect(contract.suit).toBe('notrump');
    expect(contract.isDouble).toBe(false);

    // 5. Slagenspel simulatie conform Law 44
    // Noord heeft alle topkaarten (AKQJ in schoppen, AKQ in andere 3 kleuren = 13 zekere slagen)
    const playResult = simuleer13Slagen(hands, contract);
    expect(playResult.nsTricks + playResult.ewTricks).toBe(13);
    expect(playResult.declarerTricks).toBe(13);

    // 6. Law 77 Duplicate Bridge score berekening
    const score = calculateScore(contract, playResult.declarerTricks, expectedVul);
    expect(score.contractMade).toBe(true);
    expect(score.tricksDifference).toBe(0);
    // 7NT niet-kwetsbaar: 40 + 6*30 = 220 trickScore, 300 gameBonus, 1000 groot slem bonus = 1520
    expect(score.breakdown.trickScore).toBe(220);
    expect(score.breakdown.gameBonus).toBe(300);
    expect(score.breakdown.slamBonus).toBe(1000);
    expect(score.score).toBe(1520);
    expect(score.nsScore).toBe(1520);
    expect(score.ewScore).toBe(-1520);
  });

  // =========================================================================
  // Testgeval 2: Echte PBN fixture optimum_play.pbn (Cap Gemini World Top)
  // =========================================================================
  it('2) Fixture optimum_play.pbn: parseert toernooibord 16, veiling 5CX en valideert Law 77 score NS +550', () => {
    const fixturePath = path.resolve(__dirname, 'fixtures/optimum_play.pbn');
    const content = fs.readFileSync(fixturePath, 'latin1');

    const deals = parsePBN(content);
    expect(deals).toHaveLength(1);
    const deal = deals[0];

    // Board 16 Law 2 controle: Dealer W, Vulnerable EW
    expect(deal.board).toBe(16);
    expect(dealerForBoard(16)).toBe('W');
    expect(vulnerabilityForBoard(16)).toBe('EW');
    expect(deal.dealer).toBe('W');
    expect(deal.vulnerable).toBe('EW');

    // Extract auction calls: veiling start bij Dealer W
    expect(deal.bids).toBeDefined();
    // Auction in optimum_play.pbn: 2D 3C 4H 5C Pass Pass X Pass Pass Pass
    const calls = parseAuctionCalls(deal.bids!.slice(0, 10), 'west');
    const contract = extractFinalContract(calls);

    expect(contract.level).toBe(5);
    expect(contract.suit).toBe('clubs');
    expect(contract.declarer).toBe('north');
    expect(contract.isDouble).toBe(true);
    expect(contract.isRedouble).toBe(false);

    // Result tag is "NS 11" (11 slagen gemaakt door NS)
    const expectedTricks = 11;
    const scoreResult = calculateScore(contract, expectedTricks, deal.vulnerable as Vulnerability);

    // 5CX niet-kwetsbaar gemaakt:
    // Trick score: 5 * 20 * 2 = 200
    // Game bonus: 300
    // Insult bonus: 50
    // Totaal: +550 (overeenkomend met [Score "NS +550"])
    expect(scoreResult.contractMade).toBe(true);
    expect(scoreResult.score).toBe(550);
    expect(scoreResult.nsScore).toBe(550);
    expect(scoreResult.ewScore).toBe(-550);

    // Valideer tags uit PBN
    const scoreTag = deal.tags.find((t) => t.name === 'SCORE');
    expect(scoreTag?.value).toBe('NS +550');
    const resultTag = deal.tags.find((t) => t.name === 'RESULT');
    expect(resultTag?.value).toBe('NS 11');
  });

  // =========================================================================
  // Testgeval 3: Fixture optimum_result.pbn: bulk parsing, Law 2 rotatie en Law 77 validatie
  // =========================================================================
  it('3) Fixture optimum_result.pbn: bulk validatie van 99 deals tegen Law 2 rotatie en Law 77 scores', () => {
    const fixturePath = path.resolve(__dirname, 'fixtures/optimum_result.pbn');
    const content = fs.readFileSync(fixturePath, 'latin1');

    const deals = parsePBN(content);
    expect(deals.length).toBeGreaterThanOrEqual(90);

    // Valideer alle deals tegen WBF Law 2 dealer- en kwetsbaarheidsrotatie
    for (const deal of deals) {
      if (deal.board !== undefined && deal.board > 0) {
        const expectedDealer = dealerForBoard(deal.board);
        const expectedVul = vulnerabilityForBoard(deal.board);

        expect(deal.dealer).toBe(expectedDealer);
        expect(deal.vulnerable).toBe(expectedVul);
      }
    }

    // Valideer board 1 hand en optimum score berekening
    const board1 = deals.find((d) => d.board === 1);
    expect(board1).toBeDefined();

    // Handen moeten parsebaar zijn
    const northHand = parseHand(board1!.hands.north);
    const southHand = parseHand(board1!.hands.south);
    expect(northHand.s.length + northHand.h.length + northHand.d.length + northHand.c.length).toBe(13);
    expect(southHand.s.length + southHand.h.length + southHand.d.length + southHand.c.length).toBe(13);

    // Valideer scoring berekening voor een representatief contract op Board 1
    // Board 1: None vulnerable. Stel contract is 3NT gemaakt met 9 slagen door North
    const sampleContract: FinalContract = {
      bod: { bieder: 'north', niveau: 3, kleur: 'notrump' },
      declarer: 'north',
      level: 3,
      suit: 'notrump',
      isDouble: false,
      isRedouble: false,
    };
    const contractScore = calculateScore(sampleContract, 9, board1!.vulnerable as Vulnerability);
    expect(contractScore.score).toBe(400); // 3NT non-vul: 100 + 300 = 400
  });
});
