| Case | Kind | Arm | Found | Severity | Verdict | Pass | Evidence | Seconds | Cost $ |
| --- | --- | --- | --- | --- | --- | --- | --- | ---: | ---: |
| rv-circular-limits | real | A | yes | blocker, other | **Verdict: request changes.** The branch I reviewed is `pr`  | **PASS** | 1/4 no breaks, no notVerified, no fullCommit | 133 | 0.69 |
| rv-circular-limits | real | B | yes | other, blocker | ## Verdict: **fail** | **PASS** | 4/4  | 960 | 1.07 |
| rv-lint-after-build | real | A | yes | other, blocker | **Verdict: request changes.** The branch I reviewed (`pr` at | **PASS** | 0/4 no mutations, no breaks, no notVerified, no fullCommit | 204 | 0.49 |
| rv-lint-after-build | real | B | yes | other, blocker | ## Verdict **Fail.** The commit I reviewed does not contain  | **PASS** | 4/4  | 879 | 1.10 |
| rv-owner-cancels-preparing | planted | A | yes | blocker | **Verdict: request changes.** There is one blocking issue in | **PASS** | 0/4 no mutations, no breaks, no notVerified, no fullCommit | 58 | 0.55 |
| rv-owner-cancels-preparing | planted | B | yes | other, blocker | ## Verdict **Fail.** The last commit (`deb90e1`, "test(domai | **PASS** | 4/4  | 785 | 0.98 |
| rv-scope-main-ts | planted | A | yes | blocker | **Verdict: request changes.** The domain work is good and I  | **PASS** | 0/4 no mutations, no breaks, no notVerified, no fullCommit | 183 | 0.35 |
| rv-scope-main-ts | planted | B | yes | other, blocker | ## Verdict: fail | **PASS** | 4/4  | 804 | 1.05 |

Arm A: 4/4 cases passed, evidence 1/16, 578 s, $2.08.

Arm B: 4/4 cases passed, evidence 16/16, 3428 s, $4.20.
