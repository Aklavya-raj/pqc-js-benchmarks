# Benchmarks for "Module-Lattice Post-Quantum Cryptography in JavaScript"

Harness, raw results and figure script behind Tables III–IV, Figs. 1–2 and the measured values in Section VII.
Everything times the published `@noble/post-quantum` 0.7.1 package (pinned in `package-lock.json`).

## Requirements
Node.js 22, Python 3 with `numpy`, `scipy` and `matplotlib`, Linux `taskset` (util-linux) and `patch`.

## Reproduce

`npm run reproduce` runs the full suite and generates local tables and figures. Pass smoke-test or output options directly to the driver, for example `node reproduce_benchmarks.mjs --quick --out /tmp/pqc-smoke`. To rebuild from the archived samples, use `npm run tables` and `npm run figures`.

```bash
npm ci                      # installs @noble/post-quantum 0.7.1 and @noble/{curves,hashes,ciphers} 2.4.0
./make_instrumented.sh      # builds instr/: a copy of the signer with 5 counter lines (instrument-signer.patch)
cd harness
mkdir -p ../results-local
node check_ntt16.mjs        # 16-bit-limb NTT must match the library NTT (expects 0 mismatches)
node negative.mjs > ../results-local/negative.json
CORE=2 ./run_all.sh ../results-local                                    # Tables III and IV: one fresh process per task
taskset -c 2 node attempts.mjs 10000 ../results-local/attempts.json     # attempt counts (instrumented copy)
taskset -c 2 node sign_latency.mjs 10000 ../results-local/sign_latency.json   # per-call signing latency (unmodified)
for k in kem dsa; do for i in $(seq 10); do taskset -c 2 node --expose-gc memory.mjs $k 100; done; done > ../results-local/memory.jsonl
python3 analyze.py ../results-local          # writes results-local/summary.json (medians, IQR, P95, chi-square)
python3 make_figures.py ../results-local ../figures-local   # fig1.pdf, fig2.pdf
```
Timings depend on the machine. The paper's numbers come from the files in `results/`, measured on:
cloud VM, Intel Xeon @ 2.30 GHz (family 6, model 173), 4 vCPUs, Ubuntu 24.04, Linux 6.18.44,
pinned to core 2; Node.js 22.23.5, V8 12.4.254.21, OpenSSL 3.5.9 (see `env` in each result file).

## Files
| File | What it measures |
|---|---|
| `harness/bench_ops.mjs` | ML-KEM-768 / ML-DSA-65 operations, `@noble/curves` baselines, native `node:crypto`, library NTT kernels, 16-bit ablation |
| `harness/run_all.sh` | runs every `bench_ops.mjs` task in its own process, pinned to `$CORE` |
| `harness/ntt16.mjs`, `check_ntt16.mjs` | 16-bit-limb ML-DSA NTT and its equality check against the library |
| `harness/attempts.mjs` | signing attempts for 10,000 signatures; every signature verified with the unmodified library |
| `harness/sign_latency.mjs` | per-call latency of the unmodified `ml_dsa65.sign` |
| `harness/memory.mjs` | retained `arrayBuffers` / `heapUsed` per session |
| `harness/negative.mjs` | negative tests of Section VI-C |
| `harness/analyze.py`, `harness/make_figures.py` | summary statistics and both figures |

## Files added

- `reproduce_benchmarks.mjs` runs the harness into a separate output directory.
- `benchmark_results.json` is a byte-for-byte copy of `results/summary.json`.
- `environment/` records the paper's P1 platform.
- `CITATION.cff` gives citation metadata. `LICENSE` contains the MIT licence.
