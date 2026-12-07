## Comment 7470928362 at 2026-12-07T03:35:31Z

https://github.com/KaneNguyen03/poke-life/pull/51#issuecomment-7470928362

### The cause, found by the new output

On attempt 1 of `7e94bc6` and of `88124d6`, the `FAIL` line now carried the failing case: **S4**, the recordings' run time, not a signal case. Once the check was split, `88124d6` said which bound failed:

```text
✖ S4: one recording result per feature, with no status, its own historyId and the given feature
  AssertionError [ERR_ASSERTION]: the run time: stop 1796612094338 is before start 1796612094640
```

- The stop is Node's `Date.now()` in `video.mjs` after the suites. The start was the script's `date +%s%3N` before `db:reset`. The stop came out 302 ms earlier, which only a wrong `date` value explains.
- The runner is Ubuntu 26.04, whose `date` is Rust coreutils. A `%3N` printed from unpadded nanoseconds (`064…` read as `640`) fits these values, and fails about one run in ten. I could not reproduce it here: `uu_date` 0.13.0 and 0.2.2, built locally, print 13 correct digits in 60 samples each, those below 100 ms included.
- `3113f89` reads the start with Node's `Date.now()`. A new case puts a `date` stub printing a far-future time on `PATH`. Before the fix it failed with `stop 1796612866364 is before start 9999999999999`; it passes now.

`qa-scripts` on `3113f89`: 5 of 5 green.

| Attempt | Result |
| --- | --- |
| 1 | https://github.com/KaneNguyen03/poke-life/actions/runs/47741027148/job/146372006687 |
| 2 | https://github.com/KaneNguyen03/poke-life/actions/runs/47741027148/job/146373757564 |
| 3 | https://github.com/KaneNguyen03/poke-life/actions/runs/47741027148/job/146374546812 |
| 4 | https://github.com/KaneNguyen03/poke-life/actions/runs/47741027148/job/146375192761 |
| 5 | https://github.com/KaneNguyen03/poke-life/actions/runs/47741027148/job/146375986182 |

Logs (the two failing outputs from CI, the `date` probes, red and green, the local list): https://github.com/KaneNguyen03/poke-life/tree/qa-logs/pr/51/3113f89/fix-20261207T033356Z

🤖 Generated with [Claude Code](https://claude.com/claude-code)


