import type { Slot } from '@poke-life/contracts';

export function slotForPath(pathname: string): Slot {
  return pathname === '/admin' || pathname.startsWith('/admin/') ? 'admin' : 'customer';
}

export function signInPathFor(slot: Slot): string {
  return slot === 'admin' ? '/admin/login' : '/login';
}

export function homePathFor(slot: Slot): string {
  return slot === 'admin' ? '/admin' : '/';
}
