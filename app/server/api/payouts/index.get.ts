import { getSnapshot } from '../../utils/store'
import { canSeeFinance } from '../../utils/acl'
import { requireAgentContext } from '../../utils/context'
import { forbidden } from '../../utils/errors'

// Выплаты — финансовый блок (ft-06, П1): viewer не имеет доступа к разделу.
// Источник — локальный снапшот выплат текущего агента (СПА «Выплаты»).
export default defineEventHandler(async (event) => {
  const { ctx } = requireAgentContext(event)
  if (!canSeeFinance(ctx.role)) throw forbidden()

  const payouts = await getSnapshot('payouts')

  const items = payouts
    .filter(p => p.agentCompanyId === ctx.agentCompanyId)
    .map(p => ({
      id: p.id,
      number: `PAY-${p.id}`, // нет в снапшоте (v1: payouts.number) — производный номер
      period: p.period,
      status: p.status,
      amount: p.amount,
      method: p.method,
      date: p.date,
      doc: p.doc,
    }))

  return { items }
})
