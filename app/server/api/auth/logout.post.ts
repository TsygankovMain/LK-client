import { delSession } from '../../utils/store'
import { hashToken } from '../../utils/session'

// POST /api/auth/logout — drop the session from the store and clear the cookie.
export default defineEventHandler(async (event) => {
  const cookieName = useRuntimeConfig().sessionCookie
  const token = getCookie(event, cookieName)
  if (token) await delSession(hashToken(token))
  deleteCookie(event, cookieName, { path: '/', sameSite: 'lax', secure: !import.meta.dev })
  return { ok: true }
})
