import { Clock } from '../../src/modules/auth/clock.js';

export const ORIGIN = 'http://localhost:5173';

export class ManualClock extends Clock {
  ms = Date.now();
  override now(): Date {
    return new Date(this.ms);
  }
}

export class Jar {
  readonly cookies = new Map<string, string>();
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

export interface ForgedRequestParts {
  headers?: Record<string, string>;
  search?: string;
}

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

  async adminSession(
    ip: string,
    accessToken: string | undefined,
    jar: Jar,
    forged: ForgedRequestParts = {},
  ) {
    const url = `${this.baseUrl}/demo/sandboxes/current/admin-session${forged.search ?? ''}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        ...forged.headers,
        'cf-connecting-ip': ip,
        ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
      },
    });
    jar.take(response);
    return response;
  }

  async refresh(ip: string, slot: 'customer' | 'admin', jar: Jar, forged: ForgedRequestParts = {}) {
    const response = await fetch(`${this.baseUrl}/auth/refresh${forged.search ?? ''}`, {
      method: 'POST',
      headers: {
        ...forged.headers,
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

  login(ip: string, slot: 'customer' | 'admin', credentials: { email: string; password: string }) {
    return fetch(`${this.baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'cf-connecting-ip': ip, 'x-poke-slot': slot, 'content-type': 'application/json' },
      body: JSON.stringify(credentials),
    });
  }

  me(accessToken: string) {
    return fetch(`${this.baseUrl}/me`, { headers: { authorization: `Bearer ${accessToken}` } });
  }
}
