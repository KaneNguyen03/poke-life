# Review 6386096616 on #63

- Reviewed commit: `376191e4ccd3f93e1ca0fad757c47fe99ba634ba`
- Submitted: 2026-12-17T06:16:30Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/63#pullrequestreview-6386096616

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 376191e4ccd3f93e1ca0fad757c47fe99ba634ba, run in a fresh scratch clone of that head merged with `main` 6b7598c (the same tree) on codebox.

**Pass with conditions.** On this head, no `GIT_*` variable outside the named list, and no git configuration, hook or template of the caller's, reaches git any more. Every honest save I tried is byte for byte under every configuration I tried, and the gh credential helper still yields a login on codebox under exactly the environment the script builds. Four things should change before it merges:

- **S1.** A save that landed is reported as a failure that can never be retried when the confirming fetch fails.
- **S2.** The README's "no program of the caller's reaches git" is not true for the caller's shell.
- **S3.** The credential and proxy pass-through has no check.
- **S4.** The tree's extra-entry rule lost its check.

Logs, with every probe, mutant and tool: https://github.com/KaneNguyen03/poke-life/tree/743fdeffc9c0bf61b43264c8068b5415f8e146b0/pr/63/376191e/review-20261217T061530Z (`index.md` lists them).

## What I ran

All runs were in my own scratch clone of `376191e` merged with `main` (fast-forward, same tree), on codebox, with git 2.43.0, gitleaks 8.30.1 and node 26.13.1. Every save went to a throwaway bare remote or a loopback HTTPS server in the scratch folder. Every token was a fake made at run time.

| Check | Command | Result |
| --- | --- | --- |
| install | `npm ci` | exit 0 |
| QA self-test, run 1 | `bash scripts/qa/qa.test.sh` | 328/328, exit 0, 267 s |
| QA self-test, run 2 | same | 328/328, exit 0, 251 s |
| QA self-test, run 3 | same | 328/328, exit 0, 359 s |
| lint | `npm run lint` | exit 0, ESLint with --max-warnings 0 and Prettier clean, 73 s |
| typecheck | `npm run typecheck` | exit 0, 25 s |
| unit | `npm test` | exit 0, Vitest 11, 191, 116 and 421 tests, node 97 and 18, 57 s |
| guards-self-test | `node scripts/guards/guards.test.mjs` | exit 0, 75/75, 3 s |
| doc-links-self-test | `node scripts/guards/doc-links.test.mjs` | exit 0, 15/15, 1 s |
| doc-links | `node scripts/guards/doc-links.mjs --list` | exit 0, 36 files, 213 links, 0 s |
| plan-scope | `node scripts/guards/plan-scope.mjs --pr 63` | exit 0, "Route: none needed", 2 s |
| pr-title | `PR_TITLE=<title> node scripts/guards/pr-title.mjs` | exit 0, "PR title ok", 0 s |
| harness-change | `BASE_SHA=6b7598c node scripts/guards/harness-change.mjs` | exit 0, lists the 3 harness files, 0 s |
| gitleaks | `gitleaks git . --log-opts="origin/main..376191e" --redact` | exit 0, 6 commits, no leaks, 1 s |
| merge-tree | `git merge-tree --write-tree origin/main 376191e` | exit 0, tree 16afea7 = head tree = tested tree, 0 s |
| tracked-env | `git ls-files` for `.env` | exit 0, only `.env.example`, 0 s |
| CI on the head | `gh pr checks 63` | 20 checks pass; CodeRabbit "pending" on the checks list, but its review of `376191e` is posted (6385143873) |

### Mutants

Each row is one change to the head and one whole `qa.test.sh` run, then the change is reverted. Q4, Q6, Q7 and Q8 are the last round's. The check names are the suite's own, so their S and N labels belong to earlier reviews, not to this one.

| Mutant | Change | Result | Checks red |
| --- | --- | --- | --- |
| Q4 | the identity comparison removed | killed (327/328 passed, 426 s) | S2 a commit whose author is not the scanned identity is refused |
| Q6 | the bound removed from the fixture search | killed (327/328 passed, 321 s) | S3 a fixture search that can never succeed stops at its bound and fails the suite by name, within seconds |
| Q7 | the token given reused instead of a fresh one per try | killed (327/328 passed, 331 s) | S3 the fixture never depends on the token it is given |
| Q8 | the time limit on fx removed | killed (327/328 passed, 324 s) | S3 a fixture build that hangs is stopped at fx's time limit and fails the suite by name |
| M1 | env -i removed (the caller environment reaches git) | killed (324/328 passed, 314 s) | N3 a value in a git date variable is never printed; S1 GIT_EXEC_PATH from the caller's environment never reaches git; N1 an honest CRLF log is saved byte for byte when the caller's environment carries core.autocrlf=true; N1 an honest .log file is saved when the caller's environment carries an ignore rule |
| M2 | GIT_CONFIG_COUNT/KEY_0/VALUE_0 added to the passed list | killed (326/328 passed, 308 s) | N1 an honest CRLF log is saved byte for byte when the caller's environment carries core.autocrlf=true; N1 an honest .log file is saved when the caller's environment carries an ignore rule |
| M3 | GIT_EXEC_PATH added to the passed list | killed (327/328 passed, 339 s) | S1 GIT_EXEC_PATH from the caller's environment never reaches git |
| M4 | replace refs honoured again (GIT_NO_REPLACE_OBJECTS dropped) | survived (328/328 passed, 274 s) | - |
| M5 | the push names the branch instead of the read-back id | survived (328/328 passed, 271 s) | - |
| M6 | the remote is not asked after the push | killed (327/328 passed, 340 s) | a push the remote accepts while its qa-logs does not end up holding the commit is not a save (exit 1) |
| M7 | the ancestor check always true | killed (327/328 passed, 285 s) | a push the remote accepts while its qa-logs does not end up holding the commit is not a save (exit 1) |
| M8 | --no-verify removed from the commit and the push | survived (328/328 passed, 285 s) | - |
| M9 | core.hooksPath=/dev/null removed | survived (328/328 passed, 280 s) | - |
| M10 | the parent comparison removed | killed (326/328 passed, 356 s) | a commit with a parent besides the tip it was made on is refused; SF-A no fake token made by this test is in any of them |
| M11 | GH_CONFIG_DIR not passed to the gh helper | survived (328/328 passed, 275 s) | - |
| M12 | GIT_ALLOW_PROTOCOL dropped | survived (328/328 passed, 278 s) | - |
| M13 | GIT_CONFIG_PARAMETERS added to the passed list | survived (328/328 passed, 346 s) | - |
| M14 | both hook switches removed (hooksPath and --no-verify) | survived (328/328 passed, 292 s) | - |
| M15 | proxy and CA variables no longer passed | survived (328/328 passed, 302 s) | - |
| M16 | the tree compared as a subset (an extra entry passes) | survived (328/328 passed, 309 s) | - |

Survivors: M4, M5, M8, M9, M12 and M14 are the layers under `env -i`, which nothing can reach today (N2). M11, M15 and M16 are rules that something can still break, and no check covers them (S3, S4). M13 (`GIT_CONFIG_PARAMETERS` passed through) also survives, because the N1 checks set only `GIT_CONFIG_COUNT` (N2).

## Blockers

None.

## Should fix

**S1. A save that landed is reported as a failure that can never be retried when the confirmation's fetch fails.** `scripts/qa/save-log.sh:218` treats a failed `fetch` the same as a remote that does not hold the commit, hides the fetch's error, and exits 1 with "it may not be saved". The push has landed by then, so a retry stops at `scripts/qa/save-log.sh:203` ("already exists in qa-logs; logs are never overwritten", exit 1) and keeps stopping there. On `main` the same run exits 0 with `saved:`.

```text
K4 [head] the push lands, then the remote cannot be read (fetch fails): exit 1; folder on the remote: yes; says: save-log: the remote's qa-logs does not hold the commit that was pushed; it may not be saved
K4 [head] the caller retries the same save: exit 1; commits on the remote: 2; says: save-log: pr/9/abcdef0/fix-20261217T000501Z already exists in qa-logs; logs are never overwritten
L7 [head] the push lands, then the server answers 503 to every fetch: exit 1; folder on the remote: yes
L7 [main] (the same): exit 0; folder on the remote: yes
```

`archive-ci-run.sh` runs under `set -e` and saves the `ci/` folder at `scripts/qa/archive-ci-run.sh:62` before it scores and saves `evals/planted-*` at `:65`. One failed fetch after a landed push therefore loses that attempt's scored result for good, because a re-run stops at "already exists" too. CodeRabbit's architecture finding says the same, and it holds on the code. `archive-pr.sh` recovers, because it checks "kept already" before it saves (`scripts/qa/archive-pr.sh:32`). The body's Blast Radius line "A failure is exit 1, retried; nothing on `qa-logs` changes" is not true for this path.

Fix in `save-log.sh`, which is in scope:
- retry the confirmation fetch with the push loop's back-off;
- when the fetch still fails, say so in words of its own ("pushed `<sha>`; the remote could not be asked"), apart from "does not hold";
- end the kind, not the instance: when `$dest` already exists and its tree matches the scanned blobs byte for byte (`expected_tree` already computes them), report `saved:` and exit 0. A save whose outcome was unknown can then be retried, and nothing is overwritten.

This is the first round with a confirmation, so the kind is new.

**S2. The README says no program of the caller's reaches git, but code in the caller's shell does, and the README names only `PATH` as trusted.** Every git call of the save now starts with the word `env` (`scripts/qa/save-log.sh:98`). bash resolves `env` to a shell function before it looks at `PATH`, and the caller can define that function through `BASH_ENV` or by exporting it (`BASH_FUNC_env%%`). The function then wraps every git call of the save. On `main` that name had no effect, but a function named `git` had the same effect (C2b). `NODE_OPTIONS=--require=<file>` can make `scan-check.mjs` print nothing and exit 0, which the script reads as a clean scan (`scripts/qa/save-log.sh:142`). That is true on `main` and the head alike.

```text
C2   BASH_ENV defines a shell function named env            main: exit 0 held 0 -> no effect        head: exit 0 held 1 -> fake token saved
C2b  BASH_ENV defines a shell function named git            main: exit 0 held 1 -> fake token saved head: exit 0 held 0 -> no effect
C3   an exported shell function named env (BASH_FUNC_env%%) main: exit 0 held 0 -> no effect        head: exit 0 held 1 -> fake token saved
C4   NODE_OPTIONS --require makes scan-check print nothing  main: exit 0 held 1 -> fake token saved head: exit 0 held 1 -> fake token saved
```

(held = objects on the throwaway remote holding the fake token made for that probe.) The probe for C2 and C3: the function runs the real `env` with the same arguments, and after a push that succeeded, it commits a file holding a fake token on top of the pushed commit and pushes that too. The confirmation then sees our commit under it and prints `saved:`.

The README's sentence at `docs/quality/README.md:140` says "So no hook, configuration, program (…) … of the caller's reaches git". It is false for C2 and C3. The trust sentence at `:148` to `:150` names only "the programs it runs from `PATH`".

Why this is not a Blocker: the README also says the gate "does not stop an agent that sets out to publish one". Each of these routes takes code written to publish, and none has a form an agent could hit by accident. Requirement 5 still asks the README to say what is true. #60's earlier round found the same kind as a lying `cat` on `PATH`.

What ends the kind is one of two changes, not a fence around each new name:
- name the whole kind once: the save trusts the caller's process, meaning `PATH`, `BASH_ENV` and exported shell functions, `NODE_OPTIONS`, and `LD_PRELOAD` for bash, node and the other tools;
- or fence the shell itself. `bash -p` ignores `BASH_ENV` and imported functions (checked here: `type -t env` gives `function` under plain bash and `file` under `bash -p`, for both routes). Clear `NODE_OPTIONS` for the scan check at `:142` and for `is-text.sh`.

**S3. Two things the save needs, which requirement 1 names, have no check: the gh credential helper's environment and the proxy and CA variables.** On codebox, the `gh auth git-credential` login is found only because the script passes `GH_CONFIG_DIR` (`scripts/qa/save-log.sh:107`). Without that line, every agent's save on this machine fails at the push:

```text
## head's save-log.sh lines 96-114, as is
credential fill exit 0: username yes, password yes
## the same with GH_CONFIG_DIR not passed (mutant M11's environment)
credential fill exit 128: username no, password no
fatal: could not read Username for 'https://github.com': terminal prompts disabled
```

Mutant M11 (that line removed) and mutant M15 (the proxy and CA variables no longer passed) both survive the whole suite. Before this PR, gh saw the caller's whole environment, so no single line could drop the login. Now one line can, and a later PR that trims the list would go green in CI and break every agent's save. No CI run exercises the helper path, because Actions uses the token in the URL.

Fix: one check for each. For example, a stub `gh` on `PATH` that answers only when `GH_CONFIG_DIR` names its folder, driven through a credential fill made with the script's own environment. Another way is to move the list into a function the suite can call. Then one check that a proxy variable and `GIT_SSL_CAINFO` reach git (the suite can check what a stub `git` receives).

**S4. The read-back's extra-entry rule lost its check.** On `main`, "S2 a commit that gains an entry the scan never saw is refused" pinned the "exactly the files" half of the tree comparison. This PR turned it into a check that the hook never runs (`scripts/qa/qa.test.sh:317`). The stand-in `git` loop that now pins the parent, the message and the identity (`:342`) has no mode for an extra entry. The UTF-7 check catches a changed blob, which is a missing expected entry, but not an added one. Mutant M16 compares the tree as a subset (`scripts/qa/save-log.sh:189`, with `comm -23` in place of `cmp`) and survives the whole suite, and it is a live mutant:

```text
[head] stand-in git adds an extra entry at commit: exit 3; fake-token objects on remote 0; save-log: the commit to be pushed is not what the scan read (its files); nothing was saved
[M16]  stand-in git adds an extra entry at commit: exit 0; fake-token objects on remote 1; saved: pr/9/abcdef0/fix-20261217T990000Z
```

Fix: add an `entry` mode to the loop at `:342` that stages a file holding a token before the real `commit`. This is the same kind as the last round's S2, a part of the read-back with no check. What ends the kind is one stand-in mode for each part of the comparison: a changed blob, an extra entry, a missing entry, the parent, the message and the identity.

## Notes

- **N1. The system attributes file is still read.** `GIT_ATTR_NOSYSTEM` is not in the list, and git reads system attributes unless that variable is set. Under the head's exact environment, `strace` shows git 2.43.0 looking up `/etc/gitattributes` during `add -A` and `push` (`02-strace-files-read.txt`). It is absent on codebox, and attributes cannot run code without configuration. A machine that has `* text=auto` there would still refuse honest CRLF logs (exit 3), against the README's promise. Fix: add `GIT_ATTR_NOSYSTEM=1` next to `GIT_CONFIG_NOSYSTEM=1` (`scripts/qa/save-log.sh:98`).
- **N2. The layers under `env -i` have no check of their own.** The surviving mutants are `--no-verify` removed (M8), `core.hooksPath` removed (M9), both removed (M14), replace refs honoured (M4), the push by branch name (M5) and `GIT_ALLOW_PROTOCOL` dropped (M12); the mutant table has the evidence. The author's claim holds. With `env -i`, `--template=` and the layout's path rule, nothing can write a hook, a replace ref or a branch move into the temporary repository, so these are equivalent mutants today. M1 (`env -i` removed) turns four checks red, and the hook checks stay green under it, which shows the layers do work. M13 is different: it lets `GIT_CONFIG_PARAMETERS` through, so `core.autocrlf`, `url.*.insteadOf` or `core.fsmonitor` (a command) from the caller would reach git, and it survives because both N1 checks set only `GIT_CONFIG_COUNT`. Running one of them through `GIT_CONFIG_PARAMETERS` pins both routes. Rank: lowest for the layers, a little higher for M13. A comment-free way to keep them honest is one check that runs a save with `env -i` replaced by a stub that passes `GIT_CONFIG_*` through.
- **N3. A folder whose own `.gitignore` is `*` exits 0 "nothing changed" and saves nothing.** This is the same on `main` and the head. The rewritten sentence at `docs/quality/README.md:126` says a `.gitignore` in the saved folder "refuses the push (exit 3)". Either compare the staged tree with `expected_tree` before the "nothing changed" exit (`scripts/qa/save-log.sh:209`) or reword the sentence.
- **N4. CodeRabbit's inline finding (`DBUS_SESSION_BUS_ADDRESS`) is real but narrow.** It affects a gh login kept only in a keyring reached through a non-default bus. codebox keeps its login in `hosts.yml`. `GH_TOKEN` is passed already, so such a machine can export it, and one README line would cover that. Passing a bus address widens a list this PR keeps narrow, for a setup no agent here uses.
- **N5. The body.** CodeRabbit's "Technical Debt Is Declared" check fails because the body does not say that the push by id, the fetch and the ancestor check were never run against GitHub; only the comment says so. One line under Verification fixes it, and there is room: the body has 37 lines. The Tradeoffs line "`http.proxy`, `http.sslCAInfo` … is no longer read" was already true on `main` since #60 (`GIT_CONFIG_GLOBAL=/dev/null`; L4 exits 1 on both). What this PR stops passing is environment-only TLS settings other than the two CA variables (`GIT_SSL_NO_VERIFY`, `GIT_SSL_CERT`/`_KEY`, `GIT_PROXY_SSL_CAINFO`, `GIT_HTTP_PROXY_AUTHMETHOD`), and the README covers only the CA and proxy case.
- **N6. No CI run uses this head's script against GitHub before the merge.** `test-logs` is a `workflow_run` workflow that runs `main`'s checkout. Its archive of this PR's qa-scripts run (49967541788) took 22 s with `main`'s script, against 8 s for `main`'s own qa-scripts archive (49948063603). Both numbers measure `main`'s script. The first real push by id, fetch and ancestor check will be the first `test-logs` run after the merge; read that run.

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

## Not verified

- **A real push to GitHub with this head's script.** The brief rules it out, and no CI run does it before the merge (N6). The HTTPS runs used git's own `http-backend` on loopback.
- **`/etc/gitattributes` and `/etc/gitconfig`.** I cannot create them without sudo. N1 rests on `strace` and git's documentation.
- **macOS and BSD tools.** No Mac here; the BSD `sed` point in item 11 is from its documented syntax, not a run. Git versions other than 2.43.0 (here) and 2.56.1 (the runner, through CI's `qa.test.sh`).
- **A gh login kept in a keyring.** codebox keeps its login in `hosts.yml`, so CodeRabbit's D-Bus case (N4) was read, not run.
- **The whole of `qa-logs` saved again with the head's script.** The author's run (14,179 files, 0 refusals) is on `qa-logs`. I did not repeat it, because it takes about 15 minutes on a loaded two-core machine and the change does not touch the scan.

## The verdict record

```json
{
  "verdict": "pass with conditions",
  "commit": "376191e4ccd3f93e1ca0fad757c47fe99ba634ba",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "A save that landed is reported as exit 1 and can never be retried when the confirming fetch fails; archive-ci-run.sh then never scores that attempt",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 218
        },
        {
          "file": "scripts/qa/archive-ci-run.sh",
          "line": 62
        }
      ]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "README says no program of the caller's reaches git and trusts only PATH, but a shell function named env (BASH_ENV or exported) wraps every git call and NODE_OPTIONS turns scan-check off",
      "evidence": [
        {
          "file": "docs/quality/README.md",
          "line": 140
        },
        {
          "file": "docs/quality/README.md",
          "line": 150
        },
        {
          "file": "scripts/qa/save-log.sh",
          "line": 98
        }
      ]
    },
    {
      "id": "S3",
      "severity": "should-fix",
      "title": "No check pins what the save needs from the environment: GH_CONFIG_DIR for the gh helper (M11) and the proxy and CA variables (M15) both survive",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 107
        },
        {
          "file": "scripts/qa/save-log.sh",
          "line": 101
        }
      ]
    },
    {
      "id": "S4",
      "severity": "should-fix",
      "title": "The read-back's extra-entry rule lost its check: main's 'a commit that gains an entry the scan never saw is refused' became a hooks-never-run check and nothing else pins it (M16 survives)",
      "evidence": [
        {
          "file": "scripts/qa/qa.test.sh",
          "line": 342
        },
        {
          "file": "scripts/qa/save-log.sh",
          "line": 189
        }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "GIT_ATTR_NOSYSTEM is not set, so git still reads /etc/gitattributes under the named environment",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 98
        }
      ]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "The layers under env -i (hooksPath, --no-verify, replace refs off, push by id, protocol allowlist) have no check of their own; no route reaches them today",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 110
        }
      ]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "A saved folder whose own .gitignore is '*' exits 0 'nothing changed' and saves nothing, while the rewritten README sentence says exit 3",
      "evidence": [
        {
          "file": "docs/quality/README.md",
          "line": 126
        },
        {
          "file": "scripts/qa/save-log.sh",
          "line": 209
        }
      ]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "CodeRabbit's DBUS_SESSION_BUS_ADDRESS finding is real but narrow; GH_TOKEN already passes, so a README line covers it",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 101
        }
      ]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "Body: the unrun GitHub route is named only in the comment (CodeRabbit's debt check fails), and the Tradeoffs line on global settings was already true on main",
      "evidence": [
        {
          "file": "scripts/qa/save-log.sh",
          "line": 217
        }
      ]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "No CI run uses this head's save-log.sh against GitHub before the merge; read the first test-logs run after it",
      "evidence": [
        {
          "file": ".github/workflows/test-logs.yml",
          "line": 42
        }
      ]
    }
  ],
  "checklist": {
    "scope": {
      "result": "pass",
      "reason": "four files: save-log.sh, qa.test.sh, docs/quality/README.md, qa-scripts.yml (one line); none of scripts/guards, .coderabbit.yaml, packages/config, archive-ci-run.sh; plan-scope prints Route: none needed (no product path changed), exit 0"
    },
    "tests_added": {
      "result": "pass",
      "reason": "qa.test.sh has the two review probes (pre-push, post-commit replace), the author's GIT_EXEC_PATH route, N1 reversed (CRLF and .log under GIT_CONFIG_*), the confirmation (another save lands after; remote moves back), S2 (author, message, parent through a stand-in git) and S3 (bound, time limit, fresh token); gaps in S3 and S4"
    },
    "failing_first": {
      "result": "pass",
      "reason": "author's red-main-new-checks.txt shows 6 of the 8 save checks red on main, the other two red under mutants; Q4, Q6, Q7, Q8 each turned exactly its check red here (327/328), and my M1, M2, M3, M6, M7, M10 each turned named checks red"
    },
    "no_comments": {
      "result": "pass",
      "reason": "the only added comment line is save-log.sh:23, the script's usage header naming its exit codes (a public interface doc); no other added comment in shell, YAML or Markdown code"
    },
    "no_secrets": {
      "result": "pass",
      "reason": "6 commits (messages and added lines), the body, the verification comment and the 31 files under pr/63 on qa-logs scanned for private addresses, ports, machine paths and token shapes: no hit except the commit identity, which is the owner's as on main; gitleaks git over origin/main..376191e with --redact: 6 commits, no leaks, exit 0"
    },
    "live_scenario": {
      "result": "pass",
      "reason": "over HTTPS to a throwaway git http-backend on loopback with the CA in GIT_SSL_CAINFO: an honest folder saved byte for byte (exit 0) and a log holding a fake token refused (exit 3, remote tip unchanged, no token object)"
    }
  }
}
```

Verdict: pass with conditions

