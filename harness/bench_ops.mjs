// One timed task per fresh process: node bench_ops.mjs <out.json> <task-id>   (node bench_ops.mjs - list)
// Each task imports only the module it measures, so JIT feedback from other code cannot leak in.
import { writeFileSync } from 'node:fs';
import { bench, stats, env } from './common.mjs';
const msg = new Uint8Array(64).fill(0x61); // same 64-byte message for every signature scheme
const eq = (a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;
const T = {};
const kemT = async () => { const { ml_kem768 } = await import('@noble/post-quantum/ml-kem.js');
  const kk = ml_kem768.keygen(), enc = ml_kem768.encapsulate(kk.publicKey);
  if (!eq(enc.sharedSecret, ml_kem768.decapsulate(enc.cipherText, kk.secretKey))) throw new Error('KEM mismatch');
  return { ml_kem768, kk, enc }; };
const dsaT = async () => { const { ml_dsa65 } = await import('@noble/post-quantum/ml-dsa.js');
  const dk = ml_dsa65.keygen(), sig = ml_dsa65.sign(msg, dk.secretKey);
  if (!ml_dsa65.verify(sig, msg, dk.publicKey)) throw new Error('DSA verify failed');
  return { ml_dsa65, dk, sig }; };
T['pq:ML-KEM-768 keygen'] = async () => { const { ml_kem768 } = await kemT(); return [() => ml_kem768.keygen(), 10, 'noble-pq']; };
T['pq:ML-KEM-768 encapsulate'] = async () => { const { ml_kem768, kk } = await kemT(); return [() => ml_kem768.encapsulate(kk.publicKey), 10, 'noble-pq']; };
T['pq:ML-KEM-768 decapsulate'] = async () => { const { ml_kem768, kk, enc } = await kemT(); return [() => ml_kem768.decapsulate(enc.cipherText, kk.secretKey), 10, 'noble-pq']; };
T['pq:ML-DSA-65 keygen'] = async () => { const { ml_dsa65 } = await dsaT(); return [() => ml_dsa65.keygen(), 5, 'noble-pq']; };
T['pq:ML-DSA-65 sign'] = async () => { const { ml_dsa65, dk } = await dsaT(); return [() => ml_dsa65.sign(msg, dk.secretKey), 5, 'noble-pq']; };
T['pq:ML-DSA-65 verify'] = async () => { const { ml_dsa65, dk, sig } = await dsaT(); return [() => ml_dsa65.verify(sig, msg, dk.publicKey), 5, 'noble-pq']; };
T['js-classical:X25519 shared secret'] = async () => { const { x25519 } = await import('@noble/curves/ed25519.js');
  const a = x25519.utils.randomSecretKey(), b = x25519.getPublicKey(x25519.utils.randomSecretKey()); return [() => x25519.getSharedSecret(a, b), 10, 'noble-curves']; };
const edT = async () => { const { ed25519 } = await import('@noble/curves/ed25519.js'); const s = ed25519.utils.randomSecretKey(), p = ed25519.getPublicKey(s), g = ed25519.sign(msg, s); if (!ed25519.verify(g, msg, p)) throw 0; return { ed25519, s, p, g }; };
T['js-classical:Ed25519 sign'] = async () => { const { ed25519, s } = await edT(); return [() => ed25519.sign(msg, s), 10, 'noble-curves']; };
T['js-classical:Ed25519 verify'] = async () => { const { ed25519, p, g } = await edT(); return [() => ed25519.verify(g, msg, p), 10, 'noble-curves']; };
const pT = async () => { const { p256 } = await import('@noble/curves/nist.js'); const s = p256.utils.randomSecretKey(), p = p256.getPublicKey(s), g = p256.sign(msg, s); if (!p256.verify(g, msg, p)) throw 0; return { p256, s, p, g }; };
T['js-classical:ECDSA P-256 sign'] = async () => { const { p256, s } = await pT(); return [() => p256.sign(msg, s), 10, 'noble-curves']; };
T['js-classical:ECDSA P-256 verify'] = async () => { const { p256, p, g } = await pT(); return [() => p256.verify(g, msg, p), 10, 'noble-curves']; };
const nc = await import('node:crypto');
T['native:SHA-256, 100 KB'] = async () => { const b = nc.randomBytes(102400); return [() => nc.createHash('sha256').update(b).digest(), 20, 'node:crypto']; };
T['native:HMAC-SHA3-256, 73 B'] = async () => { const k = nc.randomBytes(32), m = nc.randomBytes(73); return [() => nc.createHmac('sha3-256', k).update(m).digest(), 100, 'node:crypto']; };
T['native:X25519 shared secret'] = async () => { const A = nc.generateKeyPairSync('x25519'), B = nc.generateKeyPairSync('x25519'); return [() => nc.diffieHellman({ privateKey: A.privateKey, publicKey: B.publicKey }), 50, 'node:crypto']; };
T['native:ECDH P-256 shared secret'] = async () => { const A = nc.generateKeyPairSync('ec', { namedCurve: 'prime256v1' }), B = nc.generateKeyPairSync('ec', { namedCurve: 'prime256v1' }); return [() => nc.diffieHellman({ privateKey: A.privateKey, publicKey: B.publicKey }), 20, 'node:crypto']; };
T['native:ECDSA P-256 sign'] = async () => { const A = nc.generateKeyPairSync('ec', { namedCurve: 'prime256v1' }); return [() => nc.sign('sha256', msg, A.privateKey), 50, 'node:crypto']; };
T['native:ECDSA P-256 verify'] = async () => { const A = nc.generateKeyPairSync('ec', { namedCurve: 'prime256v1' }), s = nc.sign('sha256', msg, A.privateKey); return [() => nc.verify('sha256', msg, A.publicKey, s), 20, 'node:crypto']; };
T['native:Ed25519 sign'] = async () => { const A = nc.generateKeyPairSync('ed25519'); return [() => nc.sign(null, msg, A.privateKey), 50, 'node:crypto']; };
T['native:Ed25519 verify'] = async () => { const A = nc.generateKeyPairSync('ed25519'), s = nc.sign(null, msg, A.privateKey); return [() => nc.verify(null, msg, A.publicKey, s), 20, 'node:crypto']; };
T['native:RSA-2048 sign'] = async () => { const A = nc.generateKeyPairSync('rsa', { modulusLength: 2048 }); return [() => nc.sign('sha256', msg, A.privateKey), 5, 'node:crypto', 200]; };
T['native:RSA-2048 verify'] = async () => { const A = nc.generateKeyPairSync('rsa', { modulusLength: 2048 }), s = nc.sign('sha256', msg, A.privateKey); return [() => nc.verify('sha256', msg, A.publicKey, s), 50, 'node:crypto']; };
// Kernels: the library's own NTT (genCrystals with the ml-kem / ml-dsa parameters). Each call
// transforms a fresh copy, as the library does (NTT.encode(p.slice())); the copy is included.
const crys = async (kyber) => { const { genCrystals } = await import('@noble/post-quantum/_crystals.js');
  return kyber ? genCrystals({ N: 256, Q: 3329, F: 3303, ROOT_OF_UNITY: 17, newPoly: (n) => new Uint16Array(n), isKyber: true, brvBits: 7 })
    : genCrystals({ N: 256, Q: 8380417, F: 8347681, ROOT_OF_UNITY: 1753, newPoly: (n) => new Int32Array(n), isKyber: false, brvBits: 8 }); };
T['kernel:ML-KEM forward NTT (library)'] = async () => { const c = await crys(true); const x = new Uint16Array(256).map(() => (Math.random() * 3329) | 0); return [() => c.NTT.encode(x.slice()), 200, 'noble-pq genCrystals']; };
T['kernel:ML-DSA forward NTT (library)'] = async () => { const c = await crys(false); const x = new Int32Array(256).map(() => (Math.random() * 8380417) | 0); return [() => c.NTT.encode(x.slice()), 200, 'noble-pq genCrystals']; };
T['kernel:ML-DSA forward NTT (rebuilt, library mul)'] = async () => { const { nttRef } = await import('./ntt16.mjs'); const x = new Int32Array(256).map(() => (Math.random() * 8380417) | 0); return [() => nttRef(x.slice()), 200, 'FFTCore + library field']; };
T['kernel:ML-DSA forward NTT (16-bit limbs)'] = async () => { const { ntt16 } = await import('./ntt16.mjs'); const x = new Int32Array(256).map(() => (Math.random() * 8380417) | 0); return [() => ntt16(x.slice()), 200, 'FFTCore + 16-bit-limb mul']; };
T['kernel:copy only (Int32Array.slice)'] = async () => { const x = new Int32Array(256); return [() => x.slice(), 200, 'baseline']; };
T['kernel:ML-DSA forward NTT (conditional add/sub)'] = async () => { const { nttCond } = await import('./ntt_cond.mjs'); const x = new Int32Array(256).map(() => (Math.random() * 8380417) | 0); return [() => nttCond(x.slice()), 200, 'FFTCore + library mul + conditional add/sub']; };
const [out, id] = [process.argv[2], process.argv[3]];
if (id === 'list') { console.log(Object.keys(T).join('\n')); process.exit(0); }
const [fn, B, impl, N] = await T[id]();
const r = bench(id.split(':')[1], fn, { B, N: N || 1000 });
r.group = id.split(':')[0]; r.impl = impl; r.stats = stats(r.samples); r.env = env();
writeFileSync(out, JSON.stringify(r));
console.error(id, r.stats.median.toFixed(3), 'us');
