import { putSnapshot } from '../../../utils/store'
import { requireAgentContext } from '../../../utils/context'
import { forbidden, badRequest } from '../../../utils/errors'
import { updatePayout, fetchPayouts, BitrixUnavailableError } from '../../../utils/bitrix'

// Смена статуса выплаты — только владелец (owner).
// Тело: { status } — канонический код (draft | in_registry | sent | confirmed | cancelled).
// После успешной записи обновляем снапшот выплат.
const VALID_STATUSES = ['draft', 'in_registry', 'sent', 'confirmed', 'cancelled'] as const

export default defineEventHandler(async (event) => {
  const { ctx } = requireAgentContext(event)
  if (ctx.role !== 'owner') throw forbidden()

  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isFinite(id)) throw badRequest('Некорректный id выплаты')

  const body = (await readBody(event)) as { status?: string }
  const status = typeof body?.status === 'string' ? body.status : ''
  if (!(VALID_STATUSES as readonly string[]).includes(status)) {
    throw badRequest('Некорректный статус выплаты')
  }

  try {
    const payout = await updatePayout(id, { status })
    // Refresh the payouts snapshot so the list reflects the new status immediately.
    await putSnapshot('payouts', await fetchPayouts())
    return { ok: true, payout }
  } catch (err) {
    if (err instanceof BitrixUnavailableError) {
      throw createError({ statusCode: 503, statusMessage: 'Bitrix временно недоступен' })
    }
    throw err
  }
})
