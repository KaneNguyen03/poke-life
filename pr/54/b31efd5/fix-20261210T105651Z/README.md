# PR 54 round 2 evidence at b31efd55

Answers the re-review of 48492b7a (S10, N9, N10, N12, N13, N14 borders) and the coordinator's decision-16 correction.

| Finding | Commit | Evidence |
| --- | --- | --- |
| Entry 16 | 6a38b73a | "Shown three sample photos in two styles"; nothing else in 14 to 17 changes |
| N13 | bae16614 | 13b's check says 200,000 bytes, as §7.4.7 |
| N12 | 6ae8367f | thirteen strings the e2e asserts on 13d's pages, each with its line |
| N10 | fb3bc925 | n10-url-test.txt: the plan's pattern passes /fonts/ and an icon mask, fails remote, protocol-relative and non-SVG data URLs |
| N9 | 1ce512dc | §7.4.6 names 17 icons by their i-<name> ids (all present); 13a draws bike and card; i-camera unused; drawings.svg unchanged |
| S10 | 35176def | s10-measure.txt (92 text elements, 390 and 1440 px, 23 change at 1024 px); s10-mapping.txt: every one maps to a §7.4.4 row or a README departure, 0 wrong |
| N14 borders | b31efd55 | n14-border.txt: Chromium 159 computes 1.5 px as 1 px at device pixel ratios 1, 2 and 3 (a 10 px box is 12 px wide) |

$MOCKUP is the design agent's mockup folder (not in the repository); $REPO is the checkout.
