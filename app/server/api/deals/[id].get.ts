import { and, eq } from 'drizzle-orm'
import { db, schema } from '../../db/client'
import { canSeeFinance } from '../../utils/acl'
import { requireAgentContext } from '../../utils/context'

export default defineEventHandler(async (event) => {
  const { ctx } = requireAgentContext(event)
  const id = getRouterParam(event, 'id')!

  const [row] = await db.select({
    id: schema.deals.id,
    title: schema.deals.title,
    clientId: schema.deals.clientId,
    clientName: schema.clients.name,
    stage: schema.deals.stage,
    pay: schema.deals.pay,
    sum: schema.deals.sum,
    currency: schema.deals.currency,
    createdAt: schema.deals.createdAt,
    planClose: schema.deals.planClose,
    factClose: schema.deals.factClose,
    manager: schema.deals.manager,
    commStatus: schema.deals.commStatus,
    stageHistory: schema.deals.stageHistory,
  }).from(schema.deals)
    .innerJoin(schema.clients, eq(schema.deals.clientId, schema.clients.id))
    .where(and(eq(schema.deals.id, id), eq(schema.deals.orgId, ctx.orgId)))
    .limit(1)
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Сделка не найдена' })

  // Блок «Вознаграждение» карточки сделки — финансовые данные (ft-05, П1): viewer его не видит.
  let accrual = null
  if (canSeeFinance(ctx.role)) {
    const [a] = await db.select({
      id: schema.accruals.id,
      formula: schema.accruals.formula,
      base: schema.accruals.base,
      rate: schema.accruals.rate,
      amount: schema.accruals.amount,
      status: schema.accruals.status,
    }).from(schema.accruals)
      .where(eq(schema.accruals.dealId, id))
      .limit(1)
    accrual = a ?? null
  }

  return { deal: row, accrual }
})
