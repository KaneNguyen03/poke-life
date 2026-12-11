# Decisions

Kane's decisions for poke-life v2, newest last. Each entry is dated; every entry so far is Kane's. An
entry is never edited after it is recorded: a later entry supersedes it and names the one it
replaces. Design-level reasoning stays in `docs/v2-design.md`; this file is the short record of
what was decided.

| # | Date | Decision | Where it shows |
| --- | --- | --- | --- |
| 1 | 2026-11-29 | v2 is rebuilt inside this repository with NestJS (API) and React (web). The v1 code is kept at tag `v1-2024`. | [v2 design](v2-design.md) §4, [README](../README.md) |
| 2 | 2026-11-29 | v2 has one AI feature (bowl suggestions for a calorie target), built last. | [v2 design](v2-design.md) §9, [plan](v2-plan.md) PRs 19 and 20 |
| 3 | 2026-11-29 | The coordinator merges a PR after green CI and an independent QA pass. | [plan](v2-plan.md), "Rules for every PR" |
| 4 | 2026-11-29 | Combos, reviews and Google sign-in are cut. | [v2 design](v2-design.md) §2 |
| 5 | 2026-11-29 | Docker on this host is approved (installed, and the prerequisite of plan PR 3). | [v2 design](v2-design.md) §11.1 |
| 6 | 2026-11-29 | The demo runs at `poke.kanenguyen.com` and the API at `poke-api.kanenguyen.com`, after the `kanenguyen.com` zone moves to Cloudflare. | [v2 design](v2-design.md) §11.3 |
| 7 | 2026-11-29 | The v2 design is approved. | [v2 design](v2-design.md) |
| 8 | 2026-11-29 | `main` requires no approving review but requires green CI, and the rule is enforced for admins. | [agent pipeline](process/agent-pipeline.md), "What this host has" |
| 9 | 2026-11-29 | The old Render service no longer exists. | [plan](v2-plan.md) PR 1 (its auto-deploy step is moot) |
| 10 | 2026-11-29 | Agents never deploy. Kane runs every deploy. | [plan](v2-plan.md) PRs 21a and 21b, [agent pipeline](process/agent-pipeline.md) |
| 13 | 2026-12-02 | Kane decided (Vietnam time) that v1 defect M1, test files whose only check is "should be defined", is proven gone by a small guard in CI, not by the unit job plus the coverage gate. | [CI guards](../scripts/guards/README.md), [v1 defect register](quality/v1-defects.md) |
| 14 | 2026-12-08 | Asked when the visual design work is done, Kane picked "Ngay sau PR theo dõi đơn" (right after the order-tracking pull request, which is plan PR 13). | [plan](v2-plan.md) PRs 13a to 13d |
| 15 | 2026-12-08 | Asked where the dish photos come from, Kane picked "Ảnh do AI tạo" (AI-generated photos). | [v2 design](v2-design.md) §7.4.7 |
| 16 | 2026-12-08 | Shown three sample photos in two styles, Kane picked "A: chụp từ trên, nền đá sáng" (A: shot from above, light stone surface). | [v2 design](v2-design.md) §7.4.7 |
| 17 | 2026-12-09 | Shown three visual directions as mockup sheets, Kane picked "Hướng 1: Market Table" (Direction 1: Market Table). The description beside that option was the coordinator's, not Kane's. | [v2 design](v2-design.md) §7.4, [Market Table reference](design/market-table/README.md) |
| 18 | 2026-12-04 | Kane wrote "Build trên hạ tầng của cloudflare với domain trên vercel" (build on Cloudflare's infrastructure, with the domain on Vercel). Asked to choose among three ways to do that, he picked "Web trên Cloudflare, chuyển DNS sang Cloudflare" (web on Cloudflare, move the DNS to Cloudflare). The description beside that option was the coordinator's, not Kane's: the web on Cloudflare Pages, the API through the Tunnel, both on subdomains of `kanenguyen.com`. On 2026-12-11, asked "Ghi vào sổ quyết định poke-life: web chạy trên Cloudflare Pages, API sau tunnel (quyết định 4/12)?" (record in the poke-life decision log: web on Cloudflare Pages, API behind the tunnel, decided 4 December?), he answered "Đúng, ghi như vậy" (yes, record it that way). This replaces the Vercel half of the approved design's §11 (decision 7); decisions 6 and 10 stand. | [v2 design](v2-design.md) §11.2, §11.3, [plan](v2-plan.md) PR 21a, [ADR 0009](adr/0009-web-on-cloudflare-pages-api-behind-tunnel.md) |
| 19 | 2026-12-11 | Shown both headers and asked "Thanh đầu trang tiếng Việt khi đã đăng nhập, trên màn hình rộng: một hàng hay hai hàng?" (the Vietnamese signed-in header on a wide screen: one row or two?), Kane picked "Một hàng ở cả hai ngôn ngữ" (one row in both languages). The description beside that option was the coordinator's, not Kane's: shorten the session block (drop the email line, the name only), with the code change in plan PR 13c. This replaces the email in design §7.4.6's Session row: the signed-in header shows the name alone, and "One row from 1200 px" now holds in Vietnamese as in English. The rest of §7.4.6 stands, among it "from 1024 to 1199 px a signed-in session takes its own row". | [v2 design](v2-design.md) §7.4.6 (Header, Session), [plan](v2-plan.md) PR 13c |
| 20 | 2026-12-11 | Told that Cloudflare's documentation now says a new project should use Workers instead of Pages, and asked "Web của poke-life chạy trên Cloudflare Workers hay giữ Cloudflare Pages?" (does poke-life's web run on Cloudflare Workers, or stay on Cloudflare Pages?), Kane picked "Chuyển sang Workers" (move to Workers). The description beside that option was the coordinator's, not Kane's: as Cloudflare recommends today; the settings live in the repository; recorded as a new decision replacing the Pages line. "The settings live in the repository" is half true: the Worker's own settings are in `wrangler.jsonc`, while Workers Builds' settings (the repository connection, branches, commands and build variables) live in Cloudflare (design §11.3). This replaces "Cloudflare Pages" in decision 18 with Cloudflare Workers (a Worker with static assets, built by Workers Builds); the rest of decision 18 stands. | [v2 design](v2-design.md) §11.2, §11.3, [plan](v2-plan.md) PR 21a, [ADR 0011](adr/0011-web-on-workers-static-assets-api-behind-tunnel.md) |
| 21 | 2026-12-11 | Asked "Gộp PR vào main có tự đưa web lên bản chạy thật không?" (does merging a pull request into `main` put the web on the live site by itself?), Kane picked "Có, tự động theo mỗi lần gộp" (yes, automatically on every merge). The coordinator had recommended the other option, "Không, chỉ bạn triển khai" (no, only you deploy). The description beside his pick was the coordinator's, not Kane's: faster, but a merge by the bot changes the live site and the web can go live before the API. For the web, this replaces decision 10: a merge to `main` by the coordinator now deploys it. For the API and the database, decision 10 stands unchanged. | [v2 design](v2-design.md) §11.3, [plan](v2-plan.md) "Rules for every PR" and PR 21a, [ADR 0012](adr/0012-web-deploys-on-every-merge.md) |

## Open

Questions that wait for Kane are listed in [v2 design](v2-design.md) §13 ("Still open"). When one is
answered, it is added here as a new entry.

## Architecture decision records

Records in [`adr/`](adr/README.md) explain architectural decisions of this log and link back to
their rows; [the index](adr/README.md#records) lists which. This log stays the record of what was
decided; a record never changes an entry here.
