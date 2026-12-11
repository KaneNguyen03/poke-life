## Evidence for this PR at `815baf3`

### Design §11.3 "Web": each property of the Vercel design, its Pages counterpart, and the source

All pages read on 2026-12-11; the date in brackets is the page's own `dateModified`.

| Property | Vercel design (`main`) | Pages (design §11.3 now) | Cloudflare page |
|---|---|---|---|
| Who deploys, and how | Vercel project, production branch `main` | Kane creates the project, connects the repository, makes the settings; his first "Save and Deploy" is the first deploy. Then every push to `main` deploys (automatic production deployments stay on). No agent holds a Cloudflare credential. Kane rolls back in the dashboard (deployments kept: last 30 days and 100 most recent) | [Get started, Git integration](https://developers.cloudflare.com/pages/get-started/git-integration/) (11-30), [Git integration](https://developers.cloudflare.com/pages/configuration/git-integration/) (11-28), [Branch deployment controls](https://developers.cloudflare.com/pages/configuration/branch-build-controls/) (11-28), [Rollbacks](https://developers.cloudflare.com/pages/configuration/rollbacks/) (11-28) |
| A merge to `main` | production deploy | Pages builds the commit; a non-zero exit fails the build; a success becomes production on the custom domain and on `<project>.pages.dev` | [Build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/) (11-28), [Preview deployments](https://developers.cloudflare.com/pages/configuration/preview-deployments/) (11-30) |
| Previews, and why no session | off in `vercel.json`; `*.vercel.app` is cross-site | "Preview branch: None" in the project's settings; previews would be at `<hash>.<project>.pages.dev` and `<branch>.<project>.pages.dev`, cross-site to the API | [Branch deployment controls](https://developers.cloudflare.com/pages/configuration/branch-build-controls/), [Preview deployments](https://developers.cloudflare.com/pages/configuration/preview-deployments/) |
| Client-side routes on a hard reload | not stated | root `index.html` for any unmatched path while the build has no top-level `404.html` | [Serving Pages, SPA rendering](https://developers.cloudflare.com/pages/configuration/serving-pages/#single-page-application-spa-rendering) (11-30) |
| The build in this monorepo | project rooted at `apps/web` | root directory = repository root (install and build start there); Node from `.nvmrc`; command `npm run build -w @poke-life/web`; output `apps/web/dist`; Free plan: one build at a time, 500 a month, 20 minutes each | [Get started, Git integration](https://developers.cloudflare.com/pages/get-started/git-integration/), [Build image](https://developers.cloudflare.com/pages/configuration/build-image/) (11-28), [Limits](https://developers.cloudflare.com/pages/platform/limits/) (11-28) |
| How the web finds the API | not stated | `VITE_API_ORIGIN` under Settings > Variables and Secrets; available at build time; a change takes effect on the next deployment | [Build configuration, Environment variables](https://developers.cloudflare.com/pages/configuration/build-configuration/#environment-variables) |
| Custom domain and certificate | "the Vercel domain `poke`" | add `poke.kanenguyen.com` under Custom domains; Pages adds the CNAME when the zone is on Cloudflare; a hand-made CNAME alone gives 522; Cloudflare issues the certificate; Pages sets TLS version and ciphers; CAA must allow its CAs | [Custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/) (11-28) |

**What Pages cannot give:** "previews off" as a file in the repository. A Pages Wrangler file holds `name`, `pages_build_output_dir`, compatibility settings, limits, placement and bindings, no branch controls ([Wrangler configuration](https://developers.cloudflare.com/pages/functions/wrangler-configuration/), 11-30). The setting lives only in the project.

**Pages and Workers for a new site:** the [Pages overview](https://developers.cloudflare.com/pages/) (11-28) says "For new static sites and full-stack applications, start with Cloudflare Workers", and links a [migration guide](https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/) (11-30). The design is written for Pages, as decided.

### `grep -ri vercel` over `docs/`, `README.md`, `AGENTS.md`, `CLAUDE.md`, `.claude/`

Before (`b613d9f`): adr/0009 8, architecture.md 2, plan-scope.json 1, v1-inventory.md 1, v2-design.md 6, v2-plan.md 2. No other tracked file has a hit.

After, each hit left and why:

| Hit | Why it stays |
|---|---|
| `adr/0009…md:9`, `:24` | the record's Context and a Consequence, about the design before the change; a record changes only its status and, as asked, its source |
| `adr/0009…md:28`, `:29` | the portfolio's records and the old frontend's project: other sites |
| `decisions.md:25` | Kane's own words in entry 18 |
| `v1-inventory.md:13` | v1's frontend deployment, a record of 2026-11-29 |
| `v2-design.md:679`, `:686` | §11.2's options B and C as compared, and the note saying A moved to Pages |
| `v2-design.md:695` | DNS move step 2: the portfolio on Vercel |
| `v2-design.md:712` | "as `vercel.json` did": what Pages cannot give |
| `v2-design.md:763` | §13: "Cloudflare Pages, not Vercel" |
| `v2-design.md:768` | open question 2: the old frontend `poke-life-fe` and its Vercel project |

### Guards, run at `815baf3`

```text
node scripts/guards/doc-links.mjs            exit 0  (34 Markdown files, 190 relative links)
node scripts/guards/pr-title.mjs --title …   exit 0
node scripts/guards/plan-scope.mjs --title … --body-file body.md --base origin/main
  Route: none needed (no product path changed).          exit 0
node scripts/guards/guards.test.mjs          exit 0  (guards self-test: 75/75 passed)
node scripts/guards/doc-links.test.mjs       exit 0
npx --no-install prettier --check docs/process/plan-scope.json docs/decisions.md   exit 0
node -e 'JSON.parse(…plan-scope.json…)'     exit 0
```

`prettier --check` skips `docs/` (`.prettierignore`). Forced past the ignore, `plan-scope.json` fails, the same as `main`'s copy, so its formatting predates this PR and is left as it is.

### Scope guard with the new entries (throwaway local commits on top of `815baf3`, never pushed)

```text
21a title, infra/deploy.sh infra/compose.prod.yml   -> 2 changed, 0 outside the section.  exit 0
21a title, apps/web/vercel.json                     -> NOT EXPLAINED: apps/web/vercel.json exit 1
13c title, apps/web/src/app/Header.tsx, Header.test.tsx, e2e/header.spec.ts
                                                    -> 3 changed, 0 outside the section.  exit 0
13c title, e2e/ordering.spec.ts                     -> NOT EXPLAINED: e2e/ordering.spec.ts exit 1
```

### Decision 19: can the name alone give one row in Vietnamese at 1200 px? (an estimate; nothing built)

From the classes in `Header.tsx` and the tokens: at 1200 px the row has 1136 px (1200 − 2 × `gutter-lg`); from 1240 px, 1176 px (`--container-page` 77.5rem). The four items and three 12 px gaps, with Be Vietnam Pro at about 0.55 to 0.6 em a character:

- Vietnamese with the email: about 1,270 px. The demo email (`guest-` + 16 hex + `@sandbox.invalid`, about 250 to 270 px at `--text-xs`) is the widest line of the session block. This matches N1's two rows.
- Email dropped, "Đã đăng nhập: Demo guest" still visible: about 1,200 px. **Not one row**, at 1200 px or at the page's full width.
- The name alone visible, "Đã đăng nhập:" kept for assistive technology: about 1,110 px. Fits at 1200 px, with about 25 px to spare. That is within the error of this estimate, so 13c's live check at 1200 px decides it.

The same estimate gives about 1,130 px for English with the email, which N1 measured as one row. A name longer than about 13 characters at `--text-sm` 600 uses up the spare width. From there, §7.4.6's ellipsis decides whether the row holds, and 13c builds that.
