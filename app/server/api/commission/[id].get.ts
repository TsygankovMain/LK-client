import { and, eq } from 'drizzle-orm'
import { db, schema } from '../../db/client'
import { canSeeFinance } from '../../utils/acl'
import { requireAgentContext } from '../../utils/context'
import { forbidden } from '../../utils/errors'

export default defineEventHandler(async (event) => {
  const { ctx } = requireAgentContext(event)
  if (!canSeeFinance(ctx.role)) throw forbidden()

  const id = getRouterParam(event, 'id')!
  const [row] = await db.select({
    id: schema.accruals.id,
    period: schema.accruals.period,
    dealId: schema.accruals.dealId,
    dealTitle: schema.deals.title,
    clientId: schema.accruals.clientId,
    clientName: schema.clients.name,
    event: schema.accruals.event,
    formula: schema.accruals.formula,
    type: schema.accruals.type,
    base: schema.accruals.base,
    rate: schema.accruals.rate,
    amount: schema.accruals.amount,
    status: schema.accruals.status,
    adjustments: schema.accruals.adjustments,
  }).from(schema.accruals)
    .innerJoin(schema.deals, eq(schema.accruals.dealId, schema.deals.id))
    .innerJoin(schema.clients, eq(schema.accruals.clientId, schema.clients.id))
    .where(and(eq(schema.accruals.id, id), eq(schema.accruals.orgId, ctx.orgId)))
    .limit(1)
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Начисление не найдено' })

  return { accrual: row }
})
