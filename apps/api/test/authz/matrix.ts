import type { INestApplication } from '@nestjs/common';
import { RouteRegistry } from '../../src/modules/http/routes.js';
import { ACTOR_NAMES, accessTokenFor, type ActorName } from './actors.js';

/** One route's expected status for every caller. */
export interface MatrixRow {
  /** The route as declared, for example `GET /orders/:id`. */
  route: string;
  /** A concrete path to call, when the route has params. Defaults to the route's path. */
  path?: string;
  body?: unknown;
  /** Extra request headers, for example `X-Poke-Slot`. */
  headers?: Record<string, string>;
  expect: Record<ActorName, number>;
  codes?: Partial<Record<ActorName, string>>;
  unprefixed?: boolean;
}

/**
 * Runs every route of the app as every caller and returns the mismatches (design §10). A caller is
 * a real `Authorization: Bearer` access token; anonymous sends none. A route with no row, or a row
 * for a route that does not exist, is a mismatch too, so a new route cannot skip the matrix.
 *
 * Each caller comes from its own client IP (`CF-Connecting-IP`, with the app trusting loopback as
 * its proxy), so the sign-in limit counts each caller separately.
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
    for (const [index, actor] of ACTOR_NAMES.entries()) {
      const base = row.unprefixed ? new URL(baseUrl).origin : baseUrl;
      const response = await fetch(`${base}${row.path ?? routePath}`, {
        method,
        headers: {
          'cf-connecting-ip': `198.51.100.${index + 10}`,
          ...(actor === 'anon' ? {} : { authorization: `Bearer ${accessTokenFor(app, actor)}` }),
          ...(row.body === undefined ? {} : { 'content-type': 'application/json' }),
          ...row.headers,
        },
        ...(row.body === undefined ? {} : { body: JSON.stringify(row.body) }),
      });
      const text = await response.text();
      const expectedCode = row.codes?.[actor];
      if (expectedCode !== undefined) {
        const body: unknown = text ? JSON.parse(text) : null;
        const code = body && typeof body === 'object' && 'code' in body ? body.code : undefined;
        if (code !== expectedCode)
          failures.push(
            `${row.route} as ${actor}: expected code ${expectedCode}, got ${String(code)}`,
          );
      }
      if (response.status !== row.expect[actor])
        failures.push(
          `${row.route} as ${actor}: expected ${row.expect[actor]}, got ${response.status}`,
        );
    }
  }
  return failures;
}
