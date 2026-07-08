import { and, eq } from 'drizzle-orm'
import { db, schema } from '../../db/client'
import { canSeeFinance } from '../../utils/acl'
import { requireAgentContext } from '../../utils/context'
import { forbidden } from '../../utils/errors'

// Начисления — финансовый блок (ft-05, П1): viewer не имеет доступа к разделу вовсе.
export default defineEventHandler(async (event) => {
  const { ctx } = requireAgentContext(event)
  if (!canSeeFinance(ctx.role)) throw forbidden()

  const q = getQuery(event)
  const filters = [eq(schema.accruals.orgId, ctx.orgId)]
  if (q.status) filters.push(eq(schema.accruals.status, String(q.status)))
  if (q.period) filters.push(eq(schema.accruals.period, String(q.period)))

  const items = await db.select({
    id: schema.accruals.id,
    period: schema.accruals.period,
    dealId: schema.accruals.dealId,
    dealTitle: schema.deals.title,
    clientId: schema.accruals.clientId,
    clientName: schema.clients.name,
    type: schema.accruals.type,
    formula: schema.accruals.formula,
    base: schema.accruals.base,
    rate: schema.accruals.rate,
    amount: schema.accruals.amount,
    status: schema.accruals.status,
  }).from(schema.accruals)
    .innerJoin(schema.deals, eq(schema.accruals.dealId, schema.deals.id))
    .innerJoin(schema.clients, eq(schema.accruals.clientId, schema.clients.id))
    .where(and(...filters))

  // Сводка по статусам (FR-COMM-03): ожидается / начислено и подтверждено / выплачено.
  // «отклонено» и «скорректировано» — ветки жизненного цикла (ft-05 §7), в сводку не входят.
  const kpis = { expected: 0, accruedConfirmed: 0, paid: 0 }
  for (const it of items) {
    if (it.status === 'expected') kpis.expected += it.amount
    else if (it.status === 'accrued' || it.status === 'confirmed') kpis.accruedConfirmed += it.amount
    else if (it.status === 'paid') kpis.paid += it.amount
  }

  return { items, kpis }
})
