// 16-bit-limb ablation for the ML-DSA forward NTT.
// Uses the library's own FFTCore, twiddle table and add/sub; only the field multiply changes.
import { genCrystals } from '@noble/post-quantum/_crystals.js';
import { FFTCore } from '@noble/curves/abstract/fft.js';
export const Q = 8380417;
export const dsa = genCrystals({ N: 256, Q, F: 8347681, ROOT_OF_UNITY: 1753, newPoly: (n) => new Int32Array(n), isKyber: false, brvBits: 8 });
export const kem = genCrystals({ N: 256, Q: 3329, F: 3303, ROOT_OF_UNITY: 17, newPoly: (n) => new Uint16Array(n), isKyber: true, brvBits: 7 });
const mod = dsa.mod;
const inv = () => { throw new Error('ni'); };
// Library-equivalent field (same expressions as genCrystals for ML-DSA)
const fieldRef = { add: (a, b) => mod((a | 0) + (b | 0)) | 0, sub: (a, b) => mod((a | 0) - (b | 0)) | 0, mul: (a, b) => mod((a | 0) * (b | 0)) | 0, inv };
// 16-bit limbs: a = ah*2^16 + al, b = bh*2^16 + bl. Every partial product fits in 32 bits
// (Math.imul); 2^23 = 8191 (mod q) folds the high part without leaving int32.
function mul16(a, b) {
  a |= 0; b |= 0;
  if (a < 0) a = (a % Q + Q) | 0;
  if (b < 0) b = (b % Q + Q) | 0;
  const al = a & 0xffff, ah = a >>> 16, bl = b & 0xffff, bh = b >>> 16;
  const r0 = ((Math.imul(al, bl) >>> 0) % Q) | 0;                      // < 2^32 -> < q
  const p1 = (Math.imul(ah, bl) + Math.imul(al, bh) + (Math.imul(ah, bh) << 16)) | 0; // < 2^31
  const r1 = (p1 % Q) | 0;                                              // weight 2^16
  const t1 = (Math.imul(r1 >>> 7, 8191) + ((r1 & 127) << 16)) | 0;      // r1*2^16 mod q (unreduced, < 2^30)
  return ((r0 + t1) % Q) | 0;
}
const field16 = { add: fieldRef.add, sub: fieldRef.sub, mul: mul16, inv };
const opts = { N: 256, roots: dsa.nttZetas, invertButterflies: true, skipStages: 0, brp: false, dit: false };
export const nttRef = FFTCore(fieldRef, opts);
export const ntt16 = FFTCore(field16, opts);
export { mul16 };
