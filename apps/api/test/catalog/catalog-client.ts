import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import type { PrismaClient } from '@prisma/client';
import { seed } from '../../prisma/seed/seed.js';
import { AccessTokens } from '../../src/modules/auth/access-tokens.js';
import { PrismaService } from '../../src/modules/prisma/prisma.service.js';
import { startApp } from '../setup/app.js';

export interface Reply<T = unknown> {
  status: number;
  contentType: string;
  body: T;
}

export class CatalogClient {
  constructor(
    readonly app: INestApplication,
    readonly baseUrl: string,
  ) {}

  realAdminToken(): string {
    return this.app
      .get(AccessTokens)
      .sign({ userId: randomUUID(), role: 'ADMIN', sandboxId: null });
  }

  async call<T = unknown>(
    method: string,
    path: string,
    options: { body?: unknown; token?: string } = {},
  ): Promise<Reply<T>> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: {
        ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
        ...(options.body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
    });
    const text = await response.text();
    return {
      status: response.status,
      contentType: response.headers.get('content-type') ?? '',
      body: (text ? JSON.parse(text) : undefined) as T,
    };
  }

  get<T = unknown>(path: string): Promise<Reply<T>> {
    return this.call<T>('GET', path);
  }

  admin<T = unknown>(method: string, path: string, body?: unknown): Promise<Reply<T>> {
    return this.call<T>(method, path, { body, token: this.realAdminToken() });
  }
}

export async function startCatalogApp(
  prisma: PrismaClient,
  options: { seeded: boolean },
): Promise<CatalogClient> {
  if (options.seeded)
    await seed(prisma, { profile: 'dev', devAccountPassword: 'fake-password-123' });
  const { app, baseUrl } = await startApp({
    overrides: [{ provide: PrismaService, useValue: prisma }],
  });
  return new CatalogClient(app, baseUrl);
}
