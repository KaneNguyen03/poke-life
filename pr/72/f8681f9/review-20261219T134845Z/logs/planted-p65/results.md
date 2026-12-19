# planted defects (pr): 1/1 caught, 0 problems, 259 s

| Case | PR | Check | Result | Seconds | Evidence |
| --- | --- | --- | --- | ---: | --- |
| p65-lint-module-edges-every-folder | 65 | `npm run lint` | CAUGHT | 97.2 | 2:8  error  src/common may not import a module ("orders")  poke/module-boundaries |

## Cases this change redefines

This change touches only evals/planted/ and Markdown, so these cases ran with its own definition:

- `p65-lint-module-edges-every-folder`: defect, check
