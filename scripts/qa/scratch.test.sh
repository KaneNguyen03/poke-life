#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
t="$(mktemp -d)"
trap 'rm -rf "$t"' EXIT
export TMPDIR="$t/tmp" QA_SCRATCH_REMOTE="$t/remote.git" QA_SCRATCH_REPO="$t/work" PATH="$t/bin:$PATH" NPM_LOG="$t/npm-calls"
export GIT_AUTHOR_NAME=qa GIT_AUTHOR_EMAIL=qa@invalid GIT_COMMITTER_NAME=qa GIT_COMMITTER_EMAIL=qa@invalid
mkdir -p "$TMPDIR" "$t/bin" "$t/outside"
pass=0; fail=0
ok() { if [ "$1" = "$2" ]; then pass=$((pass + 1)); echo "ok   $3"; else fail=$((fail + 1)); echo "FAIL $3 (got $1, want $2)"; fi; }
cat > "$t/bin/npm" <<'NPM'
#!/usr/bin/env bash
dir="$PWD"; while [ "$dir" != / ] && [ ! -f "$dir/.poke-scratch" ]; do dir="$(dirname "$dir")"; done
echo "$PWD $* marker=$([ -f "$dir/.poke-scratch" ] && echo present || echo gone)" >> "$NPM_LOG"
[ -z "${NPM_LEAVE_STATE:-}" ] || touch "$NPM_LEAVE_STATE"
[ -z "${NPM_FAIL:-}" ]
NPM
chmod +x "$t/bin/npm"
cat > "$t/bin/docker" <<'DOCKER'
#!/usr/bin/env bash
if [ -f "${DOCKER_STATE:-}" ]; then
  case "$*" in
    *"ps -a"*) echo "test-db" ;;
    *"volume ls"*) echo "test-volume" ;;
  esac
fi
exit 0
DOCKER
chmod +x "$t/bin/docker"
git init -q --bare -b main "$t/remote.git"
git clone -q "$t/remote.git" "$t/work" 2>/dev/null
w() { git -C "$t/work" "$@"; }
mkdir -p "$t/work/scripts"
printf '{"scripts": {"db:destroy": "x"},\n"line": "one"}\n' > "$t/work/package.json"
printf 'if (process.argv[2] === "--get") console.log("test-project")\n' > "$t/work/scripts/dev-env.mjs"
cat > "$t/work/scripts/docker.sh" <<'DOCKERWRAP'
#!/usr/bin/env bash
if [ -f "${DOCKER_STATE:-}" ]; then
  case "$*" in
    *"ps -a"*) echo test-db ;;
    *"volume ls"*) echo test-volume ;;
  esac
fi
exit 0
DOCKERWRAP
chmod +x "$t/work/scripts/docker.sh"
w add -A && w commit -qm base && w push -q origin main
w checkout -qb conflict && printf '{"scripts": {"db:destroy": "x"},\n"line": "branch"}\n' > "$t/work/package.json" && w commit -qam branch && w push -q origin conflict
w checkout -q main && w checkout -qb feature && echo a > "$t/work/a" && w add a && w commit -qm feature && w push -q origin feature
w checkout -q main && w checkout -qb old && printf '{"scripts": {},\n"line": "one"}\n' > "$t/work/package.json" && w commit -qam old && w push -q origin old
w checkout -q main && printf '{"scripts": {"db:destroy": "x"},\n"line": "main"}\n' > "$t/work/package.json" && w commit -qam main && w push -q origin main
run() { QA_SCRATCH_REPO="$t/work" "$here/scratch.sh" "$@" >"$t/out" 2>&1; return $?; }
run_status() { run "$@"; rc=$?; echo "$rc"; }
field() { sed -n "s/^$1 //p" "$t/out" | head -1; }
listing() { (cd "$TMPDIR" && find . | sort); }

run new feature; ok "$?" 0 "new <branch> makes a folder and a clone"
s1="$(field folder)"
ok "$(dirname "$s1")" "$TMPDIR" "the folder is made by mktemp -d in TMPDIR"
ok "$(git -C "$s1/clone" log --format=%s -1 HEAD^2 2>/dev/null)" main "origin/main is merged into the clone by default"
run new feature --no-merge; ok "$?" 0 "new <branch> --no-merge"
s2="$(field folder)"
ok "$(git -C "$s2/clone" rev-parse HEAD)" "$(git -C "$t/work" rev-parse feature)" "--no-merge checks out the bare head"

mine="$t/foreign"; mkdir "$mine"; echo keep > "$mine/file"
ok "$(run_status clean "$mine")" 2 "foreign: a folder without the marker is refused"
cp "$s2/.poke-scratch" "$mine/.poke-scratch"
ok "$(run_status clean "$mine")" 2 "foreign: a folder holding another folder's marker is refused"
ok "$(cat "$mine/file" 2>/dev/null)" keep "foreign: and the refused folder is untouched"
ok "$(run_status clean "$TMPDIR/tmp.*")" 2 "foreign: a pattern is refused"
(cd "$TMPDIR" && run clean "$(basename "$s2")"); ok "$?" 2 "foreign: a relative path is refused"
ok "$([ -d "$s1" ] && [ -d "$s2" ] && echo both)" both "foreign: and no scratch folder was removed"

echo keep > "$t/outside/file"
mkdir -p "$TMPDIR/tmp.sibling" && echo keep > "$TMPDIR/tmp.sibling/file"
ln -s "$t/outside" "$s1/clone/link"
mkdir -p "$t/outside/scripts"
printf '{"scripts":{"db:destroy":"x"}}\n' > "$t/outside/package.json"
printf 'exit 0\n' > "$t/outside/scripts/dev-env.mjs"
printf '#!/usr/bin/env bash\nexit 0\n' > "$t/outside/scripts/docker.sh"
chmod +x "$t/outside/scripts/docker.sh"
git -C "$t/outside" init -q
ln -s "$t/outside" "$s1/ext"
before="$(listing | grep -v "^./$(basename "$s1")")"
: > "$NPM_LOG"
ok "$(run_status clean "$s1")" 0 "clean removes a folder it made"
ok "$(cat "$NPM_LOG")" "$s1/clone run -s db:destroy marker=present" "db:destroy: runs in the clone, while the folder still exists"
ok "$(grep -F -c "$t/outside run -s db:destroy" "$NPM_LOG")" 0 "db:destroy is not run through an external symlink"
ok "$([ -e "$s1" ] && echo there || echo gone)" gone "db:destroy: then the folder is gone"
ok "$(listing)" "$before" "outside: every other entry in TMPDIR is still there"
ok "$(cat "$t/outside/file" "$TMPDIR/tmp.sibling/file" "$mine/file" 2>/dev/null | tr '\n' ' ')" "keep keep keep " "outside: files behind symlinks, in a sibling tmp.* and in a foreign folder are kept"

: > "$NPM_LOG"
NPM_FAIL=1 run clean "$s2"; ok "$?" 1 "a failing db:destroy stops the clean-up"
ok "$([ -d "$s2/clone" ] && echo kept)" kept "and the folder is kept"
ok "$(run_status clean "$s2")" 0 "the next clean removes it"
ok "$(run_status new old --no-merge)" 0 "new on a head without db:destroy"
s3="$(field folder)"; : > "$NPM_LOG"
ok "$(run_status clean "$s3")" 0 "clean of a clone without db:destroy"
ok "$(wc -l < "$NPM_LOG" | tr -d ' ')" 0 "npm is not called there"
grep -q "no db:destroy in $s3/clone" "$t/out"; ok $? 0 "and the clean says so"
ok "$(run_status new)" 0 "new without a ref makes a folder only"
s4="$(field folder)"
ok "$(ls -A "$s4")" .poke-scratch "holding only the marker"
ok "$(run_status clean "$s4")" 0 "and clean removes it"

before="$(listing)"
ok "$(run_status new conflict)" 1 "conflict: a head that does not merge with origin/main stops"
grep -q 'the author must merge main first' "$t/out"; ok $? 0 "conflict: and says the author must merge main first"
ok "$(listing)" "$before" "conflict: and leaves nothing behind"
short_sha="$(w rev-parse --short HEAD)"
run new "$short_sha" --no-merge; short_rc="$?"; ok "$short_rc" 0 "a short SHA known only to this repository is fetched from it"
s5="$(field folder)"
ok "$(git -C "$s5/clone" rev-parse HEAD)" "$(w rev-parse HEAD)" "and checked out"
ok "$(run_status clean "$s5")" 0 "and cleaned"
w checkout -q feature && echo local-only > "$t/work/local-only" && w add local-only && w commit -qm local-only
local_sha="$(w rev-parse HEAD)"
run new "$local_sha" --no-merge; local_rc="$?"
ok "$local_rc" 0 "new from a local repo with a pushed branch and local-only commit succeeds"
s6="$(field folder)"
ok "$(git -C "$s6/clone" rev-parse HEAD)" "$local_sha" "the local-only commit is checked out before origin/main is merged"
ok "$(git -C "$s6/clone" show HEAD:local-only)" local-only "the cloned tree contains the local-only change"
ok "$(run_status clean "$s6")" 0 "and cleaned"
w checkout -q feature
printf '{"scripts": {"db:destroy": "x"}, "line": "one"}\n' > "$t/work/package.json"
w add package.json && w commit -qm add-db-destroy && w push -q origin feature
run new feature --no-merge; ok "$?" 0 "new another clone for the lingering-resource check"
s7="$(field folder)"
: > "$NPM_LOG"
echo state > "$t/docker-state"
export DOCKER_STATE="$t/docker-state"
export NPM_LEAVE_STATE=1
set +e
run clean "$s7"
rc="$?"
ok "$rc" 1 "clean refuses to remove a folder while resources remain after two destroys"
grep -q 'database resources remain for test-project: test-db' "$t/out"; ok $? 0 "the error names the remaining container"; grep -q 'test-volume' "$t/out"; ok $? 0 "the error names the remaining volume"
ok "$([ -d "$s7" ] && echo kept)" kept "the folder is kept as a handle for the database"
ok "$(grep -c 'run -s db:destroy' "$NPM_LOG")" 2 "db:destroy is retried once"
grep -q 'database resources remain for test-project: test-db' "$t/out"; ok $? 0 "the error identifies the clone project"
rm -f "$DOCKER_STATE"; unset NPM_LEAVE_STATE
grep -q "poke-life scratch $s7" "$s7/.poke-scratch"; ok $? 0 "the marker remains after refusing cleanup"
: > "$NPM_LOG"
run clean "$s7"; ok "$?" 0 "clean removes the folder after the resources disappear"
ok "$([ -e "$s7" ] && echo there || echo gone)" gone "the recovered cleanup removes its folder"
unset DOCKER_STATE
before="$(listing)"
ok "$(run_status new no-such-ref)" 1 "an unknown ref stops"
ok "$(listing)" "$before" "and leaves nothing behind"

echo "scratch.sh self-test: $pass/$((pass + fail)) passed"
[ "$fail" -eq 0 ]
