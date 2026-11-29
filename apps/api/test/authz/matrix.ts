import type { INestApplication } from '@nestjs/common';
import { RouteRegistry } from '../../src/modules/http/routes.js';
import { ACTOR_NAMES, TEST_ACTOR_HEADER, type ActorName } from './actors.js';

/** One route's expected status for every caller. */
export interface MatrixRow {
  /** The route as declared, for example `GET /orders/:id`. */
  route: string;
  /** A concrete path to call, when the route has params. Defaults to the route's path. */
  path?: string;
  body?: unknown;
  expect: Record<ActorName, number>;
}

/**
 * Runs every route of the app as every caller and returns the mismatches (design §10). A route
 * with no row, or a row for a route that does not exist, is a mismatch too, so a new route cannot
 * skip the matrix.
 */
export async function checkAuthzMatrix(
  app: INestApplication,
  baseUrl: string,
  rows: MatrixRow[],
): Promise<string[]> {
  const failures: string[] = [];
  const declared = new Set(
    app
      .get(RouteRegistry)
      .routes()
      .map((r) => `${r.method} ${r.path}`),
  );
  const covered = new Set(rows.map((row) => row.route));
  for (const route of declared)
    if (!covered.has(route)) failures.push(`${route}: no row in the matrix`);
  for (const route of covered)
    if (!declared.has(route)) failures.push(`${route}: row for a route that does not exist`);

  for (const row of rows) {
    const [method = 'GET', routePath = '/'] = row.route.split(' ');
    for (const actor of ACTOR_NAMES) {
      const response = await fetch(`${baseUrl}${row.path ?? routePath}`, {
        method,
        headers: {
          ...(actor === 'anon' ? {} : { [TEST_ACTOR_HEADER]: actor }),
          ...(row.body === undefined ? {} : { 'content-type': 'application/json' }),
        },
        ...(row.body === undefined ? {} : { body: JSON.stringify(row.body) }),
      });
      await response.arrayBuffer();
      if (response.status !== row.expect[actor])
        failures.push(
          `${row.route} as ${actor}: expected ${row.expect[actor]}, got ${response.status}`,
        );
    }
  }
  return failures;
}
