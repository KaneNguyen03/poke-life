# Item 2: my list, written before reading the fix (git 2.43.0 on codebox)

Ways something outside the temporary repository can change what git does there or what it pushes.
Each gets a probe at the head against a throwaway remote (results in 02-premise-results.md).

## A. Environment variables

A1  GIT_CONFIG_COUNT / GIT_CONFIG_KEY_n / GIT_CONFIG_VALUE_n (any config: hooksPath, autocrlf, filters, insteadOf, fsmonitor, sshCommand, credential.helper)
A2  GIT_CONFIG_PARAMETERS (what `git -c` passes to children)
A3  GIT_CONFIG_GLOBAL, GIT_CONFIG_SYSTEM, GIT_CONFIG (config file paths); GIT_CONFIG_NOSYSTEM unset
A4  HOME, XDG_CONFIG_HOME (global config, attributes, ignore, credential store)
A5  GIT_DIR, GIT_WORK_TREE, GIT_INDEX_FILE, GIT_COMMON_DIR, GIT_NAMESPACE, GIT_CEILING_DIRECTORIES
A6  GIT_OBJECT_DIRECTORY, GIT_ALTERNATE_OBJECT_DIRECTORIES
A7  GIT_REPLACE_REF_BASE, GIT_NO_REPLACE_OBJECTS (unset), GIT_GRAFT_FILE, GIT_SHALLOW_FILE
A8  GIT_EXEC_PATH (git-* subcommands, git-remote-https)
A9  GIT_TEMPLATE_DIR (hooks, config, info/attributes, info/exclude, info/grafts, objects/info/alternates copied at init)
A10 GIT_SSH, GIT_SSH_COMMAND, GIT_SSH_VARIANT, GIT_ASKPASS, SSH_ASKPASS, GIT_TERMINAL_PROMPT
A11 GIT_EDITOR, EDITOR, VISUAL, GIT_SEQUENCE_EDITOR, GIT_PAGER, PAGER
A12 GIT_AUTHOR_* / GIT_COMMITTER_* / EMAIL (identity and dates in the commit)
A13 GIT_ALLOW_PROTOCOL, GIT_PROTOCOL_FROM_USER, GIT_PROXY_COMMAND
A14 GIT_SSL_NO_VERIFY, GIT_SSL_CAINFO, GIT_SSL_CAPATH, GIT_SSL_CERT/KEY, GIT_HTTP_* , GIT_CURL_VERBOSE, GIT_TRACE* (trace to a file: could write the token-bearing URL)
A15 http_proxy, https_proxy, all_proxy, no_proxy (and upper case); SSL_CERT_FILE / SSL_CERT_DIR (curl/openssl)
A16 GIT_TEST_* knobs honoured by release builds (GIT_TEST_FSMONITOR names a hook command)
A17 GIT_EXTERNAL_DIFF, GIT_DIFF_OPTS (only if the script diffs)
A18 GIT_LITERAL/GLOB/NOGLOB/ICASE_PATHSPECS (change what `git add <pathspec>` matches)
A19 GIT_ATTR_NOSYSTEM unset, GIT_ATTR_SOURCE (2.40+: read attributes from a tree-ish)
A20 GIT_DEFAULT_HASH (sha256 repo: push would fail, honest log refused)
A21 LANG / LC_ALL (message text the script may parse for "rejected"/"fetch first")
A22 PATH (which git, gitleaks, node, gh, sh helpers run)
A23 Non-git helpers fed the caller's env: GITLEAKS_CONFIG / GITLEAKS_CONFIG_TOML (scanner rules), NODE_OPTIONS (--require code in node), GH_HOST / GH_CONFIG_DIR / GH_TOKEN

## B. Files git reads with no variable naming them

B1  System config $(prefix)/etc/gitconfig (/etc/gitconfig)
B2  System attributes $(prefix)/etc/gitattributes
B3  Per-user config ~/.gitconfig, ~/.config/git/config
B4  Per-user attributes ~/.config/git/attributes, ignore ~/.config/git/ignore, credentials ~/.git-credentials
B5  Default templates /usr/share/git-core/templates (root-owned; hooks/*.sample inert)
B6  The caller's working directory and its .git (any git call without -C / GIT_DIR)
B7  A .git above the temporary folder (discovery when TMPDIR points inside a repository)
B8  The remote's own config and hooks (local or file:// transport runs receive-pack there)

## C. What PATH resolves / helpers

C1  git itself, gitleaks, node, gh, sed, cp, cat found on PATH
C2  credential helper (credential.helper; `gh auth git-credential`)
C3  remote helpers git-remote-<x> (`x::url`), ext:: transport, --receive-pack / remote.*.receivepack
C4  ssh / askpass / editor / pager
C5  core.fsmonitor hook command, filter.<x>.clean/process, diff/textconv drivers

## D. Object stores and history rewriting

D1  objects/info/alternates (from template or env)
D2  refs/replace/* (a hook or the remote's fetch planting a replace ref), GIT_REPLACE_REF_BASE
D3  info/grafts, GIT_GRAFT_FILE
D4  shallow file (fetch --depth) vs the ancestor check
D5  a remote that accepts the push then holds another commit; one that moves back

## E. What the saved files can make git do

E1  .gitattributes among the logs: text / eol=crlf / eol=lf (CRLF rewritten)
E2  .gitattributes working-tree-encoding=UTF-16 (scanner reads UTF-16, blob holds UTF-8)
E3  .gitattributes ident ($Id: x$ collapsed), filter=<x> with no driver, export-ignore
E4  .gitignore among the logs (a log left out), also in a subfolder
E5  .gitmodules + a nested .git (gitlink: content not pushed), a file named .git in a subfolder
E6  symlinks among the logs (git stores the target string, the scanner may not read it)
E7  file names that are tokens; very long names; names with newlines
E8  executable bit (N3: read-back ignores modes)
E9  .gitleaksignore / .gitleaks.toml / `gitleaks:allow` among the logs (scanner, not git)
