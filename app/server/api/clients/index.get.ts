import { and, eq, ilike } from 'drizzle-orm'
import { db, schema } from '../../db/client'
import { resolveContext } from '../../utils/acl'
import { unauthorized, forbidden } from '../../utils/errors'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth) throw unauthorized()
  const q = getQuery(event)
  const ctx = resolveContext(auth.memberships, q.org as string | undefined)
  if (!ctx || ctx.orgType !== 'agent') throw forbidden()

  const filters = [eq(schema.clients.orgId, ctx.orgId)]
  if (q.status) filters.push(eq(schema.clients.status, q.status as any))
  if (q.support === 'yes') filters.push(eq(schema.clients.onSupport, true))
  if (q.q) filters.push(ilike(schema.clients.name, `%${q.q}%`))

  const rows = await db.select().from(schema.clients).where(and(...filters))
  return { items: rows }
})
