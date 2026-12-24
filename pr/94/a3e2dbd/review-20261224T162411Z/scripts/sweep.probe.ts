import fc from 'fast-check';
import { appendFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { isOnTarget, quoteBowl, repairBowl, type IngredientCategory } from '../src/index.js';

const OUT = process.env.SWEEP_OUT ?? '/dev/stdout';
const MODE = process.env.SWEEP_MODE ?? 'seeds';
const RUNS = Number(process.env.SWEEP_RUNS ?? 500);

const rows = (category: IngredientCategory, minLength: number, maxLength: number) =>
  fc.array(
    fc.record({
      category: fc.constant(category),
      kcalPerPortion: fc.integer({ min: 0, max: 300 }),
      maxPortions: fc.constant(5),
    }),
    { minLength, maxLength },
  );

const tol = (t: number) => Math.max(40, t * 0.05);

interface Bowl {
  target: number;
  protein: number;
  sauce: number;
  topping: number;
  outcome: 'null' | 'kept' | 'repaired';
  origKcal: number;
  kcal?: number;
  before: number[];
  after?: number[];
  others: number[];
  bestGapBeyond: number;
}

function property(counter: { repaired: number }, onBowl?: (b: Bowl) => void) {
  return fc.property(
    fc.tuple(rows('BASE', 1, 1), rows('PROTEIN', 1, 2), rows('SAUCE', 1, 2), rows('TOPPING', 0, 2)),
    fc.array(fc.integer({ min: 1, max: 5 }), { minLength: 7, maxLength: 7 }),
    fc.integer({ min: 300, max: 1200 }),
    (parts, portions, targetKcal) => {
      const candidates = parts.flat().map((r, i) => ({
        ...r,
        id: `i-${i}`,
        priceVnd: 1_000,
        isAvailable: true,
      }));
      const items = candidates.map((c, i) => ({
        ingredientId: c.id,
        portions: portions[i] ?? 1,
      }));
      const result = repairBowl(candidates, items, targetKcal);
      if (onBowl) {
        const adj = candidates.map((c) => c.category === 'BASE' || c.category === 'PROTEIN');
        let best = Infinity;
        const idx = adj.flatMap((a, i) => (a ? [i] : []));
        const fixed = items.reduce(
          (s, it, i) => (adj[i] ? s : s + (candidates[i]?.kcalPerPortion ?? 0) * it.portions),
          0,
        );
        const walk = (k: number, sum: number) => {
          if (k === idx.length) {
            best = Math.min(best, Math.abs(sum - targetKcal) - tol(targetKcal));
            return;
          }
          const c = candidates[idx[k] ?? 0];
          for (let p = 1; p <= 3; p++) walk(k + 1, sum + (c?.kcalPerPortion ?? 0) * p);
        };
        walk(0, fixed);
        const origKcal = items.reduce(
          (s, it, i) => s + (candidates[i]?.kcalPerPortion ?? 0) * it.portions,
          0,
        );
        onBowl({
          target: targetKcal,
          protein: parts[1].length,
          sauce: parts[2].length,
          topping: parts[3].length,
          outcome: !result ? 'null' : result.repaired ? 'repaired' : 'kept',
          origKcal,
          kcal: result?.kcal,
          before: idx.map((i) => items[i]?.portions ?? 0),
          after: result ? idx.map((i) => result.items[i]?.portions ?? 0) : undefined,
          others: items.flatMap((it, i) => (adj[i] ? [] : [it.portions])),
          bestGapBeyond: best,
        });
      }
      if (!result) return;
      if (result.repaired) counter.repaired += 1;
      expect(quoteBowl(candidates, result.items)).toEqual({
        ok: true,
        kcal: result.kcal,
        priceVnd: result.priceVnd,
      });
      expect(isOnTarget(result.kcal, targetKcal)).toBe(true);
      result.items.forEach((item, i) => {
        expect(item.ingredientId).toBe(items[i]?.ingredientId);
        if (!['BASE', 'PROTEIN'].includes(candidates[i]?.category ?? ''))
          expect(item.portions).toBe(items[i]?.portions);
      });
    },
  );
}

function one(seed: number | undefined, numRuns: number) {
  const counter = { repaired: 0 };
  const d = fc.check(property(counter), seed === undefined ? { numRuns, endOnFailure: true } : { numRuns, seed, endOnFailure: true });
  const err = d.errorInstance instanceof Error ? d.errorInstance.message : String(d.errorInstance ?? '');
  return {
    seed: d.seed,
    failed: d.failed,
    path: d.counterexamplePath,
    counterexample: d.failed ? JSON.stringify(d.counterexample) : undefined,
    error: d.failed ? err.split('\n').slice(0, 3).join(' ') : undefined,
    repaired: counter.repaired,
    ran: d.numRuns,
  };
}

it('sweep', () => {
  const t0 = Date.now();
  if (MODE === 'unseeded') {
    const n = Number(process.env.SWEEP_N ?? 200);
    let red = 0;
    let propRed = 0;
    for (let k = 0; k < n; k++) {
      const r = one(undefined, 500);
      const isRed = r.failed || r.repaired <= 50;
      if (isRed) red += 1;
      if (r.failed) propRed += 1;
      appendFileSync(OUT, JSON.stringify({ k, ...r, red: isRed }) + '\n');
    }
    appendFileSync(
      OUT,
      JSON.stringify({ summary: true, mode: MODE, n, red, propRed, ms: Date.now() - t0 }) + '\n',
    );
  } else if (MODE === 'seeds') {
    const from = Number(process.env.SWEEP_FROM ?? 1);
    const to = Number(process.env.SWEEP_TO ?? 2000);
    let fails = 0;
    let bowls = 0;
    let repaired = 0;
    for (let s = from; s <= to; s++) {
      const r = one(s, RUNS);
      bowls += r.ran;
      repaired += r.repaired;
      appendFileSync(`${OUT}.counts`, `${s} ${r.repaired} ${r.failed ? 1 : 0}\n`);
      if (r.failed) {
        fails += 1;
        appendFileSync(OUT, JSON.stringify(r) + '\n');
      }
    }
    appendFileSync(
      OUT,
      JSON.stringify({ summary: true, mode: MODE, from, to, runs: RUNS, fails, bowls, repaired, ms: Date.now() - t0 }) + '\n',
    );
  } else if (MODE === 'kinds') {
    const from = Number(process.env.SWEEP_FROM ?? 1);
    const to = Number(process.env.SWEEP_TO ?? 2000);
    for (let s = from; s <= to; s++) {
      const k = { rep: 0, top: 0, seven: 0, p2t2: 0, over1150: 0, notMult5: 0, second: 0 };
      fc.check(
        property({ repaired: 0 }, (b) => {
          if (b.outcome !== 'repaired' || !b.after) return;
          k.rep += 1;
          if (b.after.every((p) => p === 3)) k.top += 1;
          if (b.protein === 2 && b.sauce === 2 && b.topping === 2) k.seven += 1;
          if (b.protein === 2 && b.topping === 2) k.p2t2 += 1;
          if ((b.kcal ?? 0) > 1150) k.over1150 += 1;
          if ((b.kcal ?? 0) % 5 !== 0) k.notMult5 += 1;
          if (b.protein === 2 && b.after[2] !== b.before[2]) k.second += 1;
        }),
        { numRuns: 500, seed: s },
      );
      appendFileSync(OUT, `${s} ${k.rep} ${k.top} ${k.seven} ${k.p2t2} ${k.over1150} ${k.notMult5} ${k.second}\n`);
    }
  } else if (MODE === 'cover') {
    const seeds = (process.env.SWEEP_SEEDS ?? '20261224').split(',').map(Number);
    for (const seed of seeds) {
      const bowls: Bowl[] = [];
      const counter = { repaired: 0 };
      const d = fc.check(property(counter, (b) => bowls.push(b)), { numRuns: 500, seed });
      appendFileSync(OUT, JSON.stringify({ seed, failed: d.failed, repaired: counter.repaired, bowls }) + '\n');
    }
  }
});
