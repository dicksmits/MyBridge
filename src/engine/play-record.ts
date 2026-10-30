import type { Kaart, Kleur, Rang, Speler } from '../types/play';
import type { GespeeldeKaart, GespeeldeSlag, Speelverloop } from '../types/play-record';
import { determineSlagWinnaar, volgendeSpeler } from './play';

// Law 44: Sequence and Procedure of Play
// Law 44A (Lead to a Trick): first card of play is the opening lead
// Law 44B: Subsequent Plays — each player plays in turn, 4 cards = 1 trick
// Law 44C: Requirement to Follow Suit — must follow suit if possible
// Law 44D: Inability to Follow Suit — may play any card if void in lead suit
// Law 44E (Tricks Containing Trumps): highest trump wins
// Law 44F (Tricks Not Containing Trumps): highest card of suit led wins
// Law 44G (Lead to Next Trick): winner of previous trick leads next
// Bron: WBF Laws of Duplicate Bridge 2017, Law 44

const GELDIGE_RANGEN: ReadonlySet<string> = new Set([
  'A',
  'K',
  'Q',
  'J',
  'T',
  '9',
  '8',
  '7',
  '6',
  '5',
  '4',
  '3',
  '2',
]);

const SPELERS: readonly Speler[] = ['north', 'south', 'east', 'west'] as const;

/**
 * Converteert een kaartcode string (bijv. "SK", "H10", "D7", "CA") naar een typed Kaart.
 * Gooit RangeError bij ongeldige syntaxis of onbekende kleur/rang conform B10.
 */
export function parseKaartCode(code: string): Kaart {
  const trimmed = code.trim();
  if (trimmed.length < 2) {
    throw new RangeError(`Ongeldige kaartcode: "${code}"`);
  }

  const kleurChar = trimmed[0].toUpperCase();
  let kleur: Kleur;
  if (kleurChar === 'S') {
    kleur = 'schoppen';
  } else if (kleurChar === 'H') {
    kleur = 'harten';
  } else if (kleurChar === 'D') {
    kleur = 'ruiten';
  } else if (kleurChar === 'C') {
    kleur = 'klaveren';
  } else {
    throw new RangeError(`Onbekende kleur in kaartcode: "${code}"`);
  }

  let rangStr = trimmed.slice(1).toUpperCase();
  if (rangStr === '10') {
    rangStr = 'T';
  }

  if (!GELDIGE_RANGEN.has(rangStr)) {
    throw new RangeError(`Onbekende rang in kaartcode: "${code}"`);
  }

  return {
    kleur,
    rang: rangStr as Rang,
  };
}

/**
 * Normaliseert een speler-aanduiding ('N'|'S'|'E'|'W' of 'north'|'south'|'east'|'west') naar Speler.
 */
function normaliseerSpeler(spelerInput: string): Speler {
  const lower = spelerInput.trim().toLowerCase();
  if (lower === 'n' || lower === 'north') return 'north';
  if (lower === 's' || lower === 'south') return 'south';
  if (lower === 'e' || lower === 'east') return 'east';
  if (lower === 'w' || lower === 'west') return 'west';
  throw new Error(`Ongeldige speler-aanduiding: "${spelerInput}"`);
}

/**
 * Bepaalt de kolomvolgorde (4 spelers) behorende bij een Play-tag.
 * In PBN 2.1 specificatie (sectie 3.5.2) bepaalt de tagwaarde de eerste kolom,
 * waarna de kolommen met de klok mee volgen:
 * - [Play "E"] -> East, South, West, North
 * - [Play "N"] -> North, East, South, West
 * - [Play "S"] -> South, West, North, East
 * - [Play "W"] -> West, North, East, South
 */
function getKolomVolgorde(eersteKolomSpeler: Speler): [Speler, Speler, Speler, Speler] {
  const k0 = eersteKolomSpeler;
  const k1 = volgendeSpeler(k0);
  const k2 = volgendeSpeler(k1);
  const k3 = volgendeSpeler(k2);
  return [k0, k1, k2, k3];
}

/**
 * Parset een PBN Play-tag en de bijbehorende speelregels.
 *
 * Ondersteunt twee aanroepen:
 * 1. parsePlayTags(volledigePbnPlayTekst)
 * 2. parsePlayTags(tagWaarde, speelRegels)
 *
 * Ondersteunt ook '-' dash-notatie voor niet-gespeelde/geclaimde kaarten conform PBN 2.1.
 *
 * @returns Kaarten per speler in volgorde van gespeelde slagen: Record<Speler, Kaart[]>
 */
export function parsePlayTags(
  playTagOrText: string,
  extraLines?: string[] | string
): Record<Speler, Kaart[]> {
  const result: Record<Speler, Kaart[]> = {
    north: [],
    south: [],
    east: [],
    west: [],
  };

  let leaderSpeler: Speler | undefined;
  const linesToProcess: string[] = [];

  // Check of playTagOrText een tag [Play "..."] bevat
  const tagMatch = /\[Play\s+"([^"]+)"\]/i.exec(playTagOrText);
  if (tagMatch) {
    leaderSpeler = normaliseerSpeler(tagMatch[1]);
    const lines = playTagOrText.split(/\r?\n/);
    let afterTag = false;
    for (const l of lines) {
      if (tagMatch[0] && l.includes(tagMatch[0])) {
        afterTag = true;
        continue;
      }
      if (afterTag) {
        const trimmed = l.trim();
        // Als een nieuwe PBN-tag begint, stop met deze play-sectie
        if (trimmed.startsWith('[')) {
          break;
        }
        linesToProcess.push(trimmed);
      }
    }
  } else {
    // playTagOrText is de pure tagwaarde (bijv. "E" of "north")
    leaderSpeler = normaliseerSpeler(playTagOrText);
    if (extraLines) {
      if (Array.isArray(extraLines)) {
        linesToProcess.push(...extraLines);
      } else {
        linesToProcess.push(...extraLines.split(/\r?\n/));
      }
    }
  }

  if (!leaderSpeler) {
    throw new Error(`Geen geldige Play-tag of leider gevonden in: "${playTagOrText}"`);
  }

  const kolommen = getKolomVolgorde(leaderSpeler);

  // Verwerk de regels token voor token
  let stopGevonden = false;
  const verzameldeTokens: string[] = [];

  for (const line of linesToProcess) {
    if (stopGevonden) break;
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith(';')) continue;

    // Verwijder inline commentaren { ... }
    const zonderComments = trimmed.replace(/\{[^}]*\}/g, '').trim();

    const tokens = zonderComments.split(/\s+/).filter(Boolean);
    for (const t of tokens) {
      if (t === '*') {
        stopGevonden = true;
        break;
      }
      if (t.startsWith(';') || t.startsWith('{')) {
        break; // rest van de regel is commentaar
      }
      verzameldeTokens.push(t);
    }
  }

  // De tokens worden in viertallen toegewezen aan de kolommen
  for (let i = 0; i < verzameldeTokens.length; i += 4) {
    const chunk = verzameldeTokens.slice(i, i + 4);
    for (let c = 0; c < chunk.length; c++) {
      const speler = kolommen[c];
      const kaartCode = chunk[c];
      // Als kaartCode '-' is, skip deze en ga naar volgende speler
      if (kaartCode === '-' || kaartCode === '') {
        // Markering voor claim/niet-gespeeld — niet in result opnemen
        continue;
      }
      const kaart = parseKaartCode(kaartCode);
      result[speler].push(kaart);
    }
  }

  return result;
}

/**
 * Reconstrueert de chronologische speelvolgorde van slagen conform WBF Law 44.
 *
 * // Law 44A (Lead to a Trick): first card of play is the opening lead
// Law 44B: Subsequent Plays — each player plays in turn, 4 cards = 1 trick
// Law 44C: Requirement to Follow Suit — must follow suit if possible
// Law 44D: Inability to Follow Suit — may play any card if void in lead suit
// Law 44E (Tricks Containing Trumps): highest trump wins
// Law 44F (Tricks Not Containing Trumps): highest card of lead suit wins
// Law 44G (Lead to Next Trick): winner of previous trick leads next
 *
 * Ondersteunt volledige verlopen (13 slagen) alsook partiële verlopen / claims.
 *
 * @param eersteLeider Speler die uitkomt naar slag 1 (Law 44A)
 * @param handen Initiële kaarten in de hand van elke speler
 * @param gespeeldeKaarten Gespeelde kaarten per speler in slagvolgorde (PBN kolommen)
 * @param troef Eventuele troefkleur (undefined bij Sans Atout)
 * @returns Speelverloop met gereconstrueerde slagen, winnaars en telling
 */
export function reconstrueerSlagen(
  eersteLeider: Speler | 'N' | 'S' | 'E' | 'W',
  handen: Record<Speler, Kaart[]>,
  gespeeldeKaarten: Record<Speler, Kaart[]>,
  troef?: Kleur
): Speelverloop {
  const leider = normaliseerSpeler(eersteLeider);

  // Valideer dat alle spelers aanwezig zijn
  for (const s of SPELERS) {
    if (!handen[s]) {
      throw new Error(`Hand ontbreekt voor speler: ${s}`);
    }
    if (!gespeeldeKaarten[s]) {
      throw new Error(`Gespeelde kaarten ontbreken voor speler: ${s}`);
    }
  }

  // Bepaal maximaal aantal slagen over alle spelers (max 13)
  const maxSlagen = Math.max(
    gespeeldeKaarten.north.length,
    gespeeldeKaarten.south.length,
    gespeeldeKaarten.east.length,
    gespeeldeKaarten.west.length
  );

  if (maxSlagen > 13) {
    throw new RangeError(`Meer dan 13 slagen gespeeld: ${maxSlagen}`);
  }

  // Maak ongemuteerde werkkopieën van de spelerhanden (B10: geen mutatie van input)
  const beschikbareHanden: Record<Speler, Kaart[]> = {
    north: [...handen.north],
    south: [...handen.south],
    east: [...handen.east],
    west: [...handen.west],
  };

  const slagen: GespeeldeSlag[] = [];
  let huidigeLeider: Speler = leider;

  for (let slagIdx = 0; slagIdx < maxSlagen; slagIdx++) {
    const slagNummer = slagIdx + 1;

    // // Law 44A: Uitkomst door huidigeLeider
    // // Law 44B: Beurtvolgorde met de klok mee (4 kaarten = 1 slag)
    const p0 = huidigeLeider;
    const p1 = volgendeSpeler(p0);
    const p2 = volgendeSpeler(p1);
    const p3 = volgendeSpeler(p2);
    const speelVolgorde: [Speler, Speler, Speler, Speler] = [p0, p1, p2, p3];

    const kaartenInSlag: GespeeldeKaart[] = [];

    for (const speler of speelVolgorde) {
      const gespeeldeKaart = gespeeldeKaarten[speler][slagIdx];
      if (!gespeeldeKaart) {
        // Speler heeft geen kaart meer in deze slag (claim / dash / partiële slag)
        continue;
      }

      // Valideer dat deze kaart daadwerkelijk in de initiële hand van de speler zat
      const handIndex = beschikbareHanden[speler].findIndex(
        (k) => k.kleur === gespeeldeKaart.kleur && k.rang === gespeeldeKaart.rang
      );

      if (handIndex === -1) {
        throw new Error(
          `Speler ${speler} speelt kaart ${gespeeldeKaart.kleur} ${gespeeldeKaart.rang} die niet (meer) in de hand aanwezig is`
        );
      }

      // Verwijder uit beschikbare kaarten
      beschikbareHanden[speler].splice(handIndex, 1);

      kaartenInSlag.push({ speler, kaart: gespeeldeKaart });
    }

    // Als er geen enkele kaart gespeeld is in deze slag, stoppen we
    if (kaartenInSlag.length === 0) {
      break;
    }

    // Bepaal de voorgespeelde kleur vanaf de eerste daadwerkelijk gespeelde kaart
    const voorgespeeldeKleur = kaartenInSlag[0].kaart.kleur;

    // // Law 44E (Tricks Containing Trumps): highest trump wins
    // // Law 44F (Tricks Not Containing Trumps): highest card of lead suit wins
    const slagMap: {
      north: Kaart | null;
      south: Kaart | null;
      east: Kaart | null;
      west: Kaart | null;
    } = {
      north: null,
      south: null,
      east: null,
      west: null,
    };
    for (const { speler, kaart } of kaartenInSlag) {
      slagMap[speler] = kaart;
    }

    const winnaarResult = determineSlagWinnaar(slagMap, voorgespeeldeKleur, troef);
    const isPartieel = kaartenInSlag.length < 4;

    slagen.push({
      slagNummer,
      leider: huidigeLeider,
      kaarten: kaartenInSlag,
      winnaar: winnaarResult.winnaar,
      winnendeKaart: winnaarResult.winnendeKaart,
      reden: winnaarResult.reden,
      partieel: isPartieel,
    });

    // // Law 44G: Winnaar van de slag leidt de volgende slag
    huidigeLeider = winnaarResult.winnaar;
  }

  let ns = 0;
  let ew = 0;
  for (const s of slagen) {
    if (s.winnaar === 'north' || s.winnaar === 'south') {
      ns++;
    } else {
      ew++;
    }
  }

  const isVolledig = slagen.length === 13 && slagen.every((s) => s.kaarten.length === 4);

  return {
    eersteLeider: leider,
    troef,
    slagen,
    volledig: isVolledig,
    slagenPerPartij: { ns, ew },
    geclaimd: !isVolledig && slagen.length > 0,
  };
}

