import { eq } from 'drizzle-orm'
import { db, schema } from '../db/client'
import { canSeeFinance } from '../utils/acl'
import { requireAgentContext } from '../utils/context'

export default defineEventHandler(async (event) => {
  const { ctx } = requireAgentContext(event)

  const clientRows = await db.select().from(schema.clients).where(eq(schema.clients.orgId, ctx.orgId))
  const deals = await db.select().from(schema.deals).where(eq(schema.deals.orgId, ctx.orgId))

  const dealsInProgress = deals.filter(dl => dl.stage === 'progress')
  const dealsSum = deals.filter(dl => dl.stage !== 'lost').reduce((sum, dl) => sum + dl.sum, 0)

  const dealsInWork = [...dealsInProgress]
    .sort((a, b) => b.sum - a.sum)
    .slice(0, 5)
    .map(dl => ({ id: dl.id, title: dl.title, sum: dl.sum, currency: dl.currency, planClose: dl.planClose }))

  // Воронка вознаграждения — финансовый блок (ft-05/ft-01, П1): viewer её не видит.
  // Сумма сделок (dealsSum) финансовым блоком не считается — как и в /api/deals.
  let funnel: { expected: number; accrued: number; paid: number } | null = null
  if (canSeeFinance(ctx.role)) {
    const accruals = await db.select().from(schema.accruals).where(eq(schema.accruals.orgId, ctx.orgId))
    funnel = { expected: 0, accrued: 0, paid: 0 }
    for (const a of accruals) {
      if (a.status === 'expected') funnel.expected += a.amount
      else if (a.status === 'accrued' || a.status === 'confirmed') funnel.accrued += a.amount
      else if (a.status === 'paid') funnel.paid += a.amount
    }
  }

  return {
    clients: clientRows.length,
    activeDeals: dealsInProgress.length,
    dealsSum,
    funnel,
    recent: [],
    dealsInWork,
  }
})
