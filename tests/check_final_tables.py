"""Compare the final paper's Tables II-IV with the values rebuilt from results/."""
import argparse
import json
from pathlib import Path
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'harness'))
from make_final_tables import build


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('results_dir', type=Path)
    args = parser.parse_args()
    expected = json.loads(Path(__file__).with_name('expected_final_tables.json').read_bytes())
    total = failures = 0
    for key, rows in build(args.results_dir).items():
        paper = expected[key]
        if [cells[0] for _, cells in rows] != [row[0] for row in paper]:
            print(f'MISMATCH  {key}: row labels differ from the paper'); return 1
        for (_, cells), want in zip(rows, paper):
            if len(cells) != len(want):
                print(f'MISMATCH  {key} / {cells[0]}: paper has {len(want) - 1} value columns, rebuilt {len(cells) - 1}'); return 1
            for i, (a, b) in enumerate(zip(cells[1:], want[1:]), 1):
                total += 1
                if a != b:
                    failures += 1
                    print(f'MISMATCH  {key} / {cells[0]} / column {i}: paper {b}, rebuilt {a}')
    print(f'{total - failures}/{total} final-table values match; {failures} mismatches')
    return int(failures != 0)


if __name__ == '__main__':
    sys.exit(main())
