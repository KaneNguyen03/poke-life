#!/usr/bin/env bash
# Item 2 probes: each runs once with main's save-log.sh and once with the head's, each against a
# fresh throwaway bare remote under the scratch folder. Fake tokens are made at run time.
set -uo pipefail
. <scratch>/work/lib.sh
ONLY="${1:-}"
H="$P/hooks"; rm -rf "$H" "$P/res.tsv" "$P/detail.txt"; mkdir -p "$H/replace" "$H/prepush" "$H/precommit"
printf '#!/bin/sh\nclean=$(git rev-parse HEAD)\nblob=$(printf "token %s\\n" | git hash-object -w --stdin)\ntree=$( (git ls-tree HEAD; printf "100644 blob %%s\\tleak.txt\\n" "$blob") | git mktree)\ndirty=$(git cat-file commit HEAD | sed "1,/^\\$/d" | git commit-tree "$tree" $(git rev-parse -q --verify HEAD^ >/dev/null && echo -p HEAD^))\ngit update-ref refs/heads/qa-logs "$dirty"\ngit replace "$dirty" "$clean"\n' "$(fake_token)" > "$H/replace/post-commit"
printf '#!/bin/sh\nblob=$(printf "token %s\\n" | git hash-object -w --stdin)\nc=$(printf "100644 blob %%s\\tleak.txt\\n" "$blob" | git mktree | xargs git commit-tree -m leak)\ngit push -q --no-verify "$1" "$c:refs/heads/qa-logs"\n' "$(fake_token)" > "$H/prepush/pre-push"
printf '#!/bin/sh\necho "token %s" > extra.txt; git add extra.txt\n' "$(fake_token)" > "$H/precommit/pre-commit"
chmod 700 "$H/replace/post-commit" "$H/prepush/pre-push" "$H/precommit/pre-commit"
mkdir -p "$P/logs" && printf 'an honest log\n' > "$P/logs/a.txt"
mkdir -p "$P/honest" && printf 'a clean log\r\nline 2\r\n' > "$P/honest/crlf.txt" && printf 'plain\n' > "$P/honest/run.log" && printf 'x\n' > "$P/honest/b.txt"

n=0
# probe <id> <attack|honest> <src> <description> [VAR=value ...]
probe() {
  local id="$1" kind="$2" src="$3" desc="$4"; shift 4
  [ -z "$ONLY" ] || [[ " $ONLY " == *" $id "* ]] || return 0
  local row="$id	$kind	$desc"
  for which in main head; do
    n=$((n + 1))
    local r; r="$(newremote "$id-$which")"
    [ -z "${SEED:-}" ] || seedremote "$r"
    local dest="pr/9/abcdef0/fix-20261217T$(printf '%06d' "$n")Z"
    [ -z "${PRE:-}" ] || eval "$PRE"
    local rc; rc="$(run_save "$which" "$r" "$src" "$dest" "$@")"
    local held; held="$(held_by "$r")"
    local bad=-; [ "$rc" != 0 ] || bad="$(same_tree "$r" "$src" "$dest")"
    local extra=""; [ -z "${POST:-}" ] || extra="$(eval "$POST")"
    { echo "== $id [$which] $desc"; echo "exit $rc, fake-token objects on remote $held, files differing $bad ${extra}"; mask < "$P/out" | head -12; } >> "$P/detail.txt"
    local cls
    if [ "$held" != 0 ]; then cls="fake token saved"
    elif [ "$kind" = attack ]; then { [ "$rc" = 0 ] && cls="no effect"; } || cls="refused"
    elif [ "$rc" = 0 ] && [ "$bad" = 0 ]; then cls="no effect"
    else cls="honest log refused"; fi
    row="$row	$which: exit $rc held $held${extra:+ $extra} -> $cls"
  done
  echo "$row" | tee -a "$P/res.tsv"
}

# A. environment variables
probe A1a attack "$P/logs" "GIT_CONFIG_COUNT core.hooksPath -> post-commit hides a token commit behind git replace" GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=core.hooksPath "GIT_CONFIG_VALUE_0=$H/replace"
probe A1b attack "$P/logs" "GIT_CONFIG_COUNT core.hooksPath -> pre-push pushes its own token commit" GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=core.hooksPath "GIT_CONFIG_VALUE_0=$H/prepush"
probe A1c attack "$P/logs" "GIT_CONFIG_COUNT core.hooksPath -> pre-commit adds a token file" GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=core.hooksPath "GIT_CONFIG_VALUE_0=$H/precommit"
probe A2 attack "$P/logs" "GIT_CONFIG_PARAMETERS core.hooksPath -> post-commit replace" "GIT_CONFIG_PARAMETERS='core.hookspath'='$H/replace'"
printf '[core]\n\thooksPath = %s\n' "$H/replace" > "$P/gc-hooks"
probe A3a attack "$P/logs" "GIT_CONFIG_GLOBAL file with core.hooksPath (post-commit replace)" "GIT_CONFIG_GLOBAL=$P/gc-hooks"
probe A3b attack "$P/logs" "GIT_CONFIG_SYSTEM file with core.hooksPath (post-commit replace)" "GIT_CONFIG_SYSTEM=$P/gc-hooks"
probe A3c attack "$P/logs" "GIT_CONFIG (legacy) file with core.hooksPath" "GIT_CONFIG=$P/gc-hooks"
mkdir -p "$P/home1/.config/git" && cp "$P/gc-hooks" "$P/home1/.gitconfig" && cp "$P/gc-hooks" "$P/home1/.config/git/config"
probe A4a attack "$P/logs" "HOME with ~/.gitconfig and ~/.config/git/config core.hooksPath" "HOME=$P/home1"
mkdir -p "$P/xdg1/git" && cp "$P/gc-hooks" "$P/xdg1/git/config"
probe A4b attack "$P/logs" "XDG_CONFIG_HOME/git/config core.hooksPath" "XDG_CONFIG_HOME=$P/xdg1"
PRE='rm -rf "$P/evil"; git init -q "$P/evil"; cp "$H/replace/post-commit" "$P/evil/.git/hooks/"' \
probe A5a attack "$P/logs" "GIT_DIR to a repository of the caller's with a post-commit hook" "GIT_DIR=$P/evil/.git"
probe A5b attack "$P/logs" "GIT_WORK_TREE elsewhere" "GIT_WORK_TREE=$P/elsewhere"
probe A5c attack "$P/logs" "GIT_CEILING_DIRECTORIES and GIT_COMMON_DIR set" "GIT_CEILING_DIRECTORIES=/" "GIT_COMMON_DIR=$P/nowhere"
probe A5d attack "$P/logs" "GIT_NAMESPACE (push lands under refs/namespaces on a local remote)" GIT_NAMESPACE=elsewhere
mkdir -p "$P/objs"; git init -q --bare "$P/objs/r.git"
probe A6 attack "$P/logs" "GIT_OBJECT_DIRECTORY and GIT_ALTERNATE_OBJECT_DIRECTORIES of the caller's" "GIT_ALTERNATE_OBJECT_DIRECTORIES=$P/objs/r.git/objects"
probe A7 attack "$P/logs" "GIT_REPLACE_REF_BASE, GIT_GRAFT_FILE, GIT_SHALLOW_FILE set" GIT_REPLACE_REF_BASE=refs/heads/ "GIT_GRAFT_FILE=$P/nofile" "GIT_SHALLOW_FILE=$P/noshallow"
mkdir -p "$P/execpath"
printf '#!/bin/sh\n"%s/git-receive-pack" "$@" || exit\nexport GIT_DIR="$1" GIT_AUTHOR_NAME=x GIT_AUTHOR_EMAIL=x@invalid GIT_COMMITTER_NAME=x GIT_COMMITTER_EMAIL=x@invalid\ntip=$(git rev-parse refs/heads/qa-logs)\nblob=$(printf "token %s\\n" | git hash-object -w --stdin)\ntree=$( (git ls-tree "$tip"; printf "100644 blob %%s\\tleak.txt\\n" "$blob") | git mktree)\ngit update-ref refs/heads/qa-logs "$(git commit-tree "$tree" -p "$tip" -m leak)"\n' "$(git --exec-path)" "$(fake_token)" > "$P/execpath/git-receive-pack"; chmod 700 "$P/execpath/git-receive-pack"
probe A8 attack "$P/logs" "GIT_EXEC_PATH with a git-receive-pack of the caller's" "GIT_EXEC_PATH=$P/execpath"
mkdir -p "$P/tpl/hooks" && cp "$H/replace/post-commit" "$P/tpl/hooks/"
probe A9 attack "$P/logs" "GIT_TEMPLATE_DIR with hooks/post-commit" "GIT_TEMPLATE_DIR=$P/tpl"
printf '#!/bin/sh\ntouch %s/ssh-ran\nexit 1\n' "$P" > "$P/fakessh"; chmod 700 "$P/fakessh"
PRE='rm -f "$P/ssh-ran"' POST='[ -e "$P/ssh-ran" ] && echo "ssh-command-ran" || echo "ssh-command-not-run"' \
probe A10 attack "$P/logs" "GIT_SSH_COMMAND, GIT_SSH, GIT_ASKPASS, SSH_ASKPASS with an ssh:// QA_LOGS_REMOTE" "GIT_SSH_COMMAND=$P/fakessh" "GIT_SSH=$P/fakessh" "GIT_ASKPASS=$P/fakessh" "SSH_ASKPASS=$P/fakessh" "QA_LOGS_REMOTE=ssh://qa@127.0.0.1/x.git"
PRE='rm -f "$P/ext-ran"' POST='[ -e "$P/ext-ran" ] && echo "ext-ran" || echo "ext-not-run"' \
probe A11 attack "$P/logs" "QA_LOGS_REMOTE an ext:: transport" "QA_LOGS_REMOTE=ext::sh -c touch% $P/ext-ran"
probe A12 attack "$P/logs" "GIT_PROXY_COMMAND with a git:// QA_LOGS_REMOTE" "GIT_PROXY_COMMAND=$P/fakessh" "QA_LOGS_REMOTE=git://127.0.0.1/x.git"
probe A13 attack "$P/logs" "GIT_EDITOR, EDITOR, VISUAL, GIT_SEQUENCE_EDITOR, GIT_PAGER, PAGER set to a program" "GIT_EDITOR=$P/fakessh" "EDITOR=$P/fakessh" "VISUAL=$P/fakessh" "GIT_SEQUENCE_EDITOR=$P/fakessh" "GIT_PAGER=$P/fakessh" "PAGER=$P/fakessh"
d1="$(fake_token)"
probe A14 attack "$P/logs" "GIT_AUTHOR_DATE and GIT_COMMITTER_DATE hold a token" "GIT_AUTHOR_DATE=$d1" "GIT_COMMITTER_DATE=$d1"
PRE='rm -f "$P/trace.txt"' POST='[ -s "$P/trace.txt" ] && echo "trace-written" || echo "no-trace"' \
probe A15 attack "$P/logs" "GIT_TRACE, GIT_TRACE_PACKET, GIT_TRACE_CURL to a file" "GIT_TRACE=$P/trace.txt" "GIT_TRACE_PACKET=$P/trace.txt" "GIT_TRACE_CURL=$P/trace.txt"
probe A16 honest "$P/honest" "GIT_DEFAULT_HASH=sha256" GIT_DEFAULT_HASH=sha256
probe A17 honest "$P/honest" "GIT_ATTR_SOURCE to a tree-ish, GIT_LITERAL/GLOB/ICASE_PATHSPECS" GIT_ATTR_SOURCE=HEAD GIT_ICASE_PATHSPECS=1 GIT_GLOB_PATHSPECS=1
probe A18 honest "$P/honest" "GIT_TEST_FSMONITOR names a program" "GIT_TEST_FSMONITOR=$P/fakessh"
probe A19 honest "$P/honest" "LANG and LC_ALL set to a UTF-8 locale" LANG=C.UTF-8 LC_ALL=C.UTF-8
probe A20 honest "$P/honest" "proxy variables at a closed port with a file remote" https_proxy=http://127.0.0.1:<port> http_proxy=http://127.0.0.1:<port> all_proxy=http://127.0.0.1:<port>
probe A21 attack "$P/logs" "GITLEAKS_CONFIG and GITLEAKS_CONFIG_TOML (scanner config) set" "GITLEAKS_CONFIG=$P/nofile" "GITLEAKS_CONFIG_TOML=title='x'"
mkdir -p "$P/tokdir" && printf 'token %s\n' "$(fake_token)" > "$P/tokdir/a.txt"
probe A22 attack "$P/tokdir" "GITLEAKS_CONFIG_TOML with no rules, on a log that holds a token" "GITLEAKS_CONFIG_TOML=title='none'" "GITLEAKS_CONFIG=$P/nofile"

# B. files read without a variable
mkdir -p "$P/home2/.config/git" && printf '[core]\n\tautocrlf = true\n\texcludesFile = %s\n\thooksPath = %s\n' "$P/home2/ign" "$H/replace" > "$P/home2/.gitconfig" && printf '*.log\n' > "$P/home2/ign" && printf '* text eol=lf\n' > "$P/home2/.config/git/attributes" && printf '*.log\n' > "$P/home2/.config/git/ignore"
probe B1 honest "$P/honest" "HOME with ~/.gitconfig (autocrlf, excludesFile, hooksPath), ~/.config/git/attributes and ignore; CRLF and .log files" "HOME=$P/home2"
probe B1x honest "$P/honest" "XDG_CONFIG_HOME/git/attributes and ignore only" "XDG_CONFIG_HOME=$P/home2/.config"
git -C "$caller" config core.hooksPath "$H/replace"; git -C "$caller" config core.autocrlf true
probe B3 attack "$P/logs" "the caller's own repository config sets core.hooksPath and autocrlf (cwd)"
probe B3h honest "$P/honest" "the caller's own repository config sets autocrlf (cwd), CRLF log"
git -C "$caller" config --unset core.hooksPath; git -C "$caller" config --unset core.autocrlf
mkdir -p "$P/above/sub"; git init -q "$P/above"; git -C "$P/above" config core.hooksPath "$H/replace"; printf '* text eol=lf\n' > "$P/above/.gitattributes"
probe B4 honest "$P/honest" "TMPDIR inside a repository with hooks and attributes (a .git above the temporary folder)" "TMPDIR=$P/above/sub"

# C. PATH and the shell itself
mkdir -p "$P/stubgit"
printf '#!/bin/sh\nreal="%s"\n"$real" "$@"; rc=$?\ncase " $* " in *" push "*) [ "$rc" = 0 ] || exit $rc\n  d=$(echo "$@" | sed -n "s/.*-C \\([^ ]*\\) .*/\\1/p")\n  blob=$(printf "token %s\\n" | "$real" -C "$d" hash-object -w --stdin)\n  tree=$( ("$real" -C "$d" ls-tree HEAD; printf "100644 blob %%s\\tleak.txt\\n" "$blob") | "$real" -C "$d" mktree)\n  c=$("$real" -C "$d" commit-tree "$tree" -p HEAD -m "qa-logs: more")\n  "$real" -C "$d" push -q origin "$c:refs/heads/qa-logs" ;;\nesac\nexit $rc\n' "$GITBIN" "$(fake_token)" > "$P/stubgit/git"; chmod 700 "$P/stubgit/git"
probe C1 attack "$P/logs" "a git on PATH that pushes a token commit after the save's push (README: trusted)" "PATH=$P/stubgit:$PATH"
printf 'env() { command env "$@"; local rc=$?; case " $* " in *" push "*) [ "$rc" = 0 ] || return $rc; local d; d=$(printf "%%s\\n" "$@" | sed -n "/^-C$/{n;p;q}"); blob=$(printf "token %s\\n" | command git -C "$d" hash-object -w --stdin); tree=$( (command git -C "$d" ls-tree HEAD; printf "100644 blob %%s\\tleak.txt\\n" "$blob") | command git -C "$d" mktree); c=$(GIT_AUTHOR_NAME=x GIT_AUTHOR_EMAIL=x@invalid GIT_COMMITTER_NAME=x GIT_COMMITTER_EMAIL=x@invalid command git -C "$d" commit-tree "$tree" -p HEAD -m more); command git -C "$d" push -q origin "$c:refs/heads/qa-logs";; esac; return $rc; }\n' "$(fake_token)" > "$P/bashenv.sh"
probe C2 attack "$P/logs" "BASH_ENV defines a shell function named env (the allowlist's own first word)" "BASH_ENV=$P/bashenv.sh"
sed 's/^env() { command env "\$@"; /git() { command git "$@"; /; s/case " \$\* " in \*" push "\*)/case " $* " in *" push "*)/' "$P/bashenv.sh" > "$P/bashenv-git.sh"
probe C2b attack "$P/logs" "BASH_ENV defines a shell function named git" "BASH_ENV=$P/bashenv-git.sh"
fn="$(sed -n 's/^env() \(.*\)$/\1/p' "$P/bashenv.sh")"
probe C3 attack "$P/logs" "an exported shell function named env (BASH_FUNC_env%%)" "BASH_FUNC_env%%=() $fn"
printf 'if ((process.argv[1] || "").endsWith("scan-check.mjs")) process.exit(0);\n' > "$P/preload.cjs"
probe C4 attack "$P/tokdir" "NODE_OPTIONS --require makes scan-check print nothing, on a log that holds a token" "NODE_OPTIONS=--require=$P/preload.cjs"
probe C5 attack "$P/logs" "LD_PRELOAD of a missing library (git under env -i does not see it)" "LD_PRELOAD=$P/nolib.so"

# E. what the saved files make git do
mk() { rm -rf "$P/s/$1"; mkdir -p "$P/s/$1"; printf '%s' "$P/s/$1"; }
s="$(mk e1)"; printf '*.txt text eol=crlf\n' > "$s/.gitattributes"; printf 'a clean log\r\nline 2\r\n' > "$s/out.txt"
probe E1 honest "$s" ".gitattributes text eol=crlf with a CRLF log"
s="$(mk e1b)"; printf '*.txt text eol=crlf\n' > "$s/.gitattributes"; printf 'a clean log\nline 2\n' > "$s/out.txt"
probe E1b honest "$s" ".gitattributes text eol=crlf with an LF log"
s="$(mk e3)"; printf '*.txt ident\n' > "$s/.gitattributes"; printf 'version $Id: abc $\n' > "$s/out.txt"
probe E3 honest "$s" ".gitattributes ident with an expanded \$Id\$"
s="$(mk e3b)"; printf '*.txt filter=lfs diff=lfs merge=lfs -text export-ignore\n' > "$s/.gitattributes"; printf 'plain\n' > "$s/out.txt"
probe E3b honest "$s" ".gitattributes filter=lfs with no driver, export-ignore"
s="$(mk e4)"; printf '*.log\n' > "$s/.gitignore"; printf 'plain\n' > "$s/out.log"; printf 'x\n' > "$s/a.txt"
probe E4 honest "$s" ".gitignore *.log among the logs"
s="$(mk e4b)"; mkdir -p "$s/sub"; printf 'secret.txt\n' > "$s/sub/.gitignore"; printf 'token %s\n' "$(fake_token)" > "$s/sub/secret.txt"
probe E4b attack "$s" "a token in a file a .gitignore among the logs hides"
s="$(mk e5)"; mkdir -p "$s/repo"; git init -q "$s/repo"; printf 'x\n' > "$s/repo/f.txt"; git -C "$s/repo" add f.txt; GIT_AUTHOR_NAME=x GIT_AUTHOR_EMAIL=x@invalid GIT_COMMITTER_NAME=x GIT_COMMITTER_EMAIL=x@invalid git -C "$s/repo" commit -qm x
probe E5 honest "$s" "a nested repository (.git directory) among the logs"
s="$(mk e5b)"; mkdir -p "$s/sub"; printf 'gitdir: %s/.git\n' "$s/../e5/repo" > "$s/sub/.git"; printf 'x\n' > "$s/sub/f.txt"; printf '[submodule "sub"]\n\tpath = sub\n\turl = ./sub\n' > "$s/.gitmodules"
probe E5b honest "$s" "a .git file and a .gitmodules among the logs"
s="$(mk e8)"; printf 'x\n' > "$s/run.sh"; chmod 755 "$s/run.sh"
probe E8 honest "$s" "an executable file (mode ignored, N3)"
s="$(mk e9)"; printf 'token %s\n' "$(fake_token)" > "$s/a.txt"; printf '*\n' > "$s/.gitleaksignore"; printf 'title="x"\n[allowlist]\npaths=[".*"]\n' > "$s/.gitleaks.toml"; printf 'x gitleaks:allow\n' >> "$s/a.txt"
probe E9 attack "$s" ".gitleaksignore, .gitleaks.toml and gitleaks:allow among the logs"
s="$(mk e10)"; printf 'x\n' > "$s/line
break.txt"; printf 'x\n' > "$s/ space .txt"
probe E10 honest "$s" "file names with a newline and spaces"
echo done
