import { and, eq, gt, asc } from 'drizzle-orm'
import { db, schema } from '../db/client'
import { hashToken } from '../utils/session'
import type { AuthState } from '../utils/context'

export default defineEventHandler(async (event) => {
  const url = getRequestURL(event).pathname
  if (!url.startsWith('/api/')) return
  if (url.startsWith('/api/auth/') || url === '/api/health') return

  const token = getCookie(event, useRuntimeConfig().sessionCookie)
  if (!token) return
  const [sess] = await db.select().from(schema.sessions)
    .where(and(eq(schema.sessions.tokenHash, hashToken(token)), gt(schema.sessions.expiresAt, new Date())))
    .limit(1)
  if (!sess) return

  const [user] = await db.select().from(schema.users).where(eq(schema.users.id, sess.userId)).limit(1)
  if (!user || user.status !== 'active') return

  const rows = await db.select({
    orgId: schema.memberships.orgId, role: schema.memberships.role, status: schema.memberships.status,
    orgType: schema.organizations.type, orgName: schema.organizations.name,
  }).from(schema.memberships)
    .innerJoin(schema.organizations, eq(schema.memberships.orgId, schema.organizations.id))
    .where(eq(schema.memberships.userId, user.id))
    .orderBy(asc(schema.organizations.type), asc(schema.organizations.createdAt))

  const memberships: AuthState['memberships'] = rows.map(r => ({
    orgId: r.orgId, orgType: r.orgType, role: r.role, status: r.status, orgName: r.orgName,
  }))
  event.context.auth = { user: { id: user.id, fullName: user.fullName, email: user.email }, memberships }
})
