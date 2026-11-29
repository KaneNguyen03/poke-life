import { quoteBowl, canTransition, type IngredientSnapshot } from '@poke-life/domain';
// Seed figures from docs/v2-plan.md line 12; prices and maxPortions are placeholders (kcal does not depend on them).
const catalog: IngredientSnapshot[] = [
  { id: 'rice', category: 'BASE', kcalPerPortion: 240, priceVnd: 10000, maxPortions: 3, isAvailable: true },
  { id: 'salmon', category: 'PROTEIN', kcalPerPortion: 180, priceVnd: 40000, maxPortions: 3, isAvailable: true },
  { id: 'edamame', category: 'TOPPING', kcalPerPortion: 60, priceVnd: 8000, maxPortions: 3, isAvailable: true },
  { id: 'shoyu', category: 'SAUCE', kcalPerPortion: 45, priceVnd: 5000, maxPortions: 3, isAvailable: true },
];
const q = quoteBowl(catalog, [
  { ingredientId: 'rice', portions: 1 },
  { ingredientId: 'salmon', portions: 2 },
  { ingredientId: 'edamame', portions: 1 },
  { ingredientId: 'shoyu', portions: 1 },
]);
console.log(JSON.stringify(q));
if (q.ok) console.log(`kcal: ${q.kcal}`);
console.log(canTransition('PLACED', 'DELIVERED', 'admin'));
console.log(canTransition('OUT_FOR_DELIVERY', 'CANCELLED', 'admin'));
