Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 376191e4ccd3f93e1ca0fad757c47fe99ba634ba, run in a fresh scratch clone of that head merged with `main` 6b7598c (the same tree) on codebox.

**Pass with conditions.** On this head, no `GIT_*` variable outside the named list, and no git configuration, hook or template of the caller's, reaches git any more. Every honest save I tried is byte for byte under every configuration I tried, and the gh credential helper still yields a login on codebox under exactly the environment the script builds. Four things should change before it merges:

- **S1.** A save that landed is reported as a failure that can never be retried when the confirming fetch fails.
- **S2.** The README's "no program of the caller's reaches git" is not true for the caller's shell.
- **S3.** The credential and proxy pass-through has no check.
- **S4.** The tree's extra-entry rule lost its check.

Logs: __LOGS__
