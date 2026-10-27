/**
 * Cryptographically Secure Pseudo-Random Number Generator (CSPRNG)
 * Conform BigDeal v2.0 specificaties en WBF Law 6E4.
 *
 * Gebruikt OS entropy via Web Crypto API (crypto.getRandomValues)
 * met rejection sampling om modulo bias uit te sluiten.
 */

/**
 * Genereert een cryptografisch veilige Uint8Array van de gewenste lengte.
 * Wrapper rond crypto.getRandomValues.
 */
export function getBytes(length: number): Uint8Array {
  if (length < 0) {
    throw new RangeError('Lengte moet een positief getal zijn');
  }
  const buffer = new Uint8Array(length);
  crypto.getRandomValues(buffer);
  return buffer;
}

/**
 * Genereert een uniforme, willekeurige BigInt in het interval [0, max).
 *
 * Maakt gebruik van rejection sampling op minimaal 128-bits random entropy
 * zodat er geen sprake is van modulo bias (essentieel conform Law 6E4).
 *
 * @param max Bovengrens (exclusief), moet groter zijn dan 0n
 */
export function getUnbiasedRandomInt(max: bigint): bigint {
  if (max <= 0n) {
    throw new RangeError('max must be greater than 0');
  }
  if (max === 1n) {
    return 0n;
  }

  // Bepaal entropy-omvang: minimaal 16 bytes (128 bits) conform eis
  let byteCount = 16;
  let limit = 1n << BigInt(byteCount * 8);
  while (limit <= max) {
    byteCount += 8;
    limit = 1n << BigInt(byteCount * 8);
  }

  // Rejection threshold: grootste veelvoud van max dat <= limit is
  // threshold = limit - (limit % max)
  const threshold = limit - (limit % max);
  const buffer = new Uint8Array(byteCount);

  while (true) {
    crypto.getRandomValues(buffer);
    let candidate = 0n;
    for (let i = 0; i < byteCount; i++) {
      candidate = (candidate << 8n) | BigInt(buffer[i]);
    }

    if (candidate < threshold) {
      return candidate % max;
    }
  }
}
