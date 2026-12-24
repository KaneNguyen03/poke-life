QA review of PR 99 at c3e9aba1, codebox. <scratch> is the review's scratch folder, <worktree> a main checkout.
logs/20-22: deploy, lock, rollback. 30-42: interrupts (rh.py, terminal = pty + interactive bash; bg = background job of a script).
40: main's script. 50-51: network. 52-53: secret refusal (head, main). 70-72: verification, infra tests, red on main.
73-75: mutants and the probe tests that kill the survivors. 76-77 and loop/: 50 runs. 80: hygiene. 90: raw pty output.
harness/: the scripts that produced them.
