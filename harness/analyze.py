"""Summaries for the paper: attempts (chi-square vs geometric), ops tables. Usage: python3 analyze.py results/"""
import json, sys, glob, os
import numpy as np
from scipy import stats as st
R = sys.argv[1]
A = json.load(open(os.path.join(R, 'attempts.json')))
c = np.array(A['counts'])
out = {'N': len(c), 'verifyFailures': A['verifyFailures'], 'mean': c.mean(), 'median': float(np.median(c)),
       'p95': float(np.percentile(c, 95, method='inverted_cdf')), 'p99': float(np.percentile(c, 99, method='inverted_cdf')),
       'max': int(c.max()), 'share_ge10': float((c >= 10).mean()), 'rejections': A['rejections'], 'totalAttempts': A['totalAttempts']}
se = c.std(ddof=1) / np.sqrt(len(c)); out['mean_ci95'] = [c.mean() - 1.96 * se, c.mean() + 1.96 * se]
def chisq(p):
    kmax = c.max(); ks = np.arange(1, kmax + 1)
    obs = np.array([(c == k).sum() for k in ks], float)
    pmf = (1 - p) ** (ks - 1) * p; exp = pmf * len(c)
    exp[-1] += len(c) * (1 - p) ** kmax  # tail mass into the last bin
    # pool from the right until each expected count >= 5
    O, E = list(obs), list(exp)
    while E[-1] < 5: E[-2] += E[-1]; O[-2] += O[-1]; E.pop(); O.pop()
    chi = sum((o - e) ** 2 / e for o, e in zip(O, E)); df = len(O) - 1
    return {'p': p, 'bins': len(O), 'chi2': chi, 'df': df, 'pvalue': float(st.chi2.sf(chi, df)), 'lastBin': f'>={len(O)}'}
out['chisq_line23'] = chisq(0.1954)
out['chisq_allchecks'] = chisq(1 / 5.14)
L = json.load(open(os.path.join(R, 'sign_latency.json'))); out['signLatency_ms'] = L['stats']
ops = [json.load(open(f)) for f in sorted(glob.glob(os.path.join(R, 'ops', '*.json')))]
out['ops'] = [{'group': o['group'], 'name': o['name'], 'impl': o['impl'], 'B': o['B'], 'N': o['N'], **{k: o['stats'][k] for k in ('median', 'iqr', 'p95', 'min', 'max')}} for o in ops]
out['env'] = ops[0]['env'] if ops else A['env']  # quick mode skips the operation suite
mem = [json.loads(l) for l in open(os.path.join(R, 'memory.jsonl'))]
for k in ('kem', 'dsa'):
    m = [x for x in mem if x['kind'] == k]
    ab = np.array([x['arrayBuffersPerSession'] for x in m]); hu = np.array([x['heapUsedPerSession'] for x in m])
    out['mem_' + k] = {'runs': len(m), 'sessions': m[0]['sessions'], 'payload': m[0]['payloadBytesPerSession'], 'ab_mean': ab.mean(), 'ab_min': ab.min(), 'ab_max': ab.max(), 'heap_mean': hu.mean(), 'heap_min': hu.min(), 'heap_max': hu.max()}
json.dump(out, open(os.path.join(R, 'summary.json'), 'w'), indent=1, default=float)
print(json.dumps({k: v for k, v in out.items() if k != 'ops'}, indent=1, default=float))
for o in out['ops']: print(f"{o['group']:13s} {o['name']:45s} med {o['median']:9.3f} iqr {o['iqr']:7.3f} p95 {o['p95']:9.3f} min {o['min']:9.3f} max {o['max']:9.3f} B={o['B']} N={o['N']}")
