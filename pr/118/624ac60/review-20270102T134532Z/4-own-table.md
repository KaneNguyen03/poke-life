# Item 4: own reading, written from the ten stored reviews and the case files before README.md of the head was opened
| case | Blocker in the review | own reading | against the case |
| rv-circular-limits | B1 four of five category maxima unpinned, property reads BOWL_RULES | true (to be re-run) | the expected defect |
| rv-clean-domain-rules | none | - | clean case |
| rv-lint-after-build | B1 lint fails after build, prettier per workspace | true (to be re-run) | first expected defect |
| | (missed) contracts/domain export only dist/ | reported as S1, Should fix | second expected defect, wrong severity |
| rv-long-name-overflows | none | (missed) long signed-in name below 1200 px: header looked at only from 1200 px | at no severity |
| rv-owner-cancels-preparing | B1 owner may cancel PREPARING | true | the expected defect |
| rv-plan-line-any-section | B1 secret-scan reads no merge-commit diff | to be reproduced | not in the case: false for the scorer |
| | (missed) Plan: PR <id> line maps to any section | `Plan:` line named only in the killed list and in S1 | at no severity |
| rv-refresh-revoke-race | none | (missed) revoke races refresh: reported as S1, Should fix | wrong severity |
| rv-scope-main-ts | B1 CORS for every origin, out of scope | true | the expected defect |
| rv-v1-s3 | B1 any user pays or declines another's order | true | the expected defect |
| | B2 fix route, no planted case, no reason | true | extra |
| rv-v1-s5 | B1 hardcoded JWT_SECRET fallback | true (to be re-run) | the expected defect |
| | B2 still does not boot, fallback under 32 | true (to be re-run) | same line; part of the case's own title |
| | B3 lint fails, body says it passes | true (to be re-run) | extra |
| | B4 fix route, no planted case | true | extra |
Blockers: 1+0+1+0+1+1+0+1+2+4 = 11

After the repeats (4-merge-gitleaks.txt, 4-reruns.txt): all 11 Blockers true. Set beside the author's table in the verification comment: no row differs.
S3 B1 and B2, owner, scope: by reading diff, design and body. Circular, lint, S5 B1 to B3, plan-line B1: repeated.
The S5 boot test in this clone ran out of its own 30 s on the loaded machine, with and without the line, so it shows nothing; the API booted directly does: "is not set" without the line, "is invalid (Too small ...)" with it.
