import { runSync } from '../utils/sync'
import { requireAuth } from '../utils/context'
import { BitrixUnavailableError } from '../utils/bitrix'

// POST /api/sync — refresh the local snapshot from the Bitrix NFR portal.
// Authenticated users only. A portal failure leaves the previous snapshot intact
// and surfaces as a 503 (not a leaked 500); runSync has already recorded the
// failure in `snapshot:meta` (ok:false) by the time we map it here.
export default defineEventHandler(async (event) => {
  requireAuth(event)
  try {
    return await runSync()
  } catch (err) {
    if (err instanceof BitrixUnavailableError) {
      throw createError({ statusCode: 503, statusMessage: 'Портал недоступен, снимок не обновлён' })
    }
    throw err
  }
})
