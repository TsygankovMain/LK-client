import { getSnapshot } from '../utils/store'
import { canSeeFinance } from '../utils/acl'
import { requireAgentContext } from '../utils/context'
import { computeCommission } from '../utils/commission'

// Дашборд организации-агента — из локального снапшота (companies + deals +
// payouts), без Postgres/Drizzle.
export default defineEventHandler(async (event) => {
  const { ctx } = requireAgentContext(event)

  const [companies, deals, payouts] = await Promise.all([
    getSnapshot('companies'),
    getSnapshot('deals'),
    getSnapshot('payouts'),
  ])

  const clientsCount = companies.filter(
    c => !c.isAgent && c.agentCompanyId === ctx.agentCompanyId,
  ).length

  const agentDeals = deals.filter(d => d.agentCompanyId === ctx.agentCompanyId)
  const dealsInProgress = agentDeals.filter(d => d.stage === 'progress')
  const dealsSum = agentDeals.filter(d => d.stage !== 'lost').reduce((s, d) => s + d.sum, 0)

  const dealsInWork = [...dealsInProgress]
    .sort((a, b) => b.sum - a.sum)
    .slice(0, 5)
    .map(d => ({
      id: d.id,
      title: d.title,
      sum: d.sum,
      currency: d.currency,
      planClose: null as string | null, // нет в снапшоте
    }))

  // Воронка вознаграждения — финансовый блок: viewer/client её не видят (funnel=null →
  // фронт показывает «нет доступа к финансам»). Для финанс-роли воронка есть ВСЕГДА —
  // с нулями, если начислений/выплат ещё нет (это «нет начислений», а не «нет доступа»).
  // expected/accrued считаем из сделок агента × ставка вознаграждения (Company.rate),
  // paid — из подтверждённых выплат СПА. Единый источник — computeCommission.
  let funnel: { expected: number; accrued: number; paid: number } | null = null
  if (canSeeFinance(ctx.role)) {
    const company = companies.find(c => c.id === ctx.agentCompanyId)
    const ratePct = company?.rate ?? 0
    const agentPayouts = payouts.filter(p => p.agentCompanyId === ctx.agentCompanyId)
    const { kpis } = computeCommission(agentDeals, ctx.agentCompanyId, ratePct, agentPayouts)
    funnel = { expected: kpis.expected, accrued: kpis.accrued, paid: kpis.paid }
  }

  return {
    clients: clientsCount,
    activeDeals: dealsInProgress.length,
    dealsSum,
    funnel,
    recent: [],
    dealsInWork,
  }
})
