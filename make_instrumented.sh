#!/bin/bash
# Builds instr/: a copy of the installed @noble/post-quantum 0.7.1 whose ML-DSA sign loop has
# five counter increments added (instrument-signer.patch). Nothing else changes. Run after `npm ci`.
set -e
cd "$(dirname "$0")"
grep -q '"version": "0.7.1"' node_modules/@noble/post-quantum/package.json
rm -rf instr && mkdir -p instr/node_modules/@noble
cp -r node_modules/@noble/post-quantum instr/node_modules/@noble/post-quantum
for d in hashes curves ciphers; do ln -s "$PWD/node_modules/@noble/$d" "instr/node_modules/@noble/$d"; done
patch instr/node_modules/@noble/post-quantum/ml-dsa.js < instrument-signer.patch
echo "instr/ ready"
