"""Compare the guide's named results file with the archived summary, byte for byte."""
import argparse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('copy', type=Path, nargs='?', default=ROOT / 'benchmark_results.json')
parser.add_argument('summary', type=Path, nargs='?', default=ROOT / 'results/summary.json')
args = parser.parse_args()
if args.copy.read_bytes() != args.summary.read_bytes():
    raise SystemExit(f'MISMATCH: {args.copy} differs from {args.summary}')
print('OK: benchmark_results.json matches results/summary.json byte for byte')
