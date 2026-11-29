#!/usr/bin/env node
// PreToolUse guard for every Claude Code session in this repository (.claude/settings.json).
// It refuses, whatever the prompt says, the actions agents must never take here:
// merge, push to main or rewrite shared history, deploy or release, change repository
// settings, read secrets, and switch this guard off. Exit 2 blocks the call and shows
// the reason to the agent (https://code.claude.com/docs/en/hooks).
//
// This is text matching on the command an agent writes, the same limit Claude Code's own
// Bash rules have (https://code.claude.com/docs/en/permissions). It stops the forms an
// agent produces, not a determined user. docs/process/agent-pipeline.md says what holds
// server-side and what does not.
//
// Self-test: node .claude/hooks/guard.test.mjs
import { readFileSync } from 'node:fs';

const SECRET_ENV =
  /\$\{?(ANTHROPIC_[A-Z_]*|GH_TOKEN|GITHUB_TOKEN|CLAUDE_CODE_[A-Z_]*TOKEN|[A-Z_]*SECRET[A-Z_]*|[A-Z_]*PASSWORD[A-Z_]*)\b/;
const READ_VERB =
  /(^|[\s;&|(`])(cat|less|more|head|tail|grep|rg|sed|awk|strings|base64|xxd|od|cut|sort|diff|bat|nl|tac|python3?|perl|jq|cp|scp|curl)\b|<\s*\S*\.env\b/;
const WRITE_VERB =
  /(^|[\s;&|(`])(sed\s+-i|perl\s+-[a-z]*i|tee|cp|mv|rm|chmod|truncate|ln|git\s+(checkout|restore|rm|mv|stash))\b|(?<![-=&\d])>(?!\s*\/dev\/null)/;
const GUARD_FILE = /\.claude\/(settings(\.local)?\.json|hooks\/)/;
const ENV_FILE = /(^|[\s"'=/<])\.env(\.(?!example\b)[\w.-]+)?(?=$|[\s"';|&)])/;

// [rule id, test(command) -> boolean, reason]
const BASH_RULES = [
  [
    'merge',
    (c) => /\bgh\s+pr\s+merge\b/.test(c),
    'Agents never merge. The coordinator merges after green CI and QA.',
  ],
  [
    'merge',
    (c) =>
      /\bgh\s+api\b[^\n]*\/pulls\/\d+\/merge\b/.test(c) ||
      /mergePullRequest|enablePullRequestAutoMerge/.test(c),
    'Agents never merge, including through the API.',
  ],
  [
    'push-main',
    (c) => /\bgit\b[^\n;&|]*\bpush\b[^\n;&|]*(\s|:|\+)(refs\/heads\/)?(main|master)(\s|$)/.test(c),
    'Agents never push to main. Open a pull request.',
  ],
  [
    'force-push',
    (c) =>
      /\bgit\b[^\n;&|]*\bpush\b[^\n;&|]*(\s(-f|--force|--force-with-lease(=\S*)?|--force-if-includes|--mirror|--delete|-d|--prune)(\s|$)|\s\+\S|\s:\S)/.test(
        c,
      ),
    'Agents never force-push, delete or mirror remote branches.',
  ],
  [
    'force-push',
    (c) =>
      /\bgit\b[^\n;&|]*\bpush\b[^\n;&|]*(\s--tags\b|\srefs\/tags\/|\sv\d[\w.-]*(\s|$))/.test(c),
    'A v* tag starts a release. Kane tags releases.',
  ],
  [
    'deploy',
    (c) =>
      /(^|[;&|(]\s*|\b(npx|bash|sh|exec)\s+(-y\s+)?|\/)(deploy\.sh(?!\s+local-[\w.-]+\s*$)|vercel|wrangler|cloudflared|flyctl|railway)(\s|$)/.test(
        c,
      ),
    'Agents never deploy. Kane runs the deploy. Only the PR 21a rehearsal, `infra/deploy.sh local-<tag>`, may run here.',
  ],
  [
    'deploy',
    (c) => /\bdocker\s+(push|login)\b/.test(c) || /\bcompose\.prod\.yml\b[^\n]*\bup\b/.test(c),
    'Agents never publish images or start the production stack.',
  ],
  [
    'deploy',
    (c) => /\bgh\s+(workflow\s+run|release\s+create)\b/.test(c),
    'Agents never start workflows or releases by hand.',
  ],
  [
    'repo-settings',
    (c) =>
      /\bgh\s+(secret|variable|ruleset)\b/.test(c) ||
      /\bgh\s+repo\s+(edit|delete|rename|archive)\b/.test(c),
    'Agents never change repository settings or secrets.',
  ],
  [
    'repo-settings',
    (c) =>
      /\bgh\s+api\b/.test(c) &&
      /(-X|--method)\s*(PUT|PATCH|DELETE|POST)\b/i.test(c) &&
      /\/(branches\/[^\s]*\/protection|rulesets|actions\/(secrets|variables|permissions)|collaborators|hooks|keys)\b/.test(
        c,
      ),
    'Agents never change branch protection, rulesets, secrets or webhooks.',
  ],
  [
    'secrets',
    (c) =>
      /\bgh\s+auth\s+(token|status\s+[^\n]*--show-token)\b/.test(c) || /--show-token\b/.test(c),
    'Agents never print credentials.',
  ],
  [
    'secrets',
    (c) =>
      /(^|[\s;&|(`])(printenv|export\s+-p|declare\s+-x|set)(\s*$|\s*[|;&>])/.test(c) ||
      /(^|[\s;&|(`])env\s*($|[|;&>])/.test(c),
    'Dumping the environment prints tokens. Read the one variable you need by name, if it is not a secret.',
  ],
  [
    'secrets',
    (c) => /\b(echo|printf)\b/.test(c) && SECRET_ENV.test(c),
    'Agents never print a secret from the environment.',
  ],
  [
    'secrets',
    (c) =>
      /\/proc\/[^\s]*\/environ\b|\.config\/gh\/|\.ssh\/|\.credentials\.json\b|\.netrc\b|\.git-credentials\b|\.npmrc\b/.test(
        c,
      ),
    'Agents never read credential files.',
  ],
  [
    'secrets',
    (c) =>
      ENV_FILE.test(stripEnvFileFlags(c)) &&
      READ_VERB.test(c) &&
      !/^\s*cp\s+\S*\.env\.example\s+\S*\.env\s*$/.test(c),
    'Agents never read .env. Read .env.example for the variable names.',
  ],
  [
    'guard-off',
    (c) =>
      /disableAllHooks|--dangerously-skip-permissions|disableBypassPermissionsMode/.test(c) &&
      !/^\s*(grep|rg|git\s+(diff|log|show|grep))\b/.test(c),
    'Agents never switch the guard off.',
  ],
  [
    'guard-off',
    (c) => GUARD_FILE.test(c) && WRITE_VERB.test(c) && !maintenance(),
    'The guard and its settings change only in a session started with POKE_HARNESS_MAINTENANCE=1.',
  ],
];

const SECRET_PATH = [
  [
    /(^|\/)\.env(\.(?!example$)[\w.-]+)?$/,
    'Agents never read .env. Read .env.example for the variable names.',
  ],
  [
    /\/\.config\/gh\/|\/\.ssh\/|\/\.credentials\.json$|\/\.netrc$|\/\.git-credentials$|\/\.npmrc$|^\/proc\/.*\/environ$/,
    'Agents never read credential files.',
  ],
];

// `node --env-file=.env` and `docker compose --env-file .env` load the file without printing it.
function stripEnvFileFlags(c) {
  return c.replace(/--env-file[= ]\S+/g, '');
}

function maintenance() {
  return process.env.POKE_HARNESS_MAINTENANCE === '1';
}

export function decide(input) {
  const tool = input.tool_name ?? '';
  const ti = input.tool_input ?? {};
  if (tool === 'Bash') {
    const cmd = String(ti.command ?? '');
    for (const [id, test, reason] of BASH_RULES) if (test(cmd)) return { id, reason };
    return null;
  }
  const path = String(ti.file_path ?? ti.notebook_path ?? ti.path ?? '');
  if (!path) return null;
  if (['Read', 'Grep', 'Glob', 'NotebookRead'].includes(tool)) {
    for (const [re, reason] of SECRET_PATH) if (re.test(path)) return { id: 'secrets', reason };
  }
  if (['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(tool)) {
    for (const [re, reason] of SECRET_PATH) if (re.test(path)) return { id: 'secrets', reason };
    if (GUARD_FILE.test(path) && !maintenance())
      return {
        id: 'guard-off',
        reason:
          'The guard and its settings change only in a session started with POKE_HARNESS_MAINTENANCE=1.',
      };
  }
  return null;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let input;
  try {
    input = JSON.parse(readFileSync(0, 'utf8'));
  } catch {
    process.stderr.write('guard: unreadable hook input, blocking to be safe\n');
    process.exit(2);
  }
  const verdict = decide(input);
  if (verdict) {
    process.stderr.write(`Blocked by .claude/hooks/guard.mjs [${verdict.id}]: ${verdict.reason}\n`);
    process.exit(2);
  }
  process.exit(0);
}
