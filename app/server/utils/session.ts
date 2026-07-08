import { randomBytes, createHash } from 'node:crypto'
export function newSessionToken(): string {
  return randomBytes(32).toString('hex')
}
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}
export const SESSION_TTL_DAYS = 7
export function sessionExpiry(from = new Date()): Date {
  return new Date(from.getTime() + SESSION_TTL_DAYS * 864e5)
}
