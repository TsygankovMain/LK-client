import type { User } from '../../utils/store'
import { getSnapshot, putSnapshot, putSession } from '../../utils/store'
import { newSessionToken, hashToken, sessionExpiry, SESSION_TTL_DAYS } from '../../utils/session'
import { badRequest, unauthorized } from '../../utils/errors'
import { findContactByLogin, BitrixUnavailableError } from '../../utils/bitrix'

// POST /api/auth/login — credentials are checked against the offline snapshot,
// with a one-shot live contact lookup as a fallback when the snapshot is empty or
// missing the user (e.g. before the first sync). Password compare is plaintext
// (MVP): an unknown login and a wrong password are intentionally indistinguishable.
export default defineEventHandler(async (event) => {
  const body = await readBody<{ login?: string; password?: string }>(event)
  const login = body?.login?.trim()
  const password = body?.password
  if (!login || !password) throw badRequest('Укажите логин и пароль')

  // Primary: offline snapshot.
  const users = await getSnapshot('users')
  let user: User | null = users.find((u) => u.login === login) ?? null

  // Live fallback: fetch the single contact by login, then cache it into the
  // snapshot (replace by contactId, else append) so later logins are fully offline.
  if (!user) {
    let fetched: User | null
    try {
      fetched = await findContactByLogin(login)
    } catch (err) {
      if (err instanceof BitrixUnavailableError) {
        throw createError({ statusCode: 503, statusMessage: 'Портал недоступен' })
      }
      throw err
    }
    if (fetched) {
      const upserted = fetched
      await putSnapshot('users', [...users.filter((u) => u.contactId !== upserted.contactId), upserted])
    }
    user = fetched
  }

  if (!user || user.password !== password) {
    throw unauthorized('Неверный логин или пароль')
  }

  const token = newSessionToken()
  await putSession(hashToken(token), {
    contactId: user.contactId,
    login: user.login,
    agentCompanyId: user.agentCompanyId,
    role: user.role,
    expiresAt: sessionExpiry(),
  })

  setCookie(event, useRuntimeConfig().sessionCookie, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: !import.meta.dev,
    path: '/',
    maxAge: SESSION_TTL_DAYS * 864e2,
  })
  return { ok: true }
})
