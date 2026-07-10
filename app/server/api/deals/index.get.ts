import { getSnapshot } from '../../utils/store'
import { requireAgentContext } from '../../utils/context'

// Реестр сделок агента — из локального снапшота (deals + companies для имени
// клиента). Сделки НЕ относятся к финансовому блоку (ft-04) — сумма видна всем
// ролям организации, включая viewer.
export default defineEventHandler(async (event) => {
  const { ctx } = requireAgentContext(event)
  const q = getQuery(event)

  const [deals, companies] = await Promise.all([
    getSnapshot('deals'),
    getSnapshot('companies'),
  ])

  const companyName = new Map(companies.map(c => [c.id, c.title]))

  let items = deals
    .filter(d => d.agentCompanyId === ctx.agentCompanyId)
    .map(d => ({
      id: d.id,
      title: d.title,
      clientId: d.companyId,
      clientName: d.companyId != null ? companyName.get(d.companyId) ?? null : null,
      stage: d.stage,
      sum: d.sum,
      currency: d.currency,
      pay: null as string | null,        // нет в снапшоте (v1: deals.pay)
      manager: null as string | null,    // нет в снапшоте
      commStatus: null as string | null, // нет в снапшоте (нет начислений в v2)
      planClose: null as string | null,  // нет в снапшоте
      factClose: null as string | null,  // нет в снапшоте
    }))

  // Фильтры (совместимость с v1 и UI): стадия / оплата / клиент / поиск.
  if (q.stage) items = items.filter(d => d.stage === String(q.stage))
  if (q.pay) items = items.filter(d => d.pay === String(q.pay))
  if (q.client) items = items.filter(d => String(d.clientId) === String(q.client))
  if (q.q) {
    const needle = String(q.q).toLowerCase()
    items = items.filter(d => d.title.toLowerCase().includes(needle))
  }

  return { items }
})
