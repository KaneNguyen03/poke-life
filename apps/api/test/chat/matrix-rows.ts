import type { PrismaClient } from '@prisma/client';
import { ACTORS } from '../authz/actors.js';
import type { MatrixRow } from '../authz/matrix.js';
import { SEED_SANDBOX_ID } from '../../src/modules/demo/sandbox.constants.js';

const THREADS = {
  customerA: {
    id: '00000000-0000-4000-8000-0000000c4a71',
    messageId: '00000000-0000-4000-8000-0000000c4b71',
  },
  sandbox1: {
    id: '00000000-0000-4000-8000-0000000c4a51',
    messageId: '00000000-0000-4000-8000-0000000c4b51',
  },
  seed: {
    id: '00000000-0000-4000-8000-0000000c4a5e',
    messageId: '00000000-0000-4000-8000-0000000c4b5e',
  },
} as const;

export async function seedMatrixChat(prisma: PrismaClient, seedGuestId: string): Promise<void> {
  const owned = [
    [THREADS.customerA, ACTORS.customerA],
    [THREADS.sandbox1, ACTORS.sandbox1Customer],
    [THREADS.seed, { userId: seedGuestId, sandboxId: SEED_SANDBOX_ID }],
  ] as const;
  for (const [{ id, messageId }, { userId, sandboxId }] of owned) {
    await prisma.chatThread.create({
      data: { id, customerId: userId, sandboxId, lastMessageAt: new Date() },
    });
    await prisma.chatMessage.create({
      data: { id: messageId, threadId: id, senderId: userId, body: 'Hello' },
    });
  }
}

const customersOnly = {
  anon: 401,
  customerA: 200,
  customerB: 200,
  realAdmin: 403,
  sandbox1Admin: 403,
  sandbox2Admin: 403,
  sandbox1Customer: 200,
  sandbox2Customer: 200,
};
const adminsOnly = (admins: { sandbox1Admin: number; sandbox2Admin: number }) => ({
  anon: 401,
  customerA: 403,
  customerB: 403,
  realAdmin: 200,
  sandbox1Customer: 403,
  sandbox2Customer: 403,
  ...admins,
});
const threadMessages = (id: string) => ({
  route: 'GET /admin/chat/threads/:id/messages',
  path: `/admin/chat/threads/${id}/messages`,
});

export const CHAT_ROWS: MatrixRow[] = [
  { route: 'GET /chat/thread', expect: customersOnly },
  { route: 'GET /chat/thread/messages', expect: customersOnly },
  {
    route: 'GET /admin/chat/threads',
    expect: adminsOnly({ sandbox1Admin: 200, sandbox2Admin: 200 }),
  },
  {
    ...threadMessages(THREADS.customerA.id),
    expect: adminsOnly({ sandbox1Admin: 404, sandbox2Admin: 404 }),
  },
  {
    ...threadMessages(THREADS.sandbox1.id),
    expect: adminsOnly({ sandbox1Admin: 200, sandbox2Admin: 404 }),
  },
  {
    ...threadMessages(THREADS.seed.id),
    expect: adminsOnly({ sandbox1Admin: 200, sandbox2Admin: 200 }),
  },
];
