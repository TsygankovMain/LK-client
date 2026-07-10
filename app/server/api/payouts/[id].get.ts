import { getSnapshot } from '../../utils/store'
import { canSeeFinance } from '../../utils/acl'
import { requireAgentContext } from '../../utils/context'
import { forbidden } from '../../utils/errors'

// Карточка выплаты — финансовый блок (ft-06, П1): viewer не имеет доступа.
// Из локального снапшота, только если выплата принадлежит текущему агенту (404).
export default defineEventHandler(async (event) => {
  const { ctx } = requireAgentContext(event)
  if (!canSeeFinance(ctx.role)) throw forbidden()

  const id = Number(getRouterParam(event, 'id'))
  const payouts = await getSnapshot('payouts')

  const p = payouts.find(x => x.id === id && x.agentCompanyId === ctx.agentCompanyId)
  if (!p) throw createError({ statusCode: 404, statusMessage: 'Выплата не найдена' })

  const payout = {
    id: p.id,
    number: `PAY-${p.id}`, // нет в снапшоте (v1: payouts.number) — производный номер
    period: p.period,
    status: p.status,
    amount: p.amount,
    method: p.method,
    date: p.date,
    doc: p.doc,
  }

  // TODO Ф3: состав выплаты (начисления) считаем из СПА «Выплаты» — локальной
  // таблицы начислений в v2 нет, поэтому состав пуст. Итог берётся из payout.amount.
  const items: [] = []
  return { payout, items }
})
