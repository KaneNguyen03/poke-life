import sys
from pathlib import Path

RC = "evals/review/run-case.sh"
TEST = "evals/review/run-case.test.mjs"
TRAP = "trap 'exit 143' TERM"
SESSION_END = '< /dev/null || echo "exit $?" > "$stage/exit.txt"'

M = {
    "M1-trap-removed": [(RC, "; " + TRAP, "")],
    "M2-trap-ignores": [(RC, TRAP, "trap '' TERM")],
    "M3-trap-no-exit": [(RC, TRAP, "trap ':' TERM")],
    "M4-trap-exit-0": [(RC, TRAP, "trap 'exit 0' TERM")],
    "M5-no-wait": [(RC, SESSION_END, '< /dev/null & wait $! || echo "exit $?" > "$stage/exit.txt"')],
    "T6-stub-end-mark-removed": [(TEST, ': > "\\${STUB_MARK:-/dev/null}"\n', "")],
    "A1-store-holds-session": [
        (RC, "start=$(date +%s)\n", 'start=$(date +%s)\nmkdir -p "$dest"\n'),
        (RC, '> "$stage/transcript.jsonl" 2> "$stage/stderr.txt"', '> "$dest/transcript.jsonl" 2> "$stage/stderr.txt"'),
    ],
    "A2-session-not-waited": [(RC, SESSION_END, "< /dev/null &")],
    "A3-term-exit-1": [(RC, TRAP, "trap 'exit 1' TERM")],
    "A4-term-exit-130": [(RC, TRAP, "trap 'exit 130' TERM")],
    "A5-exit-trap-keeps-tmp": [(RC, "trap 'rm -rf \"$base\" \"$stage\" ${part:+\"$part\"}' EXIT", "trap ':' EXIT")],
    "A6-store-then-143": [
        (RC, TRAP, "trap 'got_term=1' TERM"),
        (RC, '\necho "done $id', '\n[ -z "${got_term:-}" ] || exit 143\necho "done $id'),
    ],
    "A7-reraise-term": [(RC, TRAP, "trap 'trap - TERM; kill -TERM $$' TERM")],
    "T7-stub-sleep-0": [(TEST, 'kill -TERM "$STUB_RUNNER"; sleep 4 ;;', 'kill -TERM "$STUB_RUNNER"; sleep 0 ;;')],
    "T8-stub-sleep-0-no-wait": [
        (TEST, 'kill -TERM "$STUB_RUNNER"; sleep 4 ;;', 'kill -TERM "$STUB_RUNNER"; sleep 0 ;;'),
        (RC, SESSION_END, '< /dev/null & wait $! || echo "exit $?" > "$stage/exit.txt"'),
    ],
    "T9-signal-before-start-mark": [
        (TEST, 'signal) : > "$STUB_MARK.started"; kill -TERM "$STUB_RUNNER";', 'signal) kill -TERM "$STUB_RUNNER"; : > "$STUB_MARK.started";'),
    ],
    "T10-pid-of-sh-not-runner": [(TEST, "export STUB_RUNNER; exec \"$0\" \"$@\"'", "export STUB_RUNNER; \"$0\" \"$@\"'")],
}

tree, name = sys.argv[1], sys.argv[2]
for rel, old, new in M[name]:
    p = Path(tree) / rel
    s = p.read_text()
    n = s.count(old)
    if n != 1:
        sys.exit(f"STALE {name}: {rel} holds the text {n} times: {old!r}")
    p.write_text(s.replace(old, new, 1))
print(f"applied {name}")
