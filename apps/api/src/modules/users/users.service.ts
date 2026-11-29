import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { MeResponse, PatchMeBody } from '@poke-life/contracts';
import { Prisma, type User } from '@prisma/client';
import { AppError } from '../../common/app-error.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** The public view of a user: never the password hash. */
export function toMe(user: User): MeResponse {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    phone: user.phone,
    role: user.role,
    locale: user.locale === 'en' ? 'en' : 'vi',
  };
}

/** Owns `User` (design §6.6). */
@Injectable()
export class UsersService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  }

  findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  /** Creates a customer. A taken email is 409 `EMAIL_TAKEN`. */
  async createCustomer(input: {
    email: string;
    name: string;
    passwordHash: string;
  }): Promise<User> {
    try {
      return await this.prisma.user.create({
        data: { id: randomUUID(), ...input, email: input.email.toLowerCase(), role: 'CUSTOMER' },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
        throw new AppError('EMAIL_TAKEN', 'An account with this email already exists.');
      throw error;
    }
  }

  /** Updates the caller's own profile. The id comes from the verified token, never from input. */
  async updateProfile(id: string, patch: PatchMeBody): Promise<User> {
    const data: Prisma.UserUpdateInput = {};
    if (patch.name !== undefined) data.name = patch.name;
    if (patch.phone !== undefined) data.phone = patch.phone;
    if (patch.locale !== undefined) data.locale = patch.locale;
    try {
      return await this.prisma.user.update({ where: { id }, data });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025')
        throw new AppError('UNAUTHENTICATED', 'This account no longer exists.');
      throw error;
    }
  }
}
