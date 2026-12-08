"""Render Tables III and IV from a results directory containing summary.json."""
import argparse
from decimal import Decimal, ROUND_HALF_UP
import json
from pathlib import Path
import re

METRICS = ('median', 'iqr', 'p95')
KERNELS = [
    ('ML-KEM forward NTT (library)', r'ML-KEM NTT, 7 layers (\code{Uint16Array})'),
    ('ML-DSA forward NTT (library)', r'ML-DSA NTT, 8 layers (\code{Int32Array})'),
    ('ML-DSA forward NTT (rebuilt, library mul)', 'ML-DSA NTT, rebuilt (control)'),
    ('ML-DSA forward NTT (16-bit limbs)', 'ML-DSA NTT, 16-bit limbs (ablation)'),
    ('copy only (Int32Array.slice)', r'Copy of a 256-entry \code{Int32Array}'),
]
PQ = ['ML-KEM-768 keygen', 'ML-KEM-768 encapsulate', 'ML-KEM-768 decapsulate',
      'ML-DSA-65 keygen', 'ML-DSA-65 sign', 'ML-DSA-65 verify']
CLASSICAL = ['X25519 shared secret', 'Ed25519 sign', 'Ed25519 verify',
             'ECDSA P-256 sign', 'ECDSA P-256 verify']


def load_summary(directory):
    return json.loads((directory / 'summary.json').read_bytes(), parse_float=Decimal)


def rounded(value, places, *, shift=0):
    number = Decimal(value)
    if shift:
        # Unit conversions change only the exponent, preserving every input digit.
        sign, digits, exponent = number.as_tuple()
        number = Decimal((sign, digits, exponent + shift))
    return format(number.quantize(Decimal(1).scaleb(-places), rounding=ROUND_HALF_UP), 'f')


def table_rows(summary, number):
    if number == 3:
        specs = [('kernel', name, label) for name, label in KERNELS]
        shift, places = 0, 2
    else:
        specs = [('pq', name, name) for name in PQ]
        specs.extend(('js-classical', name, name) for name in CLASSICAL)
        shift, places = -3, 3  # microseconds to milliseconds

    rows = []
    for group, name, label in specs:
        matches = [op for op in summary['ops'] if (op['group'], op['name']) == (group, name)]
        if len(matches) != 1:
            raise ValueError(f'Expected one operation {group}/{name}, found {len(matches)}')
        op = matches[0]
        values = [rounded(op[key], places, shift=shift) for key in METRICS]
        rows.append((name, label, values))
    return rows


def render(rows, number):
    title = 'Table III. NTT kernels (µs)' if number == 3 else 'Table IV. Whole operations (ms)'
    md = [f'## {title}', '', '| Operation | Median | IQR | P95 |', '|---|---:|---:|---:|']
    tex = [r'\begin{tabular}{@{}lrrr@{}}', r'\toprule',
           r'Operation & Median & IQR & P95 \\', r'\midrule']
    for name, label, values in rows:
        if number == 4 and name == CLASSICAL[0]:
            tex.append(r'\midrule')
        md_label = re.sub(r'\\code\{([^}]+)\}', r'`\1`', label)
        md.append('| ' + ' | '.join([md_label, *values]) + ' |')
        tex.append(' & '.join([label, *values]) + r' \\')
    tex.extend([r'\bottomrule', r'\end{tabular}'])
    return {'md': '\n'.join(md) + '\n', 'tex': '\n'.join(tex) + '\n'}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('results_dir', type=Path)
    parser.add_argument('out_dir', type=Path)
    args = parser.parse_args()
    try:
        summary = load_summary(args.results_dir)
        tables = {n: render(table_rows(summary, n), n) for n in (3, 4)}
    except (OSError, KeyError, ValueError) as error:
        parser.exit(1, f'Cannot build paper tables: {error}\n')
    args.out_dir.mkdir(parents=True, exist_ok=True)
    for number, formats in tables.items():
        for ext, content in formats.items():
            (args.out_dir / f'table{number}.{ext}').write_text(content, encoding='utf-8')
    print(f'Wrote Tables III and IV to {args.out_dir}')
