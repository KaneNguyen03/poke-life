#!/usr/bin/env python3
import subprocess, sys

U = ('apps/api', ['npx', 'vitest', 'run', '--project', 'unit', 'src/modules/ai'])
I = ('apps/api', ['npx', 'vitest', 'run', '--project', 'int', 'test/ai/bowl-suggestions.int.test.ts'])
SM = ('apps/api', ['npx', 'vitest', 'run', '--project', 'int', 'test/ai/smoke.int.test.ts'])
UI = ('apps/api', ['npx', 'vitest', 'run', 'src/modules/ai', 'test/ai/bowl-suggestions.int.test.ts'])
D = ('packages/domain', ['npx', 'vitest', 'run', 'src/repair.test.ts'])
N4 = ('apps/api', ['bash', '-c', 'g=0; for i in 1 2 3 4 5; do if npx vitest run --project int test/ai/bowl-suggestions.int.test.ts -t "two concurrent requests at the edge" > /dev/null 2>&1; then echo "run $i green"; g=$((g+1)); else echo "run $i Error red"; fi; done; [ $g -eq 0 ] && exit 1; exit 0'])

PR = 'apps/api/src/modules/ai/ai-pricing.ts'
SV = 'apps/api/src/modules/ai/ai.service.ts'
B = 'apps/api/src/modules/ai/ai-budget.ts'
C = 'apps/api/src/modules/ai/ai-client.ts'
R = 'packages/domain/src/repair.ts'
SMK = 'apps/api/src/modules/ai/smoke.ts'

M = [
    ('R01', 'bound: only the first attempt', PR, '  return attempt(input) + attempt(input + output);', '  return attempt(input);', UI),
    ('R02', 'bound: schema bytes not counted', PR, 'JSON.stringify([request.system, request.messages, request.output_config?.format?.schema]),\n  );\n  const input', 'JSON.stringify([request.system, request.messages]),\n  );\n  const input', UI),
    ('R03', 'bound: no allowance for what the API adds (2,000 to 0)', PR, 'export const API_ADDED_INPUT_TOKENS = 2_000;', 'export const API_ADDED_INPUT_TOKENS = 0;', UI),
    ('R04', 'bound: priced at claude-opus-5-5 ($4/$20), not the dearest rate', PR, 'const attempt = (read: number) => read * HIGHEST_PRICE.input + output * HIGHEST_PRICE.output;', "const attempt = (read: number) => read * 4 + output * 20;", UI),
    ('R05', 'bound: rescue does not read the first attempt output', PR, '  return attempt(input) + attempt(input + output);', '  return attempt(input) + attempt(input);', UI),
    ('R06', 'service: reserves the old constant 160,000', SV, 'await this.budget.reserve(cap, caller, reserved);', 'await this.budget.reserve(cap, caller, 160_000);', I),
    ('R07', 'service: over-reservation error log removed', SV, '    if (usage.costMicroUsd > reserved)\n', '    if (usage.costMicroUsd > reserved && false)\n', I),
    ('R08', 'budget: settle records at most the reservation', B, 'await this.prisma.aiUsage.update({ where: { id }, data: { ...usage, outcome } });', 'await this.prisma.aiUsage.update({ where: { id }, data: { ...usage, costMicroUsd: Math.min(usage.costMicroUsd, 1), outcome } });', I),
    ('R09', 'S2: no trailing high surrogate dropped', SV, "return /[\\uD800-\\uDBFF]$/.test(cut) ? cut.slice(0, -1) : cut;", 'return cut;', I),
    ('R10', 'S2: cache write failure rethrown', SV, "        `ai_cache_write_failed error=${error instanceof Error ? error.name : typeof error}`,\n      );\n", "        `ai_cache_write_failed error=${error instanceof Error ? error.name : typeof error}`,\n      );\n      throw error;\n", I),
    ('R11', 'N4: advisory lock removed, HTTP edge test run 5 times', B, '      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${AI_BUDGET_ADVISORY_LOCK}::bigint)`;\n', '', N4),
    ('R12', 'N5 (old M11): base URL constant set to another host', C, "export const ANTHROPIC_BASE_URL = 'https://api.anthropic.com';", "export const ANTHROPIC_BASE_URL = 'https://gateway.example.invalid';", U),
    ('R13', 'N6 (old M09): repair keeps the farthest on-target variant', R, 'if (best && Math.abs(repaired.kcal - targetKcal) >= Math.abs(best.kcal - targetKcal)) continue;', 'if (best && Math.abs(repaired.kcal - targetKcal) <= Math.abs(best.kcal - targetKcal)) continue;', D),
    ('R14', 'smoke: cost check against the reservation always true', SMK, '      usage !== null && reserved !== undefined && usage.costMicroUsd <= reserved,', '      usage !== null && reserved !== undefined,', SM),
    ('R15', 'smoke: every-attempt-model-priced check always true', SMK, "      (attempt) => attempt.model !== undefined && attempt.model in MODEL_PRICES,", '      (attempt) => attempt.model !== undefined,', SM),
    ('R16', 'smoke: reads the latest row, not its own', SMK, '    ? await prisma.aiUsage.findUnique({ where: { id: reservationId } })', "    ? await prisma.aiUsage.findFirst({ orderBy: { createdAt: 'desc' } })", SM),
    ('R17', 'smoke: cost check prices summed tokens at the served model (the old check)', SMK, '      usage !== null && response !== undefined && figures(usage) === figures(usageOf(response)),', '      usage !== null && response !== undefined && usage.costMicroUsd === usage.inputTokens * (MODEL_PRICES[usage.model]?.input ?? 0) + usage.outputTokens * (MODEL_PRICES[usage.model]?.output ?? 0),', SM),
]

only = set(sys.argv[1:])
for mid, desc, f, old, new, (cwd, cmd) in M:
    if only and mid not in only:
        continue
    subprocess.run(['python3', '<scratch>/bin/mutate.py', mid, desc, f, old, new, cwd, *cmd])
