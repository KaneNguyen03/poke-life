Confirmation review of #103 at 12107195421c349ba801b2ed3899338cff95f1cd (one commit on 5deb2376, README only).
Paths are masked: <scratch> is the review's scratch folder.

readme-round4.worddiff          git diff --word-diff=plain 5deb2376 12107195
checks/item1-diff.txt           the stat, the hunk count, the empty diff of evals/planted/cases
checks/item2-clause.txt         the head's README equals the old one plus the inserted words (whitespace-normalised)
checks/item3-body.txt           the PR body now against its previous edit (GraphQL userContentEdits)
checks/light-checks.txt         plan-scope, pr-title, doc-links, gitleaks, the comment grep
checks/pr-checks.txt            gh pr checks 103
ci/planted-defects-12107195.txt the planted-defects summary line and the seven CAUGHT lines
