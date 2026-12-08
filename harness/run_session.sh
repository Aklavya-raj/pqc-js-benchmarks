#!/bin/bash
# Usage (from harness/): CORE=2 ./run_session.sh ../results/session2
# Session 2: a same-day isolated run and a shared-process run of every bench_ops.mjs task,
# with both NTT equivalence checks and the environment record. Linux only (needs taskset).
set -euo pipefail
OUT=${1:?usage: CORE=2 ./run_session.sh <out_dir>}; CORE=${CORE:-2}; export CORE
command -v taskset >/dev/null || { echo "run_session.sh: taskset not found (Linux util-linux is required)" >&2; exit 1; }
if [ -e "$OUT" ] && [ -n "$(ls -A "$OUT")" ]; then echo "run_session.sh: $OUT is not empty; choose a new directory" >&2; exit 1; fi
mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)   # absolute, before changing into harness/
cd "$(dirname "$0")"
echo "+ node record_env.mjs > $OUT/environment.json"; node record_env.mjs > "$OUT/environment.json"
echo "+ node check_ntt16.mjs"
node check_ntt16.mjs | tee "$OUT/check_ntt16.json" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const r=JSON.parse(s);if(r.mulMismatches||r.vectorMismatches){console.error("check_ntt16 reported mismatches");process.exit(1)}})'
echo "+ node check_ntt_cond.mjs"; node check_ntt_cond.mjs > "$OUT/check_ntt_cond.json"; cat "$OUT/check_ntt_cond.json"
echo "+ ./run_all.sh $OUT/isolated"; ./run_all.sh "$OUT/isolated"
echo "+ ./run_shared.sh $OUT/shared"; ./run_shared.sh "$OUT/shared"
echo "+ python3 summarize_ops.py $OUT"; python3 summarize_ops.py "$OUT"
