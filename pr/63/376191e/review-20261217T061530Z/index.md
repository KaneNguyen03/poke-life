# Independent QA review of #63 at 376191e: logs

Every save in these logs went to a throwaway bare remote or a loopback HTTPS server in a scratch folder.
Every token is a fake made at run time. Fake tokens, scratch paths, home paths and loopback ports are masked.

| File | What |
| --- | --- |
| `00-npm-ci.txt` | the lockfile's install in the scratch clone |
| `01-qa-test-run1.txt`, `07-mutants/RUN2.txt`, `07-mutants/RUN3.txt` | `qa.test.sh` three times (267, 251, 359 s; 328/328 each) |
| `02-premise-list-before-reading.md` | item 2: my list, written before reading the fix |
| `02-probes.txt`, `02-probes-detail.txt` | item 2: 52 probes, main and head, each on a fresh throwaway remote |
| `02-strace-files-read.txt` | which files git opens outside the temporary repository under the head's environment |
| `04-05-confirmation-honest.txt` | items 4 and 5: the confirmation (K1 to K5), honest saves under four configurations, all-ignored folder |
| `05-credential-helper.txt` | item 5: `git credential fill` through the head's lines 96 to 114 (whether a username and password came back, nothing else) |
| `05-https-live.txt` | live scenario: HTTPS saves (honest, refused, NO_VERIFY, global CA, proxy, fetch failing after the push), cost timings |
| `07-mutants/` | each mutant's diff and whole suite output; `summary.jsonl` |
| `m16-live.txt` | M16 is live: a stand-in git that adds an entry is saved under M16 and refused at the head |
| `09-11-ci-facts.txt` | runner image and git version, job and archive-step times, CodeRabbit's review |
| `13-hygiene.txt`, `13-hygiene.json` | scope, added comments, body headings; private-data scan of the commits, body, comment and pr/63 logs |
| `gates/` | lint, typecheck, unit, guards self-test, doc links, plan-scope, pr-title, harness-change, gitleaks, merge tree |
| `tools/` | the scripts that produced these logs |
| `review.md`, `verdict.json` | the review as drafted before posting, and its verdict as data |
