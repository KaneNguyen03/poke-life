#!/usr/bin/env python3
import subprocess, sys

UI = ('apps/api', ['npx', 'vitest', 'run', 'src/modules/ai', 'test/ai/bowl-suggestions.int.test.ts', 'test/ai/smoke.int.test.ts'])
U = ('apps/api', ['npx', 'vitest', 'run', '--project', 'unit', 'src/modules/ai'])
SM = ('apps/api', ['npx', 'vitest', 'run', '--project', 'int', 'test/ai/smoke.int.test.ts'])

P = 'apps/api/src/modules/ai/ai-prompt.ts'
PR = 'apps/api/src/modules/ai/ai-pricing.ts'
SMK = 'apps/api/src/modules/ai/smoke.ts'
C = 'apps/api/src/modules/ai/ai-client.ts'

M = [
    ('C01', 'S3: inference_geo removed from the request', P, "    inference_geo: 'global',\n", '', UI),
    ('C02', "S3: inference_geo set to 'us'", P, "    inference_geo: 'global',\n", "    inference_geo: 'us',\n", UI),
    ('C03', 'N11 (R03): API_ADDED_INPUT_TOKENS 2,000 to 0', PR, 'export const API_ADDED_INPUT_TOKENS = 2_000;', 'export const API_ADDED_INPUT_TOKENS = 0;', U),
    ('C04', "N11 (R05): the rescue does not read the first attempt's output", PR, '  return attempt(input) + attempt(input + output);', '  return attempt(input) + attempt(input);', U),
    ('C05', 'N13 (R14): costAtMostReservation always true', SMK, '      usage !== null && reserved !== undefined && usage.costMicroUsd <= reserved,', '      usage !== null && reserved !== undefined,', SM),
    ('C06', 'N13 (R15): everyAttemptModelPriced always true', SMK, '      (attempt) => attempt.model !== undefined && attempt.model in MODEL_PRICES,', '      (attempt) => attempt.model !== undefined,', SM),
    ('C07', 'smoke: a geo 400 never explained', SMK, "    status === 400 && failure instanceof Error && /inference_geo/i.test(failure.message);", '    false;', SM),
    ('C08', 'smoke: real input tokens not printed', SMK, '        realPerAttempt: attempts.map((attempt) => attempt.inputTokens),', '        realPerAttempt: [],', SM),
    ('C09', 'a 400 keeps its reservation instead of settling at $0', C, 'return error instanceof Anthropic.APIError && error.status !== undefined;', 'return error instanceof Anthropic.APIError && error.status !== undefined && error.status !== 400;', UI),
]

only = set(sys.argv[1:])
for mid, desc, f, old, new, (cwd, cmd) in M:
    if only and mid not in only:
        continue
    subprocess.run(['python3', '<scratch>/bin/mutate.py', mid, desc, f, old, new, cwd, *cmd])
