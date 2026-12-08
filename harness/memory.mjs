// Retained ArrayBuffer bytes per session. Run in a fresh process: node --expose-gc memory.mjs kem|dsa 100
// One ML-KEM-768 session = key pair + ciphertext + both shared secrets.
// One ML-DSA-65 session = key pair + 64-byte message + signature.
import { ml_kem768 } from '@noble/post-quantum/ml-kem.js';
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { randomBytes } from 'node:crypto';
const [kind, S] = [process.argv[2], Number(process.argv[3] || 100)];
const make = kind === 'kem'
  ? () => { const k = ml_kem768.keygen(); const e = ml_kem768.encapsulate(k.publicKey); const d = ml_kem768.decapsulate(e.cipherText, k.secretKey); return [k.publicKey, k.secretKey, e.cipherText, e.sharedSecret, d]; }
  : () => { const k = ml_dsa65.keygen(); const m = randomBytes(64); const s = ml_dsa65.sign(m, k.secretKey); return [k.publicKey, k.secretKey, m, s]; };
for (let i = 0; i < 20; i++) make(); // warm-up, discarded
const gc = () => { for (let i = 0; i < 4; i++) globalThis.gc(); };
gc(); const m0 = process.memoryUsage();
const keep = []; for (let i = 0; i < S; i++) keep.push(make());
gc(); const m1 = process.memoryUsage();
const payload = keep[0].reduce((a, b) => a + b.byteLength, 0);
console.log(JSON.stringify({ kind, sessions: S, payloadBytesPerSession: payload,
  arrayBuffersPerSession: (m1.arrayBuffers - m0.arrayBuffers) / S, heapUsedPerSession: (m1.heapUsed - m0.heapUsed) / S, externalPerSession: (m1.external - m0.external) / S }));
