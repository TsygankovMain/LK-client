import { eq } from 'drizzle-orm'
import { db, schema } from '../../db/client'
import { canSeeFinance } from '../../utils/acl'
import { requireAgentContext } from '../../utils/context'
import { forbidden } from '../../utils/errors'

// Выплаты — финансовый блок (ft-06, П1): viewer не имеет доступа к разделу вовсе.
export default defineEventHandler(async (event) => {
  const { ctx } = requireAgentContext(event)
  if (!canSeeFinance(ctx.role)) throw forbidden()

  const items = await db.select({
    id: schema.payouts.id,
    number: schema.payouts.number,
    period: schema.payouts.period,
    status: schema.payouts.status,
    amount: schema.payouts.amount,
    method: schema.payouts.method,
    date: schema.payouts.date,
    doc: schema.payouts.doc,
  }).from(schema.payouts).where(eq(schema.payouts.orgId, ctx.orgId))

  return { items }
})
