"""Render the final paper's Tables II-IV (session-2 columns and the P2 table).

Usage: python3 harness/make_final_tables.py results tables
Reads results/summary.json (session 1), results/session2/summary.json and
results/p2/{node,node24,chrome,firefox}.json.
Every value is rounded once, from full precision, with ROUND_HALF_UP.
"""
import argparse
from decimal import Decimal, ROUND_HALF_UP
import json
from pathlib import Path

from make_tables import KERNELS, PQ, CLASSICAL, load_summary, rounded

LABELS = {
    'ML-KEM forward NTT (library)': r'ML-KEM NTT (\code{Uint16Array})',
    'ML-DSA forward NTT (library)': r'ML-DSA NTT (\code{Int32Array})',
    'ML-DSA forward NTT (rebuilt, library mul)': 'ML-DSA NTT, rebuilt (control)',
    'ML-DSA forward NTT (16-bit limbs)': 'ML-DSA NTT, 16-bit limbs',
    'ML-DSA forward NTT (conditional add/sub)': r'ML-DSA NTT, cond.\ add/sub',
    'copy only (Int32Array.slice)': r'Copy of a 256-entry \code{Int32Array}',
}
KERNEL_ORDER = [KERNELS[0][0], KERNELS[1][0], KERNELS[2][0], KERNELS[3][0],
                'ML-DSA forward NTT (conditional add/sub)', KERNELS[4][0]]
P2_ROWS = PQ + ['ML-KEM forward NTT (library)', 'ML-DSA forward NTT (library)']
P2_LABELS = {'ML-KEM-768 encapsulate': 'ML-KEM-768 encaps.', 'ML-KEM-768 decapsulate': 'ML-KEM-768 decaps.',
             'ML-KEM forward NTT (library)': 'ML-KEM NTT kernel', 'ML-DSA forward NTT (library)': 'ML-DSA NTT kernel'}
# Columns of Table IV, in the paper's order. Each name is a raw result file in results/p2/.
# Library: Node.js 22, Node.js 24, Chrome 158, Firefox 162.
P2_RUNTIMES = ('node', 'node24', 'chrome', 'firefox')
# Native Web Crypto: Node.js 24 and Chrome 158 (Node.js 22 and Firefox 162 do not offer ML-KEM or ML-DSA there).
P2_NATIVE = ('node24', 'chrome')


def find(ops, group, name):
    hits = [op for op in ops if (op['group'], op['name']) == (group, name)]
    if len(hits) != 1:
        raise ValueError(f'Expected one operation {group}/{name}, found {len(hits)}')
    return hits[0]


def p1_rows(s1, s2, kernels):
    if kernels:
        specs, shift, places = [('kernel', n, LABELS[n]) for n in KERNEL_ORDER], 0, 2
    else:
        specs = [('pq', n, n) for n in PQ] + [('js-classical', n, n) for n in CLASSICAL]
        shift, places = -3, 3
    rows = []
    for group, name, label in specs:
        try:
            a = find(s1['ops'], group, name)
            first = [rounded(a[k], places, shift=shift) for k in ('median', 'iqr', 'p95')]
        except ValueError:
            first = ['--', '--', '--']  # not measured in session 1
        b = find(s2['ops'], group, name)
        rows.append((name, [label, *first, rounded(b['isolated']['median'], places, shift=shift),
                            rounded(b['shared']['median'], places, shift=shift)]))
    return rows


def p2_rows(p2dir):
    runs = {rt: {t['id']: t for t in json.loads((p2dir / f'{rt}.json').read_bytes(), parse_float=Decimal)['tasks']}
            for rt in dict.fromkeys(P2_RUNTIMES + P2_NATIVE)}

    def median(rt, task_id, places):
        task = runs[rt].get(task_id)
        if task is None or 'unsupported' in task:
            return '--'
        if task['unit'] != 'us':
            raise ValueError(f"{rt}.json, {task_id}: unit {task['unit']!r}, expected 'us'")
        value = Decimal(task['stats']['median']).quantize(Decimal(1).scaleb(-places), rounding=ROUND_HALF_UP)
        return f'{value:,}' if places == 0 else format(value, 'f')

    rows = []
    for name in P2_ROWS:
        if name in PQ:
            cells = ([median(rt, 'js:' + name, 0) for rt in P2_RUNTIMES]
                     + [median(rt, 'native:' + name, 1) for rt in P2_NATIVE])
        else:  # NTT kernels: Web Crypto has no NTT
            cells = [median(rt, 'kernel:' + name, 2) for rt in P2_RUNTIMES] + ['--'] * len(P2_NATIVE)
        rows.append((name, [P2_LABELS.get(name, name), *cells]))
    return rows


def tex(rows, midrule_before=None):
    out = []
    for name, cells in rows:
        if name == midrule_before:
            out.append(r'\midrule')
        out.append(' & '.join(cells) + r'\\')
    return '\n'.join(out) + '\n'


def build(results):
    s1 = load_summary(results)
    s2 = load_summary(results / 'session2')
    return {
        'final_table2': p1_rows(s1, s2, True),
        'final_table3': p1_rows(s1, s2, False),
        'final_table4': p2_rows(results / 'p2'),
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('results_dir', type=Path)
    parser.add_argument('out_dir', type=Path)
    args = parser.parse_args()
    try:
        tables = build(args.results_dir)
    except (OSError, KeyError, ValueError) as error:
        parser.exit(1, f'Cannot build final tables: {error}\n')
    args.out_dir.mkdir(parents=True, exist_ok=True)
    breaks = {'final_table2': None, 'final_table3': CLASSICAL[0], 'final_table4': 'ML-KEM forward NTT (library)'}
    for key, rows in tables.items():
        (args.out_dir / f'{key}.tex').write_text(tex(rows, breaks[key]), encoding='utf-8')
    print(f'Wrote the final Tables II-IV (table bodies) to {args.out_dir}')
