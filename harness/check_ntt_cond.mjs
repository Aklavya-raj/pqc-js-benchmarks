// Equivalence check for ntt_cond.mjs against the library's own ML-DSA NTT.encode.
// Exits 1 on any mismatch. Also confirms that the vector set would catch a variant
// without the input reduction (exits 1 if it would not).
import { Q, dsa } from './ntt16.mjs';
import { nttCond, nttCondUnreduced } from './ntt_cond.mjs';

const H = (Q - 1) >> 1;
const vectors = [];
// (a) 10,000 random vectors, alternating canonical [0, Q) and centred [-H, H]
for (let t = 0; t < 10000; t++) {
  const centred = t % 2 === 1;
  vectors.push(Int32Array.from({ length: 256 }, () => { const r = (Math.random() * Q) | 0; return centred ? r - H : r; }));
}
// (b) extremes
vectors.push(new Int32Array(256).fill(Q - 1), new Int32Array(256).fill(-H));
// (c) one-hot negatives at every position; x[0] = -1 alone breaks an unreduced variant
for (let i = 0; i < 256; i++) for (const v of [-1, -H]) { const x = new Int32Array(256); x[i] = v; vectors.push(x); }
// (d) small coefficients in [-4, 4], the ML-DSA-65 secret range
for (let t = 0; t < 1000; t++) vectors.push(Int32Array.from({ length: 256 }, () => Math.floor(Math.random() * 9) - 4));

const differs = (f, x) => { const a = dsa.NTT.encode(x.slice()), b = f(x.slice()); for (let i = 0; i < 256; i++) if (a[i] !== b[i]) return true; return false; };
let vectorMismatches = 0, unreducedMismatches = 0;
for (const x of vectors) { if (differs(nttCond, x)) vectorMismatches++; if (differs(nttCondUnreduced, x)) unreducedMismatches++; }
console.log(JSON.stringify({ vectorMismatches, vectorsChecked: vectors.length, unreducedVariantMismatches: unreducedMismatches }));
if (vectorMismatches) process.exit(1);
if (!unreducedMismatches) { console.error('check_ntt_cond: the vector set no longer detects a missing input reduction'); process.exit(1); }
