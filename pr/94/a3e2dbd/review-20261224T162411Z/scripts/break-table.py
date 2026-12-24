import json
import os
import re

O = "<scratch>/out/breaks"
TESTS = {
    "keeps a valid bowl on target as it is": 36,
    "repairs an off-target bowl": 45,
    "keeps the on-target variant closest": 54,
    "never goes above 3 portions": 72,
    "drops a bowl that breaks a rule": 78,
    "property: a bowl it returns": 87,
}
ansi = re.compile(r"\x1b\[[0-9;]*m")
for name in sorted(os.listdir(O)):
    d = f"{O}/{name}"
    summ = json.loads(open(f"{d}/unseeded.jsonl").read().strip().splitlines()[-1])
    if name == "b00-none":
        print(f"{name}: unseeded property red {summ['red']}/{summ['n']} (property itself {summ['propRed']})")
        continue
    log = ansi.sub("", open(f"{d}/seeded.log").read())
    failed = sorted({line for t, line in TESTS.items() if re.search(r"FAIL .*> " + re.escape(t), log)})
    prop_seeded = 87 in failed
    unit = [l for l in failed if l != 87]
    first = next((l.strip() for l in log.splitlines() if "AssertionError" in l or "Property failed" in l), "")
    main_file = f"{summ['n']}/{summ['n']}" if unit else f"{summ['red']}/{summ['n']}"
    print(
        f"{name}: seeded file exit {open(f'{d}/seeded.exit').read().strip()}, failing test lines {failed}, "
        f"seeded property {'RED' if prop_seeded else 'green'}; unseeded property red {summ['red']}/{summ['n']} "
        f"(property itself {summ['propRed']}); main's file red {main_file}; first: {first[:120]}"
    )
