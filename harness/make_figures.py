"""Builds Fig. 1 and Fig. 2 on fresh canvases and saves each straight to its own PDF.
Usage: python3 make_figures.py results/ figures/"""
import json, os, sys
import numpy as np
import matplotlib
matplotlib.use('pdf')
import matplotlib.pyplot as plt
R, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
plt.rcParams.update({'font.family': 'serif', 'font.serif': ['Liberation Serif', 'DejaVu Serif'], 'mathtext.fontset': 'stix',
                     'font.size': 8, 'pdf.fonttype': 42, 'axes.spines.top': False, 'axes.spines.right': False})
W = 3.5  # IEEE column width, inches
# ---- Fig. 1: measured attempt counts vs geometric model
A = json.load(open(os.path.join(R, 'attempts.json')))
c = np.array(A['counts']); N = len(c); kmax = 30
ks = np.arange(1, kmax + 1)
obs = np.array([(c == k).mean() for k in ks]) * 100
p = 1 / 5.14  # complete accounting of all four rejection conditions [22]
pmf = (1 - p) ** (ks - 1) * p * 100
fig, ax = plt.subplots(figsize=(W, 1.8))
ax.bar(ks, obs, width=0.8, color='#4C78A8', label=f'Measured, $N$ = {N:,} signatures')
ax.plot(ks, pmf, color='#E45756', marker='o', ms=2.5, lw=1.1, label=f'Geometric model, $p$ = 1/5.14')
for q, lab in ((np.median(c), 'median'), (np.percentile(c, 95, method='inverted_cdf'), 'P95'), (np.percentile(c, 99, method='inverted_cdf'), 'P99')):
    ax.axvline(q, color='0.35', lw=0.7, ls='--'); ax.text(q + 0.3, ax.get_ylim()[1] * 0.97 if False else 19.5, f'{lab} = {int(q)}', fontsize=6.5, color='0.25', va='top')
ax.set_xlim(0.3, kmax + 0.7); ax.set_ylim(0, 21)
ax.set_xlabel('Attempts needed for one signature'); ax.set_ylabel('Share of signatures (%)')
ax.set_xticks([1, 5, 10, 15, 20, 25, 30])
# White, borderless backgrounds keep the P99 line from running through the legend and the note.
ax.legend(frameon=True, facecolor='white', edgecolor='none', framealpha=1.0, fontsize=6.5, loc='upper right', bbox_to_anchor=(1.0, 0.82))
ax.text(0.98, 0.40, f'measured mean = {c.mean():.2f} attempts\nlargest count = {c.max()} (beyond axis)' if c.max() > kmax else f'measured mean = {c.mean():.2f}', transform=ax.transAxes, ha='right', fontsize=6.5, linespacing=1.45,
        bbox=dict(boxstyle='square,pad=0.25', facecolor='white', edgecolor='none'), zorder=4)
fig.tight_layout(pad=0.3); fig.savefig(os.path.join(OUT, 'fig1.pdf'), metadata={'CreationDate': None, 'ModDate': None}); plt.close(fig)
# ---- Fig. 2: artifact sizes from Table I
labels = ['P-256', 'RSA\n2048', 'KEM\n512', 'KEM\n768', 'KEM\n1024', 'DSA\n44', 'DSA\n65', 'DSA\n87']
pk = [64, 256, 800, 1184, 1568, 1312, 1952, 2592]
ct = [64, 256, 768, 1088, 1568, 2420, 3309, 4627]  # signature for P-256 (ECDSA), RSA, ML-DSA; ciphertext for ML-KEM
x = np.arange(len(labels)); w = 0.38
fig, ax = plt.subplots(figsize=(W, 1.85))
ax.bar(x - w / 2, pk, w, color='#4C78A8', label='Public key')
ax.bar(x + w / 2, ct, w, color='#F58518', label='Ciphertext (ML-KEM) or signature (others)')
ax.axhline(2953, color='0.2', lw=0.8, ls='--')
ax.text(-0.45, 3080, 'QR Version 40, level L, binary mode: 2,953 B', fontsize=6.5)
for i in (5, 6, 7): ax.text(x[i] + w / 2, ct[i] + 60, f'{ct[i]:,}', ha='center', fontsize=6)
ax.set_xticks(x); ax.set_xticklabels(labels, fontsize=6.5); ax.set_ylabel('Size (bytes)'); ax.set_ylim(0, 5000)
ax.legend(frameon=False, fontsize=6.5, loc='upper left')
fig.tight_layout(pad=0.3); fig.savefig(os.path.join(OUT, 'fig2.pdf'), metadata={'CreationDate': None, 'ModDate': None}); plt.close(fig)
print('wrote', OUT)
