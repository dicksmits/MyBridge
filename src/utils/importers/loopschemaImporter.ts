/**
 * Loopschema-Importer & Converter voor het NBB-rekenprogramma formaat en JSON.
 *
 * Referenties:
 * - Law 80A1 (Arrangement of Tables)
 * - Law 80D (Movement of Boards and Contestants)
 */

import { genereerHowellSchema } from '../../engine/howell-movements';
import { genereerMitchellSchema } from '../../engine/pair-movements';
import { genereerMultiplexNbb93Schema } from '../../engine/multiplex-nbb93-movements';
import type { OndersteundeTaal } from '../../i18n';

export type LoopschemaType = 'howell' | 'mitchell' | 'multiplex' | 'aangepast';

export type PaarRichting = 'NZ' | 'OW';

/**
 * Geeft een botsingsvrije paarsleutel terug:
 * - Mitchell: `NZ-1`..`NZ-N` en `OW-1`..`OW-N` (geen overlap tussen beide lijnen).
 * - Howell / Multiplex / aangepast: `P-1`, `P-2`, ...
 */
export function maakPaarSleutel(
  type: LoopschemaType,
  paarNummer: number,
  richting: PaarRichting
): string {
  if (!Number.isInteger(paarNummer) || paarNummer < 1) {
    throw new RangeError(
      `Ongeldig paarnummer voor paarsleutel: ${paarNummer}. Verwacht een geheel getal >= 1.`
    );
  }
  if (type === 'mitchell') {
    return `${richting}-${paarNummer}`;
  }
  return `P-${paarNummer}`;
}

/**
 * Formatteert het zichtbare paarlabel in NL, EN of FR.
 */
export function maakPaarLabel(
  type: LoopschemaType,
  paarNummer: number,
  richting: PaarRichting,
  taal: OndersteundeTaal = 'nl'
): string {
  if (!Number.isInteger(paarNummer) || paarNummer < 1) {
    throw new RangeError(
      `Ongeldig paarnummer voor paarlabel: ${paarNummer}. Verwacht een geheel getal >= 1.`
    );
  }
  if (type === 'mitchell') {
    const dirLabel =
      taal === 'en'
        ? richting === 'NZ'
          ? 'NS'
          : 'EW'
        : taal === 'fr'
        ? richting === 'NZ'
          ? 'NS'
          : 'EO'
        : richting;
    return `${dirLabel} ${paarNummer}`;
  }
  const prefix = taal === 'en' ? 'Pair' : taal === 'fr' ? 'Paire' : 'Paar';
  return `${prefix} ${paarNummer}`;
}

export interface LoopschemaTafel {
  tafelNummer: number;
  nsPaar: number | null;
  ewPaar: number | null;
  spelSetNummer: number | null;
  serieLetter?: string;
  spellenLabel?: string;
  borden: number[];
  isDoorgeeftafel?: boolean;
}

export interface LoopschemaRonde {
  rondeNummer: number;
  tafels: LoopschemaTafel[];
  stilzitPaar?: number;
}

export interface LoopschemaMetadata {
  qf?: number;
  qo?: number;
  bronFormaat?: 'json' | 'nbb';
}

export interface LoopschemaData {
  id: string;
  naam: string;
  lijn?: string;
  type: LoopschemaType;
  aantalParen: number;
  aantalTafels: number;
  aantalRonden: number;
  aantalSpelgroepen: number;
  spellenPerRonde: number;
  ronden: LoopschemaRonde[];
  metadata?: LoopschemaMetadata;
}

export interface PaarLoopbriefjeRegel {
  rondeNummer: number;
  tafelNummer: number | null;
  richting: 'NZ' | 'OW' | 'Stilzit';
  tegenstanderPaar: number | null;
  spelSetNummer: number | null;
  serieLetter?: string;
  spellenLabel: string;
  borden: number[];
}

function maakLoopschemaId(naam: string, aantalTafels: number, aantalRonden: number): string {
  const slug = naam
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `loopschema-${slug || 'club'}-${aantalTafels}t-${aantalRonden}r`;
}

function berekenBordenVoorSpelSet(spelSetNummer: number, spellenPerRonde: number): number[] {
  const start = (spelSetNummer - 1) * spellenPerRonde + 1;
  const borden: number[] = [];
  for (let b = 0; b < spellenPerRonde; b++) {
    borden.push(start + b);
  }
  return borden;
}

function maakSpellenLabel(
  borden: number[],
  spelSetNummer: number | null,
  serieLetter?: string
): string {
  const groepLetter =
    serieLetter ??
    (spelSetNummer !== null && spelSetNummer >= 1 && spelSetNummer <= 26
      ? String.fromCharCode(64 + spelSetNummer)
      : undefined);

  if (borden.length > 0) {
    const eerste = borden[0];
    const laatste = borden[borden.length - 1];
    const bereik = eerste === laatste ? `${eerste}` : `${eerste}–${laatste}`;
    return groepLetter ? `Groep ${groepLetter} (spellen ${bereik})` : `Spellen ${bereik}`;
  }
  if (groepLetter) {
    return `Groep ${groepLetter}`;
  }
  if (spelSetNummer !== null) {
    return `Groep ${spelSetNummer}`;
  }
  return 'Doorgeeftafel';
}

/**
 * Herkent of een aangeleverde tekst een loopschema (.json of NBB-rekenprogramma formaat) is,
 * zodat het niet ten onrechte als een kaartspelbestand (PBN, LIN, RRS, DLM) wordt verwerkt.
 */
export function isLoopschemaBestand(tekst: string): boolean {
  const trimmed = tekst.trim();
  if (!trimmed) return false;

  // Uitsluiten van PBN, LIN en RRS kaartspelbestanden
  if (
    /\[(Board|Deal|Vulnerability|Dealer|ScoreTable)\s+"/i.test(trimmed) ||
    /(^|\|)(md|qx|vg|rs)\|/i.test(trimmed) ||
    /(^|\n)(fr10|dl10|cm10)\|/i.test(trimmed)
  ) {
    return false;
  }

  // 1. JSON loopschema detectie
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      if (
        parsed &&
        typeof parsed === 'object' &&
        Array.isArray(parsed.ronden) &&
        (typeof parsed.aantalTafels === 'number' ||
          typeof parsed.aantalRonden === 'number' ||
          parsed.schemaType === 'loopschema')
      ) {
        return true;
      }
    } catch {
      return false;
    }
    return false;
  }

  // 2. Compact NBB-rekenprogramma formaat: header "<paren> <tafels> <ronden> <spelgroepen> [type]"
  const regels = trimmed
    .split(/\r?\n/)
    .map((r) => r.trim())
    .filter((r) => r.length > 0 && !r.startsWith('#') && !r.startsWith('//'));

  for (const regel of regels.slice(0, 5)) {
    if (
      /^\d+\s+\d+\s+\d+\s+\d+(?:\s+(?:Howell|Mitchell|Multiplex|Aangepast|[A-Za-z0-9_-]+))?(?:\s+\d+)?$/i.test(
        regel
      )
    ) {
      // Controleer of er ook ten minste één regel met NZ-OW paar-koppelingen (bijv. "1-2 A") volgt
      const heeftKoppelingRegel = regels.some((r) =>
        /(?:^|\s)(?:\d+\s*-\s*\d+|doorgeef|--)\s+[A-Za-z0-9-]+/i.test(r)
      );
      if (heeftKoppelingRegel) return true;
    }
  }

  // 3. Uitgeschreven NBB-rekenprogramma tabel/tekst-export (Ronde X + Tafel Y: NZ ... OW ...)
  const heeftRondeKop = /(?:^|\n)\s*Ronde\s+\d+/i.test(trimmed);
  const heeftTafelPaarRegel =
    /Tafel\s+\d+.*(?:NZ\s*\d+|(?:\d+\s*-\s*\d+)).*(?:Spel|Groep|\d+\s*-\s*\d+)/i.test(trimmed);

  return heeftRondeKop && heeftTafelPaarRegel;
}

/**
 * Valideert en normaliseert een geparseerd LoopschemaData object.
 * Gooit een duidelijke Nederlandstalige Error bij ontbrekende of inconsistente gegevens.
 */
export function valideerLoopschemaData(raw: unknown): LoopschemaData {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Ongeldig loopschema: hoofdstructuur moet een object zijn.');
  }

  const obj = raw as Record<string, unknown>;
  const naam = typeof obj.naam === 'string' ? obj.naam.trim() : '';
  if (!naam) {
    throw new Error('Ongeldig loopschema: veld "naam" ontbreekt of is leeg.');
  }

  // Law 80A1 (Arrangement of Tables): controleer tafel- en ronde-aantallen
  const aantalTafels = Number(obj.aantalTafels);
  if (!Number.isInteger(aantalTafels) || aantalTafels < 1) {
    throw new Error(
      `Ongeldig loopschema "${naam}": "aantalTafels" moet een positief geheel getal zijn.`
    );
  }

  const aantalRonden = Number(obj.aantalRonden);
  if (!Number.isInteger(aantalRonden) || aantalRonden < 1) {
    throw new Error(
      `Ongeldig loopschema "${naam}": "aantalRonden" moet een positief geheel getal zijn.`
    );
  }

  const spellenPerRonde =
    obj.spellenPerRonde !== undefined ? Number(obj.spellenPerRonde) : 4;
  if (!Number.isInteger(spellenPerRonde) || spellenPerRonde < 1) {
    throw new Error(
      `Ongeldig loopschema "${naam}": "spellenPerRonde" moet een positief geheel getal zijn.`
    );
  }

  if (!Array.isArray(obj.ronden) || obj.ronden.length === 0) {
    throw new Error(`Ongeldig loopschema "${naam}": "ronden" moet een niet-lege lijst zijn.`);
  }

  if (obj.ronden.length !== aantalRonden) {
    throw new Error(
      `Ongeldig loopschema "${naam}": aantal ronden (${aantalRonden}) komt niet overeen met het aantal items in "ronden" (${obj.ronden.length}).`
    );
  }

  const rawType = typeof obj.type === 'string' ? obj.type.toLowerCase() : 'aangepast';
  const type: LoopschemaType =
    rawType === 'howell' || rawType === 'mitchell' || rawType === 'multiplex'
      ? rawType
      : 'aangepast';

  let hoogstePaar = typeof obj.aantalParen === 'number' ? obj.aantalParen : aantalTafels * 2;
  let hoogsteSpelSet =
    typeof obj.aantalSpelgroepen === 'number' ? obj.aantalSpelgroepen : aantalRonden;

  // Law 80D (Movement of Boards and Contestants): valideer elke ronde en tafelkoppeling
  const genormaliseerdeRonden: LoopschemaRonde[] = obj.ronden.map((rRaw, idx) => {
    if (!rRaw || typeof rRaw !== 'object') {
      throw new Error(`Ongeldige gegevens in ronde ${idx + 1}.`);
    }
    const rObj = rRaw as Record<string, unknown>;
    const rondeNummer =
      typeof rObj.rondeNummer === 'number' && Number.isInteger(rObj.rondeNummer)
        ? rObj.rondeNummer
        : idx + 1;

    if (!Array.isArray(rObj.tafels) || rObj.tafels.length === 0) {
      throw new Error(`Inconsistente rondegegevens in ronde ${rondeNummer}: geen tafels opgegeven.`);
    }

    const gezieneParenInRonde = new Set<number>();
    const gezieneTafelsInRonde = new Set<number>();

    const tafels: LoopschemaTafel[] = rObj.tafels.map((tRaw, tIdx) => {
      if (!tRaw || typeof tRaw !== 'object') {
        throw new Error(
          `Inconsistente tafelgegevens in ronde ${rondeNummer}, tafel ${tIdx + 1}.`
        );
      }
      const tObj = tRaw as Record<string, unknown>;
      const tafelNummer =
        typeof tObj.tafelNummer === 'number' && Number.isInteger(tObj.tafelNummer)
          ? tObj.tafelNummer
          : tIdx + 1;

      if (gezieneTafelsInRonde.has(tafelNummer)) {
        throw new Error(
          `Inconsistente rondegegevens in ronde ${rondeNummer}: tafel ${tafelNummer} komt meerdere keren voor.`
        );
      }
      gezieneTafelsInRonde.add(tafelNummer);

      const isDoorgeeftafel = Boolean(tObj.isDoorgeeftafel ?? tObj.isDoorgeefTafel);
      if (isDoorgeeftafel || (tObj.nsPaar === null && tObj.ewPaar === null)) {
        return {
          tafelNummer,
          nsPaar: null,
          ewPaar: null,
          spelSetNummer: null,
          spellenLabel: 'Doorgeeftafel',
          borden: [],
          isDoorgeeftafel: true,
        };
      }

      const nsPaar = Number(tObj.nsPaar);
      const ewPaar = Number(tObj.ewPaar);
      if (!Number.isInteger(nsPaar) || nsPaar < 1 || !Number.isInteger(ewPaar) || ewPaar < 1) {
        throw new Error(
          `Inconsistente tafelgegevens in ronde ${rondeNummer}, tafel ${tafelNummer}: "nsPaar" en "ewPaar" moeten positieve gehele getallen zijn.`
        );
      }

      // In een 1-lijn schema (Howell/Multiplex/Aangepast) mag een paar niet tegen zichzelf spelen
      // en mag hetzelfde paarnummer niet op twee tafels tegelijk zitten in dezelfde ronde.
      if (type !== 'mitchell') {
        if (nsPaar === ewPaar) {
          throw new Error(
            `Inconsistente rondegegevens in ronde ${rondeNummer}, tafel ${tafelNummer}: paar ${nsPaar} kan niet tegen zichzelf spelen.`
          );
        }
        if (gezieneParenInRonde.has(nsPaar)) {
          throw new Error(
            `Inconsistente rondegegevens in ronde ${rondeNummer}: paar ${nsPaar} komt meerdere keren voor in dezelfde ronde.`
          );
        }
        if (gezieneParenInRonde.has(ewPaar)) {
          throw new Error(
            `Inconsistente rondegegevens in ronde ${rondeNummer}: paar ${ewPaar} komt meerdere keren voor in dezelfde ronde.`
          );
        }
        gezieneParenInRonde.add(nsPaar);
        gezieneParenInRonde.add(ewPaar);
      }

      hoogstePaar = Math.max(hoogstePaar, nsPaar, ewPaar);

      const serieLetter =
        typeof tObj.serieLetter === 'string' && tObj.serieLetter.trim()
          ? tObj.serieLetter.trim().toUpperCase()
          : undefined;

      let spelSetNummer: number | null =
        typeof tObj.spelSetNummer === 'number' && Number.isInteger(tObj.spelSetNummer)
          ? tObj.spelSetNummer
          : serieLetter && serieLetter.length === 1 && serieLetter >= 'A' && serieLetter <= 'Z'
          ? serieLetter.charCodeAt(0) - 64
          : null;

      let borden: number[] = [];
      if (Array.isArray(tObj.borden) && tObj.borden.length > 0) {
        borden = tObj.borden
          .map((b) => Number(b))
          .filter((b) => Number.isInteger(b) && b >= 1);
      } else if (spelSetNummer !== null && spelSetNummer >= 1) {
        borden = berekenBordenVoorSpelSet(spelSetNummer, spellenPerRonde);
      }

      if (spelSetNummer === null && borden.length > 0) {
        spelSetNummer = Math.floor((borden[0] - 1) / spellenPerRonde) + 1;
      }

      if (spelSetNummer !== null) {
        hoogsteSpelSet = Math.max(hoogsteSpelSet, spelSetNummer);
      }

      const spellenLabel =
        typeof tObj.spellenLabel === 'string' && tObj.spellenLabel.trim()
          ? tObj.spellenLabel.trim()
          : maakSpellenLabel(borden, spelSetNummer, serieLetter);

      return {
        tafelNummer,
        nsPaar,
        ewPaar,
        spelSetNummer,
        ...(serieLetter ? { serieLetter } : {}),
        spellenLabel,
        borden,
        isDoorgeeftafel: false,
      };
    });

    const stilzitPaar =
      typeof rObj.stilzitPaar === 'number' && Number.isInteger(rObj.stilzitPaar)
        ? rObj.stilzitPaar
        : undefined;

    return {
      rondeNummer,
      tafels,
      ...(stilzitPaar !== undefined ? { stilzitPaar } : {}),
    };
  });

  const lijn =
    typeof obj.lijn === 'string' && obj.lijn.trim() ? obj.lijn.trim().toUpperCase() : undefined;
  const id =
    typeof obj.id === 'string' && obj.id.trim()
      ? obj.id.trim()
      : maakLoopschemaId(naam, aantalTafels, aantalRonden);

  const rawMeta =
    obj.metadata && typeof obj.metadata === 'object'
      ? (obj.metadata as Record<string, unknown>)
      : undefined;

  return {
    id,
    naam,
    ...(lijn ? { lijn } : {}),
    type,
    aantalParen: hoogstePaar,
    aantalTafels,
    aantalRonden,
    aantalSpelgroepen: hoogsteSpelSet,
    spellenPerRonde,
    ronden: genormaliseerdeRonden,
    metadata: {
      ...(typeof rawMeta?.qf === 'number' ? { qf: rawMeta.qf } : {}),
      ...(typeof rawMeta?.qo === 'number' ? { qo: rawMeta.qo } : {}),
      bronFormaat: rawMeta?.bronFormaat === 'nbb' ? 'nbb' : 'json',
    },
  };
}

/**
 * Parset en valideert een JSON-loopschema.
 */
export function valideerLoopschemaJson(
  jsonTekst: string,
  taal: OndersteundeTaal = 'nl'
): LoopschemaData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonTekst);
  } catch {
    if (taal === 'en') {
      throw new Error('Invalid JSON movement schema: check JSON syntax.');
    }
    if (taal === 'fr') {
      throw new Error('Schéma de mouvement JSON non valide : vérifiez la syntaxe JSON.');
    }
    throw new Error('Ongeldig JSON-loopschema: controleer de JSON-syntaxis.');
  }
  return valideerLoopschemaData(parsed);
}

export function parseLoopschemaJson(
  jsonTekst: string,
  taal: OndersteundeTaal = 'nl'
): LoopschemaData {
  return valideerLoopschemaJson(jsonTekst, taal);
}

function parseSpelGroepToken(
  token: string,
  spellenPerRonde: number
): { spelSetNummer: number | null; serieLetter?: string; borden: number[] } {
  const schoneToken = token.trim().replace(/^[([{\s]+|[)\]}\s]+$/g, '');
  if (!schoneToken || schoneToken === '-' || /^doorgeef/i.test(schoneToken)) {
    return { spelSetNummer: null, borden: [] };
  }

  // Range zoals "1-4" of "Spellen 5-8" of "Spel 9 t/m 12"
  const rangeMatch = /(\d+)\s*(?:-|–|t\/m)\s*(\d+)/i.exec(schoneToken);
  if (rangeMatch) {
    const start = parseInt(rangeMatch[1], 10);
    const eind = parseInt(rangeMatch[2], 10);
    if (start >= 1 && eind >= start) {
      const borden: number[] = [];
      for (let b = start; b <= eind; b++) {
        borden.push(b);
      }
      const aantal = borden.length || spellenPerRonde;
      const spelSetNummer = Math.floor((start - 1) / aantal) + 1;
      const serieLetter =
        spelSetNummer >= 1 && spelSetNummer <= 26
          ? String.fromCharCode(64 + spelSetNummer)
          : undefined;
      return { spelSetNummer, serieLetter, borden };
    }
  }

  // Enkele serieletter zoals "A", "B", "Groep C"
  const letterMatch = /^(?:Groep\s+|Serie\s+)?([A-Za-z])$/i.exec(schoneToken);
  if (letterMatch) {
    const serieLetter = letterMatch[1].toUpperCase();
    const spelSetNummer = serieLetter.charCodeAt(0) - 64;
    return {
      spelSetNummer,
      serieLetter,
      borden: berekenBordenVoorSpelSet(spelSetNummer, spellenPerRonde),
    };
  }

  // Enkel groepsnummer zoals "1", "2", "Groep 3"
  const numMatch = /^(?:Groep\s+|Set\s+)?(\d+)$/i.exec(schoneToken);
  if (numMatch) {
    const spelSetNummer = parseInt(numMatch[1], 10);
    const serieLetter =
      spelSetNummer >= 1 && spelSetNummer <= 26
        ? String.fromCharCode(64 + spelSetNummer)
        : undefined;
    return {
      spelSetNummer,
      serieLetter,
      borden: berekenBordenVoorSpelSet(spelSetNummer, spellenPerRonde),
    };
  }

  return { spelSetNummer: 1, serieLetter: 'A', borden: berekenBordenVoorSpelSet(1, spellenPerRonde) };
}

/**
 * Parset een NBB-rekenprogramma loopschema bestand:
 * - Variant A: Compact NBB-schemaformaat (`<paren> <tafels> <ronden> <spelgroepen> [type] [spellenPerRonde]` + `NZ-OW Groep` per ronde + optioneel `Qf`/`Qo`).
 * - Variant B: Uitgeschreven NBB-rekenprogramma tabel/rapport (`Ronde 1` + `Tafel 1: NZ 1 - OW 2 (Spellen 1-4)`).
 */
export function parseLoopschemaNbb(
  nbbTekst: string,
  taal: OndersteundeTaal = 'nl'
): LoopschemaData {
  const ruweRegels = nbbTekst
    .split(/\r?\n/)
    .map((r) => r.trim())
    .filter((r) => r.length > 0 && !r.startsWith('#') && !r.startsWith('//'));

  if (ruweRegels.length === 0) {
    if (taal === 'en') {
      throw new Error('Invalid NBB movement schema: file is empty.');
    }
    if (taal === 'fr') {
      throw new Error('Schéma NBB non valide : le fichier est vide.');
    }
    throw new Error('Ongeldig NBB-loopschema: het bestand is leeg.');
  }

  let naam = 'NBB Club Loopschema';
  let lijn: string | undefined;
  let spellenPerRonde = 4;
  let qf: number | undefined;
  let qo: number | undefined;

  // Check metadata-regels (Naam, Lijn, Spellen per ronde, Qf, Qo)
  for (const r of ruweRegels) {
    const naamMatch = /^(?:Naam|Loopschema|Toernooi)\s*:\s*(.+)$/i.exec(r);
    if (naamMatch) {
      naam = naamMatch[1].trim();
    }
    const lijnMatch = /(?:^Lijn\s*:\s*|-\s*([A-Z])-Lijn)/i.exec(r);
    if (lijnMatch) {
      lijn = (lijnMatch[1] ?? r.replace(/^Lijn\s*:\s*/i, '').trim()).charAt(0).toUpperCase();
    }
    const spellenMatch = /^Spellen\s+per\s+(?:ronde|groep)\s*:\s*(\d+)/i.exec(r);
    if (spellenMatch) {
      spellenPerRonde = parseInt(spellenMatch[1], 10);
    }
    const qfMatch = /^Qf\s*[:=]?\s*([\d.,]+)/i.exec(r);
    if (qfMatch) {
      qf = parseFloat(qfMatch[1].replace(',', '.'));
    }
    const qoMatch = /^Qo\s*[:=]?\s*([\d.,]+)/i.exec(r);
    if (qoMatch) {
      qo = parseFloat(qoMatch[1].replace(',', '.'));
    }
  }

  // Controleer op Variant A (Compacte NBB headerregel: "<paren> <tafels> <ronden> <spelgroepen> [type] [spellenPerRonde]")
  const compactHeaderIdx = ruweRegels.findIndex((r) =>
    /^\d+\s+\d+\s+\d+\s+\d+(?:\s+[A-Za-z0-9_-]+)?(?:\s+\d+)?$/.test(r)
  );

  if (compactHeaderIdx !== -1) {
    const headerDelen = ruweRegels[compactHeaderIdx].split(/\s+/);
    const aantalParen = parseInt(headerDelen[0], 10);
    const aantalTafels = parseInt(headerDelen[1], 10);
    const aantalRonden = parseInt(headerDelen[2], 10);
    const aantalSpelgroepen = parseInt(headerDelen[3], 10);
    const rawTypeStr = (headerDelen[4] ?? 'aangepast').toLowerCase();
    if (headerDelen[5] && /^\d+$/.test(headerDelen[5])) {
      spellenPerRonde = parseInt(headerDelen[5], 10);
    }

    const type: LoopschemaType = rawTypeStr.includes('howell')
      ? 'howell'
      : rawTypeStr.includes('mitchell')
      ? 'mitchell'
      : rawTypeStr.includes('multiplex')
      ? 'multiplex'
      : 'aangepast';

    const ronden: LoopschemaRonde[] = [];
    const rondeRegels = ruweRegels.slice(compactHeaderIdx + 1).filter(
      (r) => !/^(?:Qf|Qo|Naam|Lijn|Spellen)\b/i.test(r)
    );

    for (let rIdx = 0; rIdx < rondeRegels.length && ronden.length < aantalRonden; rIdx++) {
      const regel = rondeRegels[rIdx].replace(/^R(?:onde)?\s*\d+\s*[:|-]?\s*/i, '');
      const paarGroepRegex = /(\d+\s*-\s*\d+|0\s*-\s*0|--|doorgeef)\s+([A-Za-z0-9-]+)/gi;
      const tafels: LoopschemaTafel[] = [];
      let match: RegExpExecArray | null;
      let tNr = 1;

      while ((match = paarGroepRegex.exec(regel)) !== null) {
        const paarDeel = match[1].replace(/\s+/g, '');
        const groepDeel = match[2].trim();

        if (paarDeel === '0-0' || paarDeel === '--' || /^doorgeef/i.test(paarDeel)) {
          tafels.push({
            tafelNummer: tNr++,
            nsPaar: null,
            ewPaar: null,
            spelSetNummer: null,
            spellenLabel: 'Doorgeeftafel',
            borden: [],
            isDoorgeeftafel: true,
          });
        } else {
          const [nsStr, ewStr] = paarDeel.split('-');
          const nsPaar = parseInt(nsStr, 10);
          const ewPaar = parseInt(ewStr, 10);
          const groepInfo = parseSpelGroepToken(groepDeel, spellenPerRonde);
          tafels.push({
            tafelNummer: tNr++,
            nsPaar,
            ewPaar,
            spelSetNummer: groepInfo.spelSetNummer,
            ...(groepInfo.serieLetter ? { serieLetter: groepInfo.serieLetter } : {}),
            spellenLabel: maakSpellenLabel(
              groepInfo.borden,
              groepInfo.spelSetNummer,
              groepInfo.serieLetter
            ),
            borden: groepInfo.borden,
            isDoorgeeftafel: false,
          });
        }
      }

      if (tafels.length > 0) {
        ronden.push({
          rondeNummer: ronden.length + 1,
          tafels,
        });
      }
    }

    return valideerLoopschemaData({
      naam,
      lijn,
      type,
      aantalParen,
      aantalTafels,
      aantalRonden,
      aantalSpelgroepen,
      spellenPerRonde,
      ronden,
      metadata: {
        ...(qf !== undefined ? { qf } : {}),
        ...(qo !== undefined ? { qo } : {}),
        bronFormaat: 'nbb',
      },
    });
  }

  // Variant B: Uitgeschreven NBB-rekenprogramma tabel/rapport met "Ronde X" en "Tafel Y: ..."
  if (
    naam === 'NBB Club Loopschema' &&
    !/^(?:Ronde|Tafel|Spellen|Naam|Lijn)\b/i.test(ruweRegels[0])
  ) {
    naam = ruweRegels[0];
  }

  const ronden: LoopschemaRonde[] = [];
  let huidigeRonde: LoopschemaRonde | null = null;

  for (const regel of ruweRegels) {
    const rondeMatch = /^Ronde\s+(\d+)/i.exec(regel);
    if (rondeMatch) {
      if (huidigeRonde && huidigeRonde.tafels.length > 0) {
        ronden.push(huidigeRonde);
      }
      huidigeRonde = {
        rondeNummer: parseInt(rondeMatch[1], 10),
        tafels: [],
      };
      continue;
    }

    const tafelMatch =
      /^Tafel\s+(\d+)\s*[:|-]?\s*(?:NZ\s*)?(\d+)\s*(?:-|vs\.?|tegen)\s*(?:OW\s*)?(\d+)\s*(?:\(([^)]+)\)|(.+))?$/i.exec(
        regel
      );
    if (tafelMatch) {
      if (!huidigeRonde) {
        huidigeRonde = { rondeNummer: 1, tafels: [] };
      }
      const tafelNummer = parseInt(tafelMatch[1], 10);
      const nsPaar = parseInt(tafelMatch[2], 10);
      const ewPaar = parseInt(tafelMatch[3], 10);
      const groepRaw = (tafelMatch[4] ?? tafelMatch[5] ?? '1').trim();
      const groepInfo = parseSpelGroepToken(groepRaw, spellenPerRonde);
      if (groepInfo.borden.length > 0) {
        spellenPerRonde = groepInfo.borden.length;
      }

      huidigeRonde.tafels.push({
        tafelNummer,
        nsPaar,
        ewPaar,
        spelSetNummer: groepInfo.spelSetNummer,
        ...(groepInfo.serieLetter ? { serieLetter: groepInfo.serieLetter } : {}),
        spellenLabel: maakSpellenLabel(
          groepInfo.borden,
          groepInfo.spelSetNummer,
          groepInfo.serieLetter
        ),
        borden: groepInfo.borden,
        isDoorgeeftafel: false,
      });
    }
  }

  if (huidigeRonde && huidigeRonde.tafels.length > 0) {
    ronden.push(huidigeRonde);
  }

  if (ronden.length === 0) {
    throw new Error(
      'Ongeldig NBB-loopschema: geen geldige ronde- en tafelregels gevonden in het bestand.'
    );
  }

  const aantalTafels = Math.max(...ronden.map((r) => r.tafels.length));

  return valideerLoopschemaData({
    naam,
    lijn,
    type: 'aangepast',
    aantalTafels,
    aantalRonden: ronden.length,
    spellenPerRonde,
    ronden,
    metadata: {
      ...(qf !== undefined ? { qf } : {}),
      ...(qo !== undefined ? { qo } : {}),
      bronFormaat: 'nbb',
    },
  });
}

/**
 * Importeert en parset een JSON- of NBB-rekenprogramma loopschema bestand met taalspecifieke foutmeldingen.
 */
export function importeerLoopschemaUitTekst(
  tekst: string,
  taal: OndersteundeTaal = 'nl'
): LoopschemaData {
  const trimmed = tekst.trim();
  if (!trimmed) {
    if (taal === 'en') {
      throw new Error('Please enter a valid movement schema (.json or NBB text format, empty file provided).');
    }
    if (taal === 'fr') {
      throw new Error('Veuillez saisir un schéma de mouvement valide (.json ou format texte NBB, fichier vide fourni).');
    }
    throw new Error('Voer een geldig loopschema (.json of NBB-tekstformaat) in.');
  }
  if (trimmed.startsWith('{')) {
    return valideerLoopschemaJson(trimmed, taal);
  }
  return parseLoopschemaNbb(trimmed, taal);
}

/**
 * Parset automatisch een JSON- of NBB-rekenprogramma loopschema bestand.
 */
export function parseLoopschema(
  tekst: string,
  taal: OndersteundeTaal = 'nl'
): LoopschemaData {
  return importeerLoopschemaUitTekst(tekst, taal);
}

/**
 * Exporteert een LoopschemaData object naar geformatteerde JSON.
 */
export function exporteerLoopschemaNaarJson(schema: LoopschemaData): string {
  return JSON.stringify(schema, null, 2);
}

/**
 * Exporteert een LoopschemaData object naar het compacte NBB-rekenprogramma tekstformaat.
 */
export function exporteerLoopschemaNaarNbbTekst(schema: LoopschemaData): string {
  const regels: string[] = [
    `# MyBridge NBB Loopschema Export`,
    `Naam: ${schema.naam}`,
    `${schema.aantalParen} ${schema.aantalTafels} ${schema.aantalRonden} ${schema.aantalSpelgroepen} ${schema.type} ${schema.spellenPerRonde}`,
  ];

  for (const ronde of schema.ronden) {
    const cellen = ronde.tafels.map((t) => {
      if (t.isDoorgeeftafel || t.nsPaar === null || t.ewPaar === null) {
        return `0-0 -`;
      }
      const groepCode =
        t.serieLetter ??
        (t.spelSetNummer !== null ? String.fromCharCode(64 + t.spelSetNummer) : 'A');
      return `${t.nsPaar}-${t.ewPaar} ${groepCode}`;
    });
    regels.push(cellen.join('  '));
  }

  if (schema.metadata?.qf !== undefined) {
    regels.push(`Qf: ${schema.metadata.qf}`);
  }
  if (schema.metadata?.qo !== undefined) {
    regels.push(`Qo: ${schema.metadata.qo}`);
  }

  return regels.join('\n') + '\n';
}

/**
 * Genereert het persoonlijke loopbriefje per ronde voor een specifiek paarnummer.
 */
export function genereerPaarLoopbriefje(
  schema: LoopschemaData,
  paarNummer: number
): PaarLoopbriefjeRegel[] {
  return schema.ronden.map((ronde) => {
    for (const tafel of ronde.tafels) {
      if (tafel.isDoorgeeftafel) continue;
      if (tafel.nsPaar === paarNummer) {
        return {
          rondeNummer: ronde.rondeNummer,
          tafelNummer: tafel.tafelNummer,
          richting: 'NZ',
          tegenstanderPaar: tafel.ewPaar,
          spelSetNummer: tafel.spelSetNummer,
          ...(tafel.serieLetter ? { serieLetter: tafel.serieLetter } : {}),
          spellenLabel:
            tafel.spellenLabel ??
            maakSpellenLabel(tafel.borden, tafel.spelSetNummer, tafel.serieLetter),
          borden: tafel.borden,
        };
      }
      if (tafel.ewPaar === paarNummer) {
        return {
          rondeNummer: ronde.rondeNummer,
          tafelNummer: tafel.tafelNummer,
          richting: 'OW',
          tegenstanderPaar: tafel.nsPaar,
          spelSetNummer: tafel.spelSetNummer,
          ...(tafel.serieLetter ? { serieLetter: tafel.serieLetter } : {}),
          spellenLabel:
            tafel.spellenLabel ??
            maakSpellenLabel(tafel.borden, tafel.spelSetNummer, tafel.serieLetter),
          borden: tafel.borden,
        };
      }
    }

    return {
      rondeNummer: ronde.rondeNummer,
      tafelNummer: null,
      richting: 'Stilzit',
      tegenstanderPaar: null,
      spelSetNummer: null,
      spellenLabel: 'Stilzitronde',
      borden: [],
    };
  });
}

/**
 * Converteert een van de ingebouwde standaardbewegingsschema's (Howell, Mitchell, Multiplex NBB '93)
 * naar een volwaardig LoopschemaData object.
 */
export function converteerStandaardBewegingNaarLoopschema(
  bewegingType: 'howell' | 'mitchell' | 'multiplex-nbb-93',
  aantalTafels: number,
  spellenPerRonde = 4
): LoopschemaData {
  const ruweRondes =
    bewegingType === 'mitchell'
      ? genereerMitchellSchema(aantalTafels)
      : bewegingType === 'howell'
      ? genereerHowellSchema(aantalTafels)
      : genereerMultiplexNbb93Schema(aantalTafels * 2);

  const naam =
    bewegingType === 'mitchell'
      ? `Mitchell (${aantalTafels} tafels)`
      : bewegingType === 'howell'
      ? `Howell (${aantalTafels} tafels)`
      : `Multiplex NBB '93 (${aantalTafels * 2} paren)`;

  const ronden: LoopschemaRonde[] = ruweRondes.map((r) => ({
    rondeNummer: r.rondeNummer,
    tafels: r.tafels.map((t) => {
      const isDoorgeeftafel = Boolean(
        t.isDoorgeeftafel ?? ('isDoorgeefTafel' in t ? t.isDoorgeefTafel : undefined)
      );
      if (isDoorgeeftafel || t.nsPaar === undefined || t.ewPaar === undefined) {
        return {
          tafelNummer: t.tafelNummer,
          nsPaar: null,
          ewPaar: null,
          spelSetNummer: null,
          spellenLabel: 'Doorgeeftafel',
          borden: [],
          isDoorgeeftafel: true,
        };
      }
      const setNr = t.spelSetNummer ?? 1;
      const borden = berekenBordenVoorSpelSet(setNr, spellenPerRonde);
      return {
        tafelNummer: t.tafelNummer,
        nsPaar: t.nsPaar,
        ewPaar: t.ewPaar,
        spelSetNummer: setNr,
        ...(t.serieLetter ? { serieLetter: t.serieLetter } : {}),
        spellenLabel: maakSpellenLabel(borden, setNr, t.serieLetter),
        borden,
        isDoorgeeftafel: false,
      };
    }),
  }));

  return valideerLoopschemaData({
    naam,
    type: bewegingType === 'multiplex-nbb-93' ? 'multiplex' : bewegingType,
    aantalParen: aantalTafels * 2,
    aantalTafels,
    aantalRonden: ronden.length,
    spellenPerRonde,
    ronden,
  });
}
