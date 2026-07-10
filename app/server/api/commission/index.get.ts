import { getSnapshot } from '../../utils/store'
import { canSeeFinance } from '../../utils/acl'
import { requireAgentContext } from '../../utils/context'
import { forbidden } from '../../utils/errors'
import { computeCommission } from '../../utils/commission'

// Вознаграждение — финансовый блок (ft-05, П1): viewer не имеет доступа вовсе.
//
// Ф3: начисления считаем «на лету» из сделок агента × ставка вознаграждения его
// организации (Company.rate, %), а «выплачено» — из подтверждённых выплат СПА.
// Локальной таблицы начислений нет; форма ответа страницы сохранена (items + kpis).
export default defineEventHandler(async (event) => {
  const { ctx } = requireAgentContext(event)
  if (!canSeeFinance(ctx.role)) throw forbidden()

  // Параметры status/period принимаем для совместимости с UI (пока не фильтруем).
  getQuery(event)

  const [companies, deals, payouts] = await Promise.all([
    getSnapshot('companies'),
    getSnapshot('deals'),
    getSnapshot('payouts'),
  ])

  const company = companies.find(c => c.id === ctx.agentCompanyId)
  const ratePct = company?.rate ?? 0

  const agentDeals = deals.filter(d => d.agentCompanyId === ctx.agentCompanyId)
  const agentPayouts = payouts.filter(p => p.agentCompanyId === ctx.agentCompanyId)

  const { items, kpis } = computeCommission(agentDeals, ctx.agentCompanyId, ratePct, agentPayouts)
  return { items, kpis }
})
