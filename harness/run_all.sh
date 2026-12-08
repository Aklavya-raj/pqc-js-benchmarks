#!/bin/bash
# Usage: CORE=2 ./run_all.sh results_dir     (each task in a fresh process, pinned to one core)
set -e; OUT=${1:-results}; CORE=${CORE:-2}; mkdir -p "$OUT/ops"
i=0; node bench_ops.mjs - list | while IFS= read -r t; do i=$((i+1)); taskset -c $CORE node bench_ops.mjs "$OUT/ops/$(printf %02d $i).json" "$t"; done
