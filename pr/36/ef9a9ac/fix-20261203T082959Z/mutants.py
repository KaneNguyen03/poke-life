import json
import pathlib
import subprocess
import sys

root = pathlib.Path(sys.argv[1])
spec = json.loads(pathlib.Path(sys.argv[2]).read_text())
out = pathlib.Path(sys.argv[3])
out.mkdir(parents=True, exist_ok=True)
only = set(sys.argv[4:])

summary = []
for mutant in spec:
    if only and mutant['id'] not in only:
        continue
    originals = {}
    try:
        for edit in mutant['edits']:
            f = root / edit['file']
            if edit['file'] not in originals:
                originals[edit['file']] = f.read_text()
            text = f.read_text()
            assert text.count(edit['old']) == 1, (mutant['id'], edit['old'])
            f.write_text(text.replace(edit['old'], edit['new']))
        diff = subprocess.run(['git', 'diff'], cwd=root, capture_output=True, text=True).stdout
        log = []
        code = 0
        for command in mutant['commands']:
            p = subprocess.run(command, cwd=root, shell=True, capture_output=True, text=True, timeout=600)
            log.append(f'$ {command}\n{p.stdout}{p.stderr}exit={p.returncode}\n')
            if p.returncode != 0:
                code = p.returncode
                break
    finally:
        for name, text in originals.items():
            (root / name).write_text(text)
    status = subprocess.run(['git', 'status', '--porcelain'], cwd=root, capture_output=True, text=True).stdout
    assert status == '', (mutant['id'], status)
    verdict = 'killed' if code != 0 else 'survived'
    (out / f"{mutant['id']}.txt").write_text(
        f"{mutant['id']}: {mutant['title']}\n\n{diff}\n" + '\n'.join(log) + f'\nresult: {verdict} (exit={code})\n'
    )
    summary.append(f"{mutant['id']}\t{verdict}\texit={code}\t{mutant['title']}")
    print(summary[-1], flush=True)

with open(out / 'summary.txt', 'a') as f:
    f.write('\n'.join(summary) + '\n')
