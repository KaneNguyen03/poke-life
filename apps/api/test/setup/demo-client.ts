import { Clock } from '../../src/modules/auth/clock.js';

export const ORIGIN = 'http://localhost:5173';

/** A clock that stands still until a test moves it, so expiry boundaries can be hit exactly. */
export class ManualClock extends Clock {
  ms = Date.now();
  override now(): Date {
    return new Date(this.ms);
  }
}

/** One browser: the cookies the API set, as curl's cookie jar would hold them. */
export class Jar {
  readonly cookies = new Map<string, string>();
  /** Names of the cookies the last response set or cleared. */
  lastSet: string[] = [];

  take(response: Response): void {
    this.lastSet = [];
    for (const line of response.headers.getSetCookie()) {
      const [pair = ''] = line.split(';');
      const name = pair.slice(0, pair.indexOf('='));
      this.lastSet.push(name);
      if (line.includes('Max-Age=0')) this.cookies.delete(name);
      else this.cookies.set(name, pair.slice(pair.indexOf('=') + 1));
    }
  }

  header(): string {
    return [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ');
  }
}

/** Calls the demo and auth routes of one app as a browser would, each call from a given client IP. */
export class DemoClient {
  constructor(readonly baseUrl: string) {}

  async createSandbox(ip: string, jar = new Jar()) {
    const response = await fetch(`${this.baseUrl}/demo/sandboxes`, {
      method: 'POST',
      headers: { 'cf-connecting-ip': ip },
    });
    jar.take(response);
    return { response, body: (await response.json()) as Record<string, unknown>, jar };
  }

  async adminSession(ip: string, accessToken: string | undefined, jar: Jar) {
    const response = await fetch(`${this.baseUrl}/demo/sandboxes/current/admin-session`, {
      method: 'POST',
      headers: {
        'cf-connecting-ip': ip,
        ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
      },
    });
    jar.take(response);
    return response;
  }

  async refresh(ip: string, slot: 'customer' | 'admin', jar: Jar) {
    const response = await fetch(`${this.baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: {
        'cf-connecting-ip': ip,
        'x-poke-slot': slot,
        'x-requested-with': 'poke-web',
        origin: ORIGIN,
        cookie: jar.header(),
      },
    });
    jar.take(response);
    return response;
  }

  me(accessToken: string) {
    return fetch(`${this.baseUrl}/me`, { headers: { authorization: `Bearer ${accessToken}` } });
  }
}
