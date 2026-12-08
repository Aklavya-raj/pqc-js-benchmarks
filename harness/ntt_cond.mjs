// Second RQ1 ablation: the ML-DSA forward NTT with ML-KEM-style add/sub (one conditional correction)
// instead of the library's mod() on every addition and subtraction. Everything else is the control
// nttRef from ntt16.mjs: the same FFTCore loop, twiddle table, options and multiplication.
import { FFTCore } from '@noble/curves/abstract/fft.js';
import { Q, dsa } from './ntt16.mjs';

const mod = dsa.mod;
const inv = () => { throw new Error('ni'); };
const fieldCond = {
  add: (a, b) => { const r = (a + b) | 0; return r >= Q ? (r - Q) | 0 : r; },
  sub: (a, b) => { const r = (a - b) | 0; return r < 0 ? (r + Q) | 0 : r; },
  mul: (a, b) => mod((a | 0) * (b | 0)) | 0,
  inv,
};
const opts = { N: 256, roots: dsa.nttZetas, invertButterflies: true, skipStages: 0, brp: false, dit: false };
const core = FFTCore(fieldCond, opts);

// A single correction is only valid for coefficients in [0, Q). ML-DSA inputs can be centred
// (negative), so every input is reduced once first; that pass is part of the variant and is timed.
export function nttCond(x) {
  for (let i = 0; i < x.length; i++) x[i] = mod(x[i]);
  return core(x);
}
// Without the input pass; used only by check_ntt_cond.mjs to show that the check catches its absence.
export const nttCondUnreduced = core;
