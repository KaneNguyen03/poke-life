# planted defects (pr): 0/1 caught, 1 problems, 213 s

| Case | PR | Check | Result | Seconds | Evidence |
| --- | --- | --- | --- | ---: | --- |
| p65-lint-module-edges-every-folder | 65 | `npm run lint` | FAILED_OTHERWISE | 120.5 | 2:8  error  src/common may not import a module ("orders")  poke/module-boundaries |

## Cases this change redefines

This change touches only evals/planted/ and Markdown, so these cases ran with its own definition:

- `p65-lint-module-edges-every-folder`: defect, check
