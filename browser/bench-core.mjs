// Environment-neutral benchmark core for platform P2: runs unchanged in a browser module Worker and in Node.
// Timing follows harness/common.mjs bench(): 100 untimed warm-up calls, then N timed batches of B calls;
// each sample is batch time / B in microseconds. Each task imports only the module it measures.
const msg = new Uint8Array(64).fill(0x61); // the same 64-byte message as harness/bench_ops.mjs
const sameBytes = (a, b) => {
  const x = new Uint8Array(a), y = new Uint8Array(b);
  return x.length === y.length && x.every((v, i) => v === y[i]);
};

// Same quantile method as harness/common.mjs stats() (linear interpolation on sorted samples).
export function stats(arr) {
  const a = Float64Array.from(arr).sort();
  const q = (p) => { const i = (a.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return a[lo] + (a[hi] - a[lo]) * (i - lo); };
  const mean = a.reduce((x, y) => x + y, 0) / a.length;
  return { n: a.length, mean, median: q(0.5), q1: q(0.25), q3: q(0.75), iqr: q(0.75) - q(0.25), p95: q(0.95), p99: q(0.99), min: a[0], max: a[a.length - 1] };
}

async function bench(fn, { B, N, warm = 100, isAsync }) {
  const s = new Float64Array(N);
  if (isAsync) {
    for (let i = 0; i < warm; i++) await fn();
    for (let n = 0; n < N; n++) {
      const t0 = performance.now();
      for (let b = 0; b < B; b++) await fn(); // calls run one after another
      s[n] = ((performance.now() - t0) / B) * 1e3;
    }
  } else {
    for (let i = 0; i < warm; i++) fn();
    for (let n = 0; n < N; n++) {
      const t0 = performance.now();
      for (let b = 0; b < B; b++) fn();
      s[n] = ((performance.now() - t0) / B) * 1e3;
    }
  }
  return { B, N, warm, unit: 'us', samples: Array.from(s) };
}

// Smallest non-zero difference between consecutive performance.now() reads, in microseconds.
export function timerResolutionUs(reads = 100000) {
  let min = Infinity, prev = performance.now();
  for (let i = 0; i < reads; i++) { const t = performance.now(), d = t - prev; if (d > 0 && d < min) min = d; prev = t; }
  return Number.isFinite(min) ? min * 1e3 : null;
}

const kemJS = async () => { const { ml_kem768 } = await import('@noble/post-quantum/ml-kem.js');
  const kk = ml_kem768.keygen(), enc = ml_kem768.encapsulate(kk.publicKey);
  if (!sameBytes(enc.sharedSecret, ml_kem768.decapsulate(enc.cipherText, kk.secretKey))) throw new Error('KEM mismatch');
  return { ml_kem768, kk, enc }; };
const dsaJS = async () => { const { ml_dsa65 } = await import('@noble/post-quantum/ml-dsa.js');
  const dk = ml_dsa65.keygen(), sig = ml_dsa65.sign(msg, dk.secretKey);
  if (!ml_dsa65.verify(sig, msg, dk.publicKey)) throw new Error('DSA verify failed');
  return { ml_dsa65, dk, sig }; };
const crys = async (kyber) => { const { genCrystals } = await import('@noble/post-quantum/_crystals.js');
  return kyber ? genCrystals({ N: 256, Q: 3329, F: 3303, ROOT_OF_UNITY: 17, newPoly: (n) => new Uint16Array(n), isKyber: true, brvBits: 7 })
    : genCrystals({ N: 256, Q: 8380417, F: 8347681, ROOT_OF_UNITY: 1753, newPoly: (n) => new Int32Array(n), isKyber: false, brvBits: 8 }); };

const KEM = { name: 'ML-KEM-768' }, DSA = { name: 'ML-DSA-65' };
const subtle = () => { const s = globalThis.crypto?.subtle; if (!s) throw new Error('crypto.subtle is not available'); return s; };
const kemNative = async () => { const s = subtle();
  const kp = await s.generateKey(KEM, true, ['encapsulateBits', 'decapsulateBits']);
  const enc = await s.encapsulateBits(KEM, kp.publicKey);
  const dec = await s.decapsulateBits(KEM, kp.privateKey, enc.ciphertext);
  if (!sameBytes(enc.sharedKey, dec)) throw new Error('native KEM mismatch');
  return { s, kp, enc }; };
const dsaNative = async () => { const s = subtle();
  const kp = await s.generateKey(DSA, true, ['sign', 'verify']);
  const sig = await s.sign(DSA, kp.privateKey, msg);
  if (!(await s.verify(DSA, kp.publicKey, sig, msg))) throw new Error('native DSA verify failed');
  return { s, kp, sig }; };

// id -> async setup returning [fn, B, N, impl, isAsync]
const T = {};
T['js:ML-KEM-768 keygen'] = async () => { const { ml_kem768 } = await kemJS(); return [() => ml_kem768.keygen(), 10, 1000, 'noble-pq']; };
T['js:ML-KEM-768 encapsulate'] = async () => { const { ml_kem768, kk } = await kemJS(); return [() => ml_kem768.encapsulate(kk.publicKey), 10, 1000, 'noble-pq']; };
T['js:ML-KEM-768 decapsulate'] = async () => { const { ml_kem768, kk, enc } = await kemJS(); return [() => ml_kem768.decapsulate(enc.cipherText, kk.secretKey), 10, 1000, 'noble-pq']; };
T['js:ML-DSA-65 keygen'] = async () => { const { ml_dsa65 } = await dsaJS(); return [() => ml_dsa65.keygen(), 5, 1000, 'noble-pq']; };
T['js:ML-DSA-65 sign'] = async () => { const { ml_dsa65, dk } = await dsaJS(); return [() => ml_dsa65.sign(msg, dk.secretKey), 5, 1000, 'noble-pq']; };
T['js:ML-DSA-65 verify'] = async () => { const { ml_dsa65, dk, sig } = await dsaJS(); return [() => ml_dsa65.verify(sig, msg, dk.publicKey), 5, 1000, 'noble-pq']; };
T['kernel:ML-KEM forward NTT (library)'] = async () => { const c = await crys(true); const x = new Uint16Array(256).map(() => (Math.random() * 3329) | 0); return [() => c.NTT.encode(x.slice()), 200, 1000, 'noble-pq genCrystals']; };
T['kernel:ML-DSA forward NTT (library)'] = async () => { const c = await crys(false); const x = new Int32Array(256).map(() => (Math.random() * 8380417) | 0); return [() => c.NTT.encode(x.slice()), 200, 1000, 'noble-pq genCrystals']; };
T['native:ML-KEM-768 keygen'] = async () => { const { s } = await kemNative(); return [() => s.generateKey(KEM, true, ['encapsulateBits', 'decapsulateBits']), 10, 1000, 'WebCrypto', true]; };
T['native:ML-KEM-768 encapsulate'] = async () => { const { s, kp } = await kemNative(); return [() => s.encapsulateBits(KEM, kp.publicKey), 10, 1000, 'WebCrypto', true]; };
T['native:ML-KEM-768 decapsulate'] = async () => { const { s, kp, enc } = await kemNative(); return [() => s.decapsulateBits(KEM, kp.privateKey, enc.ciphertext), 10, 1000, 'WebCrypto', true]; };
T['native:ML-DSA-65 keygen'] = async () => { const { s } = await dsaNative(); return [() => s.generateKey(DSA, true, ['sign', 'verify']), 5, 1000, 'WebCrypto', true]; };
T['native:ML-DSA-65 sign'] = async () => { const { s, kp } = await dsaNative(); return [() => s.sign(DSA, kp.privateKey, msg), 5, 1000, 'WebCrypto', true]; };
T['native:ML-DSA-65 verify'] = async () => { const { s, kp, sig } = await dsaNative(); return [() => s.verify(DSA, kp.publicKey, sig, msg), 5, 1000, 'WebCrypto', true]; };

export const TASKS = Object.keys(T);

// Runs one task. Native tasks that the runtime does not support return { unsupported: <message> }.
export async function runTask(id, { quick = false } = {}) {
  if (!T[id]) throw new Error(`unknown task: ${id}`);
  const [group, name] = [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)];
  let setup;
  try { setup = await T[id](); } catch (error) {
    if (group === 'native') return { id, group, name, impl: 'WebCrypto', unsupported: String(error?.message ?? error) };
    throw error;
  }
  const [fn, B, N, impl, isAsync = false] = setup;
  const r = await bench(fn, { B, N: quick ? 20 : N, isAsync });
  return { id, group, name, impl, ...r, stats: stats(r.samples) };
}
