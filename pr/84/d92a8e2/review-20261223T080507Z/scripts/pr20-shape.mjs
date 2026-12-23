import { pathToFileURL } from 'node:url';
const [mainMap, headMap] = process.argv.slice(2);
const a = await import(pathToFileURL(mainMap).href);
const b = await import(pathToFileURL(headMap).href);
const paths = [
  'apps/web/src/features/ai-suggest/SuggestionsPanel.test.tsx',
  'apps/web/src/features/ai-suggest/SuggestionCard.test.tsx',
  'apps/web/src/features/ai-suggest/nested/useSuggestions.test.ts',
  'apps/web/src/features/bowl-builder/BowlBuilderPage.test.tsx',
  'apps/web/src/features/bowl-builder/SuggestEntry.test.tsx',
  'apps/web/src/shared/i18n/messages.test.ts',
  'packages/domain/src/solver.test.ts',
  'packages/domain/src/repair.test.ts',
  'packages/contracts/src/ai.test.ts',
  'apps/api/test/authz/authz-matrix.int.test.ts',
  'apps/web/src/features/admin/ai/AiPage.test.tsx',
  'apps/web/src/features/ai-suggestions/Panel.test.tsx',
  'apps/api/src/modules/aim/x.test.ts',
];
console.log('path\tmain\thead');
for (const p of paths) console.log(`${p}\t${a.featureFor(p)}\t${b.featureFor(p)}`);
