---
agent:
  instructions: "Use this search API to find relevant content across this site with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown."
  endpoint: "https://developers.cloudflare.com/.well-known/search?q={query}"
  method: "GET"
  documentation: "https://developers.cloudflare.com/ai-search/how-to/search-for-agents/"
description: Understand the different settings associated with your build.
title: Configuration
image: https://developers.cloudflare.com/workers/ci-cd/builds/configuration/og.png?v=757cd9bbad5852dd
---

[Skip to content](#main-content)

> Documentation Index  
> Fetch the complete documentation index at: https://developers.cloudflare.com/workers/llms.txt  
> Use this file to discover all available pages before exploring further.

# Configuration

When connecting your Git repository to your Worker, you can customize the configurations needed to build and deploy your Worker.

## How Workers Builds works

When a commit is pushed to your connected repository, Workers Builds runs a two-step process:

1. **Build command** *(optional)* - Compiles your project (for example, `npm run build` for frameworks like Next.js or Astro)
2. **Deploy command** - Deploys your Worker to Cloudflare (defaults to `npx wrangler deploy`)

For preview builds, a **Preview command** runs instead (defaults to `npx wrangler preview`), which creates or updates a [Preview](https://developers.cloudflare.com/workers/previews/) without promoting it to production.

Workers that use Containers

`wrangler deploy` can build and publish container images and roll out container instances. `wrangler versions upload` does not update container images. Version URLs are not generated for Workers that implement Durable Objects, including Containers. Refer to [Deploy Containers](https://developers.cloudflare.com/containers/guides/deploy/#before-production).

## Sources of truth

Workers Builds stores your Git connection and continuous integration (CI) settings. Your Worker project configuration describes the Worker you build and deploy. Neither Wrangler configuration nor `cloudflare.config.ts` stores Workers Builds settings.

The following table shows where each group of settings is stored and when it is applied:

| Configuration scope | Settings included | Source of truth | When applied |
| --- | --- | --- | --- |
| **Workers Builds Git and CI configuration** | Repository connection, [production branch and preview triggers](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/), [build watch paths](https://developers.cloudflare.com/workers/ci-cd/builds/build-watch-paths/), build command, deploy command, Preview command, root directory, build caching, build API token, and build-time environment variables and secrets | Cloudflare Workers Builds. Use the Cloudflare dashboard (**Settings** > **Build**), the [Cloudflare CLI (`cf`)](#view-build-settings-with-cf), or the [Builds API](https://developers.cloudflare.com/workers/ci-cd/builds/api-reference/). | When Workers Builds clones your repository and runs your commands in CI |
| **Worker runtime and deployment configuration** | Worker name, entry point, compatibility date and flags, bindings, routes, custom domains, Cron Triggers, runtime variables, and [static assets](https://developers.cloudflare.com/workers/static-assets/) | Your repository's [Wrangler configuration file](https://developers.cloudflare.com/workers/wrangler/configuration/) or [`cloudflare.config.ts`](https://developers.cloudflare.com/cf/projects/cloudflare-config/). Manage runtime [secret values](https://developers.cloudflare.com/workers/configuration/secrets/) separately. | When your deploy or Preview command builds and deploys the Worker |

Workers Builds does not use the [Wrangler custom build command](https://developers.cloudflare.com/workers/wrangler/custom-builds/) (`build.command`) as its CI build command. Set the CI build command in Workers Builds. The deploy command can still trigger a build: `wrangler deploy` runs `build.command` if configured. If you configure both commands to build your project, it can build twice.

### View build settings with cf

You can use `cf` to manage Workers Builds without migrating a Wrangler project. [Install and sign in to `cf`](https://developers.cloudflare.com/cf/get-started/) and [select the account that owns your Worker](https://developers.cloudflare.com/cf/get-started/#select-an-account).

For a Worker already connected to Builds, replace `my-worker` with its name and run the following commands. Use [`jq` ↗︎](https://jqlang.org/) to extract the Worker tag. Builds identifies the Worker by its tag, not by its name.

```sh
worker_tag=$(cf workers get my-worker | jq -er '.id')
cf builds workers get "$worker_tag"
```

The response includes plain build variable values but omits secret values. You cannot use it as a complete backup. To make changes, refer to [Update build settings with cf](https://developers.cloudflare.com/workers/ci-cd/builds/api-reference/#update-build-settings-with-cf).

## Build settings

Manage build settings in the Cloudflare dashboard under **Settings** > **Build**, or programmatically through the [Builds API](https://developers.cloudflare.com/workers/ci-cd/builds/api-reference/).

Note that when you update and save build settings, the updated settings will be applied to your *next* build. When you *retry* a build, the build configurations that exist when the build is retried will be applied.

### Overview

| Setting | Description |
| --- | --- |
| **Git account** | Select the Git account you would like to use. After the initial connection, you can continue to use this Git account for future projects. |
| **Git repository** | Choose the Git repository you would like to connect your Worker to. |
| **Git branch** | Select the branch you would like Cloudflare to listen to for new commits. This will be defaulted to `main`. |
| **Build command** *(Optional)* | Set a build command if your project requires a build step (for example, `npm run build`). This is necessary, for example, when using a [front-end framework](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/#framework-support) such as Next.js or Remix. |
| **[Deploy command](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/#deploy-command)** | The deploy command lets you set the [specific Wrangler command](https://developers.cloudflare.com/workers/wrangler/commands/general/#deploy) used to deploy your Worker. Your deploy command will default to `npx wrangler deploy` but you may customize this command. Workers Builds will use the Wrangler version set in your `package.json`. |
| **[Preview command](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/#preview-command)** | Set the command to run for [preview builds](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/#configure-preview-builds). Defaults to `npx wrangler preview`. Workers Builds will use the Wrangler version set in your `package.json`. |
| **Root directory** *(Optional)* | Specify the path to your project. The root directory defines where the build command will be run and can be helpful in [monorepos](https://developers.cloudflare.com/workers/ci-cd/builds/advanced-setups/#monorepos) to isolate a specific project within the repository for builds. |
| **[API token](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/#api-token)** *(Optional)* | The API token is used to authenticate your build request and authorize the upload and deployment of your Worker to Cloudflare. By default, Cloudflare will automatically generate an API token for your account when using Workers Builds, and continue to use this API token for all subsequent builds. Alternatively, you can [create your own API token](https://developers.cloudflare.com/workers/wrangler/migration/v1-to-v2/wrangler-legacy/authentication/#generate-tokens), or select one that you already own. |
| **[Build variables and secrets](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/#build-variables-and-secrets)** *(Optional)* | Add environment variables and secrets accessible only to your build, deploy, and Preview commands inside the CI container (`process.env`). Build variables are not accessible to your Worker at runtime. For runtime variables, configure `vars` in your [Wrangler configuration file](https://developers.cloudflare.com/workers/wrangler/configuration/) or manage them under **Settings** > **Variables and Secrets**. |

### Configure the Node.js heap

To adjust the heap available to a Node.js build process, add `NODE_OPTIONS` under **Settings** > **Build** > **Build variables and secrets**. For example:

| Name | Value |
| --- | --- |
| `NODE_OPTIONS` | `--max-old-space-size=4096` |

This sets a 4 GiB heap ceiling without increasing the build machine's memory. This build variable does not change your Worker's runtime memory limit. To select a Node.js version instead, refer to [Override default versions](https://developers.cloudflare.com/workers/ci-cd/builds/build-image/#overriding-default-versions).

Note

Currently, Workers Builds does not honor the configurations set in [Custom Builds](https://developers.cloudflare.com/workers/wrangler/custom-builds/) within your Wrangler configuration file.

### Deploy command

You can run your deploy command using the package manager of your choice.

If you have added a Wrangler deploy command as a script in your `package.json`, then you can run it by setting it as your deploy command. For example, `npm run deploy`.

Examples of other deploy commands you can set include:

| Example Command | Description |
| --- | --- |
| `npx wrangler deploy --assets ./public/` | Deploy your Worker along with static assets from the specified directory. Alternatively, you can use the [assets binding](https://developers.cloudflare.com/workers/static-assets/binding/). |
| `npx wrangler deploy --env staging` | If you have a [Wrangler environment](https://developers.cloudflare.com/workers/ci-cd/builds/advanced-setups/#wrangler-environments) Worker, you should set your deploy command with the environment flag. For more details, see [Advanced Setups](https://developers.cloudflare.com/workers/ci-cd/builds/advanced-setups/#wrangler-environments). |
| `npx wrangler deploy --containers-rollout=immediate` | [Containers](https://developers.cloudflare.com/containers/) rollout mode for this deploy. Refer to [Rollouts](https://developers.cloudflare.com/containers/configuration/rollouts/). |
| `npx wrangler deploy --containers-rollout=none` | Deploy the Worker only. Skip container image build/push and instance rollout. |

### Preview command

The Preview command runs when you have enabled [preview builds](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/#configure-preview-builds). Preview builds run for branches that are not your production branch.

It defaults to `npx wrangler preview`, which creates or updates a [Preview](https://developers.cloudflare.com/workers/previews/) and produces a Preview URL. Like the build and deploy commands, it can be customized.

If you change this command to `npx wrangler versions upload`, the build creates a Worker version and [Version URL](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/) instead of a Preview. Version URLs use the resources configured for that Worker version and do not create branch-isolated resources.

Examples of other Preview commands you can set include:

| Example Command | Description |
| --- | --- |
| `yarn exec wrangler preview` | You can customize the package manager used to run Wrangler. |
| `npx wrangler preview --env staging` | If you have a [Wrangler environment](https://developers.cloudflare.com/workers/ci-cd/builds/advanced-setups/#wrangler-environments) Worker, you should set your Preview command with the environment flag. For more details, see [Advanced Setups](https://developers.cloudflare.com/workers/ci-cd/builds/advanced-setups/#wrangler-environments). |
| `npx cf previews deploy` | Deploy a Preview for a project that uses [`cloudflare.config.ts`](https://developers.cloudflare.com/cf/projects/cloudflare-config/). Use `cf` 1.0 or later. If a pull request comment shows **No Preview URL**, refer to [Troubleshooting](https://developers.cloudflare.com/workers/ci-cd/builds/troubleshoot/#pull-request-comment-shows-no-preview-url). |

To configure what variables, secrets, and bindings your Preview uses, refer to [Preview settings](https://developers.cloudflare.com/workers/previews/configuration/).

### Automatic configuration for new projects

If your repository does not have a Wrangler configuration file, the deploy command (`wrangler deploy`) will trigger [automatic project configuration](https://developers.cloudflare.com/workers/framework-guides/automatic-configuration/). This detects your framework, creates the necessary configuration, and opens a [pull request](https://developers.cloudflare.com/workers/ci-cd/builds/automatic-prs/) for you to review. Once you merge the PR, your project is configured and future builds will deploy normally.

For new Workers Builds projects, preview builds use `wrangler preview` by default and can use [Preview settings](https://developers.cloudflare.com/workers/previews/configuration/) for preview-specific bindings, variables, secrets, and resources.

### API token

The API token in Workers Builds defines the access granted to Workers Builds for interacting with your account's resources. Currently, only user tokens are supported, with account-owned token support coming soon.

When you select **Create new token**, a new API token will be created automatically with the following permissions:

- **Account:** Account Settings (read), Workers Scripts (edit), Workers KV Storage (edit), Workers R2 Storage (edit)
- **Zone:** Workers Routes (edit) for all zones on the account
- **User:** User Details (read), Memberships (read)

You can configure the permissions of this API token by navigating to **My Profile** > **API Tokens** for user tokens.

It is recommended to consistently use the same API token across all uploads and deployments of your Worker to maintain consistent access permissions.

## Framework support

[Static assets](https://developers.cloudflare.com/workers/static-assets/) and [frameworks](https://developers.cloudflare.com/workers/framework-guides/) are now supported in Cloudflare Workers. Learn to set up Workers projects and the commands for each framework in the framework guides:

- [Deploy an existing project](https://developers.cloudflare.com/workers/framework-guides/automatic-configuration/)
- [Web applications](https://developers.cloudflare.com/workers/framework-guides/web-apps/)
  - [React + Vite](https://developers.cloudflare.com/workers/framework-guides/web-apps/react/)
  - [Astro](https://developers.cloudflare.com/workers/framework-guides/web-apps/astro/)
  - [EmDash](https://developers.cloudflare.com/workers/framework-guides/web-apps/emdash/)
  - [React Router (formerly Remix)](https://developers.cloudflare.com/workers/framework-guides/web-apps/react-router/)
  - [Remix 3](https://developers.cloudflare.com/workers/framework-guides/web-apps/remix/)
  - [Next.js](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/)
  - [OpenNext adapter](https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/)
  - [Vue](https://developers.cloudflare.com/workers/framework-guides/web-apps/vue/)
  - [RedwoodSDK](https://developers.cloudflare.com/workers/framework-guides/web-apps/redwoodsdk/)
  - [TanStack Start](https://developers.cloudflare.com/workers/framework-guides/web-apps/tanstack-start/)
  - [Microfrontends](https://developers.cloudflare.com/workers/framework-guides/web-apps/microfrontends/)
  - [SvelteKit](https://developers.cloudflare.com/workers/framework-guides/web-apps/sveltekit/)
  - [Vike](https://developers.cloudflare.com/workers/framework-guides/web-apps/vike/)
  - [Foldkit](https://developers.cloudflare.com/workers/framework-guides/web-apps/foldkit/)
  - [fate](https://developers.cloudflare.com/workers/framework-guides/web-apps/fate/)
  - [More guides...](https://developers.cloudflare.com/workers/framework-guides/web-apps/more-web-frameworks/)
    - [Analog](https://developers.cloudflare.com/workers/framework-guides/web-apps/more-web-frameworks/analog/)
    - [Angular](https://developers.cloudflare.com/workers/framework-guides/web-apps/more-web-frameworks/angular/)
    - [Docusaurus](https://developers.cloudflare.com/workers/framework-guides/web-apps/more-web-frameworks/docusaurus/)
    - [Gatsby](https://developers.cloudflare.com/workers/framework-guides/web-apps/more-web-frameworks/gatsby/)
    - [Hono](https://developers.cloudflare.com/workers/framework-guides/web-apps/more-web-frameworks/hono/)
    - [Nuxt](https://developers.cloudflare.com/workers/framework-guides/web-apps/more-web-frameworks/nuxt/)
    - [Qwik](https://developers.cloudflare.com/workers/framework-guides/web-apps/more-web-frameworks/qwik/)
    - [Solid](https://developers.cloudflare.com/workers/framework-guides/web-apps/more-web-frameworks/solid/)
    - [Waku](https://developers.cloudflare.com/workers/framework-guides/web-apps/more-web-frameworks/waku/)
- [Mobile applications](https://developers.cloudflare.com/workers/framework-guides/mobile-apps/)
  - [Expo](https://docs.expo.dev/eas/hosting/reference/worker-runtime/)
- [APIs](https://developers.cloudflare.com/workers/framework-guides/apis/)
  - [FastAPI](https://developers.cloudflare.com/workers/languages/python/packages/fastapi/)
  - [Flask](https://developers.cloudflare.com/workers/languages/python/packages/flask/)
  - [Hono](https://developers.cloudflare.com/workers/framework-guides/web-apps/more-web-frameworks/hono/)
- [Agent Harnesses](https://developers.cloudflare.com/workers/framework-guides/agent-harnesses/)
  - [Pi](https://developers.cloudflare.com/agents/harnesses/pi/)
  - [OpenCode](https://developers.cloudflare.com/agents/harnesses/opencode/)
  - [Claude Code](https://developers.cloudflare.com/agents/harnesses/claude-code/)
  - [Codex](https://developers.cloudflare.com/agents/harnesses/codex/)
  - [Think](https://developers.cloudflare.com/agents/harnesses/think/)
  - [Nanocode](https://developers.cloudflare.com/agents/harnesses/nanocode/)
  - [Exo](https://developers.cloudflare.com/agents/harnesses/exo/)
  - [LangChain](https://developers.cloudflare.com/workers/languages/python/packages/langchain/)

## Environment variables

Workers Builds passes **Build variables and secrets** to your build, deploy, and Preview commands in CI. Your deployed Worker reads its runtime variables from its runtime bindings, for example `env.MY_VAR` in a Worker handler. Setting a value in one place does not automatically set it in the other.

The following table compares build-time and runtime variables:

| Variable scope | Available to | Configured in |
| --- | --- | --- |
| **Build-time variables and secrets** | Build, deploy, and Preview commands in CI, through `$MY_VAR` in a shell or `process.env.MY_VAR` in Node.js (for example, `NODE_OPTIONS` or framework variables such as `VITE_*` and `NEXT_PUBLIC_*`) | Cloudflare dashboard (**Settings** > **Build** > **Build variables and secrets**), [`cf`](https://developers.cloudflare.com/workers/ci-cd/builds/api-reference/#update-build-settings-with-cf), or the [Builds API](https://developers.cloudflare.com/workers/ci-cd/builds/api-reference/#update-build-settings) (`environment_variables`). |
| **Worker runtime variables and secrets** | Your deployed Worker code at request time (`env.MY_VAR` in your Worker handler or imported from `cloudflare:workers`) | `vars` in your [Wrangler configuration file](https://developers.cloudflare.com/workers/wrangler/configuration/) or [`worker.env` in `cloudflare.config.ts`](https://developers.cloudflare.com/cf/projects/cloudflare-config/#declare-bindings). Manage secret values separately or use the dashboard (**Settings** > **Variables and Secrets**). For Previews, configure [Preview settings](https://developers.cloudflare.com/workers/previews/configuration/). |

If both your build step and your deployed Worker require the same value, configure it in both **Build variables and secrets** and your Worker runtime configuration.

### Build variables and secrets

Add build-time environment variables and secrets to make them available to your build, deploy, and Preview commands inside the CI container.

To add build-time environment variables and secrets in the Cloudflare dashboard:

1. In the Cloudflare dashboard, go to the **Workers & Pages** page. [Go to **Workers & Pages** ↗](https://dash.cloudflare.com/?to=/:account/workers-and-pages)
2. In **Overview**, select your Worker.
3. Go to **Settings** > **Build** > **Build variables and secrets**.
4. Add a variable name and value (or mark it as a secret to mask its value in build logs), then select **Save**.

To manage build-time variables and secrets programmatically, update `production_settings.environment_variables` or `previews_base_config.environment_variables` with the [Builds API](https://developers.cloudflare.com/workers/ci-cd/builds/api-reference/#update-build-settings). Set `is_secret` to `true` to mask a value in build logs.

For complete request examples, refer to [Builds API reference](https://developers.cloudflare.com/workers/ci-cd/builds/api-reference/).

### Worker runtime variables and secrets

To pass non-secret values to your deployed Worker (`env.MY_VAR`), declare them in your project configuration. If you use `cf` to deploy, add them to [`worker.env` in `cloudflare.config.ts`](https://developers.cloudflare.com/cf/projects/cloudflare-config/#declare-bindings). If you use Wrangler, add them under `vars`:

```jsonc
{
	"$schema": "./node_modules/wrangler/config-schema.json",
	"name": "my-worker-dev",
	"vars": {
		"API_HOST": "example.com",
		"API_ACCOUNT_ID": "example_user",
		"SERVICE_X_DATA": {
			"URL": "service-x-api.dev.example",
			"MY_ID": 123
		}
	}
}
```

```toml
"$schema" = "./node_modules/wrangler/config-schema.json"
name = "my-worker-dev"

[vars]
API_HOST = "example.com"
API_ACCOUNT_ID = "example_user"

  [vars.SERVICE_X_DATA]
  URL = "service-x-api.dev.example"
  MY_ID = 123
```

Declaring a runtime variable does not make it available to your Workers Builds commands. For sensitive runtime values, use [Secrets](https://developers.cloudflare.com/workers/configuration/secrets/). To manage runtime variables in the dashboard (**Settings** > **Variables and Secrets**) or configure `keep_vars` with Wrangler, refer to [Environment variables](https://developers.cloudflare.com/workers/configuration/environment-variables/) and [Wrangler source of truth](https://developers.cloudflare.com/workers/wrangler/configuration/#source-of-truth). For Preview-specific runtime variables, secrets, and bindings, refer to [Preview settings](https://developers.cloudflare.com/workers/previews/configuration/).

### Default variables

The following system environment variables are injected into the Workers Builds CI container by default (and can be overridden in **Build variables and secrets**):

| Environment Variable | Injected value | Example use-case |
| --- | --- | --- |
| `CI` | `true` | Changing build behaviour when run on CI versus locally |
| `WORKERS_CI` | `1` | Changing build behaviour when run on Workers Builds versus locally |
| `WORKERS_CI_BUILD_UUID` | `<build-uuid-of-current-build>` | Passing the Build UUID along to custom workflows |
| `WORKERS_CI_COMMIT_SHA` | `<sha1-hash-of-current-commit>` | Passing current commit ID to error reporting, for example, Sentry |
| `WORKERS_CI_BRANCH` | `<branch-name-from-push-event>` | Customizing build based on branch, for example, disabling debug logging on `production` |

Was this helpful?

YesNo

## On this page

[![](https://developers.cloudflare.com/_astro/logo.te5VL_aD.svg)Docs](https://developers.cloudflare.com/)

```json
{"@context":"https://schema.org","@type":"TechArticle","@id":"https://developers.cloudflare.com/workers/ci-cd/builds/configuration/#page","headline":"Configuration","description":"Understand the different settings associated with your build.","url":"https://developers.cloudflare.com/workers/ci-cd/builds/configuration/","inLanguage":"en","image":"https://developers.cloudflare.com/workers/ci-cd/builds/configuration/og.png?v=757cd9bbad5852dd","dateModified":"2026-12-09","publisher":{"@type":"Organization","name":"Cloudflare","description":"One platform for your apps, agents, and workforce. Build, secure, and scale without managing infrastructure","url":"https://www.cloudflare.com/","sameAs":["https://github.com/cloudflare","https://www.linkedin.com/company/cloudflare","https://x.com/cloudflare"],"logo":{"@type":"ImageObject","url":"https://developers.cloudflare.com/logo.svg"},"address":{"@type":"PostalAddress","streetAddress":"101 Townsend St","addressLocality":"San Francisco","addressRegion":"CA","postalCode":"94107","addressCountry":"US"},"contactPoint":[{"@type":"ContactPoint","contactType":"Customer Support","url":"https://support.cloudflare.com/","availableLanguage":["English"]},{"@type":"ContactPoint","contactType":"Sales","url":"https://www.cloudflare.com/contact/","availableLanguage":["English"]}]},"isPartOf":{"@type":"WebSite","@id":"https://developers.cloudflare.com/#website","name":"Cloudflare Docs","url":"https://developers.cloudflare.com/"}}
```
