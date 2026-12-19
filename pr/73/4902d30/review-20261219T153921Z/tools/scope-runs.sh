# The scope-guard runs of 10-scope-runs.log. Branches are local to the scratch clone (09-scratch-branches.txt);
# guards-head and guards-main come from scripts/guards/extract-base.sh at 4902d30 and at origin/main.
H=4902d30daef08e420116b10ecdd9261a331a8218
run() { GUARDS_REPO=<clone> node <scratch>/$2/scripts/guards/plan-scope.mjs --title "$3" --body-file tools/body-noscope.md --base $H --head $4; echo "exit=$?"; }
run R1 guards-head 'feat(admin): statistics' qa-s16
run R2 guards-head 'feat(admin): statistics' qa-s16-chat
run R3 guards-main 'feat(admin): statistics' qa-s16
# R4-R14: see the headers in 10-scope-runs.log for the guards, title and branch of each
