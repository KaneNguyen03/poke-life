Figure: 10,000 ms. Written 2026-12-31T13:20:52Z, before any run with the changed file.

Waits of the test at their end: until() 3,000 ms + one 20 ms step, then sleep(300) = 3,320 ms.
Everything else has no limit of its own in the test (boot, the request, closing): slowest of 30 runs on main's
code with the 5,000 ms cap lifted = 6,242 ms (load 8.7 to 14.9, nice 10, two cores).
Sum 9,562 ms, rounded up to 10,000: a margin of 438 ms over a run in which both extremes meet, which none did.
Slowest whole run: 6,624 ms. In CI on main (run 52966374716): 330 ms.
A hang is seen after 10 s; the job's limit is 600 s; the neighbour test that waits longer has 20,000.
until() still ends first with its own error when the warning never comes, unless the rest takes over 6,980 ms.
