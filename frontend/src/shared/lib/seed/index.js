
export const MAX_UINT64 = 18446744073709551615n;
export const MAX_UINT64_STR = '18446744073709551615';

export function sanitizeSeedInput(raw) {
  return String(raw ?? '').replace(/\D/g, '').slice(0, MAX_UINT64_STR.length);
}

export function normalizeSeedInput(raw) {
  const digits = sanitizeSeedInput(raw);
  if (!digits) return null;
  try {
    const n = BigInt(digits);
    if (n < 0n || n > MAX_UINT64) return null;
    return n.toString();
  } catch {
    return null;
  }
}

export function isValidSeed(raw) {
  return normalizeSeedInput(raw) != null;
}

export function randomUint64Seed() {
  const buf = new Uint32Array(2);
  crypto.getRandomValues(buf);
  const value = (BigInt(buf[0]) << 32n) | BigInt(buf[1]);
  return value.toString();
}
