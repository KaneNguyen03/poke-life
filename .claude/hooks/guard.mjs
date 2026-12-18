import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';

const QUOTED_SPACE = '\x1f';
const SUBSTITUTED = '$()';
const HEREDOC_START = /(?<!<)<<(?!<)-?[ \t]*\\?(['"]?)([A-Za-z_][\w.-]*)\1/g;
const TOKEN =
  /\\\n|[ \t]+|'[^']*'|"(?:\\[\s\S]|[^"\\])*"|\\[\s\S]|\$\(|&&|\|\||[;&|()`\n]|(?<=^|[\s;&|()`])#[^\n]*|(?:[^ \t'"\\;&|()`\n$]|\$(?!\())+|['"]/g;
const SEPARATOR = /^(&&|\|\||[;&|\n])$/;
const BLANK = /^(\\\n|[ \t]+|#[^\n]*)$/;
const ASSIGNMENT = /^[A-Za-z_]\w*=/;
const KEYWORDS = new Set('! { } if then else elif do while until'.split(' '));
const RUNNERS = {
  sudo: ['-u', '-g'],
  env: ['-u', '-C'],
  nice: ['-n'],
  ionice: ['-c', '-n'],
  timeout: ['-s', '-k'],
  watch: ['-n'],
  stdbuf: [],
  nohup: [],
  time: [],
  command: [],
  exec: [],
};
const LAUNCHERS = {
  npx: [],
  bunx: [],
  pnpx: [],
  npm: ['exec', 'x'],
  bun: ['x'],
  pnpm: null,
  yarn: null,
};
const LAUNCHER_OPTIONS_WITH_VALUE = /^(-w|--workspace|--prefix|-p|--package|-c|--call)$/;
const SHELLS = new Set(['sh', 'bash', 'zsh', 'source', '.']);
const GIT_OPTIONS_WITH_VALUE = new Set(['-C', '-c']);

const PROTECTED_BRANCHES = /^(refs\/)?(heads\/)?(main|qa-logs)$/;
const RELEASE_TAG = /^refs\/tags\/v|^v\d+(\.\d+)*$/;
const LOCAL_REMOTE = /^(\/|\.\.?\/|file:)/;
const LOCAL_REHEARSAL = /^local-/;
const WRANGLER_DEPLOYS = new Set(
  'deploy publish dev versions rollback triggers pages secret delete'.split(' '),
);
const WRANGLER_OPTIONS_WITH_VALUE = /^(-e|--env|-c|--config|--cwd|--name|--outdir|--log-level)$/;
const DEPLOY_TOOLS = new Set('cloudflared vercel netlify flyctl fly railway heroku'.split(' '));
const CLOUDFLARE_IMAGE = /^((docker\.io\/)?cloudflare\/)?cloudflared(:|@|$)/;
const CLOUDFLARE_VARIABLES =
  'CLOUDFLARE_API_TOKEN CLOUDFLARE_API_KEY CF_API_TOKEN CF_API_KEY'.split(' ');
const WRANGLER_LOGINS = ['.wrangler/config/default.toml', '.config/.wrangler/config/default.toml'];
const READERS = new Set(
  'cat tac less more head tail bat nl strings xxd od hexdump base64 diff grep egrep fgrep rg ag awk sed'.split(
    ' ',
  ),
);
const PATTERN_FIRST = new Set('grep egrep fgrep rg ag awk sed'.split(' '));
const PATTERN_OPTION = /^(-[a-zA-Z]*[ef]|--(regexp|file|expression))/;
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
      /^\/repos\/[^/]+\/[^/]+$/,
      /\/branches\/.+\/(protection|rename)/,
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
    paths: [/\/actions\/(runs|jobs)\/[^/]+\/rerun/, /\/dispatches$/, /\/rerequest$/],
    mutations: ['rerequestCheckSuite'],
  },
  verdict: {
    paths: [/\/pulls\/[^/]+\/reviews(\/[^/]+\/events)?$/],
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
    refuses: (cmd, ctx) => isGh(cmd, 'pr', 'merge') || apiWrites(cmd, ctx, API.merge),
  },
  {
    id: 'review-verdict',
    reason: `Agents never approve or request changes; post the review with gh pr review --comment. ${COORDINATOR}`,
    refuses: (cmd, ctx) =>
      (isGh(cmd, 'pr', 'review') &&
        cmd.words.some((w) => /^(--approve|--request-changes|-[a-z]*[ar])$/.test(w))) ||
      apiWrites(cmd, ctx, API.verdict),
  },
  {
    id: 'push-protected',
    reason: `main and qa-logs are protected: main changes only through a merged PR, qa-logs only through scripts/qa/save-log.sh. ${COORDINATOR}`,
    refuses: (cmd, ctx) => pushTargets(cmd, ctx).some((target) => PROTECTED_BRANCHES.test(target)),
  },
  {
    id: 'force-push',
    reason: `Force-pushes and remote branch deletions rewrite shared history; agents never do them. ${COORDINATOR}`,
    refuses: (cmd, ctx) => forcePushes(cmd) || apiWrites(cmd, ctx, API.refs),
  },
  {
    id: 'deploy',
    reason: `Agents never deploy or publish; Kane deploys. Allowed: npx --no-install wrangler deploy --dry-run with no Cloudflare credentials, and infra/deploy.sh local-<tag>. ${KANE}`,
    refuses: deploys,
  },
  {
    id: 'repo-settings',
    reason: `Repository settings, branch protection, rulesets, secrets and variables are Kane's. ${KANE}`,
    refuses: (cmd, ctx) =>
      isGh(cmd, 'secret', /^(set|delete|remove)$/) ||
      isGh(cmd, 'variable', /^(set|delete|remove)$/) ||
      isGh(cmd, 'repo', /^(edit|delete|rename|archive|unarchive)$/) ||
      (isGh(cmd, 'repo', 'deploy-key') && ghArgs(cmd)[3] !== 'list') ||
      isGh(cmd, 'workflow', /^(enable|disable)$/) ||
      apiWrites(cmd, ctx, API.settings),
  },
  {
    id: 'commit-status',
    reason: `Only the coordinator sets qa-review, or any commit status or check, after the independent review. ${COORDINATOR}`,
    refuses: (cmd, ctx) => apiWrites(cmd, ctx, API.status),
  },
  {
    id: 'ci-rerun',
    reason: `CI jobs are not re-run or dispatched by agents: report the failing lines instead. ${COORDINATOR}`,
    refuses: (cmd, ctx) =>
      isGh(cmd, 'run', 'rerun') || isGh(cmd, 'workflow', 'run') || apiWrites(cmd, ctx, API.rerun),
  },
  {
    id: 'key-file',
    reason: `That file holds keys or tokens and stays out of transcripts. For this checkout's dev values run npm run -s dev:env -- --get <NAME>. ${KANE}`,
    refuses: readsKeyFile,
  },
];

export function commandsOf(text) {
  const done = [];
  const open = [];
  let current = { words: [], word: null };
  const endWord = () => {
    if (current.word !== null) current.words.push(current.word);
    current.word = null;
  };
  const endCommand = () => {
    endWord();
    if (current.words.length > 0) done.push(current.words);
    current.words = [];
  };
  for (const token of withoutHeredocBodies(text).match(TOKEN) ?? []) {
    if (token === open.at(-1)?.closer) {
      endCommand();
      const outer = open.pop();
      if (outer.words) current = { words: outer.words, word: (outer.word ?? '') + SUBSTITUTED };
    } else if (token === '$(' || token === '`') {
      open.push({ ...current, closer: token === '$(' ? ')' : '`' });
      current = { words: [], word: null };
    } else if (token === '(') {
      endCommand();
      open.push({ closer: ')' });
    } else if (SEPARATOR.test(token) || token === ')') endCommand();
    else if (BLANK.test(token)) endWord();
    else current.word = (current.word ?? '') + unquote(token);
  }
  endCommand();
  for (const outer of open.reverse().filter((entry) => entry.words)) {
    current = outer;
    endCommand();
  }
  return done;
}

function withoutHeredocBodies(text) {
  const lines = text.split(/\r?\n/);
  const delimiterOf = (line) => line.replace(/^\t+/, '').trimEnd();
  const present = new Set(lines.map(delimiterOf));
  const kept = [];
  const pending = [];
  for (const line of lines) {
    if (pending.length > 0) {
      if (delimiterOf(line) === pending[0]) pending.shift();
      continue;
    }
    kept.push(line);
    for (const [, , delimiter] of line.matchAll(HEREDOC_START))
      if (present.has(delimiter)) pending.push(delimiter);
  }
  return kept.join('\n');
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
  while (start < words.length) {
    const word = words[start];
    if (KEYWORDS.has(word) || ASSIGNMENT.test(word)) {
      start += 1;
      continue;
    }
    const valueOptions = Object.hasOwn(RUNNERS, word) ? RUNNERS[word] : null;
    if (!valueOptions) break;
    start += 1;
    while (words[start]?.startsWith('-')) start += valueOptions.includes(words[start]) ? 2 : 1;
    if (word === 'timeout') start += 1;
  }
  return words.slice(start);
}

function programOf(command) {
  let words = command;
  for (;;) {
    const [first = '', second] = words;
    const name = basename(first);
    let start = 0;
    if (SHELLS.has(name)) {
      start = 1;
      while (/^[-+]/.test(words[start] ?? ''))
        start += /^[-+][a-zA-Z]*o$/.test(words[start]) ? 2 : 1;
      if (words.slice(1, start).some((w) => /^-[a-z]*[nc]/.test(w))) return words;
    } else if (Object.hasOwn(LAUNCHERS, name)) {
      const verbs = LAUNCHERS[name];
      if (verbs?.length && !verbs.includes(second)) return words;
      start = verbs?.length || ['dlx', 'exec'].includes(second) ? 2 : 1;
      while (words[start]?.startsWith('-'))
        start += LAUNCHER_OPTIONS_WITH_VALUE.test(words[start]) ? 2 : 1;
    } else return [name.replace(/@[^/]*$/, ''), ...words.slice(1)];
    if (start >= words.length) return SHELLS.has(name) ? words : [];
    words = words.slice(start);
  }
}

function verbOf(args, optionsWithValue) {
  for (let i = 0; i < args.length; i += optionsWithValue.test(args[i]) ? 2 : 1)
    if (!args[i].startsWith('-')) return args[i];
  return undefined;
}

const ghArgs = ({ words }) =>
  words.filter(
    (w, i) =>
      !/^(-R|--repo)$/.test(w) &&
      !/^(-R|--repo)$/.test(words[i - 1] ?? '') &&
      !w.startsWith('--repo='),
  );

function isGh(cmd, group, action) {
  const args = ghArgs(cmd);
  if (args[0] !== 'gh' || args[1] !== group) return false;
  return typeof action === 'string' ? args[2] === action : action.test(args[2] ?? '');
}

function githubApi(cmd) {
  const { words, line } = cmd;
  const method = line
    .match(/(?:^|\s)(?:-[a-zA-Z]*X\s*|--(?:method|request)[=\s]\s*)([A-Za-z]+)/)?.[1]
    ?.toUpperCase();
  if (isGh(cmd, 'api', /^/)) {
    const endpoint = words.slice(2).find((w) => /^(\/?repos\/|\/?graphql$|https?:)/.test(w)) ?? '';
    const fields = words.some((w) => /^(-[fF]|--field|--raw-field|--input)(=|$)|^-[fF]./.test(w));
    return { path: pathOf(endpoint), writes: method ? method !== 'GET' : fields };
  }
  const url = words[0] === 'curl' && words.find((w) => w.includes('api.github.com/'));
  if (!url) return null;
  const data = words.some((w) =>
    /^(--data[\w-]*|--json|--form|--upload-file)(=|$)|^-[a-zA-Z]*[dFT]/.test(w),
  );
  return { path: pathOf(url), writes: method ? method !== 'GET' : data };
}

const pathOf = (endpoint) =>
  `/${endpoint
    .replace(/^https?:\/\/[^/]+/, '')
    .replace(/[?#].*$/, '')
    .replace(/^\/+|\/+$/g, '')}`;

function apiWrites(cmd, ctx, { paths, mutations, needs = /^/ }) {
  const api = githubApi(cmd);
  if (!api || !needs.test(ctx.text)) return false;
  if (api.path === '/graphql')
    return mutations.some((name) => new RegExp(`\\b${name}\\b`).test(ctx.text));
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
    return target === 'HEAD' || target === '@' ? branch() : target;
  });
}

function currentBranch(dir) {
  try {
    return execFileSync('git', ['-C', dir, 'symbolic-ref', '--short', '-q', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 3000,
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
    const verb = verbOf(args, WRANGLER_OPTIONS_WITH_VALUE);
    const help = args.some((w) => /^(--help|-h)$/.test(w));
    const dryRun = verb === 'deploy' && isDryRun(args) && !hasCloudflareCredentials(ctx);
    return WRANGLER_DEPLOYS.has(verb) && !help && !dryRun;
  }
  if (tool === 'deploy.sh') return !LOCAL_REHEARSAL.test(args[0] ?? '');
  if (DEPLOY_TOOLS.has(tool)) return true;
  const verbs = args.filter((w) => !w.startsWith('-'));
  if (/^(docker|docker\.sh|podman)$/.test(tool))
    return (
      /^(push|image push|manifest push)\b/.test(verbs.slice(0, 2).join(' ')) ||
      (verbs[0] === 'compose' && verbs.includes('push')) ||
      (/^(build|buildx)$/.test(verbs[0]) && args.includes('--push')) ||
      (verbs[0] === 'run' && args.some((w) => CLOUDFLARE_IMAGE.test(w)))
    );
  const push = gitPush(cmd);
  return (
    (tool === 'npm' && verbs.includes('publish') && verbs[0] !== 'run') ||
    isGh(cmd, 'release', /^(create|upload)$/) ||
    (push !== null &&
      (push.options.some((o) => /^--(follow-)?tags$/.test(o)) ||
        push.refspecs.some((s) => RELEASE_TAG.test(s.split(':').at(-1)))))
  );
}

function isDryRun(args) {
  const next = args[args.indexOf('--dry-run') + 1] ?? '';
  return (
    args.includes('--dry-run') &&
    !/^(false|0)$/.test(next) &&
    !args.some((w) => /^--(no-dry-run|dry-run=|temporary)/.test(w))
  );
}

function hasCloudflareCredentials({ assignments, env, home }) {
  return (
    assignments.some((w) => CLOUDFLARE_VARIABLES.includes(w.split('=')[0]) && /=./.test(w)) ||
    CLOUDFLARE_VARIABLES.some((name) => env[name]) ||
    WRANGLER_LOGINS.some((file) => existsSync(join(home, file)))
  );
}

export const isKeyFile = (path) =>
  KEY_FILES.some((pattern) => pattern.test(path)) && !NOT_KEY_FILES.test(path);

function readsKeyFile(cmd) {
  const { words } = cmd;
  const args = ghArgs(cmd);
  if (
    isGh(cmd, 'auth', 'token') ||
    (isGh(cmd, 'auth', 'status') && args.some((w) => /^(-[a-z]*t[a-z]*|--show-token)$/.test(w))) ||
    (isGh(cmd, 'config', 'get') && args.includes('oauth_token'))
  )
    return true;
  const redirected = words.some(
    (w, i) => (w === '<' && isKeyFile(words[i + 1] ?? '')) || w.split('<').slice(1).some(isKeyFile),
  );
  const name = basename(words[0] ?? '');
  const editsInPlace = name === 'sed' && words.some((w) => /^(-i|--in-place)/.test(w));
  if (!READERS.has(name) || editsInPlace) return redirected;
  const operands = words
    .slice(1)
    .filter(
      (w, i, rest) => !w.startsWith('-') && !/^\d*>/.test(w) && !/^\d*>>?$/.test(rest[i - 1] ?? ''),
    );
  const patternGiven = words.some((w) => PATTERN_OPTION.test(w));
  const files = PATTERN_FIRST.has(name) && !patternGiven ? operands.slice(1) : operands;
  return redirected || files.some(isKeyFile);
}

export function judge(input, { env = process.env, home = homedir(), rules = RULES } = {}) {
  const toolInput = input?.tool_input ?? {};
  const keyFileRule = rules.find((rule) => rule.id === 'key-file') ?? null;
  if (input?.tool_name === 'Read' || input?.tool_name === 'Grep') {
    const paths = [toolInput.file_path, toolInput.path, toolInput.glob];
    const reads = paths.some((p) => typeof p === 'string' && isKeyFile(p.replace(/\*+$/, '')));
    return reads ? keyFileRule : null;
  }
  if (typeof toolInput.command !== 'string') return null;
  const commands = commandsOf(toolInput.command);
  const ctx = {
    text: toolInput.command,
    assignments: commands.flat().filter((w) => ASSIGNMENT.test(w)),
    env,
    home,
    cwd: typeof input.cwd === 'string' ? input.cwd : process.cwd(),
  };
  for (const raw of commands) {
    const words = withoutPrefixes(raw);
    if (/^(cd|pushd)$/.test(words[0] ?? '') && words[1] !== '-')
      ctx.cwd = resolve(ctx.cwd, (words[1] ?? home).replace(/^~(?=\/|$)/, home));
    const cmd = { words, line: words.join(' ') };
    const rule = rules.find((candidate) => candidate.refuses(cmd, ctx));
    if (rule) return rule;
  }
  return null;
}

if (import.meta.main !== false) {
  const rule = judge(JSON.parse(readFileSync(0, 'utf8')));
  if (rule) {
    process.stderr.write(`agent guard refused (${rule.id}): ${rule.reason}\n`);
    process.exit(2);
  }
}
