# Benchmarks for 'Module-Lattice Post-Quantum Cryptography in JavaScript'

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24985648.svg)](https://doi.org/10.5281/zenodo.24985648)

This artifact contains the Node.js harness for ML-KEM-768 and ML-DSA-65 in the published `@noble/post-quantum` 0.7.1 package. It includes the five-line signer patch (`instrument-signer.patch`), the dependency lockfile (`package-lock.json`), raw per-sample results, their summary (`benchmark_results.json`), the figure script (`harness/make_figures.py`), the P1 measurement environment, the session-2 shared-process results and the P2 browser harness and results, including one run on Node.js 24. The operation suite also includes JavaScript and native cryptography baselines.

## Quick start: regenerate the paper's tables and figures (no re-measurement, about one minute)

Run these from the repository root. You need npm and Python 3.10 or newer.

```sh
npm ci
python3 -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt
npm run tables      # the paper's Tables II-IV -> tables-final/final_table2.tex ... final_table4.tex
                    # (session-1 columns also -> tables/table3.md, tables/table4.md, named after the draft)
npm run figures     # Fig. 1 -> figures-out/fig1.pdf (fig2.pdf is an extra plot, not in the paper)
npm run check       # printed values vs results/ (OK/MISMATCH)
```

The measurements used Node.js 22, and `nvm use` reads that version from `.nvmrc`. Newer Node versions also run the quick start, but `npm ci` prints a harmless `EBADENGINE` warning.

`npm run check` runs three checks and exits with status 1 on any mismatch. It compares 65 session-1 values in Tables II–III and Section VII with `results/summary.json` (65 of 65 match), compares all 133 values of the paper's Tables II–IV with values rebuilt from `results/`, `results/session2/` and `results/p2/` (133 of 133 match, including both Node.js 24 columns of Table IV), and checks that `benchmark_results.json` matches `results/summary.json` byte for byte. Each value is rounded once, directly from full precision. An earlier draft printed 0.20 µs for the ML-KEM NTT IQR and 13.41 µs for the rebuilt-control median because it rounded the data (0.1947 and 13.4046) twice; the paper prints the correct values, 0.19 and 13.40 (see `errata` in `tests/expected_paper_values.json`).

The original figures use Liberation Serif. If that font is unavailable, Matplotlib uses DejaVu Serif, which changes text widths and legend spacing.

## Re-measure on your own machine

Run `npm run reproduce` after the quick-start install. Full measurements use Bash, `patch` and, on Linux, `taskset` from util-linux. The driver starts each operation in a fresh process, pinned to core 2 by default. On a system without `taskset`, it warns and runs unpinned. The command writes measurements to `results-local/`, tables to `tables-local/` and figures to `figures-local/`. The driver requires a new or empty measurement directory.

For a smoke test, call the driver directly with `node reproduce_benchmarks.mjs --quick --out /tmp/pqc-smoke`, choosing a fresh output directory on each run. Don't use `npm run reproduce -- --quick`: `npm run reproduce` chains three commands, so npm would pass the flags to the last one. The smoke test skips the operation suite, collects 200 observations in each signing experiment and runs each memory test once. To choose a CPU for a full run, use `CORE=0 npm run reproduce` or `node reproduce_benchmarks.mjs --core 0`. Absolute timings depend on the machine. Compare the runtime, CPU and affinity in your `environment.json` with P1 when interpreting a difference.

## Session 2: shared process and conditional add/sub

Session 2 adds two Node.js experiments to the isolated configuration above.

- **Shared process.** `harness/run_shared.sh` runs the same tasks as `run_all.sh`, one fresh process per task on the same core. Each process first loads `harness/shared_preload.mjs`, which runs ML-KEM-768 and ML-DSA-65 key generation, encapsulation, decapsulation, signing and verification for `SHARED_ROUNDS` rounds (default 100) before the task under test is timed. This is closer to a page that uses both schemes.
- **Conditional add/sub.** The task `kernel:ML-DSA forward NTT (conditional add/sub)` times `harness/ntt_cond.mjs`. It is the rebuilt control NTT with ML-KEM-style additions and subtractions (one conditional correction instead of `mod()`). Because ML-DSA inputs can be negative, it first reduces the 256 inputs into [0, q), and that pass is timed. `harness/check_ntt_cond.mjs` compares it with the library's NTT on 11,514 vectors, including one-hot negative vectors that would expose a missing input reduction.

On Linux with Node.js 22, run the session from the repository root:

```sh
cd harness && CORE=2 ./run_session.sh ../results/session2
```

It records the environment, runs both equivalence checks, runs all tasks isolated (`isolated/`) and shared (`shared/`), and writes `summary.json` with each median and the shared/isolated ratio. `npm run session2` writes to `results-local/session2/` instead. The paper's session-2 files (measured on 2026-12-08) are in `results/session2/`, and `python3 harness/summarize_ops.py results/session2` rebuilds their `summary.json` without measuring again.

## Platform P2: Node and browsers on the author's laptop

The `browser/` folder runs the ML-KEM-768 and ML-DSA-65 operations and both library NTT kernels in Chrome, in Firefox and in Node.js on the same machine. Where `crypto.subtle` supports ML-KEM-768 and ML-DSA-65 (Chrome 155 or newer), it also times the native Web Crypto versions. Each task is timed in its own new Worker or Node process, with the same batches, warm-up and statistics as `harness/common.mjs`. The page is served with COOP and COEP headers, so it is cross-origin isolated. Every task also records the measured `performance.now()` resolution.

Before a run, close other apps, turn off Low Power Mode and keep the benchmark tab in the foreground. The paper's P2 runs (2026-12-08, in `results/p2/`) were made on battery power with Low Power Mode off; `results/p2/power.txt` records the power state before each browser run. macOS cannot pin a process to one core, so these runs are unpinned. On macOS, from the repository root:

```sh
nvm install 22 && nvm use      # or any other way to run Node.js 22
npm ci
npm run p2:node                # Node.js reference -> results/p2/node.json
npm run p2:serve               # leave running; serves http://localhost:8080
#   in Chrome, open http://localhost:8080/?autorun=1 and wait for "done"   -> results/p2/chrome.json
#   in Firefox, open the same URL and wait for "done"                       -> results/p2/firefox.json
#   then stop the server with Ctrl+C
npm run p2:summary             # prints the table and writes results/p2/summary.json
```

Then commit `results/p2/`. A second run of the same runtime is saved as `chrome-2.json` and so on; nothing is overwritten. For a smoke test, use `P2_QUICK=1 npm run p2:node` and `http://localhost:8080/?autorun=1&quick=1`. Both use N = 20 and write to `results-local/p2-quick/`. Native tasks that a runtime does not support are recorded as `unsupported`.

The Node.js 24 run (Node.js 24.24.0, V8 13.6, 2026-12-16, on battery with Low Power Mode off) is `results/p2/node24.json`; it supplies both Node.js 24 columns of Table IV (the library and native Web Crypto) and the Node.js 24 figures in Section VII-B of the paper. It is the same `npm run p2:node` with Node.js 24 first on `PATH`, renamed from `node-2.json`; `npm run p2:summary` lists it as a fourth runtime, `node24`, and `harness/make_final_tables.py` reads it for Table IV. Its power reading is the `## node24` block of `results/p2/power.txt`, and `results/p2/sw_vers.txt` holds the `sw_vers` output recorded with it. The RQ1 ratios in Section VII-B divide the ML-DSA NTT median by the ML-KEM NTT median in the same Table IV column, the last two rows of `tables-final/final_table4.tex`; for Node.js 24, 32.94 / 4.00 = 8.2.

## Measurement platforms

Platform P1, session 1 (Tables II–III, session-1 columns, and Section VII):

Intel(R) Xeon(R) Processor @ 2.30GHz, 4 logical CPUs, pinned to core 2.
Kernel `6.18.44-fc-v1252` (linux).
Node.js 22.23.5, V8 12.4.254.21-node.57, OpenSSL 3.5.9.
`@noble/post-quantum` 0.7.1 and `@noble/curves` 2.4.0.
Recorded from 2026-12-05T16:34:59.388Z through 2026-12-05T16:42:35.090Z.

Section VI-B of the paper supplies the machine description (cloud VM, 4 vCPUs), operating system (Ubuntu 24.04) and CPUID (family 6, model 173).

Platform P1, session 2 (the last two columns of Tables II–III): a second VM of the same type (kernel `6.18.44-fc-v1362`) with the same software, every task pinned to core 2, measured on 2026-12-08; see `results/session2/run.json`.

Platform P2 (Table IV): Apple M1 MacBook Air (8 cores, 8 GB), Node.js 22.23.5, Node.js 24.24.0, Chrome 158 and Firefox 162, unpinned and on battery; see `results/p2/`. According to the laptop's install log (`/var/log/install.log`) and restart times, the Node.js 22, Chrome and Firefox runs of Table IV (2026-12-08, 18:18–18:22 UTC) ran on macOS 27.3 beta 3, build 26C5056a; the macOS 27.3 release candidate, build 26C60, was installed after them (restart at 19:17 UTC). The Node.js 24 run (2026-12-16) ran on build 26C60, as `results/p2/sw_vers.txt` records. `uname -r` gave 27.3.0 on both builds.

## What each file does

| File | Purpose |
|---|---|
| `harness/bench_ops.mjs` | Times ML-KEM-768 and ML-DSA-65 operations, JavaScript and native baselines, library NTT kernels, the 16-bit ablation and the conditional add/sub variant. |
| `harness/run_all.sh` | Runs each operation in a fresh process pinned to `$CORE` on Linux. |
| `harness/ntt16.mjs`, `harness/check_ntt16.mjs` | Implement the 16-bit-limb ML-DSA NTT and check it against the library. |
| `harness/attempts.mjs` | Counts attempts across 10,000 signatures and verifies each signature. |
| `harness/sign_latency.mjs` | Measures per-call latency of the published `ml_dsa65.sign`. |
| `harness/memory.mjs` | Measures retained `arrayBuffers` and `heapUsed` per session. |
| `harness/negative.mjs` | Runs the Section VI-C negative tests. |
| `harness/analyze.py` | Summarizes the raw measurements and calculates the rejection-sampling statistics. |
| `harness/shared_preload.mjs`, `harness/run_shared.sh` | Run every task in the shared-process configuration. |
| `harness/ntt_cond.mjs`, `harness/check_ntt_cond.mjs` | Implement the conditional add/sub ML-DSA NTT and check it against the library. |
| `harness/run_session.sh`, `harness/summarize_ops.py` | Run session 2 (isolated and shared) and summarize both configurations. |
| `browser/bench-core.mjs` | Defines the P2 tasks, timing and statistics shared by the browser Workers and Node. |
| `browser/index.html`, `browser/page.mjs`, `browser/worker.mjs` | Run each P2 task in a new Worker and save the results. |
| `browser/server.mjs` | Serves the page with COOP/COEP/CORP headers and stores results in `results/p2/`. |
| `browser/run-node.mjs`, `browser/summarize_p2.py` | Run the P2 tasks in Node.js and summarize all P2 runtimes. |
| `harness/make_tables.py`, `harness/make_figures.py` | Generate the session-1 columns of Tables II–III (`tables/table3.*` and `tables/table4.*`, named after the draft) and Fig. 1 (plus an extra plot, `fig2.pdf`). |
| `harness/make_final_tables.py`, `tests/check_final_tables.py` | Rebuild the final paper's Tables II–IV (session-2 columns; P2 table with the library in Node.js 22 and 24, Chrome and Firefox, and native Web Crypto in Node.js 24 and Chrome) and check them against the printed values. |
| `results/`, `figures/`, `tables/` | Hold the archived samples and summaries, the archived figure PDFs and tables generated from the archive. |
| `benchmark_results.json`, `tools/check_copy.py` | Provide and check a byte-for-byte copy of `results/summary.json`. |
| `reproduce_benchmarks.mjs`, `harness/record_env.mjs` | Run new measurements and record the local environment. |
| `environment/P1.json`, `environment/P1.md` | Describe the measurement environment used in the paper. |
| `tools/extract_env.py`, `tools/render_env.py` | Check the archived environment records and render the platform description. |
| `tests/expected_paper_values.json`, `tests/check_paper_numbers.py` | Store printed paper values at their published precision and check each against the summary. |
| `instrument-signer.patch`, `make_instrumented.sh` | Build the instrumented signer used for attempt counts. |
| `package-lock.json`, `.nvmrc`, `requirements.txt` | Specify the JavaScript dependencies, Node major version and Python packages. |
| `CITATION.cff`, `.zenodo.json`, `LICENSE` | Supply citation, archive and licence metadata. |

## The signer patch

`make_instrumented.sh` applies `instrument-signer.patch` to a copy of `ml-dsa.js`, adding five counter increments. Only `harness/attempts.mjs` uses that copy. It verifies every resulting signature with the unmodified library, and all signing latencies come from the unmodified package.

## How to cite

The paper title, authors and software citation are in [CITATION.cff](CITATION.cff).

Release v1.0.2-paper is the version the paper cites; its version DOI is on its Zenodo record. The concept DOI [10.5281/zenodo.24985648](https://doi.org/10.5281/zenodo.24985648) always resolves to the latest version.

Compared with release v1.0.1-paper (DOI [10.5281/zenodo.25304654](https://doi.org/10.5281/zenodo.25304654)), v1.0.2-paper changes only how Table IV is rebuilt. `harness/make_final_tables.py` now reads `results/p2/node24.json` and writes both Node.js 24 columns of Table IV, the library and native Web Crypto; v1.0.1-paper's script read only the Node.js 22, Chrome and Firefox files, so it rebuilt Table IV without them. `tests/expected_final_tables.json` gains the Node.js 24 values printed in Table IV (eight library, six native) and its shorter labels `ML-KEM-768 encaps.` and `decaps.`, and `tests/check_final_tables.py` now also fails when a rebuilt table has a different number of columns from the paper. The raw measurements, Fig. 1 and Tables II and III are unchanged.

Compared with release v1.0-paper (DOI [10.5281/zenodo.24985649](https://doi.org/10.5281/zenodo.24985649)), v1.0.1-paper adds the scripts that rebuild and check the final paper's Tables II–IV (`harness/make_final_tables.py`, `tests/check_final_tables.py`), the P2 run on Node.js 24 and the macOS version of P2, and a layout fix for Fig. 1: the P99 line no longer runs through the legend and the note. The measured data of v1.0-paper are unchanged.

## Licence

MIT, copyright 2026 Nitin Gupta and Aklavya Raj. [LICENSE](LICENSE)
