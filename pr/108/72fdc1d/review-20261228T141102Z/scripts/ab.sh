#!/usr/bin/env bash
# ab.sh: main's and the head's archive-review.sh (and save-log.sh, plain) on the same stand-in answers
set -uo pipefail
S=<scratch> A=$S/ab
rm -rf "$A/w"; mkdir -p "$A/w/bin" "$A/w/fx"
unset GH_TOKEN GITHUB_TOKEN ANTHROPIC_AUTH_TOKEN ANTHROPIC_API_KEY QA_LOGS_FILL QA_LOGS_REPLACE
export GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid
FX=$A/w/fx
cat > "$A/w/bin/gh" <<'GH'
#!/usr/bin/env bash
echo "$*" >> "$FX/calls"
jqf=; args=("$@")
for ((i = 0; i < ${#args[@]}; i++)); do [ "${args[i]}" = --jq ] && jqf="${args[i+1]}"; done
case "$1 $2" in
  "run list") cat "$FX/runs"; exit 0 ;;
  "run view") echo "CI run $3: success https://x/$3"; echo "  job: success"; exit 0 ;;
esac
path=; for a in "$@"; do case "$a" in repos/*) path="$a" ;; esac; done
case "$path" in
  repos/o/r/commits/qa-logs) echo "gh: Not Found (HTTP 404)" >&2; exit 1 ;;
  repos/o/r/pulls/7/reviews/99) cat "$FX/review.json" ;;
  repos/o/r/pulls/7/reviews) jq -r "$jqf" "$FX/reviews.json" ;;
  repos/o/r/issues/7/comments) jq -r "$jqf" "$FX/comments.json" ;;
  repos/o/r/actions/runs/*/logs)
    id="${path#repos/o/r/actions/runs/}"; id="${id%/logs}"
    if [ -e "$FX/err$id" ]; then cat "$FX/err$id" >&2; exit 1; fi
    cat "$FX/zip$id" ;;
  *) echo "stand-in: $*" >&2; exit 1 ;;
esac
GH
chmod 700 "$A/w/bin/gh"
sha=abcdef0123456789abcdef0123456789abcdef01
jq -n --arg s "$sha" '{commit_id: $s, submitted_at: "2026-12-20T10:00:00Z", html_url: "https://x/r/99", body: "Independent QA review\n\nsee https://x/?scope=ghh_ABCDEFGHIJKLMNOPQRSTUVWXYZ012345\n\nVerdict: pass"}' > "$FX/review.json"
jq -n '[{submitted_at: "2026-12-19T10:00:00Z"}, {submitted_at: "2026-12-20T10:00:00Z"}]' > "$FX/reviews.json"
jq -n '[{id: 1, created_at: "2026-12-19T12:00:00Z", html_url: "https://x/c/1", body: "author log"}]' > "$FX/comments.json"
mkzip() { python3 -I -c '
import sys, zipfile
with zipfile.ZipFile(sys.argv[1], "w") as z:
    for n, d in zip(sys.argv[2::2], sys.argv[3::2]):
        if n.endswith("/"): z.writestr(n, "")
        else: z.writestr(n, d.encode("utf-8", "surrogateescape").replace(b"<NUL>", b"\0").replace(b"<FF>", b"\xff"))
' "$@"; }
scenario() {
  local name="$1"; rm -f "$FX"/zip* "$FX"/err*; shift; "$@"
  for side in main head; do
    local root=$S/mainrepo; [ "$side" = head ] && root=$S/clone
    rm -rf "$A/w/$side.git"; git init -q --bare "$A/w/$side.git"
    : > "$FX/calls"
    (cd "$root" && PATH="$A/w/bin:$PATH" FX="$FX" GITHUB_REPOSITORY=o/r QA_LOGS_REMOTE="$A/w/$side.git" TMPDIR="$A/w" timeout -k 5 300 "$root/scripts/qa/archive-review.sh" 7 99 > "$A/w/$side.out" 2>&1)
    echo "rc=$?" >> "$A/w/$side.out"
    sed -i -E 's/[0-9a-f]{40}/<sha>/g; s#'"$A"'/w/(main|head)\.git#<remote>#g; s#/tmp/tmp\.[A-Za-z0-9]+#<tmp>#g' "$A/w/$side.out"
    cp "$FX/calls" "$A/w/$side.calls"
    git -C "$A/w/$side.git" rev-parse -q --verify 'qa-logs^{tree}' > "$A/w/$side.tree" 2>/dev/null || echo none > "$A/w/$side.tree"
  done
  local same=yes
  cmp -s "$A/w/main.out" "$A/w/head.out" || same="NO (output)"
  cmp -s "$A/w/main.calls" "$A/w/head.calls" || same="$same NO (requests)"
  cmp -s "$A/w/main.tree" "$A/w/head.tree" || same="$same NO (saved tree)"
  echo "$name: $same | $(grep -E '^rc=' "$A/w/head.out") | tree $(cut -c1-12 "$A/w/head.tree") | $(grep -vE '^(rc=|commit:|url:)' "$A/w/head.out" | tail -n 1 | cut -c1-150)"
  [ "$same" = yes ] || diff "$A/w/main.out" "$A/w/head.out" | head -10
}
two_runs() { printf '101\n102\n' > "$FX/runs"; mkzip "$FX/zip101" 0_job.txt "line<NUL> https://x/?a=1&scope=ghh_SECRETSCOPEVALUE0123 bad<FF>" job/1_step.txt "step"; mkzip "$FX/zip102" 0_job.txt "two"; }
expired() { printf '101\n102\n' > "$FX/runs"; mkzip "$FX/zip101" 0_job.txt "one"; echo "gh: Server Error (HTTP 410)" > "$FX/err102"; }
expired_bare() { printf '101\n' > "$FX/runs"; echo "gh: HTTP 410" > "$FX/err101"; }
cut_zip() { printf '101\n' > "$FX/runs"; mkzip "$A/w/whole.zip" 0_job.txt "$(head -c 3000 /dev/zero | tr '\0' x)"; head -c 80 "$A/w/whole.zip" > "$FX/zip101"; }
not_found() { printf '101\n' > "$FX/runs"; echo "gh: Not Found (HTTP 404)" > "$FX/err101"; }
server() { printf '101\n' > "$FX/runs"; echo "gh: Bad Gateway (HTTP 502)" > "$FX/err101"; }
empty_zip() { printf '101\n' > "$FX/runs"; mkzip "$FX/zip101"; }
dirs_only() { printf '101\n' > "$FX/runs"; mkzip "$FX/zip101" job/ ""; }
no_runs() { : > "$FX/runs"; }
for s in cut_zip; do scenario "$s" "$s"; done
