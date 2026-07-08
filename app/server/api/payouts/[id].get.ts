import { and, eq, inArray } from 'drizzle-orm'
import { db, schema } from '../../db/client'
import { canSeeFinance } from '../../utils/acl'
import { requireAgentContext } from '../../utils/context'
import { forbidden } from '../../utils/errors'

export default defineEventHandler(async (event) => {
  const { ctx } = requireAgentContext(event)
  if (!canSeeFinance(ctx.role)) throw forbidden()

  const id = getRouterParam(event, 'id')!
  const [row] = await db.select().from(schema.payouts)
    .where(and(eq(schema.payouts.id, id), eq(schema.payouts.orgId, ctx.orgId)))
    .limit(1)
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Выплата не найдена' })

  // accrualCodes хранит демо-коды начислений ('a1', ...) — резолвим их в начисления
  // этой же организации при чтении (см. server/db/seed.ts) и не отдаём сырое поле наружу.
  const { accrualCodes, ...payout } = row
  const codes = (accrualCodes as string[] | null) ?? []

  const items = codes.length
    ? await db.select({
        id: schema.accruals.id,
        dealId: schema.accruals.dealId,
        dealTitle: schema.deals.title,
        clientId: schema.accruals.clientId,
        clientName: schema.clients.name,
        period: schema.accruals.period,
        amount: schema.accruals.amount,
        status: schema.accruals.status,
      }).from(schema.accruals)
        .innerJoin(schema.deals, eq(schema.accruals.dealId, schema.deals.id))
        .innerJoin(schema.clients, eq(schema.accruals.clientId, schema.clients.id))
        .where(and(eq(schema.accruals.orgId, ctx.orgId), inArray(schema.accruals.code, codes)))
    : []

  return { payout, items }
})
