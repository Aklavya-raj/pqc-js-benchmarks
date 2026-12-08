// Shared-process configuration: node --import ./shared_preload.mjs bench_ops.mjs <out.json> <task-id>
// Loads and exercises both ML-KEM-768 and ML-DSA-65 in the same process before the task under test
// is timed, as a page that uses both schemes would. SHARED_ROUNDS sets the number of rounds (default 100).
import { ml_kem768 } from '@noble/post-quantum/ml-kem.js';
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';

const rounds = Number(process.env.SHARED_ROUNDS ?? 100);
if (!Number.isInteger(rounds) || rounds < 0) throw new Error(`SHARED_ROUNDS must be a non-negative integer, got ${process.env.SHARED_ROUNDS}`);
const msg = new Uint8Array(64).fill(0x61); // the same 64-byte message bench_ops.mjs signs
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

for (let r = 0; r < rounds; r++) {
  const kk = ml_kem768.keygen();
  const enc = ml_kem768.encapsulate(kk.publicKey);
  const dec = ml_kem768.decapsulate(enc.cipherText, kk.secretKey);
  if (!same(enc.sharedSecret, dec)) throw new Error(`shared preload: ML-KEM-768 shared secrets differ in round ${r}`);
  const dk = ml_dsa65.keygen();
  const sig = ml_dsa65.sign(msg, dk.secretKey);
  if (!ml_dsa65.verify(sig, msg, dk.publicKey)) throw new Error(`shared preload: ML-DSA-65 signature did not verify in round ${r}`);
}
globalThis.__sharedPreload = { rounds };
