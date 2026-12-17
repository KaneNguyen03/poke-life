## The premise, attacked (item 2)

I wrote my list before I read the fix (`02-premise-list-before-reading.md`): environment variables, files git reads with no variable naming them, `PATH` and helpers, object stores and history, and what saved files make git do. Each entry is a probe run on `main` and on the head, each against a fresh throwaway bare remote (`02-probes.txt`). Head results:

| Result at the head | Count | Which |
| --- | --- | --- |
| no effect | 34 | every `GIT_*` route (`GIT_CONFIG_COUNT`/`PARAMETERS`/`GLOBAL`/`SYSTEM`/`GIT_CONFIG`, `HOME`, `XDG_CONFIG_HOME`, `GIT_EXEC_PATH`, `GIT_TEMPLATE_DIR`, object and replace variables, `GIT_NAMESPACE`, dates, editors, pagers, `GIT_TEST_FSMONITOR`, `GIT_DEFAULT_HASH`, `GIT_ATTR_SOURCE`, pathspec variables, `GIT_TRACE*`, `LD_PRELOAD` for git), the caller's repository config, a `.git` above `TMPDIR`, the scanner's own config variables, LF/`filter=`/`export-ignore` attributes, an executable bit, odd file names |
| refused | 9 | `GIT_DIR`, `GIT_WORK_TREE`, `GIT_CEILING_DIRECTORIES`/`GIT_COMMON_DIR` (the caller-side `git rev-parse` stops first, as on `main`); ssh, `ext::` and `git://` remotes (the ssh command no longer runs, it did on `main`); a token behind a `.gitignore`; `.gitleaksignore`/`.gitleaks.toml`/`gitleaks:allow` among the logs; a token log with an empty-rules `GITLEAKS_CONFIG_TOML` |
| honest log refused | 5 | all from files in the saved folder, which the README names: `eol=crlf` on a CRLF log, `ident`, a `.gitignore`, a nested repository, a `.git` file with `.gitmodules` |
| fake token saved | 4 | C1 a `git` on `PATH` (the README names it); C2 and C3 a shell function named `env` (S2); C4 `NODE_OPTIONS` on `scan-check.mjs` (S2, the same on `main`) |

On `main` the same battery saves a fake token through `GIT_CONFIG_COUNT` (post-commit replace and pre-push), `GIT_CONFIG_PARAMETERS`, `GIT_EXEC_PATH`, a `git` shell function, `PATH` and `NODE_OPTIONS`. It refuses honest logs under `GIT_DEFAULT_HASH`, `GIT_ATTR_SOURCE`, a `HOME` attributes or ignore file, and `XDG_CONFIG_HOME`. The head closes all of the `GIT_*` routes.

Compared with the author's list: the body names every `GIT_*` entry of mine except `GIT_ATTR_NOSYSTEM` (N1). It does not name the shell's own startup (`BASH_ENV`, exported functions) or `NODE_OPTIONS` (S2). `strace` of the head's exact environment shows what git opens outside the temporary repository and its remote: `/etc/gitattributes`, the `PATH` lookups for `git`, `/bin/sh` and the folders on the way to the temporary repository. It opens no global config, no template and nothing under `~/.config/git/`.

## Is it an allowlist (item 3)

Every call on the temporary repository goes through `gitc`: `tgit` and the `xargs` hash at `:171`. Four git calls do not, and run with the caller's environment by design: `rev-parse --show-toplevel` (`:89`), `remote get-url origin` (`:90`) and `config user.name`/`user.email` (`:96`/`:97`). They choose the GitHub slug and the identity, and the identity is scanned. None of them runs code (`GIT_TRACE` shows only those built-ins). gitleaks, node (`is-text.sh`, `scan-check.mjs`), `gh` and the coreutils see the caller's environment. Of those, only `NODE_OPTIONS` changed a result (C4; S2). The scanner's own variables did nothing (A21, A22).

What is passed, and whether a caller can turn it into code:
- `PATH`: code, and the README says it is trusted.
- The proxy variables: no. A proxy sees only TLS bytes that git verifies, which is sound for an accident gate.
- `GIT_SSL_CAINFO`/`CAPATH`: the caller's trust choice. Changing bytes needs a hostile interceptor, not an accident, so it is sound for this gate.
- `GH_CONFIG_DIR`: gh reads its login and settings there. `gh auth git-credential` runs no alias or extension, and a credential cannot change what is pushed.
- `GH_TOKEN`/`GITHUB_TOKEN`: another account at most; the scan checks their values.

## The confirmation (item 4), honest saves (item 5), what it prints (item 6)

| Case | `main` | head |
| --- | --- | --- |
| K1 the remote accepts, then holds another commit (a token in it) | exit 0 `saved:` | exit 1, "the remote's qa-logs does not hold the commit that was pushed; it may not be saved" |
| K2 1, 2 and 10 other saves land on top before the question | exit 0 each | exit 0 each, ours in the history |
| K3 the remote moves back | exit 0 `saved:` | exit 1, same line |
| K4/L7 the push lands, then the fetch fails | exit 0 `saved:` | exit 1; a retry exits 1 "already exists" (S1) |
| K5 two saves at once, five rounds | 5/5 both exit 0, 10/10 land | 5/5 both exit 0, 10/10 land, three rounds retried |

The confirmation fetch has no depth and runs into the depth-1 repository. Our commit is local, so the walk from `FETCH_HEAD` reaches it before the shallow boundary whenever it is an ancestor. Only a remote that moved to unrelated history makes the fetch download that history, and that is the failure case. The new failure lines print no URL, no log content and no path. The fetch's stderr goes to `/dev/null`, so a credential in an Actions URL cannot reach the log either.

Honest saves, byte for byte (`04-05-confirmation-honest.txt`). The folder held a text log, a CRLF log, a `.log` file, a run log, `failed-jobs.log`, a HAR and a junit file, plus a PNG, which is left out and recorded in `not-kept.txt`. I also saved thirty CRLF `.log` files, and a single CRLF file as `qa-log.md`. Each was saved under four configurations: none, a `GIT_CONFIG_GLOBAL` file (`autocrlf`, `excludesFile`, `attributesFile`, `hooksPath`), a `HOME` with `~/.gitconfig` and `~/.config/git/{attributes,ignore}`, and `GIT_CONFIG_*`. The head saves all 12 byte for byte. `main` refuses or drops them under `HOME` and `GIT_CONFIG_*`: exit 3, or exit 0 "nothing changed" with 30 of 30 `.log` files ignored.

Credential path on codebox (`05-credential-helper.txt`): `git credential fill` through the head's exact lines 96 to 114, from this agent's shell, returned a username and a password, exit 0. Nothing was sent to GitHub.

## The rewritten checks (item 8)

| Check of `main` | What it protected | What protects it now |
| --- | --- | --- |
| hk1 "a pre-commit hook that rewrites a file … is refused (its files)" | the read-back catches a changed blob | the UTF-7 `.gitattributes` check (`its files`), red under Q2/Q2b of the last round |
| hk2 "a commit-msg hook that appends to the message is refused" | the message comparison | the stand-in `git` "message" check; the author's short harness and Q3 |
| hk3 "a commit that gains an entry the scan never saw is refused" | an extra tree entry | nothing: M16 survives (S4) |

The three hook checks now assert that the hooks never run: exit 0 and no token object on the remote. M1 shows they are not what catches `env -i` being removed, because the hook switches still stop the hooks. The stand-in `git` on `PATH` is fair: `PATH` is trusted by design, and the stand-in passes `cat-file` through to the real git, so the read-back sees the changed commit. It pins the comparison and not only its wording. Q4 (the identity line removed) turns its check red, and so does M10 (the parent line removed); see the mutant table.

## Cost (item 9)

| Measure | `main` | head |
| --- | --- | --- |
| 30-file save, HTTPS on loopback, three runs (load 5.4 to 5.8) | 4.34, 4.40, 5.78 s | 3.51, 5.84, 4.74 s |
| the same to a file remote | 3.60, 5.90, 5.68 s | 4.24, 4.67, 5.17 s |
| `qa-scripts` job | 2 m 59 s (49947605622) | 3 m 7 s (49967089119), `qa.test.sh` 178 s |

The extra fetch costs nothing measurable here. The archive step can only be compared with `main`'s script on both sides (N6). Ten minutes is about three times the job's time on the runner and about 1.7 times this machine's slowest run (359 s), so a real hang still fails within ten minutes. `qa-scripts.yml` changes in that one line and nowhere else.

## The README (item 10)

- Each changed sentence is true on the head, with three exceptions: the `.gitignore` case in N3; "no … program … of the caller's reaches git" (S2); and "no global or system configuration", which holds for configuration but not for system attributes (N1).
- The gate sentence is accurate: anyone who can push can write to `qa-logs` directly. It does not undersell the script, which still refuses every `GIT_*` route it lists.
- The proxy and CA note tells a user what to do (L5 and L6 show the proxy variables working, L1 the CA variable). It does not say that the other TLS variables are dropped (N5).
- No sentence that was true was changed: the one that said a caller's hook "still runs" was true on `main` and is false now.

## The author's departures (item 11)

- **`PATH` stays the caller's.** True, and safe for an accident gate. It costs a later PR nothing, provided the README names the whole kind (S2).
- **Global and system git settings are not read.** True. It was already true on `main`, so this PR costs a later PR nothing new (N5).
- **N3 of the last round: the read-back still ignores modes.** True and safe. E8 saves an executable file byte for byte, and no bytes change.
- **Not verified by the author.** GitHub's runner for this PR is `ubuntu-26.04` with git 2.56.1 (checkout log of job 154016050271), and `qa.test.sh` passed there, so `env -i`, `--no-verify` on push, `GIT_NO_REPLACE_OBJECTS` and `GIT_ALLOW_PROTOCOL` with the file transport all work on 2.56.1. The three git features date from git 2.6 or earlier.
- **macOS.** By its documented syntax, BSD `sed` rejects the new `'2,/^$/{…;p}'` because it wants `;` before `}` (not run here). That would refuse every save after the first with "its parent". `main`'s script already needs GNU tools there: `sed -z`, `find -printf`, `stat -c`, and bash 4 for `mapfile`. So this adds no new requirement, but a Mac without GNU tools cannot run either version.
