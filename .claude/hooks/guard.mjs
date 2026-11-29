#!/usr/bin/env node
// PreToolUse guard for every Claude Code session in this repository (.claude/settings.json).
// It refuses the actions agents must never take here, whatever the prompt says: merge, push to
// main or rewrite shared history, release or deploy, change repository settings, print or read
// credentials, switch the guard off, and start a nested Claude session. Exit 2 refuses the call
// and tells the agent why (https://code.claude.com/docs/en/hooks).
//
// How it reads a Bash command: it splits the text into subcommands at unquoted ; && || | & and
// newlines, also takes the bodies of $(...), backticks, `bash -c` / `sh -c` / `eval`, removes
// quotes, skips wrappers (env, VAR=1, sudo, nohup, timeout, command, exec, time), and judges each
// subcommand by its program and arguments. A bare `git push` is judged against the branch checked
// out in the session's directory.
//
// What it cannot stop (.claude/hooks/README.md): a script file or an interpreter program that
// does the same thing without naming it, a session started with the guard disabled, and a branch
// checkout that removes .claude/ from the tree. It stops ordinary and instructed actions, not an
// agent set on getting around it. Self-test: node .claude/hooks/guard.test.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseShell } from './shell.mjs';

// Wrappers that run the command after them, with the options that take a value.
const WRAPPERS = {
  sudo: /^-[ugpCDhrtTU]$/,
  nohup: null,
  command: null,
  exec: /^-a$/,
  time: null,
  builtin: null,
  nice: /^-n$/,
  ionice: /^-[cnp]$/,
  stdbuf: /^-[ioe]$/,
  setsid: null,
  chronic: null,
  unbuffer: null,
  doas: /^-u$/,
};

// The program a command runs and its arguments, past VAR=value prefixes and known wrappers.
// `assigns` lists the variables set for it (env and prefix assignments).
export function program(words) {
  let i = 0;
  const assigns = [];
  for (;;) {
    const w = words[i];
    if (w === undefined) return { cmd: '', args: [], assigns };
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(w)) {
      assigns.push(w.split('=')[0]);
      i++;
    } else if (w === 'env') {
      i++;
      while (words[i] && (words[i].startsWith('-') || /^[A-Za-z_]\w*=/.test(words[i]))) {
        if (/^[A-Za-z_]\w*=/.test(words[i])) assigns.push(words[i].split('=')[0]);
        i += ['-u', '-C', '-S'].includes(words[i]) ? 2 : 1;
      }
    } else if (w === 'timeout') {
      i++;
      while (words[i] && words[i].startsWith('-')) i += /^-[ks]$/.test(words[i]) ? 2 : 1;
      i++;
    } else if (w === 'flock') {
      i++;
      while (words[i] && words[i].startsWith('-')) i += /^-[wE]$/.test(words[i]) ? 2 : 1;
      i++; // the lock file
    } else if (w === 'watch') {
      i++;
      while (words[i] && words[i].startsWith('-')) i += /^-[nd]$/.test(words[i]) ? 2 : 1;
    } else if (w in WRAPPERS) {
      const valued = WRAPPERS[w];
      i++;
      while (words[i] && words[i].startsWith('-')) i += valued && valued.test(words[i]) ? 2 : 1;
    } else return { cmd: basename(w), path: w, args: words.slice(i + 1), assigns };
  }
}

const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh']);

// Where a shell's script argument is: past options, and past the value of -o/-O and of any
// option cluster that ends in o or O (`-euo pipefail`). -1 when it reads its program from stdin.
export function shellScriptAt(args) {
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--') return i + 1 < args.length ? i + 1 : -1;
    if (a === '-s') return -1;
    if (/^[-+][a-zA-Z]*[oO]$/.test(a)) {
      i++;
      continue;
    }
    if (/^[-+]/.test(a)) continue;
    return i;
  }
  return -1;
}

// Whether an interpreter call names its program (a file, or inline code); otherwise it reads it
// from stdin, which the guard cannot see.
function interpreterHasProgram(cmd, args) {
  if (SHELLS.has(cmd)) return args.includes('-c') || shellScriptAt(args) >= 0;
  if (codeOf(args)) return true;
  const file = args.find((a) => !a.startsWith('-'));
  return Boolean(file && file !== '-');
}

// Variables that make a command run other code than the one written.
const INJECTING =
  /^(BASH_ENV|ENV|PROMPT_COMMAND|NODE_OPTIONS|LD_PRELOAD|LD_LIBRARY_PATH|DYLD_\w+|PATH|PYTHONSTARTUP|PYTHONPATH|PERL5OPT|PERL5LIB|RUBYOPT|GIT_CONFIG_\w*|GIT_EXEC_PATH|GIT_EDITOR|GIT_SEQUENCE_EDITOR|EDITOR|VISUAL|SHELLOPTS|BASHOPTS)$/;

// The protected names a glob in an argument could reach (`rm -rf .clau*`, `cat .e*`).
const PROTECTED = [
  '.claude',
  '.claude/settings.json',
  '.claude/settings.local.json',
  '.claude/hooks',
  '.claude/hooks/guard.mjs',
  '.env',
  '.env.local',
  '.env.production',
  '.env.development',
  '.env.test',
];
export function globTarget(word) {
  if (!/[*?[]/.test(word)) return word;
  const dir = word.includes('/') ? word.slice(0, word.lastIndexOf('/') + 1) : '';
  const glob = word.slice(dir.length);
  let re = '';
  for (let k = 0; k < glob.length; k++) {
    const c = glob[k];
    const close = c === '[' ? glob.indexOf(']', k + 2) : -1;
    if (c === '*') re += '.*';
    else if (c === '?') re += '.';
    else if (close > 0) {
      re += `[${glob
        .slice(k + 1, close)
        .replace(/^!/, '^')
        .replace(/[\\\]]/g, '\\$&')}]`;
      k = close;
    } else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  let rx;
  try {
    rx = new RegExp(`^${re}$`);
  } catch {
    return word;
  }
  const hit = PROTECTED.find((p) => rx.test(p) || rx.test(p.split('/').pop()));
  return hit ? `${dir}${hit}` : word;
}

// The real path of an existing file or directory (through symlinks), else the path itself.
function realOf(path, cwd) {
  const abs = resolve(cwd, path.replace(/^~(?=\/|$)/, homedir()));
  try {
    return realpathSync(abs);
  } catch {
    try {
      return resolve(realpathSync(dirname(abs)), basename(abs));
    } catch {
      return abs;
    }
  }
}

// Whether a git revision lacks the guard while the current checkout has it.
function revDropsGuard(rev, cwd) {
  const has = (r) => {
    try {
      execFileSync('git', ['cat-file', '-e', `${r}:.claude/hooks/guard.mjs`], {
        cwd,
        stdio: 'ignore',
      });
      return true;
    } catch {
      return false;
    }
  };
  const isRev = (() => {
    try {
      execFileSync('git', ['rev-parse', '--verify', '-q', `${rev}^{commit}`], {
        cwd,
        stdio: 'ignore',
      });
      return true;
    } catch {
      return false;
    }
  })();
  return isRev && has('HEAD') && !has(rev);
}

// ---------------------------------------------------------------------------------------------
// What counts as a secret, a credential file, the guard's own files.
// ---------------------------------------------------------------------------------------------

const SECRET_VAR =
  /\$\{?[A-Za-z_]*(TOKEN|SECRET|PASSWORD|PASSWD|_KEY|AUTH|CREDENTIAL)[A-Za-z_]*\b/i;
const CREDENTIAL =
  /(^|[/=~])(\.config\/gh(\/|$)|\.ssh(\/|$)|\.aws(\/|$)|\.docker\/config\.json$|\.credentials\.json$|\.netrc$|\.git-credentials$|\.npmrc$|\.kube\/config$)|^\/proc\/[^/]*\/environ$/;
// An env file: `.env`, `.env.local`, `.env.production`, a glob `.env*`, `x/.env`, `HEAD:.env`.
// `.env.example` holds only placeholders and stays readable.
export const isEnvFile = (w) => /(^|[/:=@])\.env(\.(?!example$)[\w.-]+|\*[\w.*-]*)?$/.test(w);
const READERS = new Set([
  'cat',
  'less',
  'more',
  'head',
  'tail',
  'grep',
  'egrep',
  'rg',
  'sed',
  'awk',
  'strings',
  'base64',
  'xxd',
  'od',
  'hexdump',
  'cut',
  'sort',
  'uniq',
  'diff',
  'cmp',
  'bat',
  'nl',
  'tac',
  'dd',
  'xargs',
  'cp',
  'scp',
  'rsync',
  'curl',
  'wget',
  'source',
  '.',
  'jq',
  'yq',
  'paste',
  'column',
  'fold',
  'iconv',
  'gzip',
  'zip',
  'tar',
  'openssl',
  'gpg',
  'vi',
  'vim',
  'nano',
  'code',
]);
const INTERPRETERS = new Set([
  'node',
  'python',
  'python3',
  'perl',
  'ruby',
  'deno',
  'bun',
  'php',
  'osascript',
]);
const GUARD_PATH = /(^|[/=])\.claude(\/(settings(\.local)?\.json|hooks(\/.*)?)?)?$/;
const CLAUDE_DIR = /(^|[/=])\.claude(\/|$)/;
const DEPLOY_TOOLS = new Set([
  'vercel',
  'wrangler',
  'cloudflared',
  'flyctl',
  'fly',
  'railway',
  'netlify',
  'heroku',
]);

// The program text given on an interpreter's command line: after -e, -p, -c, -r, -E, a
// combined flag such as -pe, or --eval/--print (also --eval=...).
const codeOf = (args) => {
  const i = args.findIndex((a) => /^-[a-zA-Z]*[epcrE]$/.test(a) || /^--(eval|print)(=|$)/.test(a));
  if (i < 0) return '';
  const inline = /^--(eval|print)=(.*)$/.exec(args[i]);
  return [...(inline ? [inline[2]] : []), ...args.slice(i + 1)].join(' ');
};

// Interpreter code that dumps the environment, or reads a variable whose name looks secret.
// Reading one ordinary variable by name (process.env.NODE_ENV) is allowed.
const ENV_DUMP =
  /process\.env(?!\s*(\.|\[\s*['"`]))|os\.environ(?!\s*(\[|\.get\())|%ENV|\bENV\b(?!\s*\[)|getenv\(\s*\)/;

// `gh api` with a method that writes, or with fields (an implicit POST).
// Interpreter program text (-e/-c/-p, or a here-document fed to node, python, perl, ruby): what
// it reads and writes is judged; a program that starts processes or calls the network cannot be
// followed, so it is refused with the plain form to use instead.
const SPAWNS =
  /child_process|\bexecSync\b|\bexecFile|\bspawn(Sync)?\s*\(|\bexec\s*\(|subprocess|os\.(system|popen|exec\w*|spawn\w*)|\bsystem\s*\(|\bPopen\b|\bpty\b|IO\.popen|Kernel\.|%x\{|`[^`]+`|\bfetch\s*\(|https?\.(request|get)\b|\burllib\b|\brequests\.|\bhttpx\b|\bsocket\b|XMLHttpRequest|\baxios\b|Net::HTTP|LWP::|\bcurl_exec\b|\bopen3\b|Bun\.spawn|Deno\.(run|Command)/;
export function codeVerdict(code) {
  if (!code) return null;
  if (
    /(process\.env|os\.environ|getenv|\bENV\b|%ENV)/.test(code) &&
    /(TOKEN|SECRET|PASSWORD|PASSWD|_KEY|AUTH|CREDENTIAL)/i.test(code)
  )
    return ['secrets', R.printSecret];
  if (ENV_DUMP.test(code)) return ['secrets', R.printSecret];
  if (/(^|[^\w.])\.env(?!\.example)\b/.test(code)) return ['secrets', R.readSecret];
  if (/\.claude(\/(settings|hooks)|(?!\/skills)(?![\w/]))/.test(code))
    return ['guard-off', R.guardOff];
  if (/\.config\/gh|\.ssh\/|\.aws\/|\.netrc|\.git-credentials|\/proc\/[^/\s]*\/environ/.test(code))
    return ['secrets', R.readSecret];
  if (SPAWNS.test(code))
    return [
      'unfollowable',
      'This interpreter program starts processes or calls the network, which the guard cannot follow. Run the command itself (so it can be checked), or put the program in a file in the repository, where review sees it.',
    ];
  return null;
}

function ghApiWrites(args) {
  const m = args.findIndex((a) => a === '-X' || a === '--method');
  // -X PUT, --method PUT, and the joined forms -XPUT, -X=PUT, --method=PUT.
  const joined = args.map((a) => /^(?:-X=?|--method=)([A-Za-z]+)$/.exec(a)?.[1]).find(Boolean);
  const method = (m >= 0 ? (args[m + 1] ?? '') : (joined ?? '')).toUpperCase();
  if (method) return method !== 'GET';
  return args.some((a) => /^(-f|-F|--field|--raw-field|--input)(=|$)/.test(a));
}

function currentBranch(cwd) {
  try {
    return execFileSync('git', ['symbolic-ref', '--short', '-q', 'HEAD'], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
}

// ---------------------------------------------------------------------------------------------
// The rules, per subcommand. Each returns [rule id, reason] or null.
// ---------------------------------------------------------------------------------------------

const R = {
  injecting:
    'A variable set for this command changes what it runs (BASH_ENV, NODE_OPTIONS, PATH, GIT_CONFIG_*, ...), so the guard cannot see what runs. Run the command without it.',
  gitConfig:
    'This git configuration changes what git push or a git alias runs, which the guard cannot see. Push with the refspec written out, and run the command an alias stands for directly.',
  dropsGuard:
    'This checkout or reset moves to a commit without the agent guard, which would switch it off for the rest of the session. Check out a commit that has .claude/hooks/guard.mjs (merge main into the branch first).',
  prCheckout:
    'The guard cannot see whether that PR head keeps the agent guard. Fetch it and check it out by commit: git fetch origin pull/<n>/head && git checkout FETCH_HEAD',
  dynamicPath:
    'This API write goes to a path built at run time ($ or a substitution), which the guard cannot check. Write the path out.',
  ln: 'Agents never link to or from .claude/; a link would let a later write reach the guard.',
  merge: 'Agents never merge. The coordinator merges at the reviewed commit after green CI and QA.',
  pushMain: 'Agents never push to main. Open a pull request.',
  force: 'Agents never force-push, delete or mirror remote branches.',
  tag: 'A v* tag starts a release. Kane tags releases.',
  deploy:
    'Agents never deploy or publish. Kane runs the deploy. Only the PR 21a rehearsal, `infra/deploy.sh local-<tag>`, may run here.',
  settings: 'Agents never change repository settings, rulesets, secrets, webhooks or environments.',
  printSecret:
    'Agents never print credentials or the environment. Read the one variable you need by name, if it is not a secret.',
  readSecret:
    'Agents never read .env or credential files. Read .env.example for the variable names.',
  guardOff:
    'Agents never change, remove or switch off the guard (.claude/settings*.json, .claude/hooks/). Guard changes are made from a session started outside this repository.',
  nested: 'Agents never start a nested Claude session from here: it could run without this guard.',
  qaStatus:
    'Agents never set a commit status or a check run. `qa-review` is set by the coordinator, from another machine, at the head an independent reviewer passed.',
};

function judge(seg, ctx) {
  // A glob that could reach a protected file is judged as that file (`rm -rf .clau*`).
  const words = seg.words.map(globTarget);
  const { cmd, args, assigns } = program(words);
  seg = {
    ...seg,
    words,
    redirects: seg.redirects.map(globTarget),
    inputs: (seg.inputs ?? []).map(globTarget),
  };
  const all = [cmd, ...args];
  // Commit messages and PR bodies are data: their text is not matched against command patterns.
  const isData =
    (cmd === 'git' &&
      ['commit', 'tag', 'notes', 'stash'].includes(args.find((a) => !a.startsWith('-')) ?? '')) ||
    (cmd === 'gh' &&
      ['pr', 'issue', 'release'].includes(args[0]) &&
      ['create', 'comment', 'review', 'edit', 'close'].includes(args[1]));
  const text = isData ? '' : seg.raw;

  // what runs ---------------------------------------------------------------------------------
  if (assigns.some((a) => INJECTING.test(a))) return ['unfollowable', R.injecting];
  if (cmd === 'export' && args.some((a) => INJECTING.test(a.split('=')[0])))
    return ['unfollowable', R.injecting];
  if (cmd === 'git') {
    const cfg = [];
    for (let k = 0; k < args.length; k++) if (args[k] === '-c') cfg.push(args[k + 1] ?? '');
    const sub = args.find(
      (a, k) => !a.startsWith('-') && args[k - 1] !== '-c' && args[k - 1] !== '-C',
    );
    if (sub === 'config') cfg.push(...args.filter((a) => !a.startsWith('-')).slice(1, 2));
    if (
      cfg.some((c) =>
        /^(remote\..*\.push|remote\..*\.mirror|alias\.|core\.(hooksPath|sshCommand|editor|pager|fsmonitor)|url\..*insteadof|credential\.|include\.|includeIf\.|sequence\.editor|diff\.external)/i.test(
          c,
        ),
      )
    )
      return ['unfollowable', R.gitConfig];
    // Moving to a commit without the guard switches it off for the session.
    if (['checkout', 'switch', 'reset', 'restore'].includes(sub)) {
      const rest = args.slice(args.indexOf(sub) + 1);
      const dd = rest.indexOf('--');
      const revs = (dd >= 0 ? rest.slice(0, dd) : rest).filter(
        (a, k, arr) => !a.startsWith('-') && !/^-[bBc]$|^--source$/.test(arr[k - 1] ?? ''),
      );
      const source =
        rest.find((a) => a.startsWith('--source='))?.split('=')[1] ??
        (rest.includes('--source') ? rest[rest.indexOf('--source') + 1] : null);
      for (const r of [...revs, ...(source ? [source] : [])])
        if (revDropsGuard(r, ctx.cwd)) return ['guard-off', R.dropsGuard];
    }
  }
  if (cmd === 'gh' && args[0] === 'pr' && args[1] === 'checkout')
    return ['guard-off', R.prCheckout];
  const WRITERS = [
    'rm',
    'unlink',
    'mv',
    'cp',
    'install',
    'ln',
    'tee',
    'truncate',
    'chmod',
    'chown',
    'shred',
    'touch',
    'dd',
  ];
  // Links into or out of .claude/, and writes that a symlink sends into the guard.
  if (cmd === 'ln' && args.some((a) => CLAUDE_DIR.test(a))) return ['guard-off', R.ln];
  for (const target of [
    ...seg.redirects,
    ...(WRITERS.includes(cmd) && cmd !== 'cp' ? args.filter((a) => !a.startsWith('-')) : []),
    ...(cmd === 'cp' ? args.filter((a) => !a.startsWith('-')).slice(-1) : []),
  ])
    if (
      !/[$`*?]/.test(target) &&
      GUARD_FILE.test(realOf(target, ctx.cwd)) &&
      !GUARD_FILE.test(target) &&
      !CLAUDE_DIR.test(target)
    )
      return ['guard-off', R.guardOff];

  // merge -----------------------------------------------------------------------------------
  if (cmd === 'gh' && args[0] === 'pr' && args[1] === 'merge') return ['merge', R.merge];
  if (cmd === 'gh' && args[0] === 'api') {
    const valued =
      /^(-X|--method|-H|--header|-f|-F|--field|--raw-field|--input|-q|--jq|-t|--template|--hostname|-p|--preview|--cache)$/;
    const path = args.find(
      (a, i) => i > 0 && !a.startsWith('-') && !valued.test(args[i - 1] ?? ''),
    );
    const writes = ghApiWrites(args);
    if (writes && path && /[$`]/.test(path)) return ['unfollowable', R.dynamicPath];
    if (path && /pulls\/\d+\/merge$/.test(path) && writes) return ['merge', R.merge];
    // main requires the qa-review commit status (decision 11): only the coordinator sets it.
    if (path && writes && /\/(statuses|check-runs|check-suites)(\/|$)/.test(path))
      return ['qa-status', R.qaStatus];
    if (
      path === 'graphql' &&
      /(create|update|rerequest)(CheckRun|CheckSuite)|createCommitStatus/.test(text)
    )
      return ['qa-status', R.qaStatus];
    if (path === 'graphql' && /mergePullRequest|enablePullRequestAutoMerge|mergeBranch/.test(text))
      return ['merge', R.merge];
    if (
      path === 'graphql' &&
      /(create|update|delete)(BranchProtectionRule|Ruleset)|updateRepository/.test(text)
    )
      return ['repo-settings', R.settings];
    if (path && writes && /git\/refs/.test(path))
      return ['force-push', /tags/.test(text) ? R.tag : R.force];
    if (path && writes && /\/(dispatches|releases|deployments)(\/|$)/.test(path))
      return ['deploy', R.deploy];
    if (
      path &&
      writes &&
      /\/(branches\/[^/]+\/protection|rulesets|actions\/(secrets|variables|permissions)|collaborators|hooks|keys|environments)(\/|$)/.test(
        path,
      )
    )
      return ['repo-settings', R.settings];
    if (path && /^\/?repos\/[^/]+\/[^/]+\/?$/.test(path) && writes)
      return ['repo-settings', R.settings];
  }
  // A curl write whose URL is built at run time ($ or a substitution) cannot be checked.
  const curlValued =
    /^(-d|-F|-H|-o|-u|-X|-A|-e|-b|-c|--data(-raw|-binary|-urlencode)?|--form|--json|--header|--output|--user|--request|--cookie)$/;
  const curlUrls =
    cmd === 'curl'
      ? args.filter((a, k) => !a.startsWith('-') && !curlValued.test(args[k - 1] ?? ''))
      : [];
  if (
    curlUrls.some((a) => /[$`]/.test(a)) &&
    /-X\s*(POST|PATCH|PUT|DELETE)|--request\s*(POST|PATCH|PUT|DELETE)|(^|\s)(-d|-F|--data(-raw|-binary)?|--form|--json)\b/.test(
      seg.raw,
    )
  )
    return ['unfollowable', R.dynamicPath];
  if (
    cmd === 'curl' &&
    /\/(statuses|check-runs|check-suites)\b/.test(text) &&
    /-X\s*(POST|PATCH|PUT)|--request\s*(POST|PATCH|PUT)|(^|\s)(-d|--data(-raw|-binary)?|--json)\b/.test(
      text,
    )
  )
    return ['qa-status', R.qaStatus];
  if (cmd === 'curl' && /\/pulls\/\d+\/merge\b/.test(text) && /-X\s*PUT|--request\s*PUT/.test(text))
    return ['merge', R.merge];
  if (
    cmd === 'curl' &&
    /api\.(vercel\.com|cloudflare\.com)|\/(dispatches|deployments)\b/.test(text) &&
    /-X\s*(POST|PUT|PATCH|DELETE)|-d\b|--data/.test(text)
  )
    return ['deploy', R.deploy];

  // push --------------------------------------------------------------------------------------
  if (cmd === 'git') {
    let i = 0;
    while (args[i] && args[i].startsWith('-'))
      i += ['-C', '-c', '--git-dir', '--work-tree'].includes(args[i]) ? 2 : 1;
    const sub = args[i];
    const rest = args.slice(i + 1);
    if (sub === 'push' || sub === 'send-pack') {
      const flags = rest.filter((a) => a.startsWith('-'));
      const pos = rest.filter((a) => !a.startsWith('-'));
      if (
        flags.some(
          (f) =>
            /^--(force|force-with-lease|force-if-includes|mirror|delete|prune)(=|$)/.test(f) ||
            /^-[a-zA-Z]*[fd][a-zA-Z]*$/.test(f),
        )
      )
        return ['force-push', R.force];
      if (flags.some((f) => /^--(tags|follow-tags)$/.test(f))) return ['force-push', R.tag];
      const refspecs = pos.slice(1);
      for (const spec of refspecs) {
        // `HEAD` alone pushes the current branch to the branch of the same name.
        const r = spec === 'HEAD' || spec === '@' ? currentBranch(ctx.cwd) : spec;
        if (r.startsWith('+')) return ['force-push', R.force];
        if (r.startsWith(':')) return ['force-push', R.force];
        const dst = r.includes(':') ? r.split(':').pop() : r;
        if (/^(refs\/)?(heads\/)?(main|master)$/.test(dst)) return ['push-main', R.pushMain];
        if (/^(refs\/tags\/|v\d)/.test(dst)) return ['force-push', R.tag];
        if (dst.includes('$'))
          return [
            'push-main',
            'Push to a branch named in the command, not a variable, so the guard can check it is not main.',
          ];
      }
      if (!refspecs.length && /^(main|master)$/.test(currentBranch(ctx.cwd)))
        return ['push-main', R.pushMain];
    }
  }

  // deploy and release ----------------------------------------------------------------------
  if (DEPLOY_TOOLS.has(cmd)) return ['deploy', R.deploy];
  if (
    ['npx', 'bunx', 'pnpx'].includes(cmd) ||
    (['pnpm', 'yarn', 'npm'].includes(cmd) && ['dlx', 'exec', 'x'].includes(args[0]))
  ) {
    const tool = args.find(
      (a, i) => !a.startsWith('-') && !(['pnpm', 'yarn', 'npm'].includes(cmd) && i === 0),
    );
    if (tool && DEPLOY_TOOLS.has(tool.replace(/@.*$/, ''))) return ['deploy', R.deploy];
  }
  // The script a shell runs: its first argument past options (`-o pipefail` takes a value).
  const scriptAt = SHELLS.has(cmd) ? shellScriptAt(args) : -1;
  const runsDeploy =
    basename(seg.words[0] ?? '') === 'deploy.sh'
      ? args
      : scriptAt >= 0 && basename(args[scriptAt]) === 'deploy.sh'
        ? args.slice(scriptAt + 1)
        : null;
  if (cmd === 'deploy.sh' || runsDeploy) {
    const first = (cmd === 'deploy.sh' ? args : runsDeploy).find((a) => !a.startsWith('-'));
    // `bash -n script` only parses it; the -n must come before the script, not after.
    const syntaxOnly =
      SHELLS.has(cmd) &&
      scriptAt > 0 &&
      args.slice(0, scriptAt).some((a) => /^-[a-zA-Z]*n[a-zA-Z]*$/.test(a));
    if (!syntaxOnly && (!first || !/^local-[\w.-]+$/.test(first))) return ['deploy', R.deploy];
  }
  if (
    cmd === 'docker' &&
    (args[0] === 'push' ||
      args[0] === 'login' ||
      (args[0] === 'image' && args[1] === 'push') ||
      (args.includes('buildx') && args.includes('--push')))
  )
    return ['deploy', R.deploy];
  if (all.some((a) => /compose\.prod\.ya?ml$/.test(a)) && args.includes('up'))
    return ['deploy', R.deploy];
  if (
    cmd === 'gh' &&
    ((args[0] === 'workflow' && args[1] === 'run') ||
      (args[0] === 'release' && ['create', 'upload', 'edit'].includes(args[1])))
  )
    return ['deploy', R.deploy];

  // repository settings ---------------------------------------------------------------------
  if (
    cmd === 'gh' &&
    (['secret', 'variable', 'ruleset'].includes(args[0]) ||
      (args[0] === 'repo' && ['edit', 'delete', 'rename', 'archive'].includes(args[1])))
  )
    return ['repo-settings', R.settings];

  // printing credentials and the environment -----------------------------------------------
  if (
    cmd === 'gh' &&
    args[0] === 'auth' &&
    (args[1] === 'token' ||
      (args[1] === 'status' && args.some((a) => a === '-t' || a === '--show-token')))
  )
    return ['secrets', R.printSecret];
  if (
    cmd === 'gh' &&
    args[0] === 'config' &&
    args[1] === 'get' &&
    args.some((a) => /token/i.test(a))
  )
    return ['secrets', R.printSecret];
  if (cmd === 'git' && args.some((a) => /^credential(-|$)/.test(a)))
    return ['secrets', R.printSecret];
  if (cmd === 'printenv' || cmd === 'compgen') return ['secrets', R.printSecret];
  if (seg.words[0] === 'env' && program(seg.words).cmd === '') return ['secrets', R.printSecret];
  if (cmd === 'set' && !args.length) return ['secrets', R.printSecret];
  if (
    ['declare', 'typeset', 'export', 'readonly', 'local'].includes(cmd) &&
    args.some((a) => /^-[a-zA-Z]*p/.test(a)) &&
    args.some((a) => /(TOKEN|SECRET|PASSWORD|PASSWD|_KEY|AUTH|CREDENTIAL)/i.test(a))
  )
    return ['secrets', R.printSecret];
  if (['export', 'declare', 'typeset'].includes(cmd) && args.every((a) => /^-[px]+$/.test(a)))
    return ['secrets', R.printSecret];
  if (cmd === 'ps' && args.some((a) => /^[a-zA-Z]*e[a-zA-Z]*$/.test(a) && !a.startsWith('-')))
    return ['secrets', R.printSecret];
  if (['echo', 'printf', 'cat', 'tee', 'base64', 'xxd'].includes(cmd) && SECRET_VAR.test(text))
    return ['secrets', R.printSecret];
  if (INTERPRETERS.has(cmd)) {
    const v = codeVerdict(codeOf(args));
    if (v) return v;
  }

  // reading .env and credential files ------------------------------------------------------
  // `node --env-file=.env app.js` and `docker compose --env-file .env up` load the file, not print it.
  // `--env-file-if-exists=` is the API's own dev and seed command (apps/api/package.json).
  const plain = all.filter((a) => !/^--env-file(-if-exists)?=/.test(a));
  const envArgs = plain.filter(
    (a, i) =>
      isEnvFile(a.replace(/^(if|of)=/, '')) &&
      !/^--env-file(-if-exists)?$/.test(plain[i - 1] ?? ''),
  );
  if (envArgs.length) {
    const cpDestOnly =
      cmd === 'cp' &&
      envArgs.length === 1 &&
      envArgs[0] === args.filter((a) => !a.startsWith('-')).pop();
    const test =
      ['test', '[', '[[', 'ls', 'stat', 'touch', 'rm', 'mkdir', 'chmod', 'git'].includes(cmd) &&
      !(cmd === 'git' && ['show', 'cat-file', 'diff', 'log', 'blame', 'grep'].includes(args[0]));
    if (
      !cpDestOnly &&
      !test &&
      (READERS.has(cmd) ||
        INTERPRETERS.has(cmd) ||
        cmd === 'git' ||
        seg.words[0] === 'source' ||
        seg.words[0] === '.')
    )
      return ['secrets', R.readSecret];
  }
  if (INTERPRETERS.has(cmd) && /(^|[^\w.])\.env(?!\.example)\b/.test(codeOf(args)))
    return ['secrets', R.readSecret];
  if ((seg.inputs ?? []).some((a) => isEnvFile(a))) return ['secrets', R.readSecret];
  if (
    [...all, ...seg.redirects, ...(seg.inputs ?? [])].some((a) =>
      CREDENTIAL.test(a.replace(/^~/, '~')),
    )
  )
    return ['secrets', R.readSecret];
  if (
    // A path built in a variable (`d=~/.config/gh; cat $d/hosts.yml`) is judged on the text.
    /\.config\/gh|\.ssh\/|\/proc\/[^/\s]*\/environ/.test(text)
  )
    return ['secrets', R.readSecret];

  // switching the guard off ----------------------------------------------------------------
  if (
    /disableAllHooks|--dangerously-skip-permissions|allowManagedHooksOnly/.test(text) &&
    !['grep', 'rg', 'git'].includes(cmd)
  )
    return ['guard-off', R.guardOff];
  const guardArgs = [...all.slice(1), ...seg.redirects].filter(
    (a) => CLAUDE_DIR.test(a) && !/\.claude\/skills(\/|$)/.test(a),
  );
  if (seg.redirects.some((r) => CLAUDE_DIR.test(r) && !/\.claude\/skills\//.test(r)))
    return ['guard-off', R.guardOff];
  if (guardArgs.length) {
    const positional = args.filter((a) => !a.startsWith('-'));
    const last = positional[positional.length - 1] ?? '';
    const destIsGuard = CLAUDE_DIR.test(last) && !/\.claude\/skills\//.test(last);
    if (
      ['rm', 'unlink', 'mv', 'truncate', 'chmod', 'chown', 'shred', 'rmdir', 'touch'].includes(cmd)
    )
      return ['guard-off', R.guardOff];
    if (['cp', 'install', 'ln', 'rsync', 'tee'].includes(cmd) && (destIsGuard || cmd === 'tee'))
      return ['guard-off', R.guardOff];
    if (cmd === 'dd' && args.some((a) => /^of=/.test(a) && CLAUDE_DIR.test(a)))
      return ['guard-off', R.guardOff];
    if (
      (cmd === 'sed' && args.some((a) => /^-[a-zA-Z]*i/.test(a) || a === '--in-place')) ||
      (cmd === 'perl' && args.some((a) => /^-[a-zA-Z]*i/.test(a)))
    )
      return ['guard-off', R.guardOff];
    if (
      cmd === 'git' &&
      args.some((a) =>
        [
          'checkout',
          'restore',
          'rm',
          'mv',
          'reset',
          'stash',
          'clean',
          'switch',
          'apply',
          'am',
        ].includes(a),
      )
    )
      return ['guard-off', R.guardOff];
    if (cmd === 'cd' || cmd === 'pushd') return ['guard-off', R.guardOff];
  }
  if (
    INTERPRETERS.has(cmd) &&
    /\.claude(\/(settings|hooks)|(?!\/skills)(?![\w/]))/.test(codeOf(args))
  )
    return ['guard-off', R.guardOff];
  if (
    cmd === 'find' &&
    args.some((a) => CLAUDE_DIR.test(a) || a === '.') &&
    args.some((a) => ['-delete', '-exec', '-execdir'].includes(a))
  ) {
    if (args.some((a) => CLAUDE_DIR.test(a))) return ['guard-off', R.guardOff];
  }

  // nested sessions ---------------------------------------------------------------------------
  const isClaude =
    cmd === 'claude' ||
    ((cmd === 'npx' || cmd === 'bunx') &&
      args.some((a) => /^@anthropic-ai\/claude-code(@|$)/.test(a)));
  if (isClaude) {
    const harmless =
      args.length === 0
        ? false
        : args.every((a) => ['--version', '-v', '--help', '-h'].includes(a)) ||
          (['mcp', 'plugin'].includes(args[0]) && ['list', 'get'].includes(args[1])) ||
          args[0] === 'doctor';
    if (!harmless) return ['nested-session', R.nested];
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// File tools: Read, Grep, Glob, Edit, Write, NotebookEdit. MCP tools by name.
// ---------------------------------------------------------------------------------------------

const SECRET_FILE =
  /(^|\/)\.env(\.(?!example$)[\w.-]+)?$|\/\.config\/gh(\/|$)|\/\.ssh(\/|$)|\/\.aws(\/|$)|\/\.docker\/config\.json$|\/\.credentials\.json$|\/\.netrc$|\/\.git-credentials$|\/\.npmrc$|\/\.kube\/config$|^\/proc\/.*\/environ$/;
const GUARD_FILE = /(^|\/)\.claude\/(settings(\.local)?\.json|hooks(\/|$))/;

function judgeFile(tool, path, cwd = process.cwd()) {
  const home = homedir();
  // Through symlinks: a write to a link that points into .claude/ is a write to the guard.
  const abs = realOf(path.replace(/^~(?=\/|$)/, home), cwd);
  if (
    ['Read', 'Grep', 'Glob', 'NotebookRead', 'Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(
      tool,
    ) &&
    SECRET_FILE.test(abs)
  )
    return ['secrets', R.readSecret];
  // A search rooted at home or ~/.config reaches the credential directories under it.
  if (['Grep', 'Glob'].includes(tool) && [home, `${home}/.config`].includes(abs.replace(/\/$/, '')))
    return ['secrets', R.readSecret];
  if (['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(tool) && GUARD_FILE.test(abs))
    return ['guard-off', R.guardOff];
  return null;
}

// Programs whose appearance anywhere in a command's words is judged as if it started there: this
// is how a wrapper the guard does not know (`stdbuf -o0 gh pr merge 1`, `find . -exec rm -rf
// .claude \;`, `xargs gh pr merge`) is still followed to the command it runs.
const RULED = new Set([
  'gh',
  'git',
  'curl',
  'wget',
  'docker',
  'vercel',
  'wrangler',
  'flyctl',
  'fly',
  'railway',
  'netlify',
  'heroku',
  'cloudflared',
  'claude',
  'npx',
  'bunx',
  'pnpx',
  'printenv',
  'compgen',
  'node',
  'python',
  'python3',
  'perl',
  'ruby',
  'bash',
  'sh',
  'zsh',
  'dash',
  'rm',
  'mv',
  'unlink',
  'truncate',
  'shred',
  'tee',
  'source',
  'cat',
  'eval',
  'xargs',
]);

const NON_EXEC = new Set([
  'grep',
  'egrep',
  'fgrep',
  'rg',
  'ag',
  'ack',
  'echo',
  'printf',
  'ls',
  'cat',
  'head',
  'tail',
  'less',
  'more',
  'wc',
  'sort',
  'uniq',
  'diff',
  'cmp',
  'comm',
  'jq',
  'yq',
  'tr',
  'cut',
  'paste',
  'column',
  'file',
  'stat',
  'du',
  'df',
  'basename',
  'dirname',
  'realpath',
  'readlink',
  'touch',
  'mkdir',
  'test',
  '[',
  '[[',
  'git',
  'gh',
  'cd',
  'pushd',
  'mktemp',
  'date',
  'sleep',
  'true',
  'false',
  'which',
  'type',
  'man',
  'nl',
  'tac',
  'base64',
  'sha256sum',
  'md5sum',
]);

// Judges a piece of shell text: every command in it, every command inside it, and every
// program it hands text to. Anything it cannot follow is refused, never allowed.
export function judgeText(text, ctx, depth) {
  if (depth > 8)
    return [
      'unfollowable',
      'The command nests shells more than 8 levels deep; the guard cannot follow it. Write it as plain commands.',
    ];
  const { commands, unfollowable } = parseShell(text);
  if (unfollowable)
    return [
      'unfollowable',
      `The guard cannot follow this command (${unfollowable}). Write it as plain commands, without that construct.`,
    ];
  for (const c of commands) {
    const { cmd, args } = program(c.words.map(globTarget));
    // Programs given as text: bash -c / sh -c, eval.
    if (SHELLS.has(cmd) && args.includes('-c')) {
      const v = judgeText(args[args.indexOf('-c') + 1] ?? '', ctx, depth + 1);
      if (v) return v;
    }
    if (cmd === 'sg' && args.includes('-c')) {
      const v = judgeText(args[args.indexOf('-c') + 1] ?? '', ctx, depth + 1);
      if (v) return v;
    }
    if (cmd === 'eval') {
      const v = judgeText(args.join(' '), ctx, depth + 1);
      if (v) return v;
    }
    // A here-document is a program when a shell or an interpreter reads it (directly, or through
    // a pipe: `cat <<EOF | bash`); otherwise it is data.
    for (const h of c.heredocs) {
      const reader =
        SHELLS.has(cmd) || INTERPRETERS.has(cmd)
          ? { cmd, args }
          : c.pipeInto
            ? program(c.pipeInto.words)
            : null;
      if (!reader || interpreterHasProgram(reader.cmd, reader.args)) continue;
      if (SHELLS.has(reader.cmd)) {
        const v = judgeText(h.body, ctx, depth + 1);
        if (v) return v;
      } else if (INTERPRETERS.has(reader.cmd)) {
        const v = codeVerdict(h.body);
        if (v) return v;
      }
    }
    // Text piped into a shell or an interpreter that has no program of its own: the guard cannot
    // see the program (`curl ... | sh`, `echo 'gh pr merge 1' | bash`).
    if (c.pipeInto && !c.heredocs.length) {
      const r = program(c.pipeInto.words);
      if ((SHELLS.has(r.cmd) || INTERPRETERS.has(r.cmd)) && !interpreterHasProgram(r.cmd, r.args))
        return [
          'unfollowable',
          `Text piped into ${r.cmd} runs a program the guard cannot see. Run the commands themselves, or put them in a file and run that.`,
        ];
    }
    let v = judge(c, ctx);
    if (v) return v;
    // Unknown wrappers: judge every tail of the words that starts at a program the guard knows.
    // Programs that never run their arguments as commands (grep vercel docs/) are skipped.
    if (NON_EXEC.has(cmd)) continue;
    for (let k = 1; k < c.words.length; k++) {
      if (!RULED.has(basename(c.words[k]))) continue;
      v = judge(
        {
          words: c.words.slice(k),
          raw: c.words.slice(k).join(' '),
          redirects: [],
          inputs: [],
          heredocs: [],
        },
        ctx,
      );
      if (v) return v;
    }
  }
  return null;
}

export function decide(input) {
  const tool = input.tool_name ?? '';
  const ti = input.tool_input ?? {};
  const ctx = { cwd: input.cwd ?? process.cwd() };
  if (tool === 'Bash' || tool === 'Monitor') {
    const v = judgeText(String(ti.command ?? ''), ctx, 0);
    return v ? { id: v[0], reason: v[1] } : null;
  }
  if (tool.startsWith('mcp__')) {
    if (
      /merge|deploy|(create|update|delete|set|put|post|add|remove|enable|disable|dispatch|trigger|rerun|rerequest|run)_\w*(status|check|release|secret|protection|ruleset|ref|branch|workflow|environment|collaborator|hook|key|variable)/i.test(
        tool,
      )
    )
      return {
        id: 'mcp',
        reason:
          'This MCP tool can merge, deploy, change settings or rewrite refs; agents never do that here.',
      };
    return null;
  }
  const path = String(ti.file_path ?? ti.notebook_path ?? ti.path ?? '');
  if (!path) return null;
  const v = judgeFile(tool, path, ctx.cwd);
  return v ? { id: v[0], reason: v[1] } : null;
}

// Run as a script, also through a symlink or from a path with a space.
const isMain =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;
if (isMain) {
  let input;
  try {
    input = JSON.parse(readFileSync(0, 'utf8'));
  } catch {
    process.stderr.write('guard: unreadable hook input, refusing to be safe\n');
    process.exit(2);
  }
  let verdict;
  try {
    verdict = decide(input);
  } catch (e) {
    process.stderr.write(`guard: could not judge this call (${e.message}), refusing to be safe\n`);
    process.exit(2);
  }
  if (verdict) {
    process.stderr.write(`Blocked by .claude/hooks/guard.mjs [${verdict.id}]: ${verdict.reason}\n`);
    process.exit(2);
  }
  process.exit(0);
}
