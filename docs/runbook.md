# Runbook

What Kane runs to put poke-life on the internet and keep it there: the first install, a deploy, a
rollback and a restore, after what the domain looks like today. The host is the one design §11.3 chooses; the API runs there in
Docker behind a Cloudflare Tunnel, and the web is a Cloudflare Worker that deploys itself on every
merge to `main`.

How to read it:

- Run every command from the production checkout, `~/poke-life-prod` (first install, step 2).
- `<angle brackets>` are values you fill in. Each says where you find it. This page holds none of
  them.
- Each step says what you see after it. When you see something else, stop there.
- **Rehearsed** means plan PR 21b ran that step on this host against a throwaway stack (project
  `poke-life-rehearsal`, tags `local-*`) and saw what the step says. **Not rehearsed** means it could
  not run there, and why.

## Who can read the secrets

Every session of this machine's agent user can use Docker. Docker can read any file of the host
and the environment of any running container. So every such session can read the production
`infra/.env`, the R2 credentials file, the backups, and the API container's environment
(`docker inspect`). The coding agents of this repository run in such sessions.

Kane decided on 24 December 2026 (09:48, UTC+7). Asked where production runs when the agents on this
host can read its secrets, he chose "Giữ trên [this host]", with its condition: "Chấp nhận cho bản
demo: khoá Anthropic riêng có giới hạn chi tiêu, không dùng lại secret ở nơi khác." That is: keep it
on this host, accepted for the demo, with an Anthropic key of its own under a spend limit, and no
secret used anywhere else. So the production stack stays on this host. The two conditions are steps
of the first install (step 2.3). If a secret may have been read, replace it (section 6).

## 1. The domain (at Cloudflare since 2 January 2027)

Done: the zone `kanenguyen.com` is on Cloudflare's Free plan, active since 2 January 2027, with its
universal certificate. How it went is in the portfolio's public record ("The first deploy's record",
[decisions](https://github.com/KaneNguyen03/kanenguyen-site/blob/main/site/docs/decisions.md)). What
was seen that day, by `dig` or in that record:

- The name servers are two of `ns.cloudflare.com`.
- The domain has no DS, MX or TXT record: there is no mail to keep and no DNSSEC to turn off.
- The apex and `www` are Custom Domains of the portfolio's own Worker, in the same Cloudflare
  account. No step of this page touches them.
- **Always Use HTTPS** is on for the zone. It redirects every `http://` request to `https://`, "for all
  subdomains and hosts" ([Always Use HTTPS](https://developers.cloudflare.com/ssl/edge-certificates/additional-options/always-use-https/),
  read on 2 January 2027), so for `poke` and `poke-api` too. The tunnel's service stays
  `http://api:3000`: that is the way from `cloudflared` to the API, behind Cloudflare.
- `poke` and `poke-api` have no record.

What is left of it for the first install:

1. Add no record by hand. Step 2.2 makes the one of `poke-api`, and the Worker's first deploy (step
   2.8) the one of `poke`.
2. Open neither address before its step has made it. A resolver that is asked too early can keep the
   answer "no such name" for 30 minutes (the last number of `dig +short SOA kanenguyen.com`, `1800`
   seconds on 2 January 2027), and the check of step 2.6 or 2.8 then fails although all is well. To see
   whether a record is there, ask the zone's own name server, which keeps no such answer:
   `dig +short poke-api.kanenguyen.com @"$(dig +short NS kanenguyen.com | head -1)"`. It prints nothing
   until the record exists, then addresses (run on 2 January 2027: nothing for `poke-api`, addresses for
   `www`).
3. Optional, at any time: enable DNSSEC in Cloudflare; it shows the DS record to add at the registrar.

## 2. First install

### 2.1 The host

The host needs Docker with Compose, `git`, Node (`scripts/docker.sh` runs `node`; this host has 26),
`curl` 7.75 or later (for `--aws-sigv4`; this host has 8.5.0), `openssl`, `flock` and `setsid`
(util-linux, part of Ubuntu), and a systemd user manager. Your user must be in the `docker` group, or reach
Docker through `scripts/docker.sh` as the agents do.

```sh
git clone https://github.com/KaneNguyen03/poke-life.git ~/poke-life-prod
cd ~/poke-life-prod
```

Never run a rehearsal (`infra/deploy.sh local-*`) in this checkout: `infra/.current` is one file,
and a rehearsal there would make a failed real deploy restore the rehearsal's tag. Once production
runs, no rehearsal can run beside it on this host from any checkout: both take `127.0.0.1:3000` and the
network `10.88.0.0/24` (`infra/compose.prod.yml`).

Look at the host right before the first deploy, as other work shares it:

```sh
ss -ltn 'sport = :3000'
df -h "$(scripts/docker.sh info --format '{{.DockerRootDir}}')"
free -h
```

The first prints its heading only: a line under it is a program on port 3000, and the deploy would fail
when it starts the API. `Avail` of the second is at least 5 GB, for the images and the database. The
last shows at least 3 GB `available`: the three memory limits add up to 1.6 GB, and a nightly job takes
up to 0.5 GB more. Run on 2 January 2027; the two minimums are a margin chosen then, not a measurement.

**The cloud's metadata service.** The cloud this host runs in answers every program on it at
`169.254.169.254` with data about the machine
([Oracle](https://docs.oracle.com/en-us/iaas/Content/Compute/Tasks/gettingmetadata.htm)). The API is
public, so no container should reach it. Docker keeps the chain `DOCKER-USER` for rules like this one,
which it reads before its own
([Docker and iptables](https://docs.docker.com/engine/network/firewall-iptables/)). Block TCP port 80
only, never the whole address: DNS can be served at the same address, as it is here, and Docker sends a
container's lookups on from the container's own network
([DNS services](https://docs.docker.com/engine/network/#dns-services)), so a rule for the whole address
would leave `cloudflared` and the API without DNS. Pages read on 2 January 2027. It needs `sudo`:

```sh
sudo tee /etc/systemd/system/poke-life-metadata.service >/dev/null <<'EOF'
[Unit]
Description=poke-life: no container reaches the cloud's metadata service
After=netfilter-persistent.service
Before=docker.service

[Service]
Type=oneshot
RemainAfterExit=yes
ExecStart=/bin/sh -c 'iptables -N DOCKER-USER 2>/dev/null; iptables -C DOCKER-USER -d 169.254.169.254/32 -p tcp --dport 80 -j REJECT 2>/dev/null || iptables -I DOCKER-USER -d 169.254.169.254/32 -p tcp --dport 80 -j REJECT'
ExecStop=-/bin/sh -c 'iptables -D DOCKER-USER -d 169.254.169.254/32 -p tcp --dport 80 -j REJECT'

[Install]
WantedBy=docker.service
EOF
sudo systemctl daemon-reload
sudo systemctl enable --now poke-life-metadata.service
sudo iptables -S DOCKER-USER
```

You see `-A DOCKER-USER -d 169.254.169.254/32 -p tcp -m tcp --dport 80 -j REJECT --reject-with
icmp-port-unreachable`. It holds for every container with a network of its own, as all of this
project's have, not for the host's own programs. A restart of Docker keeps it: the daemon "does not
delete or modify any pre-existing rules" of that chain
([Docker 29.10.1, `firewall_linux.go`](https://github.com/moby/moby/blob/docker-v29.10.1/daemon/libnetwork/firewall_linux.go#L59-L67)).
At a boot the unit sets it again before Docker starts; if the unit fails then, Docker starts all the
same, without the rule, and `systemctl status poke-life-metadata` shows `failed`. A restart of
`netfilter-persistent` adds the saved rules and flushes nothing on this host
(`IPTABLES_RESTORE_NOFLUSH=yes`), so this rule and Docker's stay. If `sudo iptables -S DOCKER-USER` does
not show the rule, run `sudo systemctl restart poke-life-metadata`: it touches no container. After the
first deploy (step 2.5), see from inside that the service is closed and DNS works:

```sh
scripts/docker.sh compose -p poke-life -f infra/compose.prod.yml exec -T api node -e "
  fetch('http://169.254.169.254/', { signal: AbortSignal.timeout(3000) }).then(() => console.log('metadata: OPEN'), () => console.log('metadata: closed'));
  require('dns').lookup('github.com', (error) => console.log(error ? 'dns: FAILS' : 'dns: works'))"
```

You see `metadata: closed` and `dns: works`. To undo it:
`sudo systemctl disable --now poke-life-metadata.service && sudo rm /etc/systemd/system/poke-life-metadata.service`.

Not rehearsed: it needs `sudo`, and no agent calls that address. `systemd-analyze verify` passes on the
unit.

### 2.2 The tunnel

Not rehearsed: no agent calls Cloudflare.

Each click below is from Cloudflare's page
[Create a tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/get-started/create-remote-tunnel/),
read on 2 January 2027. Start from the account's own dashboard, not from **Zero Trust**: opening Zero
Trust for the first time asks for payment details, also on its free plan
([setup](https://developers.cloudflare.com/cloudflare-one/setup/)). The page for
tunnels names no such step, and tunnels are "Available on all plans"
([Cloudflare Tunnel](https://developers.cloudflare.com/tunnel/)).

1. **Networking > Tunnels > Create a tunnel**, named `poke-life`, then **Create Tunnel**.
2. The next page shows an install command and waits for the tunnel to connect. Run nothing of it: the
   tunnel connects at step 2.6. Open the tunnel again from **Networking > Tunnels**.
3. On its **Overview** tab, the card **Tunnel token** holds the token: that value is `TUNNEL_TOKEN`
   below.
4. On its **Routes** tab, **Add route > Published application**: subdomain `poke-api`, domain
   `kanenguyen.com`, no path, service URL `http://api:3000`, as `infra/cloudflared/config.yml` says.
   Then **Add route**. If the page does not offer it before the tunnel has connected, do it at step
   2.6, once `cloudflared` is up.

From then on `poke-api.kanenguyen.com` is a public name.

### 2.3 The production `infra/.env`

`infra/.env` is read by Compose only. Two conditions come first, from Kane's decision (see "Who can
read the secrets"):

1. `ANTHROPIC_API_KEY` is a key made for this demo alone, in a workspace of its own with a spend
   limit. Without it the demo runs, and the solver answers: to add it later, append its line as below
   and run `infra/deploy.sh <tag in infra/.current>`.
2. No secret of this file (`POSTGRES_PASSWORD`, `JWT_SECRET`, `TUNNEL_TOKEN`, `ANTHROPIC_API_KEY`,
   and `SENTRY_DSN` once you add it) is used anywhere else, and none is taken from anywhere else:
   make each one new for this file.

Create it with mode 600, and add each value without printing it. Run this block once: after the first
deploy, change a value with `set_value` (section 6), as a second `POSTGRES_PASSWORD` line would not be
the password the database was made with.

```sh
(umask 077 && touch infra/.env)
printf 'POSTGRES_PASSWORD=%s\n' "$(openssl rand -hex 32)" >> infra/.env
printf 'JWT_SECRET=%s\n' "$(openssl rand -hex 32)" >> infra/.env
read -rs TUNNEL_TOKEN && printf 'TUNNEL_TOKEN=%s\n' "$TUNNEL_TOKEN" >> infra/.env && unset TUNNEL_TOKEN
read -rs KEY && printf 'ANTHROPIC_API_KEY=%s\n' "$KEY" >> infra/.env && unset KEY
printf 'AI_MONTHLY_BUDGET_USD=5\n' >> infra/.env
printf 'ADMIN_EMAIL=%s\n' '<your admin email>' >> infra/.env
stat -c %a infra/.env
compgen -e | grep -xE 'POSTGRES_PASSWORD|JWT_SECRET|TUNNEL_TOKEN|ANTHROPIC_API_KEY|AI_MONTHLY_BUDGET_USD|ADMIN_EMAIL|SENTRY_DSN'
```

You see `600`, and nothing after it. A name after it is a variable your shell exports: Compose takes
that value over the file's
([precedence](https://docs.docker.com/compose/how-tos/environment-variables/envvars-precedence/)), so
`unset` it before you deploy. The mask stands in its own parentheses because one left in the shell makes
the files of a later `git checkout` readable by you alone, and `cloudflared`, which runs as another
user, then cannot read `infra/cloudflared/config.yml`. The variables:

| Name                    | What it is                                         | Where it comes from                                                                                                                    |
| ----------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `POSTGRES_PASSWORD`     | the database password                              | random. Hex, so the API's database URL needs no escaping                                                                               |
| `JWT_SECRET`            | signs access tokens; 32 characters at least        | random                                                                                                                                 |
| `TUNNEL_TOKEN`          | runs the tunnel                                    | step 2.2                                                                                                                               |
| `ANTHROPIC_API_KEY`     | the AI suggestions' key                            | platform.claude.com: a workspace for this demo alone (**Settings > Workspaces**), its limit of 5 USD a month (**Spend limits > Workspace limits**), then a key scoped to that workspace with the expiration **Never** (**API keys**): a preset ends after 30 days at most. Empty means the solver answers ([workspaces](https://platform.claude.com/docs/en/manage-claude/workspaces), [keys](https://platform.claude.com/docs/en/manage-claude/api-keys), read on 2 January 2027) |
| `AI_MONTHLY_BUDGET_USD` | the API's own monthly cap                          | `5`, decision 23. Unset, the API spends nothing                                                                                        |
| `ADMIN_EMAIL`           | the real admin, for the seed and the nightly reset | you choose it                                                                                                                          |
| `SENTRY_DSN`            | where errors are reported; optional                | step 2.10. Unset, errors go to the logs only                                                                                           |

`infra/deploy.sh` refuses a secret that is published in a tracked file of the repository, and tells
you to make a new one.

### 2.4 The first release

1. Tag the newest commit of `main` whose CI is green, as `v<major>.<minor>.<patch>` (for example
   `v2.0.0`), and push the tag. The `Release` workflow's `publish` job pushes
   `ghcr.io/kanenguyen03/poke-life-api:<tag>`; the same build on a pull request takes about a minute.
   Push it from a checkout whose GitHub login may write to this repository: on this host the clone of
   step 2.1 can, as git here uses the GitHub CLI's login (a `git push --dry-run` from a fresh clone was
   accepted on 2 January 2027).
2. The package starts private. On GitHub, open your profile's **Packages > poke-life-api > Package
   settings**, and under **Danger Zone** select **Change visibility > Public**. This cannot be undone:
   "Once you make a package public, you cannot make it private again"
   ([visibility](https://docs.github.com/en/packages/learn-github-packages/configuring-a-packages-access-control-and-visibility),
   read on 2 January 2027). The repository is public and the image holds no secret.
3. On the host, `scripts/docker.sh pull ghcr.io/kanenguyen03/poke-life-api:<tag>` works without a
   login.

Not rehearsed: no agent pushes a tag or an image, and `publish` has never run (2 January 2027).

### 2.5 The first deploy

```sh
git fetch --tags origin && git checkout <tag> && infra/deploy.sh <tag>
curl -s -o /dev/null -w '%{http_code}\n' 127.0.0.1:3000/api/v1/readyz
cat infra/.current
```

You see `deploy: <tag> is ready`, then `200`, then `<tag>`. The first line is one chain, so a fetch
or checkout that fails deploys nothing. Rehearsed with `local-good` (the deploy; the checkout of a tag
is not rehearsed).

During its migration step, the database password is on the command line of Prisma's schema engine
for a fraction of a second (`--datasource {"url":"postgresql://poke:<password>@db:5432/poke"}`),
readable by every user of the host with `ps`. The rehearsal caught it from the host. The database is
not published, but the host reaches it at its compose address, so whoever reads the password there
can open the database.

### 2.6 The tunnel runs

`deploy: … is ready` checks the API only. A missing or wrong `TUNNEL_TOKEN` still reads as ready
while `cloudflared` cannot start. Check it:

```sh
scripts/docker.sh compose -p poke-life -f infra/compose.prod.yml ps cloudflared
scripts/docker.sh compose -p poke-life -f infra/compose.prod.yml logs --tail 20 cloudflared
curl -s -o /dev/null -w '%{http_code}\n' https://poke-api.kanenguyen.com/api/v1/readyz
```

You see `cloudflared` **Up** (not **Restarting**), log lines `Registered tunnel connection`, and
`200` from the public address. `000` there can be a name your resolver was asked for too early: section
1 says how to look. An answer that is not `200` while `cloudflared` is up: check the route of step 2.2.
If it restarts, fix `TUNNEL_TOKEN` in `infra/.env` and run
`infra/deploy.sh <tag in infra/.current>` again.

Not rehearsed: the rehearsal leaves `cloudflared` off, so nothing reaches Cloudflare.

### 2.7 The production seed

The seed writes the catalog, the seed sandbox with 60 days of orders, and the real admin with your
password. The password reaches the seed through the environment, so no command line holds it and
`ps` does not show it. But while the seed runs, its container's environment holds it, and every
session that can use Docker on this host can read it there with `docker inspect` (see "Who can read
the secrets"). So it is one more secret of this deployment, and Kane's condition applies to it: make
it a new password, used nowhere else.

```sh
read -rs ADMIN_PASSWORD && export ADMIN_PASSWORD
infra/systemd/poke-life-job.sh reset
unset ADMIN_PASSWORD
```

You see `Seeded profile prod: { ingredients: 20, products: 10, … orders: 373 }`; the seed always
writes 373 orders. Then sign in at `https://poke.kanenguyen.com/admin` with `ADMIN_EMAIL` and that
password once the web is up (step 2.8).

The seed sets a password only when it creates the user. The nightly reset (step 2.9) runs the same
seed with a random password it never uses, so your password stays. If the admin row is ever deleted,
the next nightly run creates it again with that random password: delete the row and run this step
again.

Rehearsed, the deleted row included: while the seed ran, 0 of 152,641 sampled `ps` lines held the
password, and the admin signed in with it (200), not with another (401). A rehearsal also found it in
the seed container's environment with `docker inspect`.

### 2.8 The web

Not rehearsed: no agent holds a Cloudflare credential.

The clicks are from Cloudflare's pages [Builds](https://developers.cloudflare.com/workers/ci-cd/builds/)
and [GitHub integration](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/),
read on 2 January 2027.

1. Only after step 2.6 shows `200` from the public address: **Workers & Pages > Create application >
   GitHub**. GitHub asks you to authorize and to install the app **Cloudflare Workers and Pages**.
   Choose **Only select repositories**. If the app is already installed for other repositories, leave
   them selected and add this one; if not, choose this one alone. The app asks for write access to the
   repository's administration, contents, pull requests, checks and deployments
   ([what it asks](https://api.github.com/apps/cloudflare-workers-and-pages)). Administration includes
   the protection of `main`
   ([permissions](https://docs.github.com/en/rest/authentication/permissions-required-for-github-apps)).
   To take it back: GitHub's **Settings > Applications > Installed GitHub Apps > Configure**, then
   unselect this repository, or **Uninstall** if it is the only one; what is deployed stays.
2. Create the Worker `poke-life-web` from this repository with the settings of design §11.3 ("Web"):
   production branch `main`, root directory the repository root, build command
   `npm run build -w @poke-life/web`, deploy command `npx wrangler deploy`, and the build variable
   `VITE_API_ORIGIN=https://poke-api.kanenguyen.com`. Select **Save and Deploy**. The API token that
   Cloudflare makes for the builds may edit every Worker, KV and R2 store of the account and the
   routes of every zone in it, so the portfolio's too
   ([API token](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/#api-token)).
3. Right after, under **Settings > Build > Branch control**, untick **Enable Preview Builds**, and under
   **Settings > Build > Build watch paths** set `apps/web/*`, `packages/*`, `package.json`,
   `package-lock.json`, `.nvmrc` and `wrangler.jsonc`.
4. Read the first build's log (**Deployments > View build history**). It must show **Node 26** and
   **npm 11.20.0**. Cloudflare's image brings Node 22 and 24 and says of others only "All versions are
   available for override"; `packageManager` sets npm
   ([build image](https://developers.cloudflare.com/workers/ci-cd/builds/build-image/), read on 2 January
   2027). If the log shows any other version, tell the coordinator before the next merge. If the build
   fails on the version, nothing is live and the API is not touched: send the coordinator the log. Set
   the `NODE_VERSION` build variable only if that is what the coordinator proposes, then retry the
   build; a retry takes the settings of that moment.
5. Check the two headers on `/` and on a single-page route:

   ```sh
   curl -sI https://poke.kanenguyen.com/ | grep -iE '^(content-security-policy|referrer-policy):'
   curl -sI https://poke.kanenguyen.com/orders | grep -iE '^(content-security-policy|referrer-policy):'
   ```

   Each prints `content-security-policy: img-src 'self' data:` and `referrer-policy: no-referrer`.
   In a browser, `/` shows the hero photo and the cart link's bag icon, and the console shows no
   content-security-policy violation. If either address lacks either header, or the console shows a
   violation, tell the coordinator before the next merge, and set no photo address on another host
   meanwhile.
6. Check that Cloudflare adds no script of its own. It does so on a new Free zone, to a browser only, and
   it was switched off for this zone on 2 January 2027 (the domain's **Speed > Real user monitoring**):

   ```sh
   PAGE=$(curl -fsS -A 'Mozilla/5.0 Chrome/140.0.0.0' -H 'Accept: text/html' https://poke.kanenguyen.com/) && grep -c cloudflareinsights <<<"$PAGE"
   ```

   It prints `0`. When the address does not answer, or answers with an error, it prints curl's error and
   no number.

### 2.9 The timers

Three user timers run the housekeeping: `poke-life-cleanup.timer` every hour (it deletes the demo
sandboxes that expired more than 15 minutes ago), `poke-life-backup.timer` at 02:30 and
`poke-life-reset.timer` at 03:00, Ho Chi Minh City time (the catalog is restored and the seed
sandbox gets 60 new days of orders, dated before that night). Their units call `~/poke-life-prod`.

The reset puts back what the seed writes for each seed ingredient (names, category, kcal and grams
per portion, price, tags, most portions) and each seed product (names, descriptions, price, photo,
the kcal of a side, the recipe of a bowl). It leaves `is_available` and `archived_at` as they are,
so a seed item you made unavailable or archived stays so, while a price you changed comes back. It
keeps the items you added and the visitors' sandboxes.

```sh
loginctl show-user "$USER" -p Linger
systemctl --user link ~/poke-life-prod/infra/systemd/poke-life-{cleanup,backup,reset}.service
systemctl --user enable --now ~/poke-life-prod/infra/systemd/poke-life-{cleanup,backup,reset}.timer
systemctl --user list-timers 'poke-life-*'
```

You see `Linger=yes` (if not, run `sudo loginctl enable-linger "$USER"`, or the timers stop when you
log out), then three timers with their next run. Run each job once and read its log:

```sh
systemctl --user start poke-life-cleanup.service
journalctl --user -u poke-life-cleanup.service -n 5 --no-pager
```

The cleanup prints `{"event":"sandbox_cleanup","cutoff":"…","deleted":<n>}`; the reset prints
`Seeded profile prod: …`; the backup prints `backup: wrote …` and `backup: copied … off the host`
once step 2.11 is done, and fails until then.

Each job first waits up to 3 minutes for the database to answer, as after a boot, when the timers
catch up before Docker has started `db`. Each job has a time limit: 5 minutes for the cleanup, 15
for the reset, 35 for the backup, whose copy gives up after 30 (step 2.11). Past it, systemd stops the job and marks it failed. To see a job that
failed or is still running:

```sh
systemctl --user list-units 'poke-life-*'
journalctl --user -u poke-life-backup.service -n 20 --no-pager
```

A failed job's line reads `failed`, a running one `activating`, and its log says why. With
`SENTRY_DSN` set (step 2.10), Sentry tells you too; without it nothing does, so look after a night
you care about.

**A failed job in Sentry.** Each unit runs `infra/systemd/poke-life-job.sh`, which, when its job
fails or systemd stops it at its time limit, sends one event to the address `SENTRY_DSN` names. In
Sentry it is an issue named `<job> failed with exit status <n>`, such as `backup failed with exit
status 1`, from the logger `poke-life-job`, with the tags `job`, `exit_status` and `project`, and,
under **Additional Data**, `last_line`: the job's last error line, when the job's own code wrote it
(it starts with `backup:` or `poke-life-job:`), each path cut to its file name. Two things can come
with that line: the copy's deadline in seconds, a value of the credentials file (`… passed its
deadline of 1800 s`), and, when `POKE_BACKUP_DIR`, `POKE_R2_CREDENTIALS` or `XDG_CONFIG_HOME` holds
a space or is relative, parts of that path, which can name a user: keep those paths absolute and
free of spaces, as this page's are. It holds nothing else: no value of `infra/.env`, nothing of the
database. The journal keeps the whole log; after a failure it ends with
`poke-life-job: sent a report of this failure to Sentry`, or with a line that says why it was not
sent, unless the job was stopped while it reported. The job fails the same either way, the report gives up after 5 seconds,
and nothing retries the job. Without `SENTRY_DSN`, nothing is sent and the log is as before.

To see one arrive, after the first deploy, make one backup fail on purpose. It stops before it
dumps or copies anything:

```sh
POKE_BACKUP_DIR="$PWD/infra" infra/systemd/poke-life-job.sh backup
```

You see `backup: …/infra is inside the checkout; set POKE_BACKUP_DIR to a folder outside it`, then
`poke-life-job: sent a report of this failure to Sentry`, and in Sentry an issue
`backup failed with exit status 1` whose `last_line` reads `backup: infra is inside the checkout;
set POKE_BACKUP_DIR to a folder outside it`. When none arrives, the script's last line says why:

- `poke-life-job: SENTRY_DSN in infra/.env is not a DSN, so this failure was not reported`: fix the
  value as in step 2.10.
- `poke-life-job: the report of this failure did not reach Sentry (curl exit <n>)`: the host could
  not reach Sentry within 5 seconds (`6`: the name did not resolve, `7`: the connection was refused,
  `28`: no answer in time). Check the host's network and run it again.
- `poke-life-job: Sentry did not take the report of this failure (HTTP <code>)`: `401` or `403`, the
  key was revoked, so take a new DSN (step 2.10); `429`, the plan's quota is spent for now.
- `poke-life-job: the report of this failure was not sent, as no temporary file could be made`: the
  temporary folder (`/tmp`, or `TMPDIR`) is missing, cannot be written, or has no room for a new
  file; the job itself ran, with its own status.
- `poke-life-job: the report of this failure was not sent, as its temporary file could not be written`:
  the temporary folder is full; the job itself ran, with its own status, and every line it printed
  reached the journal.
- No such line: `infra/.env` sets no `SENTRY_DSN`, or Compose cannot read the file. Run
  `scripts/docker.sh compose -p poke-life -f infra/compose.prod.yml config --quiet` in your own
  terminal, as its message can quote a value.

Not rehearsed: no agent reaches Sentry. The tests send the reports to a stand-in on `127.0.0.1`,
and the command above was run there against the real `infra/backup.sh`.

Not rehearsed: no unit was installed, enabled or started on this host. `systemd-analyze --user
verify` passes on the six files once the checkout exists, and the rehearsal ran each command they
run by hand: the cleanup, the backup, and the reset with its date 40 days ahead (the seed sandbox
held 0 orders in that date's last 30 days before it, and 183 after, in the latest rehearsal, of
`4f37dc38` on 24 December 2026). The reset takes that date from
`SEED_NOW`, a switch for the rehearsal only: no unit, script or step of this page sets it.

### 2.10 Sentry (optional)

In Sentry, create a project (platform Node.js). A new account starts with a 14-day trial that charges
nothing and ends by itself in the free Developer plan, with 5,000 errors a month and one user
([pricing](https://sentry.io/pricing/), read on 2 January 2027). The project's **Settings > Client Keys
(DSN)** shows `https://<public key>@<host>/<project id>`. Add it as `SENTRY_DSN=<dsn>` to
`infra/.env`, then run `infra/deploy.sh <tag in infra/.current>` so the API reads it.

Each error the API logs is then sent to Sentry too, at most four at a time: while four reports are
on their way, a further error is logged on the host but not sent, and not queued either. A report
holds the log line (for an HTTP error,
`traceId=<id>`, the same id the client got and the host's log has), the logger's name, the error's
type and its stack frames: no request body, cookie, header, email, client address, error message or
environment value. Find the full error in the host's log by its trace id:
`scripts/docker.sh compose -p poke-life -f infra/compose.prod.yml logs api | grep <trace id>`. A slow
or failing Sentry never slows or fails a request. A `SENTRY_DSN` that is not a DSN makes the API log
`error_reports_off reason=SENTRY_DSN_not_a_dsn` once at start, and send nothing. The nightly jobs
send their failures to the same project (step 2.9).

Rehearsed against a stand-in on `127.0.0.1` (the API running on the host); not against Sentry.

### 2.11 Backups

R2 needs a subscription before the first bucket, also for free use: "Complete the checkout flow to add
an R2 subscription to your account" ([get started](https://developers.cloudflare.com/r2/get-started/)).
Have a payment card at hand: Cloudflare asks for a valid payment method before a subscription is
enabled, and may put a temporary hold on the card for R2
([billing policy](https://developers.cloudflare.com/billing/understand/billing-policy/)). 10 GB a month are free, then 0.0185
USD for each GB ([pricing](https://developers.cloudflare.com/r2/pricing/)). Until this step is done,
each nightly backup writes its dump on the host and then fails. Pages read on 2 January 2027.

1. In Cloudflare, **Storage & databases > R2 > Overview**, finish the checkout, then **Create bucket**,
   named `<bucket>`. Under the bucket's **Settings > Object
   lifecycle rules**, add a rule that deletes objects under `poke-life/` after 35 days: the host
   keeps 7 daily and 4 weekly copies, R2 keeps 35 days of nightly ones.
   Optional, not rehearsed: under the same **Settings**, in **Bucket lock rules**, **Add rule** with
   the prefix `poke-life/` and a retention of 35 days. Then no request can delete or overwrite a copy
   younger than that, the host's token included, which every Docker session of this host can read;
   only an account allowed to edit the bucket's settings can lift the rule. A lock rule takes
   precedence over the lifecycle rule ([bucket locks](https://developers.cloudflare.com/r2/buckets/bucket-locks/)).
2. On the same **Overview**, under **Account Details**, **Manage** next to **API Tokens**, then **Create
   Account API token**, permission **Object Read & Write**, for that bucket only
   ([tokens](https://developers.cloudflare.com/r2/api/tokens/)). It shows an **Access Key ID**, a **Secret Access Key** and the S3 endpoint
   `https://<account id>.r2.cloudflarestorage.com`.
3. Write them to the credentials file, which only you can read:

   ```sh
   (umask 077 && mkdir -p ~/.config/poke-life && touch ~/.config/poke-life/r2.env)
   read -rs ID && read -rs SECRET
   printf 'R2_ENDPOINT=%s\nR2_BUCKET=%s\nR2_ACCESS_KEY_ID=%s\nR2_SECRET_ACCESS_KEY=%s\n' \
     'https://<account id>.r2.cloudflarestorage.com' '<bucket>' "$ID" "$SECRET" > ~/.config/poke-life/r2.env
   unset ID SECRET
   ```

4. Run `infra/backup.sh` once. You see
   `backup: wrote ~/.local/state/poke-life/backups/poke-life-<date>.dump (<n> bytes)` and
   `backup: copied poke-life-<date>.dump off the host`, and the object appears in the bucket under
   `poke-life/`.

`infra/backup.sh` dumps the whole database with `pg_dump` inside the `db` container, writes it with
mode 600 into a folder of mode 700 outside the checkout (`POKE_BACKUP_DIR` moves it), keeps the
newest copy of each of the last 7 days and of each of the last 4 weeks, and copies the new dump to
R2 with `curl --aws-sigv4` over TLS only. The credentials go to `curl` on its standard input, so no
command line holds them. A copy that has not finished after 30 minutes is stopped (a line
`R2_COPY_DEADLINE_SECONDS=<seconds>` in the credentials file changes that; set above about 30
minutes, it runs into the backup service's own limit of 35 minutes, which stops the job first). A
seed-only dump is about 180 KB; one with about 400,000 order events, a reviewer's synthetic rows and
not demo use, was about 20 MB. Without the credentials file, or when the copy
fails or passes its deadline, it keeps the dump, fails, and says so. A file in the folder whose name
holds an impossible date is left alone.

Each compose project has its own folder, file names, credentials file and key prefix, named after
it: production's are `~/.local/state/poke-life/backups`, `poke-life-<date>.dump`,
`~/.config/poke-life/r2.env` and `poke-life/`. A rehearsal (a `local-*` tag) uses
`poke-life-rehearsal` in each place, so it never reads, rotates or uploads production's copies.

Rehearsed against a stand-in HTTPS server on `127.0.0.1`, not R2: the copy arrived over TLS 1.3 with
a valid signature and the dump's SHA-256, and `ps` during the copy showed `curl --silent
--show-error --fail --config -` and no key, bucket or endpoint.

### 2.12 The uptime check

`.github/workflows/uptime.yml` starts every 15 minutes. Until the repository variable
`UPTIME_ENABLED` is `true`, its only job is skipped: it sends no request and opens no issue, and
Actions lists a skipped run each time. After the first deploy, turn it on in **Settings > Secrets
and variables > Actions > Variables > New repository variable**: `UPTIME_ENABLED`, value `true`.
Then **Actions > Uptime > Run workflow**: the `probe` job is green.

It requests `https://poke-api.kanenguyen.com/api/v1/readyz` and `https://poke.kanenguyen.com/`. A
failure fails the run. After two failed runs in a row it opens the issue `Uptime: the demo failed
two checks in a row`, and no second one while that issue is open. It asks for `actions: read` (to
read its previous run) and `issues: write`. GitHub turns off the schedules of a public repository
after 60 days without activity; **Actions > Uptime > Enable workflow** turns it back on.

### 2.13 Latency

From a machine that is not the host, `infra/latency.sh` sends 200 requests to the public `/readyz`
and prints `requests=200 failed=0 p50_ms=… p95_ms=… max_ms=…`. Design §12's target is a p95 under
300 ms. Rehearsed from the host itself against `127.0.0.1:3000` only.

## 3. Deploy

1. Every migration of the release stays compatible with the code of the release before it: expand
   first, contract one release later. A pull request that drops or renames a column says which
   release removes the old use. The rollback below restores the image, never the database.
2. Tag the release on `main` and wait for the `Release` workflow's `publish` job.
3. One deploy at a time: `infra/deploy.sh` refuses to start while another runs in this checkout,
   with `deploy: another infra/deploy.sh runs in this checkout; wait until it ends, then run this
   one again`, and touches nothing. It cannot see a run in another checkout, so keep one production
   checkout.
4. Check the stack's network, before the deploy:
   `scripts/docker.sh network inspect poke-life_default -f '{{json .IPAM.Config}}'`. When it says
   `network poke-life_default not found`, or prints a line that names an `IPRange`, go on to step 5.
   When the line names no `IPRange`, the stack was started before the address range was added: run
   `scripts/docker.sh compose -p poke-life -f infra/compose.prod.yml down` first. It removes the
   containers and the network; the database volume stays. Without it, Compose (5.8.1 here) makes the
   network again and reconnects the database without its name `db`: the API answers `503`, the
   restore fails the same way, and the script prints `deploy: <tag> did not become ready; restoring
   <previous>`, then ends on Compose's `container poke-life-api-1 is unhealthy`, with no `… is
   restored` line. After a deploy that ended that way, the check names the range,
   as Compose has made the network again, but the stack is still broken: run the `down` command
   anyway, then step 5 again. Any other output, such as `failed to connect to the docker API …`,
   means stop there. Rehearsed both ways; after `down`, the deploy was ready and the data was all
   there.
5. While a deploy runs, do not start this step again, not even for the same tag: its `git checkout`
   changes the checkout before `infra/deploy.sh` can refuse, and the running deploy, its restore
   included, then reads the other tag's `infra/compose.prod.yml`. Bring the checkout to the release,
   so its scripts and `infra/compose.prod.yml` match the image, and deploy it, in one chain, so a
   fetch or checkout that fails deploys nothing:
   `git fetch --tags origin && git checkout <tag> && infra/deploy.sh <tag>`. You see
   `deploy: <tag> is ready`; `/readyz` answers `200`; `infra/.current` reads `<tag>`. The checkout of
   a tag is not rehearsed.

When it says `deploy: compose cannot resolve the values of infra/.env, so nothing is deployed; to
see why, run …`, nothing changed. Run the command it names,
`scripts/docker.sh compose -p poke-life -f infra/compose.prod.yml config --quiet`: Compose names the
line it cannot read, as `failed to read …/infra/.env: line <n>: …`, and
that message can quote the line's value, a secret included, so read it in your own terminal and
paste it nowhere. Fix the line and deploy again. Rehearsed.

## 4. Rollback

**On its own.** When the new tag does not become ready, the script restores the previous tag:
`deploy: <tag> did not become ready; <previous> is restored and infra/.current still reads
<previous>`, and it exits 1. Rehearsed. One interrupt (Ctrl-C) during the deploy does the same: it
prints `deploy: <tag> was interrupted by SIGINT; restoring <previous>`, then `… <previous> is
restored …`. A termination (SIGTERM) does the same and names `SIGTERM`. Rehearsed during the
migration and during the wait, from a terminal and as a background job of a script. A hang-up of
your terminal does the same; the tests show it, the rehearsal did not.

**After a rollback the old image runs on the schema the new one migrated.** The new release's
migrations stay applied. That is safe only because of the expand-and-contract rule (step 3.1).
Rehearsed: an image whose migration was applied, then rolled back; the previous image ran on that
database and answered `200`.

**A second interrupt or a termination during that restore does not stop it.** The restore, and
after readiness the start of the tunnel, run in a session of their own that the terminal's signals
do not reach; the script ignores further signals itself and ends with `… <previous> is restored …`.
Rehearsed: a second SIGINT, and a SIGTERM, 0.3 s after `restoring <previous>`; the script ended
with `… <previous> is restored …`, exit 1, and `/readyz` answered `200`. Ctrl-C does not stop those
two steps either. If one of them stalls, on a pull for example, stop it with `kill`. List its
processes with `ps -eo pid,sid,args | grep '[c]ompose -p poke-life -f'`: the restore's lines end in
`--wait-timeout 120 api`, the tunnel start's in `up -d cloudflared`. The second column is that
step's session: `pkill -TERM -s <that number>` stops the step, and the script then ends without its
last line (below). After a stopped tunnel start, run `infra/deploy.sh <tag in infra/.current>` again
once the pull can work: it starts the tunnel after readiness. Not rehearsed on a pull; on a detached
Compose command, that `pkill` ended every process of its session.

**If the script ends without that line**, because its terminal was killed outright or the restore
itself failed, what runs depends on how far the restore got, and `infra/.current` still reads
`<previous>`. A restore the script had started goes on in its own session until it ends, for up to
two minutes (its wait), longer if it pulls, and keeps the deploy lock that long: `infra/deploy.sh`
then refuses with `another infra/deploy.sh runs in this checkout …` although
`ps -ef | grep '[d]eploy.sh'` shows none. Wait until it no longer refuses. Read `infra/.current` with
`cat infra/.current`, run `infra/deploy.sh <that tag>` once and let it finish. You see
`deploy: <previous> is ready`, or, after a restore that was stopped while it replaced the container,
`deploy: <previous> did not become ready; <previous> is restored and infra/.current still reads
<previous>`; either way `/readyz` answers `200`. Rehearsed on the script before this one, after a
second interrupt: the first run printed the second line, then `/readyz` answered `200`.

**To an older tag by hand.** `infra/deploy.sh <older tag>`, with the same rule on the schema.

**A migration that failed.** The deploy stops before it restarts the API, which keeps running the
previous tag; Prisma prints `Error: P3018 … A migration failed to apply`. What the migration did
before it failed stays in the database: Prisma does not undo it. Every later deploy, a rollback
included, then stops at `Error: P3009`, which names the failed migration `<name>`, until you
resolve it:

1. Read the migration's `migration.sql` and undo by hand what it did before the failing statement:
   `scripts/docker.sh compose -p poke-life -f infra/compose.prod.yml exec -T db psql -U poke -d poke -c '<SQL>'`.
2. Mark it rolled back, with the image that runs:
   `API_TAG=<tag in infra/.current> scripts/docker.sh compose -p poke-life -f infra/compose.prod.yml run --rm --no-deps api npx --no-install prisma migrate resolve --rolled-back <name>`.
   You see `Migration <name> marked as rolled back.`
3. `infra/deploy.sh <tag in infra/.current>` passes again; ship the corrected migration in a new
   release.

Rehearsed.

**A migration a signal left started.** In the rehearsal, an interrupt during a slow migration
restored the previous image, but the migration ran on in its container and finished. Until it
finished, the next deploy failed with `Timed out trying to acquire a postgres advisory lock`; after,
it passed. So list what the database still runs, and deploy again once the migration's statement
and `pg_advisory_lock` are gone from the list:

```sh
scripts/docker.sh compose -p poke-life -f infra/compose.prod.yml exec -T db psql -U poke -d poke -qtA \
  -c "SELECT state, left(query, 60) FROM pg_stat_activity WHERE datname = 'poke' AND pid <> pg_backend_pid() AND state <> 'idle'"
```

Rehearsed. If that deploy stops at `P3009` instead, follow "A migration that failed". When every
statement of the migration did take effect, resolve it with `--applied` instead of `--rolled-back`;
that variant was not rehearsed.

**The web.** A web rollback is Cloudflare's: follow design §11.3, "What Kane does once", which says
how to stop merges first.

## 5. Restore

**Check a backup** without touching the live database. `infra/restore.sh` writes the scratch
database `poke_restore` unless told otherwise, and says which database it is about to write first:

```sh
infra/restore.sh ~/.local/state/poke-life/backups/poke-life-<date>.dump
P="scripts/docker.sh compose -p poke-life -f infra/compose.prod.yml exec -T db psql -U poke -qtA"
$P -d poke -c 'SELECT count(*) FROM orders'; $P -d poke_restore -c 'SELECT count(*) FROM orders'
```

You see `restore: about to write … into database poke_restore of compose project poke-life`, then
`restore: database poke_restore … now holds …`, and two counts that match the day of the backup.
Run it again and it refuses: `database poke_restore holds 16 tables; pass --force to replace it`.
Rehearsed: 373 orders in both. Drop it when done: `$P -d postgres -c 'DROP DATABASE poke_restore'`
(not rehearsed: the rehearsal removed it with its stack).

**Restore the live database.** `infra/restore.sh` loads the dump into a scratch database,
`poke_incoming`, checks that it holds tables, and only then swaps it in: one transaction renames
`poke` to `poke_before_<UTC time>` and `poke_incoming` to `poke`. If the file is not a dump, is cut
short or holds no tables, or the run is interrupted, `poke` keeps all of its old data. The last line
says which: `restore: database poke of compose project poke-life now holds <dump>`, or
`restore: database poke of compose project poke-life is unchanged: it holds what it held before`.

1. Stop the three timers, and wait until no job runs:

   ```sh
   systemctl --user stop poke-life-{cleanup,backup,reset}.timer
   systemctl --user list-units 'poke-life-*.service' --state=activating
   ```

   The second command lists no unit; a job that still runs shows `activating`, so wait and run it
   again. Not rehearsed: no timer is installed on this host.

2. Back up the database as it is now, into a folder of its own:

   ```sh
   POKE_BACKUP_DIR=~/.local/state/poke-life/before-restore infra/backup.sh
   ```

   You see `backup: wrote ~/.local/state/poke-life/before-restore/poke-life-<date>.dump …`. A folder
   of its own, because the rotation keeps only the newest dump of each UTC day, and the nightly dump,
   made at 02:30 Ho Chi Minh City time, carries the UTC day before, so a backup into the usual folder
   can delete the dump that step 5 restores.

3. `scripts/docker.sh compose -p poke-life -f infra/compose.prod.yml stop api`. While the API runs,
   `restore.sh` refuses the database `poke`.
4. Check the disk and the sessions. In a new shell, set `$P` first, as under "Check a backup":

   ```sh
   P="scripts/docker.sh compose -p poke-life -f infra/compose.prod.yml exec -T db psql -U poke -qtA"
   $P -d postgres -c "SELECT pg_size_pretty(pg_database_size('poke'))"
   df -h "$(scripts/docker.sh info --format '{{.DockerRootDir}}')"
   $P -d postgres -c "SELECT pid, application_name, state FROM pg_stat_activity WHERE datname = 'poke'"
   ```

   The first prints the size of `poke`. The `Avail` of the second must be more than twice that,
   because the old data stays beside the new until step 10. Both share that disk with the live
   database, so if it fills during the load, the load stops and the site's writes fail too (it
   answers 500) until space is freed. The third lists nothing. A line there is a session still open
   on `poke`, such as a timer's job you did not wait for or a `psql` of your own: end it, or end every
   one with `$P -d postgres -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'poke'"`,
   and run the third command again. `restore.sh` checks this too, and refuses with
   `restore: 1 session(s) are open on poke, …` and the command that ends them.

5. `infra/restore.sh --force --database poke <dump>`. Open no session on `poke` while it runs, a
   `psql` of your own included: one that connects in the last second before the swap still makes
   Postgres restart, and the script then ends on `cannot tell whether …`. You see
   `restore: about to write …`, then the name the old data is kept under with the command that drops
   it, and last `… now holds <dump>`. It exits 0 only when `poke` holds the dump. Then list the
   databases, also after a last line that says `is unchanged` or `cannot tell whether …`, and when
   the script ends on `restore: about to write …` with nothing after it, as an interrupt during its
   first checks leaves it (nothing was written then):

   ```sh
   $P -d postgres -c "SELECT datname, pg_size_pretty(pg_database_size(datname)) FROM pg_database WHERE datname LIKE 'poke%' ORDER BY 1"
   ```

   A `poke_before_<UTC time>` of this run means `poke` holds the dump; none means `poke` is as it
   was. A `poke_incoming` is a load that did not finish. This step's `--force` replaces one left from
   an earlier run without asking, so before you run this step again, list the databases: if
   `poke_incoming` is there and the disk is full, free space first, as dropping it on a full disk can
   crash Postgres. A run without `--force` refuses it with
   `database poke_incoming is left from an earlier run; …`, which names the command that drops it;
   with `$P` it reads `$P -d postgres -c 'DROP DATABASE "poke_incoming" WITH (FORCE)'`. When the
   script could not drop its own, it says so, with that command. When it says
   `restore: the database server did not answer, so nothing was written …`, nothing was written;
   after that line, and after `cannot tell whether …`, wait until Postgres answers (step 4's first
   command prints a size again) before you run this step again. If `poke` is as it was, go on with
   step 8, and look at the dump.

6. Optional: sign everyone out. The dump holds the refresh tokens of its day, so a session that
   signed out or was revoked after the dump works again until it expires (30 days).
   `$P -d poke -c 'DELETE FROM refresh_tokens'` ends every session, the admin's included.
7. If you replaced the admin password (section 6) after the day of the dump, run section 6's admin
   step again now, before step 8 starts the API: the dump brought back the old password's hash, so
   until then the old password is the one that works. Step 6 and that step end sessions by their
   refresh token; an access token already issued still works for up to 15 minutes after its refresh
   token is gone.
8. `infra/deploy.sh <tag in infra/.current>`: it applies the migrations newer than the dump, starts
   the API and waits. You see `deploy: <tag> is ready` and `200`.
9. `systemctl --user start poke-life-{cleanup,backup,reset}.timer`. Not rehearsed.
10. Once the site checks out, drop the old data with the command step 5 printed:
    `$P -d postgres -c 'DROP DATABASE "poke_before_<UTC time>"'`.

While the API is stopped, the uptime check (step 2.12) fails; a restore that keeps it stopped for
more than 15 minutes can make two checks in a row fail, and it then opens its issue. Close the issue once the
site answers again.

Rehearsed on 24 December 2026, on a database with a 1.5-million-row table added so that a load
lasted long enough to interrupt: a file that is not a dump, a dump cut in half, and an interrupt 2 s
into a load each left `poke` with the same tables, row counts and order checksum, and ended on
`is unchanged`; after them `infra/deploy.sh` was ready and `GET /api/v1/products` gave the 10
products. Then steps 2 to 8 and 10 as written, with a dump of the same UTC day as step 2's: after
step 2 the usual folder still held that dump, and step 5 restored it. Step 4 listed a session left
open on purpose, which the `pg_terminate_backend` command ended. A `poke_incoming` left on purpose was
listed and dropped. With the admin password replaced after the dump, the restore brought back the old
one, step 7 set the new one again, and after step 8 the old password was refused (401) and the new
one accepted (200). Steps 1 and 9 were not rehearsed: no timer is installed on this host. With the
script before this one, a restore run with a session still open on `poke`, skipping step 4, made
Postgres restart. The script now refuses before it writes: rehearsed, with `poke`'s order checksum
unchanged. Also rehearsed on the script now: a `poke_incoming` left on purpose, refused without
`--force` and replaced with it; an interrupt during the load, alone, then followed by a second one
or by a termination, each ended on `is unchanged` with `poke` as it was; the whole dump ended on
`now holds`, exit 0.

**A dump from R2**, when the host's copies are gone: download the object from the bucket in the
Cloudflare dashboard, then restore it as above. Step 2's copy lands in R2 beside the nightly ones,
with the same name pattern, so after a restore the newest object may be the state just before it:
pick by the time in the name (a nightly dump is named about 19:30 UTC). **A new host**: steps 2.1 to 2.6, then "Restore the
live database". Not rehearsed.

## 6. Replace a secret that may have been read

Kane's decision accepts that the agents of this host can read the production secrets. If one may
have been read, replace it, one at a time: the tunnel token first (whoever holds it can answer for
`poke-api.kanenguyen.com` until it is replaced), then the Anthropic key, then the others. Each ends
with a deploy of the tag in `infra/.current`, which recreates the containers whose values changed.
While the API container is replaced, `/readyz` does not answer `200` for a few seconds, as in every
deploy.

To set one value of `infra/.env` without printing it or putting it on a command line, define this
in your shell first:

```sh
set_value() (umask 077; NAME=$1 VALUE=$2 awk 'BEGIN { FS = OFS = "=" } $1 == ENVIRON["NAME"] { print $1 "=" ENVIRON["VALUE"]; next } { print }' infra/.env > infra/.env.next && mv infra/.env.next infra/.env)
```

**The tunnel token.** In Cloudflare, **Networking > Tunnels > poke-life > Overview**, on the card
**Tunnel token**, select **Rotate token**, and copy the new one
([tunnel permissions](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/configure-tunnels/remote-tunnel-permissions/),
read on 2 January 2027). Then `read -rs NEW && set_value TUNNEL_TOKEN "$NEW" && unset NEW`, and
`infra/deploy.sh <tag in infra/.current>`: after the API is ready it recreates `cloudflared` with the
new token. Check with step 2.6. By that page, a connection that is already open stays and the tunnel
goes on serving after the rotation, but the old token opens no new one. So whoever read the old token
and is connected stays connected too: if it may have been read, also tick **Also disconnect existing
replicas**. The public address then answers nothing until the deploy, so run the two commands right
after. The rotation in Cloudflare and `cloudflared` itself are not rehearsed (no agent calls
Cloudflare, and a rehearsal leaves `cloudflared` off). The file change and its deploy are rehearsed:
with only `TUNNEL_TOKEN` changed, the API was not recreated and `/readyz` stayed `200`.

**The Anthropic key.** Not rehearsed: no agent holds a key or calls the model. In the demo's
workspace, create a new key; `read -rs NEW && set_value ANTHROPIC_API_KEY "$NEW" && unset NEW`;
`infra/deploy.sh <tag in infra/.current>`; then delete the old key in the console. The suggestions
keep working throughout.

**`JWT_SECRET`.**

```sh
set_value JWT_SECRET "$(openssl rand -hex 32)"
infra/deploy.sh <tag in infra/.current>
```

Every access token signed with the old secret is refused from then on. A browser asks for a new one
with its refresh cookie and gets it, so visitors and the admin stay signed in. Rehearsed: an access token issued before the change was refused (401), the refresh cookie got a new one (200), and the admin board accepted it (200); `/readyz` was not `200` for 1.5 s of the deploy, and `infra/.env` kept mode 600.

**`POSTGRES_PASSWORD`.** The database keeps the password it had when its volume was created, so
change it in the database first, then in the file, then deploy at once:

```sh
NEW=$(openssl rand -hex 32) &&
  printf "ALTER ROLE poke PASSWORD '%s';\n" "$NEW" |
  scripts/docker.sh compose -p poke-life -f infra/compose.prod.yml exec -T db psql -U poke -d postgres -q -v ON_ERROR_STOP=1 &&
  set_value POSTGRES_PASSWORD "$NEW" &&
  infra/deploy.sh <tag in infra/.current>
unset NEW
```

Each command runs only when the one before it worked, so a refused `ALTER ROLE` changes neither the
file nor the running stack. Rehearsed in this chained form: the deploy was ready and the admin signed
in; a refused `ALTER ROLE` stopped the chain with exit 3 and `infra/.env` unchanged.

The deploy also recreates the `db` container, because its environment changed; the data stays in its
volume. Rehearsed: 0 of 28,624 `ps` lines sampled during the change held the new password; `/readyz` stayed `200` between the change and the deploy, and was not `200` for 7.4 s of the deploy; then the admin signed in (200) and all 373 orders were there.

**`SENTRY_DSN`.** Not rehearsed. In Sentry, **Settings > Client Keys (DSN)**, create a new key;
`read -rs NEW && set_value SENTRY_DSN "$NEW" && unset NEW`; `infra/deploy.sh <tag in infra/.current>`;
then disable the old key.

**The admin password.** It is in no file of this host, but a seed run with it (step 2.7) shows it in
its container's environment, so it is replaced like the others, with a new password used nowhere
else. Deleting the admin row and running step 2.7 again would also delete every chat message the
admin sent, so set the new password's hash in place, made by the release image's own `argon2`, and
end the admin's sessions. While the hash is made, for a second or two, the new password is in the
hashing container's environment, readable with `docker inspect`, as step 2.7 says of the seed.

```sh
read -rs NEW && export NEW
HASH=$(API_TAG=$(cat infra/.current) scripts/docker.sh compose -p poke-life -f infra/compose.prod.yml run --rm --no-deps -e NEW api \
  node -e "require('argon2').hash(process.env.NEW, { type: 2 }).then((hash) => process.stdout.write(hash))") &&
  printf "UPDATE users SET password_hash = '%s' WHERE email = lower('%s') AND role = 'ADMIN';\nDELETE FROM refresh_tokens WHERE user_id IN (SELECT id FROM users WHERE email = lower('%s'));\n" \
    "$HASH" '<admin email>' '<admin email>' |
  scripts/docker.sh compose -p poke-life -f infra/compose.prod.yml exec -T db psql -U poke -d poke -v ON_ERROR_STOP=1
unset NEW HASH
```

You see `UPDATE 1` and `DELETE <n>`. Sign in at `/admin` with the new password. `UPDATE 0` means no
admin has that email: the seed stores it in lower case, as `lower()` here does, so check the address
and run it again. Rehearsed: `UPDATE 1`, `DELETE 2`, then sign-in 200 with
the new password and 401 with the old one.

**The R2 token.** Create a new token (step 2.11, item 2), write `~/.config/poke-life/r2.env` again
(item 3), and run `infra/backup.sh`. Once it says `backup: copied … off the host`, delete the old
token. Rehearsed against the stand-in only: a backup ran with a newly written credentials file.

## When the uptime check opens an issue

1. Open the failed runs it links: each prints what each address answered.
2. On the host: `curl -s -o /dev/null -w '%{http_code}\n' 127.0.0.1:3000/api/v1/readyz`, and
   `scripts/docker.sh compose -p poke-life -f infra/compose.prod.yml ps`.
3. `/readyz` fails on the host: read
   `scripts/docker.sh compose -p poke-life -f infra/compose.prod.yml logs --tail 100 api`, then
   deploy the tag in `infra/.current` again. It answers on the host but not publicly: step 2.6.
   The web root fails: its Cloudflare build (step 2.8, and design §11.3).
4. Close the issue once both answer again.
