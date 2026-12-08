"""Compare the archive with the paper values and its two documented corrections."""
import argparse
from decimal import Decimal
import json
from pathlib import Path
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'harness'))
from make_tables import METRICS, load_summary, rounded, table_rows


def comparisons(summary, expected):
    for number in (3, 4):
        paper = expected[f'table{number}']
        rows = table_rows(summary, number)
        if list(paper) != [name for name, _, _ in rows]:
            raise ValueError(f'Table {number} rows differ from the paper fixture')
        for name, _, values in rows:
            for key, wanted, actual in zip(METRICS, paper[name], values, strict=True):
                yield f'Table {number} / {name} / {key}', wanted, actual
    for field, wanted in expected['section7'].items():
        value = summary
        for part in field.split('.'):
            value = value[part]
        if field == 'mean_ci95':
            entries = zip(('mean_ci95 lower', 'mean_ci95 upper'), wanted, value, strict=True)
        else:
            entries = [(field, wanted, value)]
        for label, printed, observed in entries:
            places = -Decimal(printed).as_tuple().exponent
            shift = 2 if field == 'share_ge10' else 0  # fraction to percent
            yield f'Section VII / {label}', printed, rounded(observed, places, shift=shift)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('results_dir', type=Path)
    args = parser.parse_args()
    expected = json.loads(Path(__file__).with_name('expected_paper_values.json').read_bytes())
    failures = 0
    total = 0
    print(f'{"Status":8}  {"Paper":>8}  {"Archive":>8}  Measurement')
    try:
        for label, wanted, actual in comparisons(load_summary(args.results_dir), expected):
            status = 'OK' if wanted == actual else 'MISMATCH'
            print(f'{status:8}  {wanted:>8}  {actual:>8}  {label}')
            failures += wanted != actual
            total += 1
    except (KeyError, ValueError, OSError) as error:
        parser.exit(1, f'MISMATCH: {error}\n')
    print(f'{total - failures}/{total} values match; {failures} mismatches')
    return int(failures != 0)


if __name__ == '__main__':
    sys.exit(main())
