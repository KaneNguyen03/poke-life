SL, QT = 'scripts/qa/save-log.sh', 'scripts/qa/qa.test.sh'
Q3_OLD = """  [ "$(tgit cat-file commit HEAD | sed '1,/^$/d')" = "$(printf '%s\\n' "$msg")" ] || { echo "its message"; return; }\n"""
Q4_OLD = """  [ "$(tgit log -1 --format='%an <%ae>%n%cn <%ce>' HEAD)" = "$ident" ] || echo "its author or committer"\n"""
P2B_OLD = """printf '%s\\n%s\\n' "$msg" "$ident" > "$scan/1/file.txt\""""
P2B_NEW = """printf '%s\\n' "$msg" > "$scan/1/file.txt\""""
Q2_NEW = "if ! cmp -s <(expected_tree | sed -zE 's/^[0-9a-f]+ //') <(tree_of HEAD | sed -zE 's/^[0-9a-f]+ //'); then"
MUTANTS = [
    ('Q1', 'the read-back skipped', SL, '  why="$(differs)"\n', '  why=""\n'),
    ('Q2', 'the tree compared by names only', SL, 'if ! cmp -s <(expected_tree) <(tree_of HEAD); then', Q2_NEW),
    ('Q3', 'the message left out of the read-back', SL, Q3_OLD, ''),
    ('Q4', 'the identity left out of the read-back', SL, Q4_OLD, ''),
    ('Q5', 'the isolation removed', SL, 'tgit() { GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1 git -C "$tmp" "$@"; }', 'tgit() { git -C "$tmp" "$@"; }'),
    ('Q6', 'the bound removed from the fixture search', QT, '    for _ in range(1000):\n', '    while True:\n'),
    ('Q7', 'the fresh token per try removed (the token given is used)', QT, 'zlib.compress(prefix + b"ghp_" + os.urandom(18).hex().encode() + b" " +', 'zlib.compress(prefix + tok + b" " +'),
    ('Q8', 'the time limit on fx removed', QT, "  timeout 60 python3 -c '\n", "  python3 -c '\n"),
    ('Q9', "git's date variables not cleared", SL, 'unset GIT_AUTHOR_DATE GIT_COMMITTER_DATE\n', ''),
    ('P2b', 'the identity no longer scanned (it is still read back)', SL, P2B_OLD, P2B_NEW),
    ('P6', 'a copy that could not be made named by its file name before the list is read', SL, 'echo "save-log: ${copy[i]}: no scan copy could be made', 'echo "save-log: ${label[i]}: no scan copy could be made'),
]
Q2B_NEW = "if ! cmp -s <(expected_tree | sed -zE 's/^[0-9a-f]+ //' | LC_ALL=C sort -z) <(tree_of HEAD | sed -zE 's/^[0-9a-f]+ //' | LC_ALL=C sort -z); then"
MUTANTS.append(('Q2b', 'the tree compared by names only (re-sorted after the hashes are dropped)', SL, 'if ! cmp -s <(expected_tree) <(tree_of HEAD); then', Q2B_NEW))
