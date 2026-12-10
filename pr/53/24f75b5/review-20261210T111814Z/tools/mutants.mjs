import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const Q = 'scripts/qa/qa.test.sh', A = 'scripts/qa/allure.test.mjs', T = 'scripts/qa/gitleaks-logs.toml', L = 'scripts/qa/save-log.sh';
export const MUTANTS = {
  M1: ['ran\'s mask without the IPv4 address rule', Q, '["tailnet address", new RegExp(`(?<=', '["tailnet address", new RegExp(`(?!)(?<='],
  M2: ['ran\'s mask without the report-link rule', Q, '["report server", /(?:https?', '["report server", /(?!)(?:https?'],
  M3: ['ran\'s mask without the ts.net rule', Q, '["tailnet host", /(?<!', '["tailnet host", /(?!)(?<!'],
  M4: ['the printed output without its final newline', Q, 'process.stdout.write(out.join("\\n") + "\\n");', 'process.stdout.write(out.join("\\n"));'],
  M5: ['the link mask\'s scheme back to any scheme', Q, '["report server", /(?:https?:\\/\\/|', '["report server", /(?:[a-z][a-z0-9+.-]*:\\/\\/|'],
  O4: ['ran prints its file on a pass', Q, 'if (rc !== "0") {', 'if (true) {'],
  O5: ['ran always passes', Q, 'if [ "$1" = 0 ]; then pass=$((pass + 1)); head="ok   $2";', 'if true; then pass=$((pass + 1)); head="ok   $2";'],
  O6: ['ran prints no output', Q, 'if (rc !== "0") {', 'if (false) {'],
  O8: ['the Allure call site back to ok $? 0', Q, 'node --test "$here/allure.test.mjs" > "$t/allure" 2>&1; ran $? "Allure guard and video self-test" "$t/allure"', 'node --test "$here/allure.test.mjs" > "$t/allure" 2>&1; ok $? 0 "Allure guard and video self-test"'],
  X1: ['no rescan: print after the first round that held a line back', Q, '[ "$code" = 1 ] && held "$d.json" "$d/out.txt" 2>/dev/null && code=0 || break', '[ "$code" = 1 ] && held "$d.json" "$d/out.txt" 2>/dev/null && { cat "$d/out.txt"; rm -rf -- "$d" "$d.json"; return 0; } || break'],
  X2: ['a gitleaks exit other than 1 counts as clean', Q, 'if [ "$code" = 0 ] && [ "$(node', 'if [ "$code" != 1 ] || [ "$(node'],
  X3: ['a passing run whose output the guard cannot clear still counts as a pass', Q, 'guarded "$head" "$1" "$3" || { [ "$1" != 0 ] || { pass=$((pass - 1)); fail=$((fail + 1)); }; }', 'guarded "$head" "$1" "$3" || :'],
  X4: ['held keeps the whole first line (the label) instead of its first word', Q, '${n === 1 ? lines[0].split(" ")[0] : "     |"}', '${n === 1 ? lines[0] : "     |"}'],
  X5: ['held replaces only a finding\'s start line', Q, 'n <= Math.max(f.StartLine, f.EndLine)', 'n <= f.StartLine'],
  X6: ['the mask leaves a NUL byte in place', Q, 'line.replaceAll("\\0", "<NUL>")', 'line'],
  X7: ['one counter for every placeholder name', Q, 'count.set(name, (count.get(name) ?? 0) + 1);\n          seen.set(key, count.get(name));', 'count.set("all", (count.get("all") ?? 0) + 1);\n          seen.set(key, count.get("all"));'],
  X8: ['ran\'s IPv6 mask back to five groups (e4af794)', Q, 'a1e0(?::[0-9a-f]{0,4}){1,6}(?![0-9a-f:])', 'a1e0(?::[0-9a-f]{0,4}){1,5}(?![0-9a-f:])'],
  X9: ['the IPv6 rule back to five groups (e4af794)', T, '{0,4}){1,6})', '{0,4}){1,5})'],
  X10: ['ran\'s gitleaks call without --ignore-gitleaks-allow (its flags drift from save-log.sh)', Q, 'gitleaks dir "$d" --no-banner --redact --log-level error --ignore-gitleaks-allow -c', 'gitleaks dir "$d" --no-banner --redact --log-level error -c'],
  X11: ['ran decodes one level only (--max-decode-depth 1): its flags drift', Q, 'gitleaks dir "$d" --no-banner --redact --log-level error --ignore-gitleaks-allow -c', 'gitleaks dir "$d" --no-banner --redact --log-level error --ignore-gitleaks-allow --max-decode-depth 1 -c'],
  X12: ['save-log.sh decodes deeper (--max-decode-depth 8), ran unchanged', L, 'gitleaks dir "$scan" --no-banner --redact --verbose --log-level error --ignore-gitleaks-allow \\', 'gitleaks dir "$scan" --no-banner --redact --verbose --log-level error --ignore-gitleaks-allow --max-decode-depth 8 \\'],
  X13: ['the guard-failure line prints the label too', Q, 'echo "FAIL <held back: the log guard could not clear this output (gitleaks exit $code, round $round)>"', 'echo "FAIL $1 <held back: the log guard could not clear this output (gitleaks exit $code, round $round)>"'],
  N10a: ['a six-case link stub (four tail samples and the two sent-files links)', Q, 'cat "$t"/tail{1,2,3,4,5,6,7,8,9,10}/out.txt;', 'cat "$t"/tail{1,2,3,4}/out.txt;'],
  N10b: ['a new direct ok $? line for a test file, into a temp file named with letters', Q, 'node --test "$here/allure.test.mjs" > "$t/allure" 2>&1;', 'node "$here/review-verdict.test.mjs" > "$t/rvdirect" 2>&1; ok $? 0 "a direct line"\nnode --test "$here/allure.test.mjs" > "$t/allure" 2>&1;'],
  N10c: ['a new direct ok $? line for a test file, into a temp file named with a digit', Q, 'node --test "$here/allure.test.mjs" > "$t/allure" 2>&1;', 'node "$here/review-verdict.test.mjs" > "$t/rv2" 2>&1; ok $? 0 "a direct line"\nnode --test "$here/allure.test.mjs" > "$t/allure" 2>&1;'],
  N10d: ['a new direct ok $? line for a test file, with no space before the redirect', Q, 'node --test "$here/allure.test.mjs" > "$t/allure" 2>&1;', 'node "$here/review-verdict.test.mjs" >"$t/rvdirect" 2>&1; ok $? 0 "a direct line"\nnode --test "$here/allure.test.mjs" > "$t/allure" 2>&1;'],
  X14: ['the guard-failure line keeps the run\'s ok or FAIL word (CodeRabbit\'s third finding undone)', Q, 'echo "FAIL <held back: the log guard', 'echo "${1%% *} <held back: the log guard'],
  X8b: ['ran\'s IPv6 mask takes at most three groups before ::, so an address ending in :: is not masked whole (X8 re-expressed)', Q, '(?::[0-9a-f]{1,4}){0,5}::(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4}){0,4})?|(?::[0-9a-f]{0,4}){1,4})(?=', '(?::[0-9a-f]{1,4}){0,3}::(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4}){0,4})?|(?::[0-9a-f]{0,4}){1,4})(?='],
  X9b: ['the IPv6 rule takes at most three groups before :: (X9 re-expressed)', T, '(?::[0-9a-f]{1,4}){0,5}::', '(?::[0-9a-f]{1,4}){0,3}::'],
  X10b: ['ran\'s flag array without --ignore-gitleaks-allow (X10 re-expressed)', Q, 'guard_flags=(--no-banner --redact --log-level error --ignore-gitleaks-allow -c', 'guard_flags=(--no-banner --redact --log-level error -c'],
  X11b: ['ran\'s flag array with --max-decode-depth 1 (X11 re-expressed)', Q, 'guard_flags=(--no-banner --redact --log-level error --ignore-gitleaks-allow -c', 'guard_flags=(--no-banner --redact --log-level error --ignore-gitleaks-allow --max-decode-depth 1 -c'],
  X13b: ['the guard-failure line prints the label too (X13 re-expressed)', Q, 'echo "FAIL <held back: the log guard could not clear this output ($why)>"', 'echo "FAIL $1 <held back: the log guard could not clear this output ($why)>"'],
  Y1: ['the IPv6 rule without its optional :port', T, '(?::[0-9]{1,5})?(?:[^0-9a-f:]|$)', '(?:[^0-9a-f:]|$)'],
  Y2: ['the mask\'s lookahead without the optional :port', Q, '(?=(?::[0-9]{1,5})?(?![0-9a-f:]))', '(?![0-9a-f:])'],
  Y3: ['the mask\'s full-address branch takes four groups, not five', Q, '/(?<![0-9a-f:])fd7a:115c:a1e0(?:(?::[0-9a-f]{1,4}){5}|', '/(?<![0-9a-f:])fd7a:115c:a1e0(?:(?::[0-9a-f]{1,4}){4}|'],
  Y4: ['the gitleaks call without its time limit', Q, 'timeout "$guard_limit" gitleaks dir "$d"', 'gitleaks dir "$d"'],
  Y5: ['no check that gitleaks is installed', Q, '  command -v gitleaks > /dev/null 2>&1 || { echo "FAIL <held back: gitleaks is not installed, so the log guard cannot clear this output>"; return 1; }\n', ''],
  Y6: ['no stop when the scan folder cannot be made', Q, ' || { echo "FAIL <held back: ran could not make a folder to scan this output in>"; return 1; }', ''],
  Y7: ['the time-limit message keyed on exit 125, not 124', Q, '124) why="gitleaks did not finish', '125) why="gitleaks did not finish'],
  Y8: ['the round limit reported as gitleaks exit 0 again (N2 undone)', Q, '0) why="still flagged after round $round" ;;', '0) why="gitleaks exit $code, round $round" ;;'],
  Y9: ['an extra flag in ran\'s gitleaks call, outside the array', Q, '"${guard_flags[@]}" --report-format json', '"${guard_flags[@]}" --max-decode-depth 1 --report-format json'],
  Y10: ['the mask\'s port lookahead takes four digits at most', Q, '(?=(?::[0-9]{1,5})?(?![0-9a-f:]))', '(?=(?::[0-9]{1,4})?(?![0-9a-f:]))'],
  A1: ['stopIf without its ESRCH catch', A, "  try {\n    process.kill(pid, 'SIGKILL');\n  } catch (error) {\n    if (error.code !== 'ESRCH') throw error;\n  }\n};\nconst stopStub", "  process.kill(pid, 'SIGKILL');\n};\nconst stopStub"],
  A2: ['the finally kills recorded pids without the command-line check', A, 'for (const r of seen) stopIf(r.pid, (argv) => argv.join(\'\\0\') === r.argv);', 'for (const r of seen) stopIf(r.pid, () => true);'],
  A3: ['stopStub without the command-line check', A, 'const stopStub = (pid, npm) => stopIf(pid, (argv) => argv.includes(npm));', 'const stopStub = (pid, npm) => stopIf(pid, () => true);'],
  A4: ['the timeout message lists every recorded pid again', A, '${seen.filter((r) => running(r.pid)).map((r) => r.pid)}', '${seen.map((r) => r.pid)}'],
  A5: ['the timed-out-wait case waits for nothing', A, "          () => !seen.some((r) => running(r.pid)),\n          'every process of the run to stop',", "          () => true,\n          'every process of the run to stop',"],
  A6: ['the new case does not check that the home is gone', A, '      assert.equal(existsSync(s.home), false);\n', ''],
  A7: ['cleanup stops stubs after removing the home', A, "    for (const f of existsSync(state) ? readdirSync(state) : [])\n      if (f.startsWith('hanging-')) stopStub(Number(read(f)), join(bin, 'npm'));\n    rmSync(home, { recursive: true, force: true });", "    rmSync(home, { recursive: true, force: true });\n    for (const f of existsSync(state) ? readdirSync(state) : [])\n      if (f.startsWith('hanging-')) stopStub(Number(read(f)), join(bin, 'npm'));"],
};
const [dir, id] = process.argv.slice(2);
if (id) {
  const [, file, from, to] = MUTANTS[id];
  const p = join(dir, file), text = readFileSync(p, 'utf8');
  const n = text.split(from).length - 1;
  if (n !== 1) { console.error(`${id}: the text to change occurs ${n} times in ${file}`); process.exit(1); }
  writeFileSync(p, text.replace(from, () => to));
}
