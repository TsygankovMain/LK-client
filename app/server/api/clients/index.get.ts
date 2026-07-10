import { getSnapshot } from '../../utils/store'
import { canSeeFinance } from '../../utils/acl'
import { requireAgentContext } from '../../utils/context'

// Клиенты организации-агента — из локального снапшота (companies + deals),
// без Postgres/Drizzle. Клиент = компания, привязанная к текущему агенту и не
// являющаяся агентской (isAgent === false).
export default defineEventHandler(async (event) => {
  const { ctx } = requireAgentContext(event)
  const q = getQuery(event)

  const [companies, deals] = await Promise.all([
    getSnapshot('companies'),
    getSnapshot('deals'),
  ])

  // Сделки текущего агента, сгруппированные по клиенту (companyId) — для count/sum.
  const agentDeals = deals.filter(d => d.agentCompanyId === ctx.agentCompanyId)

  let items = companies
    .filter(c => !c.isAgent && c.agentCompanyId === ctx.agentCompanyId)
    .map((c) => {
      const clientDeals = agentDeals.filter(d => d.companyId === c.id)
      return {
        id: c.id,
        name: c.title,
        inn: c.inn,
        manager: null as string | null,        // нет в снапшоте (v1: clients.manager)
        status: 'active' as const,             // нет в снапшоте — все клиенты активны
        onSupport: !!c.projectId,              // привязка к проекту сопровождения
        contactsAllowed: false,                // нет в снапшоте (П4) — по умолчанию скрыто
        dealsCount: clientDeals.length,
        dealsSum: clientDeals.reduce((s, d) => s + d.sum, 0),
      }
    })

  // Фильтры (совместимость с v1): статус / сопровождение / поиск по названию.
  if (q.status) items = items.filter(c => c.status === String(q.status))
  if (q.support === 'yes') items = items.filter(c => c.onSupport)
  if (q.q) {
    const needle = String(q.q).toLowerCase()
    items = items.filter(c => c.name.toLowerCase().includes(needle))
  }

  // Сумма сделок клиента — финансовый блок: viewer её не видит.
  return { items: canSeeFinance(ctx.role) ? items : items.map(c => ({ ...c, dealsSum: null })) }
})
