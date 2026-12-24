import subprocess
import sys

rev, dest = sys.argv[1], sys.argv[2]
src = subprocess.run(
    ["git", "-C", "<scratch>/clone", "show", f"{rev}:packages/domain/src/repair.test.ts"],
    check=True, capture_output=True, text=True,
).stdout
anchor = "    expect(repaired).toBeGreaterThan(50);\n"
assert src.count(anchor) == 1
log = "    appendFileSync(process.env.REPAIR_COUNT_LOG ?? '/dev/null', `${process.env.RUN_INDEX} ${repaired}\\n`);\n"
src = "import { appendFileSync } from 'node:fs';\n" + src.replace(anchor, log + anchor)
open(dest, "w").write(src)
print(f"{rev}: wrote {dest} with the count line")
