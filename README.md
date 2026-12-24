<picture>
  <source
    media="(prefers-color-scheme: dark)"
    srcset="https://raw.githubusercontent.com/KaneNguyen03/poke-life/main/docs/design/logo/lockup-dark.png"
  />
  <img
    alt="Poke Life"
    src="https://raw.githubusercontent.com/KaneNguyen03/poke-life/main/docs/design/logo/lockup.png"
    width="243"
    height="60"
  />
</picture>

# Poke Life

Build-your-own poke bowl ordering with live calorie and price totals, an admin back office, live order
tracking and chat. This is **v2**, a rebuild that is landing one pull request at a time.

- The v1 code (NestJS 10 API, 2024) is preserved at tag [`v1-2024`](https://github.com/KaneNguyen03/poke-life/tree/v1-2024), with its full history on `main`.
- All documentation is indexed in the [documentation hub](docs/README.md): the [v1 inventory](docs/v1-inventory.md), the [v2 design](docs/v2-design.md), the [v2 build plan](docs/v2-plan.md), the agent process, quality logs and [decisions](docs/decisions.md).

## Run it

Requires Node 26 and npm 11.

```sh
npm ci
npm run dev   # web on http://localhost:5173, API on http://localhost:3000/api/v1
```

CI runs `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` and `npm audit --omit=dev --audit-level=high`.

Test results, reviews and live-scenario logs are kept on the `qa-logs` branch; what was tested on which commit is in [docs/quality](docs/quality/README.md).

## Credits

The dish photos are AI-generated: all ten were made with an AI image model, and none is a photograph of
food a restaurant made ([design §7.4.7](docs/v2-design.md#747-photos)).
