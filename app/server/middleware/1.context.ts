import { getSession } from '../utils/store'
import { hashToken } from '../utils/session'

// Reads the session cookie and, if it maps to a live (non-expired) session in the
// internal store, populates event.context.auth. Never throws — endpoints enforce
// auth via requireAuth / requireAgentContext. No DB.
export default defineEventHandler(async (event) => {
  const url = getRequestURL(event).pathname
  if (!url.startsWith('/api/')) return
  if (url.startsWith('/api/auth/') || url === '/api/health') return

  const token = getCookie(event, useRuntimeConfig().sessionCookie)
  if (!token) return

  const session = await getSession(hashToken(token))
  if (!session) return

  event.context.auth = {
    contactId: session.contactId,
    login: session.login,
    agentCompanyId: session.agentCompanyId,
    role: session.role,
  }
})
