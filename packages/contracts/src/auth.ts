import { z } from 'zod';

/**
 * Session slots (design §6.2): a browser holds a customer session and an admin session side by side.
 * `/auth/login`, `/auth/refresh` and `/auth/logout` name theirs in the `X-Poke-Slot` header.
 */
export const SLOTS = ['customer', 'admin'] as const;
export const slotSchema = z.enum(SLOTS);
export type Slot = z.infer<typeof slotSchema>;

export const SLOT_HEADER = 'x-poke-slot';
/** The refresh-token cookie of each slot. */
export const SLOT_COOKIES = {
  customer: 'poke_rt_customer',
  admin: 'poke_rt_admin',
} as const satisfies Record<Slot, string>;
/** The only role each slot accepts. */
export const SLOT_ROLES = { customer: 'CUSTOMER', admin: 'ADMIN' } as const satisfies Record<
  Slot,
  Role
>;

/** CSRF header the cookie routes require, next to an allowlisted `Origin` (design §6.2). */
export const CSRF_HEADER = 'x-requested-with';
export const CSRF_HEADER_VALUE = 'poke-web';

export const ROLES = ['CUSTOMER', 'ADMIN'] as const;
export const roleSchema = z.enum(ROLES);
export type Role = z.infer<typeof roleSchema>;

export const LOCALES = ['vi', 'en'] as const;
export const localeSchema = z.enum(LOCALES);

const emailSchema = z
  .email()
  .max(254)
  .transform((email) => email.toLowerCase());
/** Passwords are 10–128 characters (design §6.2). */
export const passwordSchema = z.string().min(10).max(128);

export const registerBodySchema = z.strictObject({
  email: emailSchema,
  password: passwordSchema,
  name: z.string().trim().min(1).max(100),
});
export type RegisterBody = z.infer<typeof registerBodySchema>;

/** Sign-in checks the password, not its rules, so a length outside 10–128 is only a wrong password. */
export const loginBodySchema = z.strictObject({
  email: emailSchema,
  password: z.string().min(1).max(1024),
});
export type LoginBody = z.infer<typeof loginBodySchema>;

/** `GET /me`, and the user inside a session. */
export const meResponseSchema = z.strictObject({
  id: z.uuid(),
  email: z.string(),
  name: z.string(),
  phone: z.string().nullable(),
  role: roleSchema,
  locale: localeSchema,
  /** The demo sandbox of a guest (design §6.5); null for a real account. */
  sandboxId: z.uuid().nullable(),
});
export type MeResponse = z.infer<typeof meResponseSchema>;

export const patchMeBodySchema = z.strictObject({
  name: z.string().trim().min(1).max(100).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ]{8,20}$/)
    .nullable()
    .optional(),
  locale: localeSchema.optional(),
});
export type PatchMeBody = z.infer<typeof patchMeBodySchema>;

/** Login, register and refresh answer with a short-lived access token; the refresh token is a cookie. */
export const sessionResponseSchema = z.strictObject({
  accessToken: z.string(),
  /** Seconds until the access token expires. */
  expiresIn: z.int().positive(),
  user: meResponseSchema,
});
export type SessionResponse = z.infer<typeof sessionResponseSchema>;
