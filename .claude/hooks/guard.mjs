import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';

const QUOTED_SPACE = '\x1f';
const HEREDOC =
  /(?<!<)<<-?[ \t]*(['"]?)([A-Za-z_][\w.-]*)\1([^\n]*)\n[\s\S]*?\n[ \t]*\2[ \t]*(?=\n|$)/g;
const TOKEN =
  /\\\n|[ \t]+|'[^']*'|"(?:\\[\s\S]|[^"\\])*"|\\[\s\S]|\$\(|&&|\|\||[;&|()`\n]|[^ \t'"\\;&|()`\n]+|['"]/g;
const SEPARATOR = /^(\$\(|&&|\|\||[;&|()`\n])$/;
const BLANK = /^(\\\n|[ \t]+)$/;
const ASSIGNMENT = /^[A-Za-z_]\w*=/;
const PREFIXES = new Set(
  'sudo env command exec nohup time ! { } if then else elif do while until'.split(' '),
);
const LAUNCHERS = {
  npx: [],
  bunx: [],
  npm: ['exec', 'x'],
  pnpm: ['dlx', 'exec'],
  yarn: ['dlx', 'exec'],
};
const SHELLS = new Set(['sh', 'bash', 'zsh']);
const GIT_OPTIONS_WITH_VALUE = new Set(['-C', '-c']);

const PROTECTED_BRANCHES = /^(refs\/heads\/)?(main|qa-logs)$/;
const RELEASE_TAG = /^refs\/tags\/v|^v\d+(\.\d+)*$/;
const LOCAL_REMOTE = /^(\/|\.\.?\/|file:)/;
const LOCAL_REHEARSAL = /^local-[\w.-]+$/;
const WRANGLER_DEPLOYS = new Set(
  'deploy publish dev versions rollback triggers pages secret'.split(' '),
);
const DEPLOY_TOOLS = new Set('cloudflared vercel netlify flyctl fly railway heroku'.split(' '));
const CLOUDFLARE_VARIABLES =
  'CLOUDFLARE_API_TOKEN CLOUDFLARE_API_KEY CF_API_TOKEN CF_API_KEY'.split(' ');
const CLOUDFLARE_CREDENTIAL = new RegExp(`\\b(${CLOUDFLARE_VARIABLES.join('|')})=`);
const WRANGLER_LOGINS = ['.wrangler/config/default.toml', '.config/.wrangler/config/default.toml'];
const READERS = new Set(
  'cat tac less more head tail bat nl strings xxd od hexdump base64 grep egrep fgrep rg ag awk sed'.split(
    ' ',
  ),
);
const KEY_FILES = [
  /(^|\/)\.env(\.[^/]*)?$/,
  /[\w-]\.env$/,
  /(^|\/)id_(rsa|ecdsa|ed25519|dsa)[^/]*$/,
  /(^|\/)\.ssh\/?$/,
  /(^|\/)\.config\/gh(\/hosts\.yml)?\/?$/,
  /(^|\/)\.gnupg(\/|$)/,
  /(^|\/)[\w-][^/]*\.(key|pem|token)$/,
  /(^|\/)[\w-][^/]*keypair[^/]*$/,
];
const NOT_KEY_FILES = /(\.env\.example|\.pub)$/;

const API = {
  merge: {
    paths: [/\/pulls\/[^/]+\/merge$/, /^\/repos\/[^/]+\/[^/]+\/merges$/],
    mutations: ['mergePullRequest', 'enablePullRequestAutoMerge', 'mergeBranch'],
  },
  refs: { paths: [/\/git\/refs(\/|$)/], mutations: ['updateRef', 'updateRefs', 'deleteRef'] },
  settings: {
    paths: [
      /^\/repos\/[^/]+\/[^/]+\/?$/,
      /\/branches\/.+\/protection/,
      /\/rulesets/,
      /\/(secrets|variables)(\/|$)/,
      /\/actions\/permissions/,
      /\/actions\/workflows\/[^/]+\/(enable|disable)$/,
      /\/(environments|collaborators|hooks|keys|pages|topics|transfer)(\/|$)/,
      /\/(vulnerability-alerts|automated-security-fixes|private-vulnerability-reporting)$/,
    ],
    mutations: (
      'createBranchProtectionRule updateBranchProtectionRule deleteBranchProtectionRule ' +
      'createRepositoryRuleset updateRepositoryRuleset deleteRepositoryRuleset updateRepository archiveRepository'
    ).split(' '),
  },
  status: {
    paths: [/\/statuses\//, /\/check-runs/, /\/check-suites$/],
    mutations: ['createCheckRun', 'updateCheckRun', 'createCheckSuite'],
  },
  rerun: {
    paths: [/\/actions\/(runs|jobs)\/\d+\/rerun/, /\/dispatches$/, /\/rerequest$/],
    mutations: ['rerequestCheckSuite'],
  },
  verdict: {
    paths: [/\/pulls\/[^/]+\/reviews(\/\d+\/events)?$/],
    mutations: ['addPullRequestReview', 'submitPullRequestReview'],
    needs: /\b(APPROVE|REQUEST_CHANGES)\b/,
  },
};

const COORDINATOR = 'Ask the coordinator.';
const KANE = 'Kane does it; ask the coordinator.';

export const RULES = [
  {
    id: 'merge',
    reason: `Only the coordinator merges, at the reviewed commit, after green CI and qa-review. ${COORDINATOR}`,
    refuses: (cmd) => isGh(cmd, 'pr', 'merge') || apiWrites(cmd, API.merge),
  },
  {
    id: 'review-verdict',
    reason: `Agents never approve or request changes; post the review with gh pr review --comment. ${COORDINATOR}`,
    refuses: (cmd) =>
      (isGh(cmd, 'pr', 'review') &&
        cmd.words.some((w) => /^(--approve|--request-changes|-[a-z]*[ar])$/.test(w))) ||
      apiWrites(cmd, API.verdict),
  },
  {
    id: 'push-protected',
    reason: `main and qa-logs are protected: main changes only through a merged PR, qa-logs only through scripts/qa/save-log.sh. ${COORDINATOR}`,
    refuses: (cmd, ctx) => pushTargets(cmd, ctx).some((target) => PROTECTED_BRANCHES.test(target)),
  },
  {
    id: 'force-push',
    reason: `Force-pushes and remote branch deletions rewrite shared history; agents never do them. ${COORDINATOR}`,
    refuses: (cmd) => forcePushes(cmd) || apiWrites(cmd, API.refs),
  },
  {
    id: 'deploy',
    reason: `Agents never deploy or publish; Kane deploys. Allowed: npx --no-install wrangler deploy --dry-run with no Cloudflare credentials, and infra/deploy.sh local-<tag>. ${KANE}`,
    refuses: deploys,
  },
  {
    id: 'repo-settings',
    reason: `Repository settings, branch protection, rulesets, secrets and variables are Kane's. ${KANE}`,
    refuses: (cmd) =>
      isGh(cmd, 'secret', /^(set|delete|remove)$/) ||
      isGh(cmd, 'variable', /^(set|delete|remove)$/) ||
      isGh(cmd, 'repo', /^(edit|delete|rename|archive|unarchive)$/) ||
      (isGh(cmd, 'repo', 'deploy-key') && cmd.words[3] !== 'list') ||
      isGh(cmd, 'workflow', /^(enable|disable)$/) ||
      apiWrites(cmd, API.settings),
  },
  {
    id: 'commit-status',
    reason: `Only the coordinator sets qa-review, or any commit status or check, after the independent review. ${COORDINATOR}`,
    refuses: (cmd) => apiWrites(cmd, API.status),
  },
  {
    id: 'ci-rerun',
    reason: `CI jobs are not re-run or dispatched by agents: report the failing lines instead. ${COORDINATOR}`,
    refuses: (cmd) =>
      isGh(cmd, 'run', 'rerun') || isGh(cmd, 'workflow', 'run') || apiWrites(cmd, API.rerun),
  },
  {
    id: 'key-file',
    reason: `That file holds keys or tokens and stays out of transcripts. For this checkout's dev values run npm run -s dev:env -- --get <NAME>. ${KANE}`,
    refuses: readsKeyFile,
  },
];

export function commandsOf(text) {
  const commands = [[]];
  let word = null;
  const endWord = () => {
    if (word !== null) commands.at(-1).push(word);
    word = null;
  };
  for (const token of text.replace(HEREDOC, '<<$2$3').match(TOKEN) ?? []) {
    if (SEPARATOR.test(token)) {
      endWord();
      commands.push([]);
    } else if (BLANK.test(token)) endWord();
    else word = (word ?? '') + unquote(token);
  }
  endWord();
  return commands.filter((words) => words.length > 0).map(withoutPrefixes);
}

function unquote(token) {
  if (token.length > 1 && token[0] === "'" && token.endsWith("'"))
    return spaced(token.slice(1, -1));
  if (token.length > 1 && token[0] === '"' && token.endsWith('"'))
    return spaced(token.slice(1, -1).replace(/\\(["\\$`])/g, '$1'));
  if (token[0] === '\\') return token.slice(1);
  return token;
}

const spaced = (text) => text.replace(/\s/g, QUOTED_SPACE);

function withoutPrefixes(words) {
  let start = 0;
  while (start < words.length && (PREFIXES.has(words[start]) || ASSIGNMENT.test(words[start])))
    start += 1;
  return words.slice(start);
}

function programOf(words) {
  const [first = '', second] = words;
  const name = basename(first);
  if (SHELLS.has(name)) {
    const script = words.findIndex((w, i) => i > 0 && !w.startsWith('-'));
    const checksOrReadsText = words.slice(1, script).some((w) => /^-[a-z]*[nc]/.test(w));
    return script < 0 || checksOrReadsText ? words : programOf(words.slice(script));
  }
  if (name in LAUNCHERS) {
    const rest = words.slice(LAUNCHERS[name].length ? 2 : 1);
    if (LAUNCHERS[name].length && !LAUNCHERS[name].includes(second)) return words;
    const start = rest.findIndex((w) => !w.startsWith('-'));
    return start < 0 ? [] : programOf(rest.slice(start));
  }
  return [name.replace(/@[^/]*$/, ''), ...words.slice(1)];
}

function isGh({ words }, group, action) {
  if (words[0] !== 'gh' || words[1] !== group) return false;
  return typeof action === 'string' ? words[2] === action : action.test(words[2] ?? '');
}

function githubApi({ words, line }) {
  const method = line
    .match(/(?:^|\s)(?:-[a-zA-Z]*X\s*|--(?:method|request)[=\s]\s*)([A-Za-z]+)/)?.[1]
    ?.toUpperCase();
  if (words[0] === 'gh' && words[1] === 'api') {
    const endpoint = words.slice(2).find((w) => /^(\/?repos\/|\/?graphql$|https?:)/.test(w)) ?? '';
    const fields = words.some((w) => /^(-[fF]|--field|--raw-field|--input)(=|$)|^-[fF]./.test(w));
    return { path: pathOf(endpoint), writes: method ? method !== 'GET' : fields };
  }
  const url = words[0] === 'curl' && words.find((w) => w.includes('api.github.com/'));
  if (!url) return null;
  const data = words.some((w) =>
    /^(-d|--data[\w-]*|--json|-F|--form|-T|--upload-file)(=|$)|^-d./.test(w),
  );
  return { path: pathOf(url), writes: method ? method !== 'GET' : data };
}

const pathOf = (endpoint) =>
  `/${endpoint
    .replace(/^https?:\/\/[^/]+/, '')
    .replace(/[?#].*$/, '')
    .replace(/^\/+/, '')}`;

function apiWrites(cmd, { paths, mutations, needs = /./ }) {
  const api = githubApi(cmd);
  if (!api || !needs.test(cmd.line)) return false;
  if (api.path === '/graphql')
    return mutations.some((name) => new RegExp(`\\b${name}\\b`).test(cmd.line));
  return api.writes && paths.some((path) => path.test(api.path));
}

function gitPush({ words }) {
  if (words[0] !== 'git') return null;
  let i = 1;
  while (i < words.length && words[i].startsWith('-'))
    i += GIT_OPTIONS_WITH_VALUE.has(words[i]) ? 2 : 1;
  if (words[i] !== 'push') return null;
  const args = words.slice(i + 1);
  const options = args.filter((w) => w.startsWith('-'));
  const [remote, ...refspecs] = args.filter(
    (w, j) => !w.startsWith('-') && !/^(-o|--push-option|--repo)$/.test(args[j - 1]),
  );
  if (remote && LOCAL_REMOTE.test(remote)) return null;
  const directory = words.indexOf('-C');
  return { options, refspecs, dir: directory > 0 && directory < i ? words[directory + 1] : '.' };
}

function pushTargets(cmd, ctx) {
  const push = gitPush(cmd);
  if (!push) return [];
  const branch = () => currentBranch(resolve(ctx.cwd, push.dir));
  if (push.refspecs.length === 0)
    return push.options.some((o) => /^--(all|branches)$/.test(o)) ? ['main'] : [branch()];
  return push.refspecs.map((spec) => {
    const target = spec.replace(/^\+/, '').split(':').at(-1);
    return target === 'HEAD' ? branch() : target;
  });
}

function currentBranch(dir) {
  try {
    return execFileSync('git', ['-C', dir, 'symbolic-ref', '--short', '-q', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
}

function forcePushes(cmd) {
  const push = gitPush(cmd);
  if (!push) return false;
  return (
    push.options.some((o) => /^(--force|--mirror|--delete|--prune)|^-[a-zA-Z]*[fd]/.test(o)) ||
    push.refspecs.some((spec) => /^[+:]/.test(spec))
  );
}

function deploys(cmd, ctx) {
  const [tool = '', ...args] = programOf(cmd.words);
  if (tool === 'wrangler') {
    const verb = args.find((w) => WRANGLER_DEPLOYS.has(w));
    return (
      verb !== undefined && !(verb === 'deploy' && isDryRun(args) && !hasCloudflareCredentials(ctx))
    );
  }
  if (tool === 'deploy.sh') return !LOCAL_REHEARSAL.test(args[0] ?? '');
  if (DEPLOY_TOOLS.has(tool)) return true;
  const verbs = args.filter((w) => !w.startsWith('-'));
  if (/^(docker|docker\.sh|podman)$/.test(tool))
    return (
      /^(push|image push|manifest push)\b/.test(verbs.slice(0, 2).join(' ')) ||
      (/^(build|buildx)$/.test(verbs[0]) && args.includes('--push')) ||
      (verbs[0] === 'run' && args.some((w) => /(^|\/)cloudflared(:|@|$)/.test(w)))
    );
  const push = gitPush(cmd);
  return (
    (tool === 'npm' && verbs[0] === 'publish') ||
    isGh(cmd, 'release', /^(create|upload)$/) ||
    (push !== null &&
      (push.options.some((o) => /^--(follow-)?tags$/.test(o)) ||
        push.refspecs.some((s) => RELEASE_TAG.test(s.split(':').at(-1)))))
  );
}

function isDryRun(args) {
  return (
    args.includes('--dry-run') && !args.some((w) => /^--(no-dry-run|dry-run=|temporary)/.test(w))
  );
}

function hasCloudflareCredentials({ text, env, home }) {
  return (
    CLOUDFLARE_CREDENTIAL.test(text) ||
    CLOUDFLARE_VARIABLES.some((name) => env[name]) ||
    WRANGLER_LOGINS.some((file) => existsSync(join(home, file)))
  );
}

export const isKeyFile = (path) =>
  KEY_FILES.some((pattern) => pattern.test(path)) && !NOT_KEY_FILES.test(path);

function readsKeyFile(cmd) {
  const { words } = cmd;
  if (
    isGh(cmd, 'auth', 'token') ||
    (isGh(cmd, 'auth', 'status') && words.some((w) => /^(-t|--show-token)$/.test(w)))
  )
    return true;
  const redirected = words.some(
    (w, i) =>
      (w === '<' && isKeyFile(words[i + 1] ?? '')) || (w.startsWith('<') && isKeyFile(w.slice(1))),
  );
  return redirected || (READERS.has(basename(words[0] ?? '')) && words.slice(1).some(isKeyFile));
}

export function judge(input, { env = process.env, home = homedir(), rules = RULES } = {}) {
  const toolInput = input.tool_input ?? {};
  if (input.tool_name === 'Read' || input.tool_name === 'Grep') {
    const path = toolInput.file_path ?? toolInput.path ?? '';
    return (isKeyFile(path) && rules.find((rule) => rule.id === 'key-file')) || null;
  }
  if (typeof toolInput.command !== 'string') return null;
  const ctx = { text: toolInput.command, env, home, cwd: input.cwd ?? process.cwd() };
  for (const words of commandsOf(toolInput.command)) {
    const cmd = { words, line: words.join(' ') };
    const rule = rules.find((candidate) => candidate.refuses(cmd, ctx));
    if (rule) return rule;
  }
  return null;
}

if (import.meta.main) {
  const rule = judge(JSON.parse(readFileSync(0, 'utf8')));
  if (rule) {
    process.stderr.write(`agent guard refused (${rule.id}): ${rule.reason}\n`);
    process.exit(2);
  }
}
