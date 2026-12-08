// Shared timing and environment helpers. All timings use process.hrtime.bigint().
import * as os from 'node:os';
import { readFileSync } from 'node:fs';
export function bench(name, fn, { B, N = 1000, warm = 100 }) {
  for (let i = 0; i < warm; i++) fn();
  const s = new Float64Array(N);
  for (let n = 0; n < N; n++) {
    const t0 = process.hrtime.bigint();
    for (let b = 0; b < B; b++) fn();
    const t1 = process.hrtime.bigint();
    s[n] = Number(t1 - t0) / B / 1e3; // microseconds per call (batch mean)
  }
  return { name, B, N, warm, unit: 'us', samples: Array.from(s) };
}
export function stats(arr) {
  const a = Float64Array.from(arr).sort();
  const q = (p) => { const i = (a.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return a[lo] + (a[hi] - a[lo]) * (i - lo); };
  const mean = a.reduce((x, y) => x + y, 0) / a.length;
  return { n: a.length, mean, median: q(0.5), q1: q(0.25), q3: q(0.75), iqr: q(0.75) - q(0.25), p95: q(0.95), p99: q(0.99), min: a[0], max: a[a.length - 1] };
}
export function env() {
  let affinity = null;
  try { affinity = readFileSync('/proc/self/status', 'utf8').match(/Cpus_allowed_list:\s*(.*)/)[1]; } catch {}
  const pkg = (name) => JSON.parse(readFileSync(new URL(`../node_modules/@noble/${name}/package.json`, import.meta.url))).version;
  return { node: process.versions.node, v8: process.versions.v8, openssl: process.versions.openssl,
    platform: process.platform, release: os.release(), cpuModel: os.cpus()[0].model, cpus: os.cpus().length, affinity,
    pkg: pkg('post-quantum'), curves: pkg('curves'), date: new Date().toISOString() };
}
