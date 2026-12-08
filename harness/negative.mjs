// Negative tests against the real library. Run: node negative.mjs
import { ml_kem768 } from '@noble/post-quantum/ml-kem.js';
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
const r = {};
const k = ml_kem768.keygen(), e = ml_kem768.encapsulate(k.publicKey);
let ok = 0; for (let t = 0; t < 1000; t++) { const ct = e.cipherText.slice(); const bit = (Math.random() * ct.length * 8) | 0; ct[bit >> 3] ^= 1 << (bit & 7);
  const ss = ml_kem768.decapsulate(ct, k.secretKey); if (Buffer.compare(Buffer.from(ss), Buffer.from(e.sharedSecret)) !== 0) ok++; }
r.kemBitFlip_differentKeyNoThrow = `${ok}/1000`;
// encapsulation key with one 12-bit coefficient = 3329 (first coefficient: low 12 bits of bytes 0..1)
const pk = k.publicKey.slice(); pk[0] = 3329 & 0xff; pk[1] = (pk[1] & 0xf0) | (3329 >> 8);
try { ml_kem768.encapsulate(pk); r.kemBadEk = 'accepted'; } catch (err) { r.kemBadEk = 'rejected: ' + err.message; }
// ML-DSA: set one z coefficient to gamma1 - beta (z is packed after c~ (48 B) as 20-bit values gamma1 - z)
const d = ml_dsa65.keygen(), m = new Uint8Array(64), sig = ml_dsa65.sign(m, d.secretKey).slice();
const G1 = 1 << 19, BETA = 196, v = G1 - (G1 - BETA); // encoded value = gamma1 - z
sig[48] = v & 0xff; sig[49] = (v >> 8) & 0xff; sig[50] = (sig[50] & 0xf0) | ((v >> 16) & 0x0f);
r.dsaZBound = ml_dsa65.verify(sig, m, d.publicKey) ? 'accepted' : 'rejected';
console.log(JSON.stringify(r));
