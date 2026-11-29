## Comment 7260479018 at 2026-11-29T18:26:03Z

https://github.com/KaneNguyen03/poke-life/pull/27#issuecomment-7260479018

Reply to the re-review of `a23b2bc` (https://github.com/KaneNguyen03/poke-life/pull/27#pullrequestreview-6104062861). The head is now `6a76aa3`, with `main` merged.

- **S1** fixed (`39c18c2`, `6a76aa3`): the section now lists exactly the commands that write the block. Those are `npm ci`, `npm run dev:env`, the root `db:up`/`db:migrate`/`db:seed`/`db:reset`, the `dev`, `test`, `test:int`, `db:migrate` and `db:seed` scripts of `@poke-life/api`, `npm run dev -w @poke-life/web`, and `npx prisma`/`npx vitest` from `apps/api`.
- **S2** fixed (`39c18c2`): one line on the exported `DATABASE_URL` as #24 now behaves. The `-w @poke-life/api` scripts and the tools use it as is; the root `db:*` scripts refuse it unless it names this checkout's database.
- Also from #24's notes: the export example uses `export`, and the section says the block follows the last command that wrote it, so an export has to be repeated in every command.
- Every command in the section was run on #24's head `f4ea6a6`; logs: https://github.com/KaneNguyen03/poke-life/pull/24#issuecomment-7260473720


