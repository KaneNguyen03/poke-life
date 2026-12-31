T=<scratch>/work/probe/try.sh; L=<scratch>/logs
bash $T head race $L/wrong-on-head.txt X1 range r-one-ms-wider r-top-inclusive r-next-window r-window-before r-ignores-window-at-cap r-whole-window-at-cap r-first-window-only c-one-ms-over c-one-ms-under c-first-wait-only c-printed-uncapped c-only-at-largest-window floor-10ms
bash $T head n410 $L/wrong-on-head.txt X4 h-end-half-undone h-start-half-undone h-any-line-ends h-last-line-ends h-lines-joined h-whole-last-line-only
bash $T head nreb $L/wrong-on-head.txt m13 s-same-bytes-need-no-newline s-refused-when-held-whole s-nothing-changed-exit-1 s-size-only s-first-line-only m16 k-list-lowers-by-one k-list-counts-as-failure k-reset-only-above-two k-reset-only-with-runs k-failed-list-resets m17 w-counts-rules-not-files w-record-not-counted w-half-is-enough w-second-save-when-only-record
bash $T main race $L/wrong-on-main.txt X1 range
bash $T main arch $L/wrong-on-main.txt X2 X4 m09
bash $T main rebuild $L/wrong-on-main.txt m13 m16 m17
echo done > $L/../work/q1.done
