import { and, eq, ilike } from 'drizzle-orm'
import { db, schema } from '../../db/client'
import { requireAgentContext } from '../../utils/context'

// Сделки не относятся к финансовому блоку (см. ft-04) — сумма видна всем ролям
// организации, включая viewer. Финансовые данные скрываются только в COMM/PAY.
export default defineEventHandler(async (event) => {
  const { ctx } = requireAgentContext(event)
  const q = getQuery(event)

  const filters = [eq(schema.deals.orgId, ctx.orgId)]
  if (q.stage) filters.push(eq(schema.deals.stage, String(q.stage)))
  if (q.pay) filters.push(eq(schema.deals.pay, String(q.pay)))
  if (q.client) filters.push(eq(schema.deals.clientId, String(q.client)))
  if (q.q) {
    const pattern = `%${String(q.q).replace(/[\\%_]/g, '\\$&')}%`
    filters.push(ilike(schema.deals.title, pattern))
  }

  const items = await db.select({
    id: schema.deals.id,
    title: schema.deals.title,
    clientId: schema.deals.clientId,
    clientName: schema.clients.name,
    stage: schema.deals.stage,
    pay: schema.deals.pay,
    sum: schema.deals.sum,
    currency: schema.deals.currency,
    planClose: schema.deals.planClose,
    factClose: schema.deals.factClose,
    manager: schema.deals.manager,
    commStatus: schema.deals.commStatus,
  }).from(schema.deals)
    .innerJoin(schema.clients, eq(schema.deals.clientId, schema.clients.id))
    .where(and(...filters))

  return { items }
})
