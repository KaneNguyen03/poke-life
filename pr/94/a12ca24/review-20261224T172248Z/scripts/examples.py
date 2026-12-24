from itertools import product
def tol(t): return max(40, t * 0.05)
def search(items, cat, target):
    choices = []
    for i, p in items:
        c, k, m = cat[i]
        choices.append(list(range(1, min(3, m) + 1)) if c in ('BASE', 'PROTEIN') else [p])
    out = []
    for ps in product(*choices):
        kc = sum(cat[i][1] * p for (i, _), p in zip(items, ps))
        out.append((abs(kc - target), kc, ps))
    return sorted(out)
cat = {'rice': ('BASE', 240, 2), 'salmon': ('PROTEIN', 180, 5), 'edamame': ('TOPPING', 60, 3), 'shoyu': ('SAUCE', 45, 2),
       'tuna': ('PROTEIN', 100, 3), 'mayo': ('SAUCE', 30, 3), 'nori': ('TOPPING', 10, 3),
       'base': ('BASE', 100, 3), 'protein': ('PROTEIN', 90, 3), 'sauce': ('SAUCE', 50, 3)}
seven = [('rice', 1), ('salmon', 1), ('edamame', 1), ('shoyu', 1), ('tuna', 1), ('mayo', 1), ('nori', 1)]
three = [('base', 1), ('protein', 1), ('sauce', 1)]
for name, items, t in (('seven-item bowl, target 1085', seven, 1085), ('three, target 620', three, 620), ('three, target 432', three, 432)):
    r = search(items, cat, t)
    print(f"{name}: tolerance {tol(t)}, start {sum(cat[i][1] * p for i, p in items)} kcal, {len(r)} variants, "
          f"{sum(1 for d, _, _ in r if d <= tol(t))} on target; closest 3 (gap, kcal, portions in item order): {r[:3]}")
