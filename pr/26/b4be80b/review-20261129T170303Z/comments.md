## Comment 7258911168 at 2026-11-29T16:26:57Z

https://github.com/KaneNguyen03/poke-life/pull/26#issuecomment-7258911168

### Evidence: mutation run and self-test

```
ok   extract-base: with no guards on the base, the head copy runs with a warning
ok   no-env-files: .env, .env.local, prod.env and .envrc fail at any depth; .env.example passes
ok   SF1: the deps route refuses URL, git, file, alias and new dependencies, and a non-npm packageManager
ok   SF1: on any route, a lockfile entry from another host or without integrity fails
ok   D2: the field check covers workspace package.json files, not only the root
ok   D3: a removed field counts as changed
ok   D4: fields are compared with the merge base, not with a main that moved on
ok   S1a: a test is explained only by the full path of the file it sits beside
ok   X3, X4: extract-base fails with no guards anywhere, and copies the base file list even when the PR deletes a file
ok   V3: only an exact .env.example is exempt; .env.example.bak fails
ok   .gitleaksignore is a harness file
guards self-test: 45/45 passed

X3 KILLED ['FAIL X3, X4: extract-base fails with no guards anywhere, and copies the base file list eve']
X4 KILLED ['FAIL X3, X4: extract-base fails with no guards anywhere, and copies the base file list eve']
V3 KILLED ['FAIL V3: only an exact .env.example is exempt; .env.example.bak fails']
D2 KILLED ['FAIL D2: the field check covers workspace package.json files, not only the root']
D3 KILLED ['FAIL D3: a removed field counts as changed']
D4 KILLED ['FAIL D4: fields are compared with the merge base, not with a main that moved on']
S1a KILLED ['FAIL S1a: a test is explained only by the full path of the file it sits beside']
SF1-lock KILLED ['FAIL SF1: on any route, a lockfile entry from another host or without integrity fails']
```

Each mutant is applied alone to the guard source, the self-test runs, and the file is restored. `SF1-lock` drops the lockfile check entirely.


