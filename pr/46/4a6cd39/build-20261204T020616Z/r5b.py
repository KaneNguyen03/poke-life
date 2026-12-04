from pathlib import Path
import subprocess
root = Path('/home/ubuntu/orca/workspaces/poke-life/pr8-payments')
scratch = Path('/tmp/tmp.24ocVcgngA')
controller = root / 'apps/api/src/modules/payments/payments.controller.ts'
matrix = root / 'apps/api/test/authz/authz-matrix.int.test.ts'
saved = {p: p.read_text() for p in [controller, matrix]}
try:
    s = saved[controller].replace("import { Policy }", "import { AppError } from '../../common/app-error.js';\nimport { Policy }")
    anchor = "  @Post(':orderId/simulate')"
    s = s.replace(anchor, "  @Post(':orderId/qa-unlimited')\n  @Policy.owner('order')\n  qaUnlimited(): never {\n    throw new AppError('NOT_FOUND', 'No such order.');\n  }\n\n" + anchor)
    controller.write_text(s)
    original = subprocess.check_output(['git', 'show', 'd80528b:apps/api/test/authz/authz-matrix.int.test.ts'], cwd=root, text=True)
    row = "  { route: 'POST /payments/:orderId/qa-unlimited', path: '/payments/00000000-0000-4000-8000-000000000999/qa-unlimited', expect: { ...all(404), anon: 401 } },\n"
    for label, text in [('old', original), ('new', saved[matrix])]:
        matrix.write_text(text.replace('const ROWS: MatrixRow[] = [\n', 'const ROWS: MatrixRow[] = [\n' + row))
        result = subprocess.run([str(scratch / 'step.sh'), str(scratch / f'red/r5b-{label}.txt'), 'npx', 'vitest', 'run', '--project', 'int', 'test/authz/authz-matrix.int.test.ts'], cwd=root / 'apps/api')
        print(f'r5b-{label}: exit={result.returncode}', flush=True)
finally:
    for path, text in saved.items():
        path.write_text(text)
