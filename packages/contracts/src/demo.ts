import { z } from 'zod';
import { sessionResponseSchema } from './auth.js';

/**
 * `POST /demo/sandboxes` (design §6.5): a session for the new sandbox's guest customer, whose refresh
 * token is set in the customer-slot cookie, and when the sandbox expires. The admin view is opened
 * later with `POST /demo/sandboxes/current/admin-session`, which answers 204 and sets the admin-slot
 * cookie; the admin's access token then comes from `POST /auth/refresh` in the admin slot.
 */
export const sandboxSessionResponseSchema = sessionResponseSchema.extend({
  sandbox: z.strictObject({
    id: z.uuid(),
    expiresAt: z.iso.datetime(),
  }),
});
export type SandboxSessionResponse = z.infer<typeof sandboxSessionResponseSchema>;
