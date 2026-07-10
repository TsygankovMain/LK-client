import { getSnapshot, putSnapshot } from '../../utils/store'
import { requireAgentContext } from '../../utils/context'
import { badRequest } from '../../utils/errors'
import { createPayout, fetchPayouts, BitrixUnavailableError, type PayoutInput } from '../../utils/bitrix'

// Создание выплаты (реестр СПА «Выплаты») — доступ на уровне агентства: любой
// сотрудник агентства (не client). requireAgentContext уже отсекает клиентов.
// Тело: { period, dealIds?, amount?, base?, method? }. Новая выплата создаётся в
// статусе 'draft' (Черновик); привязывается к организации-агенту текущего юзера.
// Если amount не передан, но передан base — считаем amount = base × ставка агента.
// После успешной записи обновляем снапшот выплат, чтобы список не ждал полного sync.
export default defineEventHandler(async (event) => {
  const { ctx } = requireAgentContext(event)

  const body = (await readBody(event)) as {
    period?: string
    dealIds?: number[]
    amount?: number
    base?: number
    method?: string | null
  }

  const period = typeof body?.period === 'string' ? body.period.trim() : ''
  if (!period) throw badRequest('Не указан период выплаты')

  const companies = await getSnapshot('companies')
  const company = companies.find(c => c.id === ctx.agentCompanyId)
  const ratePct = company?.rate ?? 0

  const input: PayoutInput = {
    title: `Выплата ${period}`,
    agentCompanyId: ctx.agentCompanyId,
    status: 'draft',
    period,
    dealIds: Array.isArray(body?.dealIds) ? body.dealIds : undefined,
    base: typeof body?.base === 'number' ? body.base : undefined,
    rate: ratePct,
    method: body?.method ?? null,
  }

  if (typeof body?.amount === 'number') input.amount = body.amount
  else if (typeof body?.base === 'number') input.amount = Math.round((body.base * ratePct) / 100)

  try {
    const payout = await createPayout(input)
    // Refresh the payouts snapshot so the list reflects the new record immediately.
    await putSnapshot('payouts', await fetchPayouts())
    return { ok: true, payout }
  } catch (err) {
    if (err instanceof BitrixUnavailableError) {
      throw createError({ statusCode: 503, statusMessage: 'Bitrix временно недоступен' })
    }
    throw err
  }
})
