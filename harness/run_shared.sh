#!/bin/bash
# Usage: CORE=2 SHARED_ROUNDS=100 ./run_shared.sh results_dir
# Same as run_all.sh (same task list and numbering, one fresh process per task, pinned to one core),
# except that each process first runs shared_preload.mjs, which uses ML-KEM-768 and ML-DSA-65.
set -e; OUT=${1:-results}; CORE=${CORE:-2}; SHARED_ROUNDS=${SHARED_ROUNDS:-100}; export SHARED_ROUNDS; mkdir -p "$OUT/ops"
printf '{"configuration": "shared", "preload": "harness/shared_preload.mjs", "rounds": %d}\n' "$SHARED_ROUNDS" > "$OUT/config.json"
i=0; node bench_ops.mjs - list | while IFS= read -r t; do i=$((i+1)); taskset -c $CORE node --import ./shared_preload.mjs bench_ops.mjs "$OUT/ops/$(printf %02d $i).json" "$t"; done
