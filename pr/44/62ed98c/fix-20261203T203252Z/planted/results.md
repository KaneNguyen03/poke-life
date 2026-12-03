# planted defects (pr): 1/1 caught, 0 problems, 10 s

| Case | PR | Check | Result | Seconds | Evidence |
| --- | --- | --- | --- | ---: | --- |
| v1-s3-simulate-anyones-order | 44 | `npm run test:int -w @poke-life/api -- test/payments/payments.simulate.int.test.ts --passWithNoTests` | CAUGHT | 5.1 | FAIL  \|int\| test/payments/payments.simulate.int.test.ts > POST /payments/:orderId/simulate > simulating someone else’s order returns 404 and leaves its order, events and payment as they were [v1:S3] |
