import bcrypt from 'bcryptjs'
export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10)
}
export function verifyPassword(plain: string, hash: string | null): Promise<boolean> {
  if (!hash) return Promise.resolve(false)
  return bcrypt.compare(plain, hash)
}
// Fixed dummy hash: run a bcrypt compare even when the user is unknown, to avoid a login timing side-channel (user enumeration).
export const DUMMY_PASSWORD_HASH = bcrypt.hashSync('__no_such_user__', 10)
