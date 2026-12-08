import { dsa, nttRef, ntt16, mul16, Q } from './ntt16.mjs';
import { randomBytes } from 'node:crypto';
let bad = 0;
// exhaustive-ish multiply check on random pairs + edges
const edges = [0, 1, 2, 65535, 65536, 65537, Q - 1, Q - 2, 4194304, 8388607 % Q];
for (const a of edges) for (const b of edges) if (mul16(a, b) !== Number((BigInt(a) * BigInt(b)) % BigInt(Q))) bad++;
for (let i = 0; i < 2e6; i++) { const a = (Math.random() * Q) | 0, b = (Math.random() * Q) | 0; if (mul16(a, b) !== Number((BigInt(a) * BigInt(b)) % BigInt(Q))) bad++; }
// transform equality vs the library's own NTT.encode, for canonical and centred inputs
let vbad = 0; const T = 10000;
for (let t = 0; t < T; t++) {
  const x = new Int32Array(256);
  const centred = t % 2 === 1;
  for (let i = 0; i < 256; i++) { const r = (Math.random() * Q) | 0; x[i] = centred ? r - ((Q - 1) >> 1) : r; }
  const a = dsa.NTT.encode(x.slice()), b = ntt16(x.slice()), c = nttRef(x.slice());
  for (let i = 0; i < 256; i++) if (a[i] !== b[i] || a[i] !== c[i]) { vbad++; break; }
}
console.log(JSON.stringify({ mulMismatches: bad, mulPairsChecked: 2e6 + edges.length ** 2, vectorMismatches: vbad, vectorsChecked: T }));
