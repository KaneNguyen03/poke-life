import subprocess
import sys

CLONE = "<scratch>/clone"
PATH = f"{CLONE}/packages/domain/src/repair.ts"

ON_TARGET = "    if (!repaired.ok || !isOnTarget(repaired.kcal, targetKcal)) continue;\n"
BEST = "    best = { items: variant, kcal: repaired.kcal, priceVnd: repaired.priceVnd, repaired: true };\n"
SECOND = (
    "    const proteins = items.flatMap((it, j) => (byId.get(it.ingredientId)?.category === 'PROTEIN' ? [j] : []));\n"
    "    const second = proteins[1] ?? -1;\n"
    "    best = { items: variant.map((v, j) => (j === second ? { ...items[j]! } : v)), kcal: repaired.kcal, priceVnd: repaired.priceVnd, repaired: true };\n"
)

BREAKS = {
    "b01-input-unrepaired": [
        ("  if (isOnTarget(quote.kcal, targetKcal))\n", "  if (quote.ok)\n"),
    ],
    "b02-null-always": [
        ("  if (!quote.ok) return null;\n", "  if (quote.ok || !quote.ok) return null;\n"),
    ],
    "b03-sauce-adjustable": [
        ("['BASE', 'PROTEIN'];", "['BASE', 'PROTEIN', 'SAUCE'];"),
    ],
    "b04-topping-adjustable": [
        ("['BASE', 'PROTEIN'];", "['BASE', 'PROTEIN', 'TOPPING'];"),
    ],
    "b05-band-plus-1": [
        (ON_TARGET, "    if (!repaired.ok || Math.abs(repaired.kcal - targetKcal) > Math.max(40, targetKcal * 0.05) + 1) continue;\n"),
    ],
    "b06-band-plus-10": [
        (ON_TARGET, "    if (!repaired.ok || Math.abs(repaired.kcal - targetKcal) > Math.max(40, targetKcal * 0.05) + 10) continue;\n"),
    ],
    "b07-id-changed": [
        (BEST, "    best = { items: variant.map((v) => ({ ...v, ingredientId: `${v.ingredientId}-r` })), kcal: repaired.kcal, priceVnd: repaired.priceVnd, repaired: true };\n"),
    ],
    "b08-items-reordered": [
        (BEST, "    best = { items: [...variant].sort((a, b) => a.portions - b.portions), kcal: repaired.kcal, priceVnd: repaired.priceVnd, repaired: true };\n"),
    ],
    "b09-price-of-input": [
        (BEST, "    best = { items: variant, kcal: repaired.kcal, priceVnd: quote.priceVnd, repaired: true };\n"),
    ],
    "b10-kcal-rounded-to-5": [
        (BEST, "    best = { items: variant, kcal: Math.round(repaired.kcal / 5) * 5, priceVnd: repaired.priceVnd, repaired: true };\n"),
    ],
    "b11-second-protein-not-applied": [
        (BEST, SECOND),
    ],
    "b12-kcal-capped-1150": [
        (BEST, "    best = { items: variant, kcal: Math.min(repaired.kcal, 1150), priceVnd: repaired.priceVnd, repaired: true };\n"),
    ],
    "b14-kcal-off-at-search-top": [
        (BEST, "    const top = items.every((it, j) => !ADJUSTABLE.includes(byId.get(it.ingredientId)?.category ?? 'SAUCE') || portions[j] === MAX_REPAIR_PORTIONS);\n    best ={ items: variant, kcal: top ? repaired.kcal - 1 : repaired.kcal, priceVnd: repaired.priceVnd, repaired: true };\n"),
    ],
    "b15-kcal-off-on-seven-items": [
        (BEST, "    best = { items: variant, kcal: items.length === 7 ? repaired.kcal - 1 : repaired.kcal, priceVnd: repaired.priceVnd, repaired: true };\n"),
    ],
    "b13-last-not-closest": [
        ("    if (best && Math.abs(repaired.kcal - targetKcal) >= Math.abs(best.kcal - targetKcal)) continue;\n", ""),
    ],
}

if __name__ == "__main__":
    name = sys.argv[1]
    if name == "--list":
        print("\n".join(BREAKS))
        sys.exit(0)
    src = subprocess.run(
        ["git", "-C", CLONE, "show", "HEAD:packages/domain/src/repair.ts"],
        check=True, capture_output=True, text=True,
    ).stdout
    for old, new in BREAKS[name]:
        assert src.count(old) == 1, (name, old)
        src = src.replace(old, new)
    open(PATH, "w").write(src)
    print(f"applied {name}")
