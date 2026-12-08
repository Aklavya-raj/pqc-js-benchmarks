#!/usr/bin/env python3
"""Summarize a session directory: python3 summarize_ops.py <OUT>

Reads <OUT>/isolated/ops/*.json and <OUT>/shared/ops/*.json, writes <OUT>/summary.json with the
isolated and shared statistics of every (group, name) pair and the ratio shared/isolated median,
and prints a table. Ops are matched by (group, name), never by name alone.
"""
import json
import sys
from pathlib import Path

FIELDS = ("median", "iqr", "p95", "min", "max")  # as computed by common.mjs stats() at measurement time


def load(config_dir):
    files = sorted((config_dir / "ops").glob("*.json"))
    if not files:
        sys.exit(f"summarize_ops: no result files in {config_dir / 'ops'}")
    ops = {}
    for f in files:
        r = json.loads(f.read_text())
        key = (r["group"], r["name"])
        if key in ops:
            sys.exit(f"summarize_ops: duplicate op {key} in {config_dir}")
        ops[key] = {**{k: r["stats"][k] for k in FIELDS}, "B": r["B"], "N": r["N"], "file": f.name}
    return ops


def main():
    if len(sys.argv) != 2:
        sys.exit("usage: python3 summarize_ops.py <OUT>")
    out = Path(sys.argv[1])
    iso, sh = load(out / "isolated"), load(out / "shared")
    if set(iso) != set(sh):
        sys.exit(f"summarize_ops: op sets differ: only isolated {sorted(set(iso) - set(sh))}, only shared {sorted(set(sh) - set(iso))}")
    rows = []
    for key in iso:  # isolated file order = bench_ops.mjs task order
        i, s = iso[key], sh[key]
        rows.append({"group": key[0], "name": key[1], "isolated": i, "shared": s,
                     "ratio_shared_isolated_median": s["median"] / i["median"]})
    read = lambda p: json.loads(p.read_text()) if p.exists() else None
    summary = {"unit": "us", "environment": read(out / "environment.json"),
               "shared_config": read(out / "shared" / "config.json"), "ops": rows}
    (out / "summary.json").write_text(json.dumps(summary, indent=1) + "\n")
    print(f"{'group':<13}{'name':<46}{'isolated':>11}{'shared':>11}{'ratio':>7}   (median, us)")
    for r in rows:
        print(f"{r['group']:<13}{r['name']:<46}{r['isolated']['median']:>11.3f}{r['shared']['median']:>11.3f}{r['ratio_shared_isolated_median']:>7.3f}")
    print(f"wrote {out / 'summary.json'}")


if __name__ == "__main__":
    main()
