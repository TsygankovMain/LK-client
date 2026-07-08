import { and, eq, ilike } from 'drizzle-orm'
import { db, schema } from '../../db/client'
import { canSeeFinance } from '../../utils/acl'
import { requireAgentContext } from '../../utils/context'

export default defineEventHandler(async (event) => {
  const { ctx } = requireAgentContext(event)
  const q = getQuery(event)

  const filters = [eq(schema.clients.orgId, ctx.orgId)]
  if (q.status && schema.clientStatus.enumValues.includes(q.status as any)) {
    filters.push(eq(schema.clients.status, q.status as any))
  }
  if (q.support === 'yes') filters.push(eq(schema.clients.onSupport, true))
  if (q.q) {
    const pattern = `%${String(q.q).replace(/[\\%_]/g, '\\$&')}%`
    filters.push(ilike(schema.clients.name, pattern))
  }

  const rows = await db.select().from(schema.clients).where(and(...filters))
  const items = canSeeFinance(ctx.role) ? rows : rows.map(c => ({ ...c, dealsSum: null }))
  return { items }
})
