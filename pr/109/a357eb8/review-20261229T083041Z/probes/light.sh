#!/usr/bin/env bash
# light.sh <clone> <logs>: short probes of the documents' sentences. Nothing leaves the machine.
set -uo pipefail
C="$1" L="$2"
T="$(mktemp -d)"
echo "probe folder $T"
q="$C/scripts/qa"

{
  echo "== run-log.sh: peak memory for one 64 MiB file of a zip"
  python3 -I - "$T" <<'PY'
import sys, zipfile, os
t = sys.argv[1]
line = b"2026-12-29T00:00:00.0000000Z a line of a log, repeated ................\n"
n = 64 * 1024 * 1024
body = (line * (n // len(line) + 1))[: n - 1]
for name, end in (("ends-with-newline", b"\n"), ("no-newline", b"x")):
    with zipfile.ZipFile(os.path.join(t, name + ".zip"), "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("0_job.txt", body + end)
PY
  code="$(awk "/python3 -I -c '/{f=1;next} /^' \"\\\$dir\/zip\"/{f=0} f" "$q/run-log.sh")"
  for z in ends-with-newline no-newline; do
    (ulimit -v 4194304; timeout 120 /usr/bin/time -f "$z: peak %M KiB, exit %x" python3 -I -c "$code" "$T/$z.zip" "" > /dev/null)
  done
  echo "64 MiB is 65536 KiB"
} > "$L/run-log-memory.txt" 2>&1

{
  echo "== rebuild-run-logs.sh: budget with N requests left"
  fn="$(sed -n '/^budget() {/,/^}/p' "$q/rebuild-run-logs.sh")"
  for n in 2002 2001 2000 1999; do
    bash -c "$fn"'
      floor=2000 left='"$n"' since=0 reset=0
      sleep() { echo "pauses"; exit 0; }
      allowance() { :; }
      budget && echo "asks"' | sed "s/^/$n: /"
  done
} > "$L/rebuild-floor.txt" 2>&1

{
  echo "== titles of the four files, each as a pattern over its file's titles"
  node -e '
const { spawnSync } = require("node:child_process");
const { readFileSync } = require("node:fs");
const [root] = process.argv.slice(1);
for (const f of ["deploy", "restore", "backup", "job"]) {
  const src = readFileSync(`${root}/infra/test/${f}.test.mjs`, "utf8");
  const raw = [...src.matchAll(/\bit\(\s*(`(?:[^`\\]|\\.)*`|\x27(?:[^\x27\\]|\\.)*\x27|"(?:[^"\\]|\\.)*")/g)].map((m) => m[1].slice(1, -1));
  const titles = [...new Set(raw)];
  let hits = 0;
  const esc = (s) => s.replace(/[\\^$*+?()[\]{}|]/g, "\\$&");
  for (const t of titles) {
    const loose = new RegExp(`^${esc(t)}$`);
    for (const u of titles) if (u !== t && loose.test(u)) { hits++; console.log("  hit", JSON.stringify(t), JSON.stringify(u)); }
  }
  const dotted = titles.filter((t) => t.includes(".")).length;
  console.log(`${f}: ${titles.length} title literals, ${dotted} hold a ".", ${hits} select another title through it`);
}' "$C"
} > "$L/title-patterns.txt" 2>&1

{
  echo "== compgen in this machine's sh (no form of the guard is run)"
  readlink -f /bin/sh
  sh -c 'command -v compgen || echo "sh: no compgen"'
  bash -c 'command -v compgen'
} > "$L/compgen.txt" 2>&1

mkdir -p "$T/bin" "$T/cfg" "$T/out"
cat > "$T/proxy.mjs" <<'JS'
import http from 'node:http';
import { writeFileSync } from 'node:fs';
const mode = process.argv[2];
const s = http.createServer((req, res) => {
  if (req.url.includes('storage.invalid')) {
    if (mode === 'cut') return req.socket.destroy();
    res.writeHead(Number(mode), { 'content-type': 'application/xml' });
    return res.end('<?xml version="1.0"?><Error><Code>X</Code></Error>');
  }
  res.writeHead(302, { location: 'http://storage.invalid/logs.zip?se=soon&sig=FAKESIGNATURE' });
  res.end();
});
s.listen(0, '127.0.0.1', () => writeFileSync(process.argv[3], String(s.address().port)));
setTimeout(() => process.exit(0), 20000);
JS
{
  echo "== what gh $(gh --version | head -n 1 | cut -d' ' -f3) prints when the redirected download fails (stand-in proxy, made-up signature)"
  for mode in cut 403 404 500; do
    rm -f "$T/port"; node "$T/proxy.mjs" "$mode" "$T/port" & p=$!
    for _ in 1 2 3 4 5 6 7 8 9 10; do [ -s "$T/port" ] && break; sleep 0.5; done
    (
      ulimit -v 4194304
      export GH_HOST=github.localhost GH_CONFIG_DIR="$T/cfg" GH_ENTERPRISE_TOKEN=dummy GH_TOKEN=dummy HTTP_PROXY="http://127.0.0.1:$(cat "$T/port")" http_proxy="http://127.0.0.1:$(cat "$T/port")"
      . "$q/run-log.sh"
      rc=0; run_log o/r 1 "$T/out" || rc=$?
      echo "$mode: run_log returns $rc; first line of gh's message: $(head -n 1 "$T/out/err")"
    )
    kill "$p" 2>/dev/null; wait "$p" 2>/dev/null
  done
} > "$L/signed-address.txt" 2>&1

cat > "$T/bin/gh" <<'GH'
#!/usr/bin/env bash
a="$*"
sha=1111111111111111111111111111111111111111
case "$a" in
  *git/trees/qa-logs*) [ "$TREE" = shows ] && echo "pr/7/1111111/review-20261229T000000Z"; exit 0 ;;
  *commits/qa-logs*) echo 2222222222222222222222222222222222222222 ;;
  *contents/pr/7/1111111/review-20261229T000000Z/review.md*) [ "$CASE" = same ] || exit 1; printf '# Review 1 on #7\n\nx\n' ;;
  *"pulls/7/reviews --jq .[] | select"*) if [ "$CASE" = same ]; then printf '1 %s 2026-12-29T00:00:00Z\n2 %s 2026-12-29T00:00:00Z\n' $sha $sha; else printf '1 %s 2026-12-29T00:00:00Z\n' $sha; fi ;;
  *pulls/7/reviews/*) id="${a##*/}"; printf '{"commit_id":"%s","submitted_at":"2026-12-29T00:00:00Z","html_url":"x","body":"Independent QA review"}\n' $sha ;;
  *"pulls/7/reviews"*) echo 1970-01-01T00:00:00Z ;;
  *issues/7/comments*) : ;;
  "run list"*) echo 5; echo 6 ;;
  "run view"*) echo "$a" >> "$ASKED"; echo "CI run" ;;
  *actions/runs/*/logs*) echo "$a" >> "$ASKED"; echo "gh: Not Found (HTTP 404)" >&2; exit 1 ;;
  *) echo "stub: $a" >&2; exit 9 ;;
esac
GH
chmod 700 "$T/bin/gh"; git init -q --bare "$T/remote.git"
{
  echo "== two reviews of one commit in one second; a run log answered with 404 (stand-in gh, scratch bare repository)"
  for c in "same shows" "same hides" "deleted hides"; do
    set -- $c
    : > "$T/asked"
    echo "-- $1, the tree read $2 the folder"
    (cd "$C" && ulimit -v 8388608 && PATH="$T/bin:$PATH" CASE="$1" TREE="$2" ASKED="$T/asked" QA_LOGS_REMOTE="$T/remote.git" timeout -k 5 600 "$q/archive-pr.sh" 7)
    echo "exit $?; requests on runs: $(wc -l < "$T/asked")"
  done
  echo "refs in the scratch remote: $(git -C "$T/remote.git" for-each-ref | wc -l)"
} > "$L/archive-limits.txt" 2>&1
rm -rf "$T"
echo "removed $T"
