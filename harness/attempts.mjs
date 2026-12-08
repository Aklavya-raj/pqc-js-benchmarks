// Counts signing attempts with a version-matched copy of @noble/post-quantum 0.7.1 whose sign loop
// has five counter increments added (see instr/ diff). Every signature is checked with the
// unmodified library's verify. Run: node attempts.mjs 10000 out.json
import { writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { ml_dsa65 as instr } from '../instr/node_modules/@noble/post-quantum/ml-dsa.js';
import { ml_dsa65 as ref } from '@noble/post-quantum/ml-dsa.js';
import { env } from './common.mjs';
const N = Number(process.argv[2] || 10000);
globalThis.__C = { attempts: 0, rejZ: 0, rejR0: 0, rejCt0: 0, rejHint: 0 };
const counts = new Array(N); const tot = { rejZ: 0, rejR0: 0, rejCt0: 0, rejHint: 0 };
const KEYS = 100; // 100 key pairs, 100 random 64-byte messages each
let k = null, bad = 0;
for (let i = 0; i < N; i++) {
  if (i % (N / KEYS) === 0) k = ref.keygen();
  const msg = randomBytes(64);
  const before = globalThis.__C.attempts;
  const sig = instr.sign(msg, k.secretKey);
  counts[i] = globalThis.__C.attempts - before;
  if (!ref.verify(sig, msg, k.publicKey)) bad++;
}
for (const key of Object.keys(tot)) tot[key] = globalThis.__C[key];
writeFileSync(process.argv[3] || 'attempts.json', JSON.stringify({ env: env(), N, keys: KEYS, msgBytes: 64, verifyFailures: bad, rejections: tot, totalAttempts: globalThis.__C.attempts, counts }));
console.log({ N, bad, mean: globalThis.__C.attempts / N, tot });
