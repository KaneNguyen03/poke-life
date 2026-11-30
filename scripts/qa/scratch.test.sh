#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
t="$(mktemp -d)"
trap 'rm -rf "$t"' EXIT
export TMPDIR="$t/tmp" QA_SCRATCH_REMOTE="$t/remote.git" PATH="$t/bin:$PATH" NPM_LOG="$t/npm-calls"
export GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid
mkdir -p "$TMPDIR" "$t/bin" "$t/outside"
pass=0; fail=0
ok() { if [ "$1" = "$2" ]; then pass=$((pass + 1)); echo "ok   $3"; else fail=$((fail + 1)); echo "FAIL $3 (got $1, want $2)"; fi; }
cat > "$t/bin/npm" <<'NPM'
#!/usr/bin/env bash
dir="$PWD"; while [ "$dir" != / ] && [ ! -f "$dir/.poke-scratch" ]; do dir="$(dirname "$dir")"; done
echo "$PWD $* marker=$([ -f "$dir/.poke-scratch" ] && echo present || echo gone)" >> "$NPM_LOG"
[ -z "${NPM_FAIL:-}" ]
NPM
chmod +x "$t/bin/npm"
git init -q --bare -b main "$t/remote.git"
git clone -q "$t/remote.git" "$t/work" 2>/dev/null
w() { git -C "$t/work" "$@"; }
printf '{"scripts": {"db:destroy": "x"},\n"line": "one"}\n' > "$t/work/package.json" && w add -A && w commit -qm base && w push -q origin main
w checkout -qb conflict && printf '{"scripts": {"db:destroy": "x"},\n"line": "branch"}\n' > "$t/work/package.json" && w commit -qam branch && w push -q origin conflict
w checkout -q main && w checkout -qb feature && echo a > "$t/work/a" && w add a && w commit -qm feature && w push -q origin feature
w checkout -q main && w checkout -qb old && printf '{"scripts": {},\n"line": "one"}\n' > "$t/work/package.json" && w commit -qam old && w push -q origin old
w checkout -q main && printf '{"scripts": {"db:destroy": "x"},\n"line": "main"}\n' > "$t/work/package.json" && w commit -qam main && w push -q origin main
run() { "$here/scratch.sh" "$@" >"$t/out" 2>&1; echo $?; }
field() { sed -n "s/^$1 //p" "$t/out" | head -1; }
listing() { (cd "$TMPDIR" && find . | sort); }

ok "$(run new feature)" 0 "new <branch> makes a folder and a clone"
s1="$(field folder)"
ok "$(dirname "$s1")" "$TMPDIR" "the folder is made by mktemp -d in TMPDIR"
ok "$(git -C "$s1/clone" log --format=%s -1 HEAD^2 2>/dev/null)" main "origin/main is merged into the clone by default"
ok "$(run new feature --no-merge)" 0 "new <branch> --no-merge"
s2="$(field folder)"
ok "$(git -C "$s2/clone" rev-parse HEAD)" "$(git -C "$t/work" rev-parse feature)" "--no-merge checks out the bare head"

mine="$(mktemp -d)"; echo keep > "$mine/file"
ok "$(run clean "$mine")" 2 "foreign: a folder without the marker is refused"
cp "$s2/.poke-scratch" "$mine/.poke-scratch"
ok "$(run clean "$mine")" 2 "foreign: a folder holding another folder's marker is refused"
ok "$(cat "$mine/file" 2>/dev/null)" keep "foreign: and the refused folder is untouched"
ok "$(run clean "$TMPDIR/tmp.*")" 2 "foreign: a pattern is refused"
ok "$(cd "$TMPDIR" && run clean "$(basename "$s2")")" 2 "foreign: a relative path is refused"
ok "$([ -d "$s1" ] && [ -d "$s2" ] && echo both)" both "foreign: and no scratch folder was removed"

echo keep > "$t/outside/file"
mkdir -p "$TMPDIR/tmp.sibling" && echo keep > "$TMPDIR/tmp.sibling/file"
ln -s "$t/outside" "$s1/clone/link"
ln -s "$t/outside" "$s1/ext"
before="$(listing | grep -v "^./$(basename "$s1")")"
: > "$NPM_LOG"
ok "$(run clean "$s1")" 0 "clean removes a folder it made"
ok "$(cat "$NPM_LOG")" "$s1/clone run -s db:destroy marker=present" "db:destroy: runs in the clone, while the folder still exists"
ok "$([ -e "$s1" ] && echo there || echo gone)" gone "db:destroy: then the folder is gone"
ok "$(listing)" "$before" "outside: every other entry in TMPDIR is still there"
ok "$(cat "$t/outside/file" "$TMPDIR/tmp.sibling/file" "$mine/file" 2>/dev/null | tr '\n' ' ')" "keep keep keep " "outside: files behind symlinks, in a sibling tmp.* and in a foreign folder are kept"

: > "$NPM_LOG"
ok "$(NPM_FAIL=1 run clean "$s2")" 1 "a failing db:destroy stops the clean-up"
ok "$([ -d "$s2/clone" ] && echo kept)" kept "and the folder is kept"
ok "$(run clean "$s2")" 0 "the next clean removes it"
ok "$(run new old --no-merge)" 0 "new on a head without db:destroy"
s3="$(field folder)"; : > "$NPM_LOG"
ok "$(run clean "$s3")" 0 "clean of a clone without db:destroy"
ok "$(wc -l < "$NPM_LOG" | tr -d ' ')" 0 "npm is not called there"
grep -q "no db:destroy in $s3/clone" "$t/out"; ok $? 0 "and the clean says so"
ok "$(run new)" 0 "new without a ref makes a folder only"
s4="$(field folder)"
ok "$(ls -A "$s4")" .poke-scratch "holding only the marker"
ok "$(run clean "$s4")" 0 "and clean removes it"

before="$(listing)"
ok "$(run new conflict)" 1 "conflict: a head that does not merge with origin/main stops"
grep -q 'the author must merge main first' "$t/out"; ok $? 0 "conflict: and says the author must merge main first"
ok "$(listing)" "$before" "conflict: and leaves nothing behind"
ok "$(run new "$(git -C "$here" rev-parse --short HEAD)" --no-merge)" 0 "a short SHA known only to this repository is fetched from it"
s5="$(field folder)"
ok "$(git -C "$s5/clone" rev-parse HEAD)" "$(git -C "$here" rev-parse HEAD)" "and checked out"
ok "$(run clean "$s5")" 0 "and cleaned"
before="$(listing)"
ok "$(run new no-such-ref)" 1 "an unknown ref stops"
ok "$(listing)" "$before" "and leaves nothing behind"

rm -rf -- "$mine"
echo "scratch.sh self-test: $pass/$((pass + fail)) passed"
[ "$fail" -eq 0 ]
