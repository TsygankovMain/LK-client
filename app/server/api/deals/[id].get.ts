import { getSnapshot } from '../../utils/store'
import { requireAgentContext } from '../../utils/context'

// Карточка сделки — из локального снапшота, только если сделка принадлежит
// текущему агенту (иначе 404). Плюс имя клиента и название связанного проекта.
export default defineEventHandler(async (event) => {
  const { ctx } = requireAgentContext(event)
  const id = Number(getRouterParam(event, 'id'))

  const [deals, companies, projects, payouts] = await Promise.all([
    getSnapshot('deals'),
    getSnapshot('companies'),
    getSnapshot('projects'),
    getSnapshot('payouts'),
  ])

  const d = deals.find(x => x.id === id && x.agentCompanyId === ctx.agentCompanyId)
  if (!d) throw createError({ statusCode: 404, statusMessage: 'Сделка не найдена' })

  // Выплаты этой сделки: выплаты текущего агента, чей массив dealIds включает id
  // сделки. Доступ на уровне агентства — отдельного финансового гейта нет.
  const dealPayouts = payouts
    .filter(p => p.agentCompanyId === ctx.agentCompanyId && Array.isArray(p.dealIds) && p.dealIds.includes(d.id))
    .map(p => ({
      id: p.id,
      period: p.period,
      amount: p.amount,
      status: p.status,
      method: p.method,
      date: p.date,
    }))

  const clientName = d.companyId != null
    ? companies.find(c => c.id === d.companyId)?.title ?? null
    : null
  const projectTitle = d.projectId != null
    ? projects.find(p => p.id === d.projectId)?.title ?? null
    : null

  const deal = {
    id: d.id,
    title: d.title,
    clientId: d.companyId,
    clientName,
    projectId: d.projectId,
    projectTitle,
    stage: d.stage,
    sum: d.sum,
    currency: d.currency,
    pay: null as string | null,          // нет в снапшоте (v1: deals.pay)
    manager: null as string | null,      // нет в снапшоте
    commStatus: null as string | null,   // нет в снапшоте (нет начислений в v2)
    createdAt: null as string | null,    // нет в снапшоте
    planClose: null as string | null,    // нет в снапшоте
    factClose: null as string | null,    // нет в снапшоте
    stageHistory: null as unknown,       // нет в снапшоте — страница синтезирует таймлайн
  }

  // TODO Ф3: вознаграждение считаем из СПА «Выплаты» — локальной таблицы начислений нет.
  return { deal, accrual: null, payouts: dealPayouts }
})
