import sys, pathlib
F = pathlib.Path(sys.argv[2]) / 'apps/web/src/features/ai-suggest/SuggestPanel.tsx'
BREAKS = {
  'M6': [("useQuery({ ...ingredientsQuery(client), refetchOnMount: false })", "useQuery(ingredientsQuery(client))")],
  'M13': [("          asking.current = false;\n          setAnswer(next);", "          setAnswer(next);"),
          ("        void ask(client, { targetKcal, diet, locale }).then(async (next) => {", "        void ask(client, { targetKcal, diet, locale }).then(async (next) => {\n          asking.current = false;")],
  'X1': [("            await catalog.refetch();\n", "")],
  'X2': [("if (next.kind === 'answered' && !next.suggestions.every(madeOf(ingredients))) {", "if (next.kind === 'answered' && catalog.data !== undefined && !next.suggestions.every(madeOf(ingredients))) {")],
  'S1': [("    items.every(({ ingredientId }) => ingredients.some(({ id }) => id === ingredientId));", "    ingredients.length === 0 ||\n    items.every(({ ingredientId }) => ingredients.some(({ id }) => id === ingredientId));")],
}
text = F.read_text()
for a, b in BREAKS[sys.argv[1]]:
    assert text.count(a) == 1, (sys.argv[1], a)
    text = text.replace(a, b)
F.write_text(text)
print('applied', sys.argv[1])
