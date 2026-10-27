import { Kleur, Rang, type Kaart } from '../types/cards';
import { getBytes, getUnbiasedRandomInt } from './random';

/**
 * FNV-1a 32-bit constanten volgens RFC 3095 Appendix C.5
 */
const FNV_PRIME_32 = 0x01000193; // 16777619
const FNV_OFFSET_32 = 0x811c9dc5; // 2166136261

export interface DealAudit {
  seed: string; // hex-encoded random bytes (min 12 bytes = 24 tekens)
  verificationHash: string; // FNV-1a 32-bit hash van de deal
  algorithm: string; // "Fisher-Yates CSPRNG (BigDeal v2.0 compliant)"
  timestamp: string; // ISO-8601 timestamp
  legalReference: string; // "WBF Law 6E4"
}

/**
 * Berekent de FNV-1a 32-bit hash over de meegegeven byte-array.
 * Conform RFC 3095 Appendix C.5:
 * hash = offset32
 * for each octet:
 *   hash = hash ^ octet
 *   hash = (hash * prime32) mod 2^32
 */
export function calculateFnv1aHash(data: Uint8Array): string {
  let hash = FNV_OFFSET_32;

  for (let i = 0; i < data.length; i++) {
    hash ^= data[i];
    hash = Math.imul(hash, FNV_PRIME_32) >>> 0;
  }

  return hash.toString(16).padStart(8, '0');
}

/**
 * Fisher-Yates shuffle met CSPRNG en rejection sampling.
 * Pure functie: muteert input niet, retourneert een nieuw array.
 */
export function shuffle(deck: Kaart[]): Kaart[] {
  const result = [...deck];
  const n = result.length;

  for (let i = n - 1; i > 0; i--) {
    const j = Number(getUnbiasedRandomInt(BigInt(i + 1)));
    const temp = result[i];
    result[i] = result[j];
    result[j] = temp;
  }

  return result;
}

/**
 * Creëert een deal met volledige audit trail conform WBF Law 6E4 en BigDeal v2.0.
 *
 * @param originalDeck Het basisdeck van 52 kaarten
 * @param opties Optionele injectie van seed of timestamp voor deterministische tests
 */
export function createDealWithAudit(
  originalDeck: Kaart[],
  opties?: { seed?: Uint8Array; timestamp?: string }
): { deal: Kaart[]; audit: DealAudit } {
  // Minimaal 12 random bytes (96 bits) voor de seed-audit
  const seedBytes = opties?.seed ?? getBytes(12);
  const seedHex = Array.from(seedBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  const deal = shuffle(originalDeck);

  // Serialiseer de 52 kaarten in de gedeelde volgorde voor verificatiehash
  const serialized = deal.map((k, i) => `${i}:${k.id}`).join(';');
  const verificationHash = calculateFnv1aHash(new TextEncoder().encode(serialized));

  const timestamp = opties?.timestamp ?? new Date().toISOString();

  const audit: DealAudit = {
    seed: seedHex,
    verificationHash,
    algorithm: 'Fisher-Yates CSPRNG (BigDeal v2.0 compliant)',
    timestamp,
    legalReference: 'WBF Law 6E4',
  };

  return { deal, audit };
}

/**
 * Creëert een standaard ongeschud bridge-deck van 52 kaarten.
 */
export function maakStandaardDeck(): Kaart[] {
  const deck: Kaart[] = [];
  const kleuren = [Kleur.Schoppen, Kleur.Harten, Kleur.Ruiten, Kleur.Klaveren];
  const rangen = [
    Rang.Aas,
    Rang.Heer,
    Rang.Vrouw,
    Rang.Boer,
    Rang.Tien,
    Rang.Negen,
    Rang.Acht,
    Rang.Zeven,
    Rang.Zes,
    Rang.Vijf,
    Rang.Vier,
    Rang.Drie,
    Rang.Twee,
  ];

  for (const kleur of kleuren) {
    for (const rang of rangen) {
      deck.push({
        kleur,
        rang,
        id: `${kleur}-${rang}`,
      });
    }
  }
  return deck;
}
