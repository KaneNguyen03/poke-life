Written 2026-12-31T14:03:27Z, before any run of mine.

- 10,000 ms: I expect 30 of 30 at the head, with a longest near 6 s at loads up to 18. A hung warning still ends by until() with "timed out"
  unless boot + request pass about 6,980 ms. A run at 10 s needs boot + request + closing over 9.6 s, about 1.5 times the author's slowest.
  I expect main to time out in 1 to 6 of 30, and the unaffected waits (warning + pause) to be about 350 ms, not 3,320.
- Whole file: 30 of 30, 16 of 16 each. Suite: three runs, 151 of 151 but for a test this pull request does not touch running out at 5,000 ms.
- Runs of main, the timed probe and the head are taken in turn (one of each per round), so that their loads can be compared.
