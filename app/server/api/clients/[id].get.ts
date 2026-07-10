import { getSnapshot } from '../../utils/store'
import { canSeeFinance } from '../../utils/acl'
import { requireAgentContext } from '../../utils/context'

// Карточка клиента — из локального снапшота, только если компания принадлежит
// текущему агенту (иначе 404). Плюс её сделки (для count/sum и состава).
export default defineEventHandler(async (event) => {
  const { ctx } = requireAgentContext(event)
  const id = Number(getRouterParam(event, 'id'))

  const [companies, deals] = await Promise.all([
    getSnapshot('companies'),
    getSnapshot('deals'),
  ])

  const c = companies.find(
    x => x.id === id && !x.isAgent && x.agentCompanyId === ctx.agentCompanyId,
  )
  if (!c) throw createError({ statusCode: 404, statusMessage: 'Клиент не найден' })

  const clientDeals = deals.filter(
    d => d.companyId === c.id && d.agentCompanyId === ctx.agentCompanyId,
  )

  const client = {
    id: c.id,
    name: c.title,
    inn: c.inn,
    kind: 'Клиент',                          // нет в снапшоте (v1: clients.kind) — тип компании
    manager: null as string | null,         // нет в снапшоте
    status: 'active' as const,              // нет в снапшоте — активен по умолчанию
    onSupport: !!c.projectId,
    contactsAllowed: false,                 // нет в снапшоте (П4)
    dealsCount: clientDeals.length,
    dealsSum: clientDeals.reduce((s, d) => s + d.sum, 0),
  }

  // Контакты не отдаём (contactsAllowed=false, П4) — страница покажет заглушку.
  const contacts: { name: string; role: string; phone: string }[] = []

  const dealItems = clientDeals.map(d => ({
    id: d.id,
    title: d.title,
    sum: d.sum,
    currency: d.currency,
    stage: d.stage,
  }))

  const payload = canSeeFinance(ctx.role) ? client : { ...client, dealsSum: null }
  return { client: payload, contacts, deals: dealItems }
})
