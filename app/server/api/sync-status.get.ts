import { getSnapshotMeta } from '../utils/store'
import { requireAuth } from '../utils/context'

// GET /api/sync-status — last-sync metadata for the «Синхронизировать» indicator
// in the cabinet shell. Authenticated users only. Returns `null` when the portal
// snapshot has never been synced.
export default defineEventHandler(async (event) => {
  requireAuth(event)
  return await getSnapshotMeta()
})
