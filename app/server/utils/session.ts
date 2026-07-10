// Pure, DB-free session helpers. The session record itself lives in the internal
// store (`sessions:<tokenHash>` via ./store); these only mint/hash the opaque
// cookie token and compute expiry.
import { randomBytes, createHash } from 'node:crypto'

export const SESSION_TTL_DAYS = 7

/** Opaque session token stored in the cookie (32 random bytes, hex). */
export function newSessionToken(): string {
  return randomBytes(32).toString('hex')
}

/** SHA-256 (hex) of a token — only the hash is persisted / looked up. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

/** Session expiry as epoch ms (now + TTL). Stored in Session.expiresAt. */
export function sessionExpiry(from: number = Date.now()): number {
  return from + SESSION_TTL_DAYS * 864e5
}
