#!/usr/bin/env python3
"""Summarize platform P2: python3 browser/summarize_p2.py results/p2

Reads every <runtime>.json in the folder (node.json, chrome.json, firefox.json, chrome-2.json, ...),
prints the median and IQR of every task for each runtime, the ratio of each browser's median to Node's,
and the ratio of each native Web Crypto task to the matching JavaScript task, and writes summary.json.
"""
import json
import sys
from pathlib import Path


def main():
    if len(sys.argv) != 2:
        sys.exit("usage: python3 browser/summarize_p2.py <results/p2>")
    folder = Path(sys.argv[1])
    runs = {f.stem: json.loads(f.read_text()) for f in sorted(folder.glob("*.json")) if f.name != "summary.json"}
    if not runs:
        sys.exit(f"summarize_p2: no result files in {folder}")
    order = sorted(runs, key=lambda k: (k != "node", k))  # node first, then browsers

    task_ids = []
    for rt in order:
        for t in runs[rt]["tasks"]:
            if t["id"] not in task_ids:
                task_ids.append(t["id"])
    by = {rt: {t["id"]: t for t in runs[rt]["tasks"]} for rt in order}

    def median(rt, tid):
        t = by[rt].get(tid)
        return None if t is None or "unsupported" in t else t["stats"]["median"]

    tasks = []
    for tid in task_ids:
        entry = {"id": tid, "runtimes": {}}
        for rt in order:
            t = by[rt].get(tid)
            if t is None:
                continue
            entry["runtimes"][rt] = ({"unsupported": t["unsupported"]} if "unsupported" in t
                                     else {"median": t["stats"]["median"], "iqr": t["stats"]["iqr"], "B": t["B"], "N": t["N"]})
        if "node" in runs and median("node", tid):
            entry["ratio_to_node"] = {rt: median(rt, tid) / median("node", tid) for rt in order
                                      if rt != "node" and median(rt, tid) is not None}
        if tid.startswith("native:"):
            js = "js:" + tid.split(":", 1)[1]
            entry["ratio_native_to_js"] = {rt: median(rt, tid) / median(rt, js) for rt in order
                                           if median(rt, tid) is not None and median(rt, js)}
        tasks.append(entry)

    envs = {rt: runs[rt]["env"] for rt in order}
    (folder / "summary.json").write_text(json.dumps({"unit": "us", "runtimes": order, "env": envs, "tasks": tasks}, indent=1) + "\n")

    width = 12
    print(f"{'task':<38}" + "".join(f"{rt:>{width}}" for rt in order) + "   (median, us)")
    for e in tasks:
        cells = []
        for rt in order:
            v = e["runtimes"].get(rt)
            cells.append("-" if v is None else "unsupp." if "unsupported" in v else f"{v['median']:.2f}")
        print(f"{e['id']:<38}" + "".join(f"{c:>{width}}" for c in cells))
    print("\nratios")
    for e in tasks:
        for label, key in (("/node", "ratio_to_node"), ("native/js", "ratio_native_to_js")):
            for rt, r in e.get(key, {}).items():
                print(f"  {e['id']:<38} {rt:<10} {label:<10} {r:6.2f}")
    print(f"\nwrote {folder / 'summary.json'}")


if __name__ == "__main__":
    main()
