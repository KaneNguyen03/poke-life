---
agent:
  instructions: "Use this search API to find relevant content across this site with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown."
  endpoint: "https://developers.cloudflare.com/.well-known/search?q={query}"
  method: "GET"
  documentation: "https://developers.cloudflare.com/ai-search/how-to/search-for-agents/"
description: Use Workers Builds to integrate with Git and automatically build and deploy your Worker when pushing a change
title: Builds
image: https://developers.cloudflare.com/workers/ci-cd/builds/og.png?v=e9f386e1edcba7e0
---

[Skip to content](#main-content)

> Documentation Index  
> Fetch the complete documentation index at: https://developers.cloudflare.com/workers/llms.txt  
> Use this file to discover all available pages before exploring further.

# Builds

The Cloudflare [Git integration](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/) lets you connect a new or existing Worker to a repository hosted by Artifacts, GitHub, or GitLab, enabling automated builds and deployments for your Worker on push.

## Get started

To connect a repository hosted in Artifacts, refer to the [Artifacts integration](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/artifacts-integration/).

### Connect a new Worker

To create a new Worker and connect it to a repository:

1. In the Cloudflare dashboard, go to the **Workers & Pages** page. [Go to **Workers & Pages** ↗](https://dash.cloudflare.com/?to=/:account/workers-and-pages)
2. Select **Create application**.
3. Select **Artifacts**, **GitHub**, or **GitLab**.
4. If prompted, authenticate with your Git provider.
5. Select the repository you want to import from the list. You can also use the search bar to narrow the results.
6. Configure your project and select **Save and Deploy**.
7. Preview your Worker at its provided [`workers.dev`](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/) subdomain.

### Connect an existing Worker

To connect an existing Worker to a GitHub or GitLab repository:

1. In the Cloudflare dashboard, go to the **Workers & Pages** page. [Go to **Workers & Pages** ↗](https://dash.cloudflare.com/?to=/:account/workers-and-pages)
2. Select the Worker you want to connect to a repository.
3. Select **Settings** and then **Builds**.
4. Select **Connect** and follow the prompts to connect the repository to your Worker and configure your [build settings](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/).
5. Push a commit to your Git repository to trigger a build and deploy to your Worker.

Caution

When connecting a repository to a Workers project, the Worker name in the Cloudflare dashboard must match the `name` in the Wrangler configuration file in the specified root directory, or the build will fail. This ensures that the Worker deployed from the repository is consistent with the Worker registered in the Cloudflare dashboard. For details, see [Workers name requirement](https://developers.cloudflare.com/workers/ci-cd/builds/troubleshoot/#workers-name-requirement).

## Automatic project configuration

When you connect a repository that does not have a Wrangler configuration file, [autoconfig](https://developers.cloudflare.com/workers/framework-guides/automatic-configuration/) runs to detect your framework and create a [pull request](https://developers.cloudflare.com/workers/ci-cd/builds/automatic-prs/) to configure your project for Cloudflare Workers.

Artifacts does not provide this automatic pull request workflow. Prepare the source code and project configuration before you connect an Artifacts repository.

1. Autoconfig detects your framework and generates the necessary configuration
2. A pull request is created in your repository with the necessary configuration changes
3. A preview deployment is generated so you can test before merging
4. Once you merge the PR, your project is ready for deployment

For details about supported frameworks and what files are created, refer to [Deploy an existing project](https://developers.cloudflare.com/workers/framework-guides/automatic-configuration/). For details about the PRs created, refer to [Automatic pull requests](https://developers.cloudflare.com/workers/ci-cd/builds/automatic-prs/).

## View build and Preview URL

You can monitor a build's status and its build logs by navigating to **View build history** at the bottom of the **Deployments** tab of your Worker. Builds and their build logs are retained for 90 days after they finish. Refer to [Limits & pricing](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/).

A successful build produces different output depending on the branch:

- Production branch builds create a new [version](https://developers.cloudflare.com/workers/versions-and-deployments/) under Version History. If the build is configured to deploy, that version is promoted to the Active Deployment.
- Preview builds create or update a [Preview](https://developers.cloudflare.com/workers/previews/). Preview builds run for branches that are not your production branch. Find the Preview URL in the **Previews** section of your Worker. Supported external providers can also post the URL as a pull request comment.

To configure Preview settings such as variables, secrets, bindings, custom domains, or resource isolation, refer to [Previews](https://developers.cloudflare.com/workers/previews/).

Builds, versions, deployments, Previews

Previews are not Worker versions, active deployments, or gradual deployments. A Preview URL serves the latest deployment for one Preview.

## Workers with Containers

For Workers that use [Containers](https://developers.cloudflare.com/containers/), use `wrangler deploy` on the production branch so container images and container instances can update. If you configure preview builds to run `wrangler versions upload`, container images and container instances will not update. Refer to [Deploy Containers](https://developers.cloudflare.com/containers/guides/deploy/#before-production).

## Disconnecting builds

To disconnect a Worker from a repository:

1. In the Cloudflare dashboard, go to the **Workers & Pages** page. [Go to **Workers & Pages** ↗](https://dash.cloudflare.com/?to=/:account/workers-and-pages)
2. Select the Worker you want to disconnect from a repository.
3. Select **Settings** and then **Builds**.
4. Select **Disconnect**.

If you want to switch to a different repository for your Worker, you must first disable builds, then reconnect to select the new repository.

To disable automatic deployments while still allowing builds to run automatically and save as [versions](https://developers.cloudflare.com/workers/versions-and-deployments/) (without promoting them to an active deployment), update your deploy command to: `npx wrangler versions upload`.

Note

Builds that run `wrangler versions upload` create Worker versions and [Version URLs](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/). Version URLs use the resources configured for that Worker version. They are different from [Previews](https://developers.cloudflare.com/workers/previews/), which are branch-oriented and can use Preview-specific settings.

Was this helpful?

YesNo

## On this page

[![](https://developers.cloudflare.com/_astro/logo.te5VL_aD.svg)Docs](https://developers.cloudflare.com/)

```json
{"@context":"https://schema.org","@type":"TechArticle","@id":"https://developers.cloudflare.com/workers/ci-cd/builds/#page","headline":"Builds","description":"Use Workers Builds to integrate with Git and automatically build and deploy your Worker when pushing a change","url":"https://developers.cloudflare.com/workers/ci-cd/builds/","inLanguage":"en","image":"https://developers.cloudflare.com/workers/ci-cd/builds/og.png?v=e9f386e1edcba7e0","dateModified":"2026-10-28","publisher":{"@type":"Organization","name":"Cloudflare","description":"One platform for your apps, agents, and workforce. Build, secure, and scale without managing infrastructure","url":"https://www.cloudflare.com/","sameAs":["https://github.com/cloudflare","https://www.linkedin.com/company/cloudflare","https://x.com/cloudflare"],"logo":{"@type":"ImageObject","url":"https://developers.cloudflare.com/logo.svg"},"address":{"@type":"PostalAddress","streetAddress":"101 Townsend St","addressLocality":"San Francisco","addressRegion":"CA","postalCode":"94107","addressCountry":"US"},"contactPoint":[{"@type":"ContactPoint","contactType":"Customer Support","url":"https://support.cloudflare.com/","availableLanguage":["English"]},{"@type":"ContactPoint","contactType":"Sales","url":"https://www.cloudflare.com/contact/","availableLanguage":["English"]}]},"isPartOf":{"@type":"WebSite","@id":"https://developers.cloudflare.com/#website","name":"Cloudflare Docs","url":"https://developers.cloudflare.com/"}}
```
