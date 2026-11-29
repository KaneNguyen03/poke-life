# planted defects (db): 2/2 caught, 0 problems, 25 s

| Case | PR | Check | Result | Seconds | Evidence |
| --- | --- | --- | --- | ---: | --- |
| p14-check-email-lowercase-dropped | 14 | `npm run test:int -w @poke-life/api` | CAUGHT | 8.5 | × rejects a row that breaks users_email_lowercase 16ms |
| p14-check-quantity-range-widened | 14 | `npm run test:int -w @poke-life/api` | CAUGHT | 8.3 | × rejects a row that breaks order_lines_quantity_range 37ms |
