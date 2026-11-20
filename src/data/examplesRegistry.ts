/**
 * Sessie 176: Centrale Examples Registry voor offline-first en HTTPS-gebruik.
 * Bundelt alle voorbeeldsystemen, voorbeeldtoernooien en voorbeeld-PBN's
 * rechtstreeks in de Vite-client bundle zodat gebruikers zonder lokale
 * bestandsmap op schijf alle data direct kunnen inladen en downloaden.
 */

import bridgeTvJsonRaw from '../../examples/bridge-tv/bridge-tv.json';
import precisionJsonRaw from '../../examples/precision/precision.json';
import parenVoorbeeldPbnRaw from '../../examples/tournaments/voorbeeld-paren-clubavond.pbn?raw';
import viertallenVoorbeeldPbnRaw from '../../examples/tournaments/voorbeeld-viertallen-imp.pbn?raw';
import { resolveBiedTekst, type BiedSysteem, type BiedTekstVeld } from '../engine/biddingSchema';

export interface ExampleBiedSysteemInfo {
  readonly id: string;
  readonly naam: string;
  readonly titel: string;
  readonly korteBeschrijving: string;
  readonly versie?: string;
  readonly attributie?: BiedTekstVeld;
  readonly data: BiedSysteem;
  readonly jsonString: string;
  readonly bestandsnaam: string;
}

export interface ExampleTournamentInfo {
  readonly id: string;
  readonly naam: string;
  readonly type: 'paren' | 'viertallen';
  readonly formaat: 'pbn';
  readonly pbnRaw: string;
  readonly bestandsnaam: string;
  readonly beschrijving: string;
}

export interface ExamplePbnWorkshopInfo {
  readonly id: string;
  readonly naam: string;
  readonly pbnRaw: string;
  readonly bestandsnaam: string;
  readonly beschrijving: string;
}

const bridgeTvSysteem = bridgeTvJsonRaw as unknown as BiedSysteem;
const precisionSysteem = precisionJsonRaw as unknown as BiedSysteem;

export const VOORBEELD_BIEDSYSTEMEN: readonly ExampleBiedSysteemInfo[] = [
  {
    id: 'modern-standard-precision',
    naam:
      resolveBiedTekst(precisionSysteem.naam, 'nl') ||
      'Modern Standard Precision (Sterke 1♣)',
    titel: 'Modern Standard Precision (Sterke 1♣, C.C. Wei 1969)',
    korteBeschrijving:
      'Sterke 1♣ (16+), begrensde 1-openingen (11–15), 1SA (14–16), 2♦ 4-4-1-4 drie-kleurenspel en 3-talige C.C. Wei attributie.',
    versie: precisionSysteem.versie ?? '1.0',
    attributie: precisionSysteem.attributie ?? precisionSysteem.metadata?.attributie,
    data: precisionSysteem,
    jsonString: JSON.stringify(precisionJsonRaw, null, 2),
    bestandsnaam: 'precision.json',
  },
  {
    id: 'bridge-tv-v1-12',
    naam:
      resolveBiedTekst(bridgeTvSysteem.naam, 'nl') ||
      'BridgeTV Standaard Hoog',
    titel: 'BridgeTV Standaard Hoog (v1.12)',
    korteBeschrijving:
      '5-kaart hoog, 1SA (15–17), 2♣ sterk, Muiderberg 2♥/2♠ en 1e/3e/5e + laag-aan tegenspelafspraken.',
    versie: bridgeTvSysteem.versie ?? '1.12',
    attributie: bridgeTvSysteem.attributie ?? bridgeTvSysteem.metadata?.attributie,
    data: bridgeTvSysteem,
    jsonString: JSON.stringify(bridgeTvJsonRaw, null, 2),
    bestandsnaam: 'bridge-tv.json',
  },
];

export const VOORBEELD_TOERNOOIEN: readonly ExampleTournamentInfo[] = [
  {
    id: 'voorbeeld-paren-clubavond',
    naam: 'Voorbeeld Parencompetitie (Clubavond)',
    type: 'paren',
    formaat: 'pbn',
    pbnRaw: parenVoorbeeldPbnRaw,
    bestandsnaam: 'voorbeeld-paren-clubavond.pbn',
    beschrijving:
      'Realistische clubavond parencompetitie met 24 spellen en Mitchell-loopschema.',
  },
  {
    id: 'voorbeeld-viertallen-imp',
    naam: 'Voorbeeld Viertallen (IMP-telling)',
    type: 'viertallen',
    formaat: 'pbn',
    pbnRaw: viertallenVoorbeeldPbnRaw,
    bestandsnaam: 'voorbeeld-viertallen-imp.pbn',
    beschrijving:
      'Viertallenwedstrijd met WBF IMP-telling en gedetailleerde scorematrix.',
  },
];

export const VOORBEELD_PBN_WERKPLAATS: readonly ExamplePbnWorkshopInfo[] = [
  {
    id: 'werkplaats-voorbeeld-clubavond',
    naam: 'Voorbeeld Spellen Clubavond (24 spellen)',
    pbnRaw: parenVoorbeeldPbnRaw,
    bestandsnaam: 'voorbeeld-paren-clubavond.pbn',
    beschrijving:
      'Multi-spel clubavondset met 24 spellen, inclusief contracten en biedverloop ter inspiratie in de Handwerkplaats.',
  },
  {
    id: 'werkplaats-voorbeeld-viertallen',
    naam: 'Voorbeeld Spellen Viertallen (IMP)',
    pbnRaw: viertallenVoorbeeldPbnRaw,
    bestandsnaam: 'voorbeeld-viertallen-imp.pbn',
    beschrijving:
      'Multi-spel viertallenset met complete borden en gespeelde lijnen ter analyse en bewerking in de Handwerkplaats.',
  },
];

export function haalVoorbeeldBiedSysteem(id: string): ExampleBiedSysteemInfo | undefined {
  return VOORBEELD_BIEDSYSTEMEN.find((sys) => sys.id === id);
}

export function haalVoorbeeldToernooi(
  idOrType: 'paren' | 'viertallen' | string
): ExampleTournamentInfo | undefined {
  return VOORBEELD_TOERNOOIEN.find(
    (trn) => trn.id === idOrType || trn.type === idOrType
  );
}

export function downloadVoorbeeldBestand(
  inhoud: string,
  bestandsnaam: string,
  mimeType = 'application/json'
): void {
  if (
    typeof window !== 'undefined' &&
    typeof document !== 'undefined' &&
    typeof URL?.createObjectURL === 'function'
  ) {
    try {
      const blob = new Blob([inhoud], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = bestandsnaam;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch {
      // Veilige fallback bij mock/test omgevingen
    }
  }
}

export function downloadVoorbeeldBiedSysteem(id: string): void {
  const systeem = haalVoorbeeldBiedSysteem(id);
  if (!systeem) return;
  downloadVoorbeeldBestand(systeem.jsonString, systeem.bestandsnaam, 'application/json');
}
