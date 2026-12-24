# Review 6498587869 on #96

- Reviewed commit: `978d9df0ea512b686421b38286a2f0991e3bc321`
- Submitted: 2026-12-24T16:15:16Z
- URL: https://github.com/KaneNguyen03/poke-life/pull/96#pullrequestreview-6498587869

Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit 978d9df0ea512b686421b38286a2f0991e3bc321, run in a fresh scratch clone of that head (merging `main` e12408ad into it changed nothing).

**Pass with conditions.** The picture is the file Kane saw, his quotes match word for word, and the section is one the build can follow. Two things must change on this PR. One sentence gives Kane a choice he did not make (S1). Two strings the public will read, the picture's alt text and the search-result description, are fixed without his look (S2).

Logs: https://github.com/KaneNguyen03/poke-life/tree/03b6060c0e95eb83271ae9f7c612b001e874722a/pr/96/978d9df/review-20261224T161234Z

## What I ran

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | exit 0 |
| Guards self-test | `node scripts/guards/guards.test.mjs` | exit 0, `guards self-test: 94/94 passed` |
| The same, line 41 put back to 31 | `sed -i '41s/rows.length, 32)/rows.length, 31)/' scripts/guards/guards.test.mjs`, then the self-test | exit 1, 93/94, `FAIL every PR in the plan table has a section…`, `32 !== 31` |
| Other guard self-tests | `node scripts/guards/{defect-register,doc-links,module-table}.test.mjs` | exit 0 each: 17/17, 15/15, 11/11 |
| Docs | `node scripts/guards/doc-links.mjs` | exit 0, 40 Markdown files, 242 relative links |
| Title | `node scripts/guards/pr-title.mjs --title "<title>"` | exit 0, 92 characters |
| Scope | `node scripts/guards/plan-scope.mjs --pr 96` and `--title … --body-file <body> --base origin/main` | exit 0, `Route: none needed (no product path changed).` |
| Module table, defect register | `node scripts/guards/module-table.mjs`; `node scripts/guards/defect-register.mjs` | exit 0, 16 rows; 31 entries, 0 problems |
| Harness change | `node scripts/guards/harness-change.mjs` | names `docs/process/plan-scope.json` and `scripts/guards/guards.test.mjs` |
| Format | `npx --no-install prettier --check` on the five files | exit 0 |
| Secrets | `gitleaks git . --log-opts="origin/main..HEAD"` | exit 0, 3 commits, no leaks; no `.env` tracked |
| Comments | `git diff origin/main...HEAD -- . ':!*.md' \| grep -E '^\+.*(//\|/\*\|#)'` | no line |
| The picture | `sha256sum`, size and PNG header of `sample-2/share.png` in the samples Kane was shown | `67c71f46…1038ef`, 285,513 bytes, 1200 × 630: the section's three values (`docs/v2-plan.md:767`) |
| CI on the head | `gh api …/commits/978d9df0…/check-runs` | 25 success, 2 skipped (`publish`, `review-verdict`), 0 failed (below) |

CI on `978d9df0`, by name: agent-guard, api, audit, build, CodeRabbit, defect-register, deploy-script, docs-links, e2e, guards-selftest, harness-change, image, lint, migrate-diff, plan-scope, planted-defects, planted-defects-db, planted-defects-v1, planted-runner-selftest, pr-title, qa-scripts, review-scorer-selftest, secret-scan, typecheck, unit: success. publish, review-verdict: skipped.

**The scope guard as 21d will meet it.** I used a local branch in the scratch clone, never pushed, with base `978d9df0`, title `feat(web): the share image and the page head a link preview reads` and an empty body:

| Change | Result |
| --- | --- |
| one file of each of the four listed paths (the real `share.png`, a line in `index.html`, a stub `share.html`, a line in `e2e/header.spec.ts`) | exit 0, `Route: plan PR 21d (…)`, `4 changed, 0 outside the section.` |
| the same plus `apps/web/src/app/Header.tsx` | exit 1, `NOT EXPLAINED: apps/web/src/app/Header.tsx` |
| the same plus `apps/web/public/favicon-16.png` | exit 1, `NOT EXPLAINED: apps/web/public/favicon-16.png` |
| the same plus `apps/api/src/main.ts` | exit 1, `NOT EXPLAINED: apps/api/src/main.ts` |

**Breaking the changed checks.** I made one change at a time and ran `node scripts/guards/guards.test.mjs` after each:

| Break | Exit | Caught by |
| --- | --- | --- |
| M1 section `21d` removed from `plan-scope.json` | 1 | `every PR in the plan table has a section…` (`section 21d`) |
| M2 the 21d title in `plan-scope.json`, `reads` → `read` | 1 | the same |
| M3 the 21d table row removed | 1 | the same, and `#54 N7: every ## PR heading of the plan names its row…` |
| M4 line 41 pinned at 33 | 1 | the same row-count test |
| M5 `apps/web/src/app/Header.tsx` added to 21d's `paths` | 0 | survived (N7) |
| M6 `apps/web/public/share.png` removed from 21d's `paths` | 0 | survived (N7) |
| M7 the table row's title made different from the section's | 1 | both tests named in M3 |

5 killed, 2 survived. Both survivors are the same check that `main` does not have either (N7).

## Kane's words

His two answers, all 16 quoted strings (2 questions, 7 option labels, 7 details), are exact in `docs/decisions.md:33`. I compared them as NFC strings against the list I was given, in the order shown. Both picks are also exact in `docs/v2-design.md:818`. The English glosses say what the Vietnamese says and nothing more. Row 26 has the form of rows 24 and 25. It names the coordinator's labels, details and recommendations and the builders' samples, and it says "He gave no reason."

Every other added sentence that names Kane:

| Where | Sentence | Rests on |
| --- | --- | --- |
| `docs/v2-plan.md:81`, `:739`, `:764`, `:767`, `:768` | "the share image Kane chose", "he chose it on 2026-12-24", "Kane chose the picture and where its photo note goes", "byte for byte the file he saw", "the file Kane saw, not a new render" | his first answer; the hash above |
| `docs/v2-plan.md:780` | "It carries the note where Kane chose to put it (decision 26)." | his second answer |
| `docs/v2-plan.md:781` | "It is the builders' wording of his choice … Kane sees the words in this PR's captures before it merges." | marked as the builders' |
| `docs/v2-design.md:818` | "The share image is the bowl on the mango shape with the name …, and the note … goes in its description" | his two answers, in the words of the coordinator's detail |
| `docs/v2-plan.md:784` | "That is the builders' reading; Kane chose only the share description." | **neither (S1)** |
| `docs/v2-design.md:527` | "…carries the footer's sentence, "Dish photos are AI-generated.", where Kane chose to put it" | the place is his; that these are the words is not marked (N1) |

## What the public will read

| String (tag) | Value | Whose, by the section | From the app's text | Does Kane see it before the merge? |
| --- | --- | --- | --- | --- |
| `og:title` | "Poke Life" | not stated | `app.name` (`en.json:2`) | Yes. It was the card title in the samples' mock chats, and the capture shows "the title" (`:801`) |
| `og:description` | "Build your own poke bowl. Dish photos are AI-generated." (55) | the builders' (`:781`) | first sentence of `app.tagline` (`en.json:3`) + `footer.photos` (`en.json:151`) | Yes, in the capture (`:801`) |
| `<meta name="description">` | the same 55 characters | the builders' reading (`:784`) | the same | The words yes. That they are the site's line in search results, no (S2) |
| `og:image:alt` | "Salmon poke bowl, from above, with the Poke Life mark and name" (62) | not stated | design §7.4.7's hero alt (`v2-design.md:559`); the last six words are new | **No (S2)** |
| site name | none: no `og:site_name`; previews show the host `poke.kanenguyen.com` | n/a | n/a | The host, yes: it was in the samples' mock chats |
| `<title>` | "Poke Life v2", unchanged | n/a | n/a | It is the tab title the 21c captures showed |
| words in the picture | "Poke Life" (the lockup) | n/a | n/a | Yes, it is in the picture he chose |

**Cut lengths.** I read these pages on 2026-12-24:
- Google Search Central, [snippets](https://developers.google.com/search/docs/appearance/snippet): "There's no limit on how long a meta description can be, but the snippet is truncated in Google Search results as needed, typically to fit the device width."
- Meta, [Sharing for Webmasters](https://developers.facebook.com/docs/sharing/webmasters/): `og:description` is "usually between 2 and 4 sentences". It gives no cut.
- Slack, [robots](https://api.slack.com/robots): it reads "oEmbed and Twitter Card / Open Graph tags". It gives no cut.
- X's card markup page is no longer published: the old address now redirects to its overview.

None of these services documents a cut shorter than 55 characters. The note is characters 27 to 55, so it survives every cut any of these pages describes. The section says its lengths are "general knowledge, not measured" (`:783`), and that is accurate.

**The claims (item 5).**
- Absolute addresses: the Open Graph `URL` type is "All valid URLs that utilize the http:// or https:// protocols" ([ogp.me](https://ogp.me/)).
- The tags: `og:image:alt` is there, as ogp.me asks: "If the page specifies an og:image it should specify og:image:alt".
- English head: the language is chosen in the browser (`apps/web/src/shared/i18n/i18n.tsx:47`, `localStorage` or `navigator.languages`), and `index.html` is one static head with `lang="en"`.
- Hostname: `poke.kanenguyen.com` in design §11.3 (`v2-design.md:721`) and in `wrangler.jsonc`'s `routes`.
- Before the first deploy, a pasted link shows no preview. That holds today: `poke.kanenguyen.com` does not resolve, and there is no wildcard record.
- In production, `/share.png` comes from `apps/web/dist` (`wrangler.jsonc`, `assets.directory`). It gets `Content-Type` from its extension, and `Cache-Control: public, max-age=0, must-revalidate` ([Cloudflare, Headers](https://developers.cloudflare.com/workers/static-assets/headers/)). It also gets `_headers`' `Content-Security-Policy: img-src 'self' data:` and `Referrer-Policy: no-referrer`. A CSP on an image response limits nothing that fetches it. There is no CORS or `Cross-Origin-Resource-Policy` header, so a crawler from any origin can fetch it, and so can a web client on another origin.
- Under `not_found_handling: "single-page-application"`, a missing `share.png` would answer 200 with `index.html`. The section's check of `content-type: image/png` and the sha256 catches that.

**The section as the build meets it.**
- Paths: `plan-scope.json`'s `21d` equals the "May touch" list, path for path (checked by script).
- The work needs each of the four paths and no other. `e2e/header.spec.ts` fits the test, because 21c's test there already checks the head's icon links and that each answers 200 `image/png` (`e2e/header.spec.ts:224`). E2E runs against `vite preview` (`playwright.config.ts`, `webServer`), as the section says.
- Overlap: none with 22 (`README.md`, `docs/architecture.svg`, `docs/adr/**`, `docs/screenshots/**`), #92 (`evals/planted/**`, one workflow) or #94 (`packages/domain/src/repair.test.ts`).
- `README.md`: rightly not listed. The share image does not appear in it, and its lockup was 21c's.
- PR count: "That makes 31 PRs" matches the table, which has 32 rows including row 0, the plan's own PR. The earlier notes count the same way (25, 29, 30).
- The picture: `:767` pins the size, the byte count and the sha256 of the file Kane saw. `:795` checks the served body against that sha256, and `:796` requires another file in its place to fail. So a re-render that differs by one pixel cannot pass.

## Should fix

**S1. One sentence gives Kane a choice he did not make.** `docs/v2-plan.md:784` reads: "That is the builders' reading; Kane chose only the share description."
- Kane chose a picture ("Mẫu 2, tô poke") and a place for the note ("Trong dòng mô tả dưới ảnh") (`docs/decisions.md:33`).
- He did not choose the share description. Its words are the builders', as `:781` says ("the builders' wording of his choice").
- Read alone, `:784` says he chose `og:description`. The verification comment bases it on his second answer, which named a place, not a description.
- Shown by: `grep -n "Kane chose only" docs/v2-plan.md`, which prints `784:` with that sentence.
- Fix: "That is the builders' reading; Kane chose only that the photo note goes in the description under the picture (decision 26)."

**S2. Two strings the public will read are fixed without Kane's look.**
- The alt text: `docs/v2-plan.md:778` and `:786` fix `og:image:alt` as "Salmon poke bowl, from above, with the Poke Life mark and name". Its first half is design §7.4.7's hero alt. ", with the Poke Life mark and name" is new wording, and the section does not say whose either half is. It is what a screen-reader user hears for the picture wherever an app passes the alt on.
- The search-result line: `<meta name="description">` (`:784`) takes the same words. In Google it is the line under the site's name, the most-read of these strings, and the capture does not say so.
- "Captures for Kane" (`:801`) shows "the picture, with the title and the description under it", which covers neither point.
- The samples Kane was shown had neither string: their mock cards show only "Poke Life" and the host.
- Fix: have the capture list every public string the head sets, labelled by tag and use: `og:title`, `og:description`, the plain description ("search results"), and `og:image:alt`. At `:786`, mark the alt text as the builders' wording, as `:781` does for the description.

## Notes

**N1.** `docs/v2-design.md:527`: "…the description that travels with a link to the site carries the footer's sentence, "Dish photos are AI-generated.", where Kane chose to put it (decision 26)."
- Kane chose the place. Using the footer's sentence as the words is the builders' choice (the plan says so at `:781`), and this sentence does not say so.
- Suggest: "…carries the footer's sentence (the builders' wording, plan PR 21d), in the place Kane chose for the photo note (decision 26)."

**N2. CodeRabbit's one finding, at `docs/v2-plan.md:800` (Minor): valid, a Note.**
- The real-app check runs "After Kane's first deploy", and `:790` and `:791` say the same.
- But 22 waits for that deploy and 21d does not block it, so the first deploy can go out without 21d.
- Suggest: "after the first deploy that holds 21d". Slack also keeps a link's result for "around 30 minutes" (robots page), so paste a link that no one has pasted in the last half hour.

**N3.** `docs/v2-plan.md:768`: "It draws the same picture in the repository's Playwright Chromium at 1200 × 630."
- No verification checks this. The sha256 holds the PNG, but `share.html` could drift from it with every check green.
- Suggest a line under Verification: render `share.html` once and give its pixel difference from `share.png` in the PR comment. The render is not committed.

**N4.** `docs/v2-plan.md:784`: "a previewer that skips `og:description` falls back to it" is stated as a rule, with no source.
- Slack's page names only oEmbed and Twitter Card / Open Graph tags, and I found no page that documents this fallback.
- Suggest "may fall back to it".

**N5.** `docs/v2-plan.md:799`: "`curl -sI` of `/share.png` answers 200 `image/png`, and the sha256 of its body is the one above".
- `-I` sends a HEAD request, so there is no body to hash.
- The step needs a second request: `curl -s …/share.png | sha256sum`.

**N6.** `docs/v2-plan.md:106`: "21d with 21b and 22". 21b merged as #91 (`69c01c0b`), so only 22 can still run alongside 21d.

**N7 (on `main` before this PR).** No check holds a section's `paths` in `plan-scope.json` to the plan's "May touch" list.
- M5 (an extra path) and M6 (a dropped path) leave the self-test at 94/94.
- This PR's paths match the list, so nothing here is wrong. The gap is `main`'s, and it is not made weaker.

## Not verified

- A real preview in a real app: the site is not live.
- How WhatsApp, iMessage, Messenger, Zalo or X cut a description: I found no documentation, and I measured nothing. X's card page is gone.
- Whether `share.html` can redraw `share.png` pixel for pixel. That is 21d's work, and I tried nothing.
- Cloudflare dashboard settings that could block crawlers, such as bot protection: they are not in the repository.
- That Kane saw these exact files: I have the coordinator's account. The hash of `sample-2/share.png` matches the section and the samples' README.
- `npm run lint`, `typecheck`, `test`, `build` and the e2e suite were not run locally. CI ran each on this head and passed. This PR changes no product file.

```json
{
  "verdict": "pass with conditions",
  "commit": "978d9df0ea512b686421b38286a2f0991e3bc321",
  "findings": [
    {
      "id": "S1",
      "severity": "should-fix",
      "title": "\"Kane chose only the share description\" gives him a choice he did not make",
      "evidence": [{ "file": "docs/v2-plan.md", "line": 784 }]
    },
    {
      "id": "S2",
      "severity": "should-fix",
      "title": "og:image:alt and the search-result description are fixed without Kane's look; the capture shows neither",
      "evidence": [
        { "file": "docs/v2-plan.md", "line": 786 },
        { "file": "docs/v2-plan.md", "line": 801 }
      ]
    },
    {
      "id": "N1",
      "severity": "note",
      "title": "design 7.4.7 does not mark the footer's sentence as the builders' choice of words",
      "evidence": [{ "file": "docs/v2-design.md", "line": 527 }]
    },
    {
      "id": "N2",
      "severity": "note",
      "title": "CodeRabbit (valid): the real-app check needs a deploy that holds 21d, not the first deploy",
      "evidence": [{ "file": "docs/v2-plan.md", "line": 800 }]
    },
    {
      "id": "N3",
      "severity": "note",
      "title": "nothing checks that share.html draws share.png",
      "evidence": [{ "file": "docs/v2-plan.md", "line": 768 }]
    },
    {
      "id": "N4",
      "severity": "note",
      "title": "the fallback to the plain description is stated as a rule without a source",
      "evidence": [{ "file": "docs/v2-plan.md", "line": 784 }]
    },
    {
      "id": "N5",
      "severity": "note",
      "title": "curl -sI gives no body to hash",
      "evidence": [{ "file": "docs/v2-plan.md", "line": 799 }]
    },
    {
      "id": "N6",
      "severity": "note",
      "title": "21b has merged; the parallel line is stale",
      "evidence": [{ "file": "docs/v2-plan.md", "line": 106 }]
    },
    {
      "id": "N7",
      "severity": "note",
      "title": "no check ties plan-scope.json paths to May touch (on main too)",
      "evidence": [{ "file": "docs/process/plan-scope.json", "line": 402 }]
    }
  ],
  "checklist": {
    "scope": { "result": "pass", "reason": "five files, plan-scope prints Route: none needed (no product path changed); guards.test.mjs:41 is named under ## Scope" },
    "tests_added": { "result": "pass", "reason": "the one changed test line pins row 21d; dropping or retitling section 21d fails the self-test (M1, M2, M7 exit 1)" },
    "failing_first": { "result": "pass", "reason": "the verification comment shows 93/94 with 32 !== 31 before line 41 changed, 94/94 after; reproduced" },
    "no_comments": { "result": "pass", "reason": "no comment line added outside Markdown" },
    "no_secrets": { "result": "pass", "reason": "gitleaks on origin/main..HEAD: 3 commits, no leaks; no .env tracked" },
    "live_scenario": { "result": "n/a", "reason": "no product path changes; the live scenario is plan PR 21d's" },
    "regression_case": { "result": "n/a", "reason": "not a fix pull request: route none" }
  }
}
```

Verdict: pass with conditions

