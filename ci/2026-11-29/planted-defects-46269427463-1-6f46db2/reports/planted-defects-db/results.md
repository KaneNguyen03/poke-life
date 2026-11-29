# planted defects (db): 2/2 caught, 0 problems, 6 s

| Case | PR | Check | Result | Seconds | Evidence |
| --- | --- | --- | --- | ---: | --- |
| p14-check-email-lowercase-dropped | 14 | `npm run test:int -w @poke-life/api` | CAUGHT | 1.8 | × rejects a row that breaks users_email_lowercase 5ms |
| p14-check-quantity-range-widened | 14 | `npm run test:int -w @poke-life/api` | CAUGHT | 1.9 | × rejects a row that breaks order_lines_quantity_range 26ms |
