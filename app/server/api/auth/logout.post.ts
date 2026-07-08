import { eq } from 'drizzle-orm'
import { db, schema } from '../../db/client'
import { hashToken } from '../../utils/session'

export default defineEventHandler(async (event) => {
  const cookieName = useRuntimeConfig().sessionCookie
  const token = getCookie(event, cookieName)
  if (token) await db.delete(schema.sessions).where(eq(schema.sessions.tokenHash, hashToken(token)))
  deleteCookie(event, cookieName, { path: '/', sameSite: 'lax', secure: !import.meta.dev })
  return { ok: true }
})
