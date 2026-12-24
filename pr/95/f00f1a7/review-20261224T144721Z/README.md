# QA review of #95 at f00f1a7e989a46cc2b0147708de1a71a6ead97aa: logs

Run in a scratch clone of the head (a fast-forward of `main` 601ecc57), with every `ANTHROPIC_*` variable removed from each command. Paths of the review machine are replaced by `<scratch>`, `<home>`, `<the samples Kane was shown>`, `<the two renders>` and `<the author's captures>`; ports by `<port>`.

| File | What it holds |
| --- | --- |
| `01-*.log`, `01-ci-checks.txt` | `npm ci`, lint, typecheck, `npm test`, build, lint after the build, the new unit cases, the whole e2e suite, the guards, CI's checks on the head |
| `02-files-vs-samples.txt`, `02-dark-svg-diff.txt` | sha256 of each committed favicon and SVG beside the sample-2 file; the whole difference of the two dark SVGs |
| `02-mark-dark-vs-render-B.json` | the committed `mark-dark.svg` at 32, 36 and 288 px on dark `surface` against render B (and render A as a control) |
| `02-lettermark-vs-svg.json` | `LetterMark` cropped from the built header at 1440 px against `mark.svg` / `mark-dark.svg` at 36 px |
| `02-apple-touch-icon.json` | the 180 px icon: opacity, colours, margins, and the pixel comparison with `favicon.svg` at 132 px on `#fbf5ec` |
| `03-*.txt` | the push workflows on `main`, deployments, environments, check suites and statuses of the head and the last merges, the public domain |
| `04-*.txt`, `04-header-pixels*.json`, `header-probe-*.json` | the header of `main`'s build and of the head's, 1440 / 390, light / dark, signed out / in: accessible name, the mark's attributes, tab order, every control's box, pixels |
| `05-*.txt` | the built `index.html`, `_headers`, `wrangler.jsonc`, and each icon's answer under `wrangler dev --local` |
| `06-mutants/` | each break: the change, the command, its exit code and output |
| `07-readme-render.txt` | the README at the head, GitHub's render of it, and the answer of each image address |
| `08-*` | scope against `plan-scope.json`, the lockups' embedded font, the lockup PNGs against their SVGs |
| `09-*` | comments, gitleaks, PNG chunks, CodeRabbit's review |
| `live-*.log` | the section's live scenario |
| `tools/` | the scripts that made the comparisons (none is in the repository) |
