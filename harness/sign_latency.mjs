// Individual (unbatched) latency of the unmodified ml_dsa65.sign. Run: node sign_latency.mjs 10000 out.json
import { writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { env, stats } from './common.mjs';
const N = Number(process.argv[2] || 10000);
const k = ml_dsa65.keygen();
for (let i = 0; i < 100; i++) ml_dsa65.sign(randomBytes(64), k.secretKey); // warm-up
const msgs = Array.from({ length: N }, () => randomBytes(64));
const ms = new Float64Array(N);
for (let i = 0; i < N; i++) { const t0 = process.hrtime.bigint(); ml_dsa65.sign(msgs[i], k.secretKey); ms[i] = Number(process.hrtime.bigint() - t0) / 1e6; }
const s = stats(ms);
writeFileSync(process.argv[3] || 'sign_latency.json', JSON.stringify({ env: env(), N, unit: 'ms', stats: s, samples: Array.from(ms) }));
console.log(s);
