P=/tmp/tmp.ClQM6EA6fO/probe
declare -A HEADSTATE=(
  [none]=""
  [valid]="10|good"
  [invalid]="10|bad"
  [valid-then-invalid]="10|good 11|bad"
  [only-older]="10|good|old 11|bad|old"
)
declare -A START=(
  [qa-valid-head]="50|good"
  [qa-invalid-head]="50|bad"
  [qa-valid-old]="50|good|old"
  [qa-invalid-old]="50|bad|old"
  [non-qa-reply]="50|reply"
  [claimed-rereview]="50|rereview"
)
for s in qa-valid-head qa-invalid-head qa-valid-old qa-invalid-old non-qa-reply claimed-rereview; do
  for h in none valid invalid valid-then-invalid only-older; do
    bash "$P/rv.sh" "start=$s head=$h" 50 ${HEADSTATE[$h]} ${START[$s]}
  done
done
