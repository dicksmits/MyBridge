/**
 * Sessie 93 — Extractie en verificatie van Sectie B (Grondregels).
 * Pure functies: geen I/O, geen DOM, deterministisch en platformonafhankelijk.
 */

const BEGIN_TAG = '<!-- BEGIN SECTIE_B -->';
const END_TAG = '<!-- END SECTIE_B -->';

/**
 * Normaliseert regeleinden naar LF (\n) en trimt witruimte aan begin en einde.
 * Garandeert precies één afsluitende newline indien de tekst niet leeg is.
 */
function normaliseerTekst(tekst: string): string {
  const lfTekst = tekst.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const getrimd = lfTekst.trim();
  if (getrimd.length === 0) {
    return '';
  }
  return `${getrimd}\n`;
}

/**
 * Geeft de tekst tussen de BEGIN- en END-markering terug, zonder de markeringsregels zelf.
 * Regeleinden genormaliseerd naar \n, geen witruimte aan begin en einde, precies één afsluitende newline.
 *
 * Gooit een Error bij:
 * - ontbrekende BEGIN
 * - ontbrekende END
 * - END vóór BEGIN
 * - meer dan één BEGIN of END
 */
export function extractSectieB(protocolMd: string): string {
  const lfProtocol = protocolMd.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  const beginCount = (lfProtocol.match(new RegExp(BEGIN_TAG, 'g')) ?? []).length;
  const endCount = (lfProtocol.match(new RegExp(END_TAG, 'g')) ?? []).length;

  if (beginCount === 0) {
    throw new Error(`Ontbrekende markering: "${BEGIN_TAG}" niet gevonden in protocol.`);
  }

  if (endCount === 0) {
    throw new Error(`Ontbrekende markering: "${END_TAG}" niet gevonden in protocol.`);
  }

  if (beginCount > 1) {
    throw new Error(`Meerdere BEGIN-markeringen gevonden: ${beginCount}x "${BEGIN_TAG}".`);
  }

  if (endCount > 1) {
    throw new Error(`Meerdere END-markeringen gevonden: ${endCount}x "${END_TAG}".`);
  }

  const beginIndex = lfProtocol.indexOf(BEGIN_TAG);
  const endIndex = lfProtocol.indexOf(END_TAG);

  if (endIndex < beginIndex) {
    throw new Error(`Ongeldige volgorde: END vóór BEGIN gedetecteerd in protocol.`);
  }

  const contentTussenTags = lfProtocol.slice(beginIndex + BEGIN_TAG.length, endIndex);
  return normaliseerTekst(contentTussenTags);
}

/**
 * Controleert of de geëxtraheerde Sectie B uit het protocol exact overeenkomt met de geleverde SECTIE_B.md tekst.
 * Beide worden genormaliseerd qua CRLF en begin/eind-witruimte.
 */
export function isInSync(protocolMd: string, sectieBMd: string): boolean {
  try {
    const extracted = extractSectieB(protocolMd);
    const normalizedTarget = normaliseerTekst(sectieBMd);
    return extracted === normalizedTarget;
  } catch {
    return false;
  }
}
