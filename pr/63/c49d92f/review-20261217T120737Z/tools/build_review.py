import json, sys

R = '<scratch>/review-parts'
SHA = 'c49d92f51ffc1ea8ed5793ac9235b817e3c55ef9'
spec = json.load(open(f'{R}/record.json'))
parts = [open(f'{R}/{p}').read().rstrip('\n') for p in spec['parts']]
record = {
    'verdict': spec['verdict'],
    'commit': SHA,
    'findings': [{k: f[k] for k in ('id', 'severity', 'title', 'evidence')} for f in spec['findings']],
    'checklist': {k: {'result': v['result'], 'reason': v['reason']} for k, v in spec['checklist'].items()},
}
body = '\n\n'.join(parts)
body += '\n\n## The verdict record\n\n```json\n' + json.dumps(record, indent=2) + '\n```\n\nVerdict: ' + spec['verdict'] + '\n'
open('<scratch>/review.md', 'w').write(body)
vj = {
    'commit': SHA,
    'verdict': spec['verdict'],
    'checklist': {k: {'result': v['result'], 'evidence': v['reason']} for k, v in spec['checklist'].items()},
    'findings': [
        {'severity': {'blocker': 'Blocker', 'should-fix': 'Should-fix', 'note': 'Note'}[f['severity']],
         'file': f['vj_file'], 'line': f['vj_line'], 'evidence': f'{f["id"]}: {f["title"]}. {f["vj_evidence"]}'}
        for f in spec['findings']
    ],
}
open('<scratch>/verdict.json', 'w').write(json.dumps(vj, indent=2) + '\n')
print(len(body.splitlines()), 'lines', len(body), 'chars')
