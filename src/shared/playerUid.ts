/**
 * Generates a deterministic 10-digit numeric Player UID (digits only, e.g. "4829173620")
 * from an internal Firebase Auth UID.
 */
export function deriveNumericPlayerUid(authUid: string): string {
  const input = authUid || 'speakmate';
  let h1 = 2166136261 >>> 0;
  let h2 = 1315423911 >>> 0;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 16777619) >>> 0;
    h2 = Math.imul(h2 ^ (ch * 31 + i), 2654435761) >>> 0;
  }
  const combined = ((h1 % 900000) * 10000 + (h2 % 10000)) % 9000000000;
  return String(1000000000 + combined);
}
