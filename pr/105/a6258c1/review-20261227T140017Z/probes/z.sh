#!/usr/bin/env bash
P=<scratch>/p2/z; Q=<scratch>/clone/scripts/qa; Z=<scratch>/p2/src
source <scratch>/p2/zh.sh
ZIP= FAIL=
step() { mkzip "$P/step.zip" "build/1_Set up job.txt" $Z/s1 "build/2_Run tests.txt" $Z/s2; }
step; ZIP=$P/step.zip probe "step files only"
mkzip "$P/job.zip" 0_build.txt $Z/job build/system.txt $Z/sys; ZIP=$P/job.zip probe "job files only"
ZIP=$Z/both.zip probe "both layouts in one zip"
ZIP=$Z/skipped.zip probe "a skipped run (real zip of 51811748918, 22 bytes, 0 entries)"
ZIP=$Z/s1run.zip probe "S1's cancelled run (real zip of 51661854609)"
FAIL="gh: Server Error (HTTP 410)" probe "expired (gh 2.45's real line for cli/cli run 30862477539)"
FAIL="gh: Not Found (HTTP 404)" probe "in progress or queued (the real answer for 4 in-progress runs)"
FAIL="gh: HTTP 404" probe "404 with no message (a job's blob, or a deleted log?)"
ZIP=$Z/cut.zip probe "a zip cut short (first 256 of 512 bytes)"
ZIP=$Z/empty.bin probe "an empty body (0 bytes), exit 0"
ZIP=$Z/html.bin probe "a body that is not a zip (HTML), exit 0"
ZIP=$Z/corrupt.zip probe "a zip whose member is corrupt, directory intact"
ZIP=$Z/odd.zip probe "odd names: utf-8, newline, NUL, a directory, ../"
ZIP=$Z/cp437.zip probe "a name stored without the UTF-8 flag (cp437 bytes)"
ZIP=$Z/big.zip probe "a large zip: 912 KB holding 256 MiB of text"
