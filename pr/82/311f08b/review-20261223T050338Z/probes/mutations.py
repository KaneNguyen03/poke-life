#!/usr/bin/env python3
import subprocess, sys

D = ('packages/domain', ['npx', 'vitest', 'run', 'src/solver.test.ts', 'src/repair.test.ts'])
U = ('apps/api', ['npx', 'vitest', 'run', '--project', 'unit', 'src/modules/ai', 'src/modules/config'])
I = ('apps/api', ['npx', 'vitest', 'run', '--project', 'int', 'test/ai/bowl-suggestions.int.test.ts'])
ITZ = ('apps/api', ['env', 'TZ=Asia/Ho_Chi_Minh', 'npx', 'vitest', 'run', '--project', 'int', 'test/ai/bowl-suggestions.int.test.ts'])

S = 'packages/domain/src/solver.ts'
R = 'packages/domain/src/repair.ts'
C = 'apps/api/src/modules/ai/ai-client.ts'
P = 'apps/api/src/modules/ai/ai-prompt.ts'
PR = 'apps/api/src/modules/ai/ai-pricing.ts'
B = 'apps/api/src/modules/ai/ai-budget.ts'
SV = 'apps/api/src/modules/ai/ai.service.ts'
L = 'apps/api/src/modules/ai/ai-limits.ts'
CFG = 'apps/api/src/modules/config/config.schema.ts'
K = 'packages/contracts/src/ai.ts'
MIG = 'apps/api/prisma/migrations/20261220151712_ai/migration.sql'

M = [
    ('M01', 'isOnTarget: <= becomes < (tolerance edge)', S, 'return Math.abs(kcal - targetKcal) <= kcalTolerance(targetKcal);', 'return Math.abs(kcal - targetKcal) < kcalTolerance(targetKcal);', D),
    ('M02', 'kcalTolerance floor 40 becomes 39', S, 'return Math.max(40, targetKcal * 0.05);', 'return Math.max(39, targetKcal * 0.05);', D),
    ('M03', 'solver: final pick no longer requires on target', S, 'if (pick !== UNREACHED && isOnTarget(kcal, targetKcal) && gap < bestGap)', 'if (pick !== UNREACHED && gap < bestGap)', D),
    ('M04', 'solver: ignores isAvailable', S, "if (of !== category || !isAvailable) continue;", "if (of !== category) continue;", D),
    ('M05', 'solver: next bowls may reuse proteins', S, 'if (proteins.has(ingredientId)) used.add(ingredientId);', 'if (proteins.has(ingredientId)) void ingredientId;', D),
    ('M06', 'solver: category min ignored', S, 'for (const layer of byCount.slice(min))', 'for (const layer of byCount.slice(0))', D),
    ('M07', 'repair: up to 4 portions instead of 3', R, 'const MAX_REPAIR_PORTIONS = 3;', 'const MAX_REPAIR_PORTIONS = 4;', D),
    ('M08', 'repair: sauces adjustable too', R, "const ADJUSTABLE: readonly IngredientCategory[] = ['BASE', 'PROTEIN'];", "const ADJUSTABLE: readonly IngredientCategory[] = ['BASE', 'PROTEIN', 'SAUCE'];", D),
    ('M09', 'repair: keeps the farthest on-target variant', R, 'if (best && Math.abs(repaired.kcal - targetKcal) >= Math.abs(best.kcal - targetKcal)) continue;', 'if (best && Math.abs(repaired.kcal - targetKcal) <= Math.abs(best.kcal - targetKcal)) continue;', D),
    ('M10', 'repair: an on-target bowl is reported as repaired', R, 'return { items: [...items], kcal: quote.kcal, priceVnd: quote.priceVnd, repaired: false };', 'return { items: [...items], kcal: quote.kcal, priceVnd: quote.priceVnd, repaired: true };', D),
    ('M11', 'client: base URL constant points at another host (circular-test check)', C, "export const ANTHROPIC_BASE_URL = 'https://api.anthropic.com';", "export const ANTHROPIC_BASE_URL = 'https://gateway.example.invalid';", U),
    ('M12', 'client: authToken: null removed', C, '          authToken: null,\n', '', U),
    ('M13', 'client: baseURL option removed (ambient ANTHROPIC_BASE_URL used)', C, '          baseURL: ANTHROPIC_BASE_URL,\n', '', U),
    ('M14', 'client: ambient ANTHROPIC_CUSTOM_HEADERS kept', C, 'this.sdk = withoutAmbientHeaders(', 'this.sdk = ((build: () => Anthropic) => build())(', U),
    ('M15', 'config: a zero budget is a budget', CFG, 'return Number.isFinite(usd) && usd > 0 ? usd : undefined;', 'return Number.isFinite(usd) && usd >= 0 ? usd : undefined;', U),
    ('M16', 'pricing: unknown model priced at the lowest input rate', PR, 'input: Math.max(...Object.values(MODEL_PRICES).map((price) => price.input)),', 'input: Math.min(...Object.values(MODEL_PRICES).map((price) => price.input)),', U),
    ('M17', 'pricing: only the last attempt counted (declined attempt dropped)', PR, '? response.usage.iterations.map((attempt) => ({', '? response.usage.iterations.slice(-1).map((attempt) => ({', U),
    ('M18', 'prompt: a max_tokens answer is accepted', P, "if (response.stop_reason !== 'end_turn') return null;", "if (response.stop_reason === 'refusal') return null;", U),
    ('M19', 'prompt: diet ignored in the candidates', P, '!diet.some((name) => CONFLICTS[name](ingredient.tags)),', 'diet.length >= 0,', U),
    ('M20', 'prompt: vegan conflict reads the vegetarian tag', P, "vegan: (tags) => !tags.includes('vegan'),", "vegan: (tags) => !tags.includes('vegetarian'),", U),
    ('M21', 'contract: request accepts unknown keys (strictObject to object)', K, 'export const bowlSuggestionsRequestSchema = z.strictObject({', 'export const bowlSuggestionsRequestSchema = z.object({', U),
    ('M22', 'budget: > becomes >= at the cap', B, '+ RESERVATION_MICRO_USD > Math.round(capUsd * 1e6))', '+ RESERVATION_MICRO_USD >= Math.round(capUsd * 1e6))', I),
    ('M23', 'budget: reservation of 1 micro-USD', PR, 'export const RESERVATION_MICRO_USD = 160_000;', 'export const RESERVATION_MICRO_USD = 1;', I),
    ('M24', 'service: limits counted after the cache',
     SV,
     '    this.limits.count(actor.userId, client);\n    const targetKcal',
     '    const targetKcal', I),
    ('M25', 'service: missing cap treated as no cap', SV, 'const reservation = cap === undefined ? null : await this.budget.reserve(cap, caller);', 'const reservation = await this.budget.reserve(cap ?? 1e9, caller);', I),
    ('M26', 'client: a timeout counts as unbilled ($0)', C, 'return error instanceof Anthropic.APIError && error.status !== undefined;', 'return error instanceof Anthropic.APIError;', I),
    ('M27', 'service: a status-coded failure keeps $0.16', SV, '      if (isUnbilledFailure(error))\n', '      if (!isUnbilledFailure(error))\n', I),
    ('M28', 'limits: 4 a minute per user', L, 'userPerMinute: { limit: 3, windowMs: 60_000 },', 'userPerMinute: { limit: 4, windowMs: 60_000 },', I),
    ('M29', 'limits: IP limit keyed by user', L, '[`ipPerDay|${ip}`, AI_LIMITS.ipPerDay],', '[`ipPerDay|${userId}`, AI_LIMITS.ipPerDay],', I),
    ('M30', 'limits: total 301 a day', L, 'totalPerDay: { limit: 300, windowMs: DAY_MS },', 'totalPerDay: { limit: 301, windowMs: DAY_MS },', I),
    ('M31', 'migration: ai_usage user FK RESTRICT', MIG, 'ON DELETE SET NULL', 'ON DELETE RESTRICT', I),
    ('M32', 'migration: ai_usage user FK CASCADE (spend rows deleted with the sandbox)', MIG, 'ON DELETE SET NULL', 'ON DELETE CASCADE', I),
    ('M33', 'service: fallback answers cached too', SV, '    if (!this.client || fallback.suggestions.length === 0) return fallback;\n', '    if (!this.client || fallback.suggestions.length === 0) return fallback;\n    if (request.targetKcal === 700) await this.prisma.aiSuggestionCache.upsert({ where: { key }, create: { key, response: fallback, expiresAt: new Date(this.clock.now().getTime() + CACHE_TTL_MS) }, update: {} });\n', I),
    ('M34', 'budget: month starts at local midnight (run with TZ=Asia/Ho_Chi_Minh)', B, 'const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));', 'const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);', ITZ),
    ('M35', 'service: cache key ignores the diet', SV, '        sorted(request.diet),\n', '', I),
    ('M36', 'budget: advisory lock removed (the author\'s own test file)', B, '      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${AI_BUDGET_ADVISORY_LOCK}::bigint)`;\n', '', I),
]

only = set(sys.argv[1:])
for mid, desc, f, old, new, (cwd, cmd) in M:
    if only and mid not in only:
        continue
    subprocess.run(['python3', '<scratch>/bin/mutate.py', mid, desc, f, old, new, cwd, *cmd])
