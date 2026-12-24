import json
import sys
from collections import Counter


def tol(t):
    return max(40, t * 0.05)


rows = []
for line in open(sys.argv[1]):
    d = json.loads(line)
    b = d["bowls"]
    rep = [x for x in b if x["outcome"] == "repaired"]
    out = Counter(x["outcome"] for x in b)
    bins = lambda xs: [sum(1 for x in xs if lo <= x["target"] < hi) for lo, hi in ((300, 525), (525, 750), (750, 975), (975, 1201))]
    r = {
        "seed": d["seed"],
        "failed": d["failed"],
        "null": out["null"],
        "kept": out["kept"],
        "repaired": out["repaired"],
        "tgt_all": bins(b),
        "tgt_rep": bins(rep),
        "rep_tgt_min_max": [min((x["target"] for x in rep), default=None), max((x["target"] for x in rep), default=None)],
        "rep_protein_1_2": [sum(1 for x in rep if x["protein"] == k) for k in (1, 2)],
        "rep_sauce_1_2": [sum(1 for x in rep if x["sauce"] == k) for k in (1, 2)],
        "rep_topping_0_1_2": [sum(1 for x in rep if x["topping"] == k) for k in (0, 1, 2)],
        "rep_base_after_1_2_3": [sum(1 for x in rep if x["after"][0] == k) for k in (1, 2, 3)],
        "rep_base_changed": sum(1 for x in rep if x["after"][0] != x["before"][0]),
        "rep_protein_changed": sum(1 for x in rep if x["after"][1:] != x["before"][1:]),
        "rep_2prot_second_changed": sum(1 for x in rep if x["protein"] == 2 and x["after"][2] != x["before"][2]),
        "rep_total_portions_changed": sum(1 for x in rep if sum(x["after"]) != sum(x["before"])),
        "rep_kcal_not_mult5": sum(1 for x in rep if x["kcal"] % 5 != 0),
        "rep_kcal_over_1150": sum(1 for x in rep if x["kcal"] > 1150),
        "rep_target_over_1100": sum(1 for x in rep if x["target"] > 1100),
        "rep_sauce_or_topping_gt1": sum(1 for x in rep if any(p > 1 for p in x["others"])),
        "null_just_outside_1": sum(1 for x in b if x["outcome"] == "null" and 0 < x["bestGapBeyond"] <= 1),
        "null_just_outside_10": sum(1 for x in b if x["outcome"] == "null" and 0 < x["bestGapBeyond"] <= 10),
        "rep_near_edge_5": sum(1 for x in rep if tol(x["target"]) - abs(x["kcal"] - x["target"]) <= 5),
    }
    rows.append(r)

keys = [k for k in rows[0] if k != "seed"]
for k in keys:
    vals = [r[k] for r in rows]
    print(f"{k:28s} " + "  ".join(f"{json.dumps(v):>14s}" for v in vals))
print("seeds", [r["seed"] for r in rows])
