import { eq } from 'drizzle-orm'
import { db, schema } from '../../db/client'
import { verifyPassword, DUMMY_PASSWORD_HASH } from '../../utils/password'
import { newSessionToken, hashToken, sessionExpiry, SESSION_TTL_DAYS } from '../../utils/session'
import { unauthorized, badRequest } from '../../utils/errors'

export default defineEventHandler(async (event) => {
  const body = await readBody<{ login?: string; password?: string }>(event)
  if (!body?.login || !body?.password) throw badRequest('Укажите логин и пароль')

  const [user] = await db.select().from(schema.users).where(eq(schema.users.email, body.login)).limit(1)
  const passwordOk = await verifyPassword(body.password, user?.passwordHash ?? DUMMY_PASSWORD_HASH)
  const ok = !!user && user.status === 'active' && passwordOk
  if (!ok) throw unauthorized('Неверный логин или пароль')

  const token = newSessionToken()
  await db.insert(schema.sessions).values({
    userId: user.id, tokenHash: hashToken(token), expiresAt: sessionExpiry(),
  })
  await db.insert(schema.auditLog).values({ actorUserId: user.id, action: 'login', objectType: 'user', objectId: user.id })

  setCookie(event, useRuntimeConfig().sessionCookie, token, {
    httpOnly: true, sameSite: 'lax', secure: !import.meta.dev, path: '/', maxAge: SESSION_TTL_DAYS * 864e2,
  })
  return { ok: true }
})
