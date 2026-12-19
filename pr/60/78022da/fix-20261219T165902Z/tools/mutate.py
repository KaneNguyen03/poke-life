import sys
from pathlib import Path

SL, QT = "scripts/qa/save-log.sh", "scripts/qa/qa.test.sh"
Q4 = """  [ "$(sed -nE '/^$/q; s/^(author|committer) (.*) [0-9]+ [-+][0-9]{4}$/\\2/p' <<<"$body")" = "$ident" ] || echo "its author or committer"\n"""
MUTANTS = {
    "Q4": (SL, Q4, ""),
    "Q6": (QT, "    for _ in range(1000):\n", "    while True:\n"),
    "Q7": (QT, 'zlib.compress(prefix + b"ghp_" + os.urandom(18).hex().encode() + b" " +', 'zlib.compress(prefix + tok + b" " +'),
    "Q8": (QT, '  timeout "$fx_limit" python3 -c \'\n', "  python3 -c '\n"),
}

clone, mid = Path(sys.argv[1]), sys.argv[2]
path, old, new = MUTANTS[mid]
f = clone / path
text = f.read_text()
if text.count(old) != 1:
    sys.exit(f"{mid}: anchor found {text.count(old)} times")
f.write_text(text.replace(old, new))
