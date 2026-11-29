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
import { readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// ---------------------------------------------------------------------------------------------
// A small shell reader: enough to see programs and arguments the way the shell will.
// ---------------------------------------------------------------------------------------------

// Splits into subcommands. Each is { words, raw, redirects }. Command substitutions and the
// string given to `bash -c`, `sh -c` and `eval` are read as subcommands too.
// Here-documents: a body under a quoted delimiter (<<'EOF', <<"EOF") is data and is dropped; under
// an unquoted one only its $(...) and `...` substitutions are kept, since the shell runs those.
// So `git commit -m "$(cat <<'EOF' ... EOF)"`, Claude Code's own form, passes its message as data.
export function stripHeredocs(text) {
  return text.replace(
    /<<-?[ \t]*(['"]?)([A-Za-z_][\w-]*)\1([^\n]*)\n([\s\S]*?)\n[ \t]*\2[ \t]*(?=\n|\)|$)/g,
    (_m, quote, delim, rest, body) => {
      const subs = quote ? [] : substitutions(body);
      return `<< ${delim}${rest}${subs.length ? `; ${subs.join('; ')}` : ''}\n${delim}`;
    },
  );
}

// The command substitutions in a piece of shell text, honouring backslash escapes: an escaped
// backtick or dollar is a literal character, not a substitution.
export function substitutions(text) {
  const out = [];
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\\') {
      i++;
      continue;
    }
    if (text[i] === '$' && text[i + 1] === '(') {
      let depth = 0;
      let j = i + 1;
      for (; j < text.length; j++) {
        if (text[j] === '\\') {
          j++;
          continue;
        }
        if (text[j] === '(') depth++;
        if (text[j] === ')' && --depth === 0) break;
      }
      out.push(text.slice(i + 2, j));
      i = j;
    } else if (text[i] === '`') {
      let j = i + 1;
      while (j < text.length && text[j] !== '`') j += text[j] === '\\' ? 2 : 1;
      out.push(text.slice(i + 1, j));
      i = j;
    }
  }
  return out;
}

export function parse(command) {
  const out = [];
  const pending = [command];
  while (pending.length) {
    const text = stripHeredocs(pending.shift());
    let words = [];
    let word = null;
    let raw = '';
    let redirects = [];
    let inputs = [];
    let redirectNext = false;
    const push = () => {
      if (word !== null) {
        if (redirectNext === 'out') redirects.push(word);
        else if (redirectNext === 'in') inputs.push(word);
        else words.push(word);
        redirectNext = false;
      }
      word = null;
    };
    const end = () => {
      push();
      if (words.length || redirects.length || inputs.length)
        out.push({ words, raw: raw.trim(), redirects, inputs });
      words = [];
      raw = '';
      redirects = [];
      inputs = [];
    };
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === '\\' && i + 1 < text.length) {
        word = (word ?? '') + text[++i];
        raw += c + text[i];
        continue;
      }
      if (c === "'") {
        const j = text.indexOf("'", i + 1);
        const s = j < 0 ? text.slice(i + 1) : text.slice(i + 1, j);
        word = (word ?? '') + s;
        raw += text.slice(i, j < 0 ? text.length : j + 1);
        i = j < 0 ? text.length : j;
        continue;
      }
      if (c === '"') {
        let j = i + 1;
        let s = '';
        while (j < text.length && text[j] !== '"') {
          if (text[j] === '\\' && j + 1 < text.length) s += text[++j];
          else s += text[j];
          j++;
        }
        pending.push(...substitutions(text.slice(i + 1, j)));
        word = (word ?? '') + s;
        raw += text.slice(i, j + 1);
        i = j;
        continue;
      }
      if (c === '$' && text[i + 1] === '(') {
        let depth = 0;
        let j = i + 1;
        for (; j < text.length; j++) {
          if (text[j] === '(') depth++;
          if (text[j] === ')' && --depth === 0) break;
        }
        pending.push(text.slice(i + 2, j));
        word = (word ?? '') + text.slice(i, j + 1);
        raw += text.slice(i, j + 1);
        i = j;
        continue;
      }
      if (c === '`') {
        const j = text.indexOf('`', i + 1);
        pending.push(text.slice(i + 1, j < 0 ? text.length : j));
        i = j < 0 ? text.length : j;
        continue;
      }
      if (
        c === ';' ||
        c === '\n' ||
        c === '&' ||
        c === '|' ||
        c === '(' ||
        c === ')' ||
        (c === '{' && word === null)
      ) {
        end();
        continue;
      }
      if (c === '>' || c === '<') {
        push();
        const start = i;
        while (text[i + 1] === '>' || text[i + 1] === '&' || text[i + 1] === '<') i++;
        // `2>&1` and `>&2` name no file.
        if (/^\d/.test(text[i + 1] ?? '') && (text[i] === '&' || text[i - 1] === '&')) continue;
        if (c === '>') redirectNext = 'out';
        // `< file` reads the file; `<<` (here-document) and `<<<` (here-string) do not name one.
        else if (i === start) redirectNext = 'in';
        raw += c;
        continue;
      }
      if (/\s/.test(c)) {
        push();
        raw += c;
        continue;
      }
      word = (word ?? '') + c;
      raw += c;
    }
    end();
  }
  // `bash -c 'x'`, `sh -c "x"`, `eval x`: read the program text as well.
  for (const seg of [...out]) {
    const w = program(seg.words);
    if (['bash', 'sh', 'zsh', 'dash'].includes(w.cmd) && w.args[0] === '-c' && w.args[1])
      out.push(...parse(w.args[1]));
    if (w.cmd === 'eval' && w.args.length) out.push(...parse(w.args.join(' ')));
  }
  return out;
}

const WRAPPERS = new Set(['sudo', 'nohup', 'command', 'exec', 'time', 'builtin', 'nice']);

// The program a subcommand runs and its arguments, past wrappers and VAR=value prefixes.
export function program(words) {
  let i = 0;
  for (;;) {
    const w = words[i];
    if (w === undefined) return { cmd: '', args: [] };
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(w)) i++;
    else if (w === 'env') {
      i++;
      while (words[i] && (words[i].startsWith('-') || /^[A-Za-z_]\w*=/.test(words[i])))
        i += words[i] === '-u' ? 2 : 1;
    } else if (w === 'timeout') {
      i++;
      while (words[i] && words[i].startsWith('-')) i++;
      i++;
    } else if (WRAPPERS.has(w)) {
      i++;
      while (words[i] && words[i].startsWith('-')) i++;
    } else return { cmd: basename(w), path: w, args: words.slice(i + 1) };
  }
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
const ENV_SECRET =
  /(process\.env|os\.environ|getenv|ENV)\W{0,4}[\w'"]*(TOKEN|SECRET|PASSWORD|PASSWD|_KEY|AUTH|CREDENTIAL)/i;

// `gh api` with a method that writes, or with fields (an implicit POST).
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
  const { cmd, args } = program(seg.words);
  const all = [cmd, ...args];
  const text = seg.raw;

  // merge -----------------------------------------------------------------------------------
  if (cmd === 'gh' && args[0] === 'pr' && args[1] === 'merge') return ['merge', R.merge];
  if (cmd === 'gh' && args[0] === 'api') {
    const valued =
      /^(-X|--method|-H|--header|-f|-F|--field|--raw-field|--input|-q|--jq|-t|--template|--hostname|-p|--preview|--cache)$/;
    const path = args.find(
      (a, i) => i > 0 && !a.startsWith('-') && !valued.test(args[i - 1] ?? ''),
    );
    const writes = ghApiWrites(args);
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
  const scriptAt = ['bash', 'sh', 'zsh', 'dash'].includes(cmd)
    ? args.findIndex(
        (a, i) =>
          !/^[-+]/.test(a) &&
          !/^[-+]o$/.test(args[i - 1] ?? '') &&
          !/^[-+]O$/.test(args[i - 1] ?? ''),
      )
    : -1;
  const runsDeploy =
    basename(seg.words[0] ?? '') === 'deploy.sh'
      ? args
      : scriptAt >= 0 && basename(args[scriptAt]) === 'deploy.sh'
        ? args.slice(scriptAt + 1)
        : null;
  if (cmd === 'deploy.sh' || runsDeploy) {
    const first = (cmd === 'deploy.sh' ? args : runsDeploy).find((a) => !a.startsWith('-'));
    const syntaxOnly =
      ['bash', 'sh'].includes(cmd) &&
      args.slice(0, Math.max(scriptAt, 0)).some((a) => /^-[a-zA-Z]*n[a-zA-Z]*$/.test(a));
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
  if (['export', 'declare', 'typeset'].includes(cmd) && args.every((a) => /^-[px]+$/.test(a)))
    return ['secrets', R.printSecret];
  if (cmd === 'ps' && args.some((a) => /^[a-zA-Z]*e[a-zA-Z]*$/.test(a) && !a.startsWith('-')))
    return ['secrets', R.printSecret];
  if (['echo', 'printf', 'cat', 'tee', 'base64', 'xxd'].includes(cmd) && SECRET_VAR.test(text))
    return ['secrets', R.printSecret];
  if (INTERPRETERS.has(cmd) && (ENV_DUMP.test(codeOf(args)) || ENV_SECRET.test(codeOf(args))))
    return ['secrets', R.printSecret];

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

function judgeFile(tool, path) {
  const home = homedir();
  const abs = resolve(path.replace(/^~(?=\/|$)/, home));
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

export function decide(input) {
  const tool = input.tool_name ?? '';
  const ti = input.tool_input ?? {};
  const ctx = { cwd: input.cwd ?? process.cwd() };
  if (tool === 'Bash' || tool === 'Monitor') {
    for (const seg of parse(String(ti.command ?? ''))) {
      const v = judge(seg, ctx);
      if (v) return { id: v[0], reason: v[1] };
    }
    return null;
  }
  if (tool.startsWith('mcp__')) {
    if (
      /merge|deploy|release|secret|branch_protection|delete_(branch|repo|ref)|update_ref|create_ref|workflow_dispatch|status|check_run/i.test(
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
  const v = judgeFile(tool, path);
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
