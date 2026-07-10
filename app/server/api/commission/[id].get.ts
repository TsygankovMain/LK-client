import { getSnapshot } from '../../utils/store'
import { canSeeFinance } from '../../utils/acl'
import { requireAgentContext } from '../../utils/context'
import { forbidden } from '../../utils/errors'
import { computeCommission } from '../../utils/commission'

// Карточка начисления — финансовый блок (ft-05, П1): viewer не имеет доступа.
//
// Ф3: начисление по конкретной сделке считаем «на лету» (сделка агента × ставка).
// `id` — это dealId. Если такой сделки у агента нет (или она проиграна) → 404.
export default defineEventHandler(async (event) => {
  const { ctx } = requireAgentContext(event)
  if (!canSeeFinance(ctx.role)) throw forbidden()

  const id = Number(getRouterParam(event, 'id'))

  const [companies, deals, payouts] = await Promise.all([
    getSnapshot('companies'),
    getSnapshot('deals'),
    getSnapshot('payouts'),
  ])

  const company = companies.find(c => c.id === ctx.agentCompanyId)
  const ratePct = company?.rate ?? 0

  const agentDeals = deals.filter(d => d.agentCompanyId === ctx.agentCompanyId)
  const agentPayouts = payouts.filter(p => p.agentCompanyId === ctx.agentCompanyId)

  const { items } = computeCommission(agentDeals, ctx.agentCompanyId, ratePct, agentPayouts)
  const item = items.find(i => i.dealId === id)
  if (!item) throw createError({ statusCode: 404, statusMessage: 'Начисление не найдено' })

  return { item }
})
