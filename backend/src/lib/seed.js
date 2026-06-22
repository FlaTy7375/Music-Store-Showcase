const MAX_UINT64 = 18446744073709551615n;

function normalizeGlobalSeed(raw) {
  const digits = String(raw ?? '').trim().replace(/\D/g, '');
  if (!digits) return '0';
  try {
    let n = BigInt(digits);
    if (n < 0n) n = 0n;
    if (n > MAX_UINT64) n = MAX_UINT64;
    return n.toString();
  } catch {
    return '0';
  }
}

module.exports = { normalizeGlobalSeed, MAX_UINT64 };
