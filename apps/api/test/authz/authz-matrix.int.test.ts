import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../../src/app.module.js';
import { NOTE_ID } from '../fixtures/fixture.controller.js';
import { FixtureModule } from '../fixtures/fixture.module.js';
import { startApp } from '../setup/app.js';
import { testActorResolver } from './actors.js';
import { checkAuthzMatrix, type MatrixRow } from './matrix.js';

const all = (status: number) => ({
  anon: status,
  customerA: status,
  customerB: status,
  realAdmin: status,
  sandbox1Admin: status,
  sandbox2Admin: status,
});

// Every route of the app × every caller (design §10). Each later PR adds rows for its routes;
// a route without a row fails this test.
const ROWS: MatrixRow[] = [
  { route: 'GET /healthz', expect: all(200) },
  { route: 'GET /readyz', expect: all(200) },
  { route: 'GET /fixture/limited', expect: all(200) },
  { route: 'POST /fixture/echo', body: { name: 'bowl', qty: 1 }, expect: all(201) },
  { route: 'GET /fixture/page', expect: all(200) },
  { route: 'GET /fixture/me', expect: { ...all(200), anon: 401 } },
  {
    route: 'GET /fixture/notes/:id',
    path: `/fixture/notes/${NOTE_ID}`,
    expect: { ...all(404), anon: 401, customerA: 200 },
  },
  {
    route: 'GET /fixture/admin',
    expect: { ...all(200), anon: 401, customerA: 403, customerB: 403 },
  },
  {
    route: 'POST /fixture/catalog',
    expect: { ...all(403), anon: 401, realAdmin: 201 },
  },
];

describe('authorization matrix', () => {
  let app: INestApplication;
  let baseUrl: string;

  beforeAll(async () => {
    ({ app, baseUrl } = await startApp({
      imports: [AppModule, FixtureModule],
      actorResolver: testActorResolver,
    }));
    // The first database connection can take longer than /readyz's 1 s budget while other test
    // files migrate their schemas. Open it before the matrix runs: this test is about who may
    // call a route, not about latency.
    for (let i = 0; i < 20; i++) {
      if ((await fetch(`${baseUrl}/readyz`)).ok) break;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  });

  afterAll(async () => {
    await app.close();
  });

  it('every route answers every caller as its policy says', async () => {
    expect(await checkAuthzMatrix(app, baseUrl, ROWS)).toEqual([]);
  });
});
