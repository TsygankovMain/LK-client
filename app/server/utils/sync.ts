// Sync engine — the single online operation of the offline-first cabinet.
//
// Pulls every domain entity from the Bitrix NFR portal (via ./bitrix), and only
// once ALL fetches have succeeded does it overwrite `snapshot:*` and write fresh
// `snapshot:meta`. This all-or-nothing ordering is deliberate: a mid-way portal
// failure must never leave a half-updated snapshot — the previous good snapshot
// stays intact and the failure is recorded in meta (ok:false) for the UI.
import type { SnapshotMeta } from './store'
import { getSnapshotMeta, putSnapshot, putSnapshotMeta } from './store'
import { fetchContacts, fetchCompanies, fetchDeals, fetchProjects, fetchPayouts } from './bitrix'

const ZERO_COUNTS: SnapshotMeta['counts'] = { users: 0, companies: 0, deals: 0, projects: 0, payouts: 0 }

/**
 * Run a full sync. Returns the resulting SnapshotMeta on success.
 *
 * On any fetch failure (incl. BitrixUnavailableError): nothing is written to the
 * `snapshot:*` arrays (previous snapshot preserved); an `ok:false` meta is written
 * that keeps the PREVIOUS successful `syncedAt`/`counts` (so the UI still shows the
 * age of the last good snapshot) plus the error string, and the error is rethrown
 * for the API layer to map to a 503.
 */
export async function runSync(): Promise<SnapshotMeta> {
  const prev = await getSnapshotMeta()
  try {
    // Fetch ALL into locals first — no snapshot is touched until every fetch
    // resolves, so a failure part-way through cannot corrupt the snapshot.
    const users = await fetchContacts()
    const companies = await fetchCompanies()
    const deals = await fetchDeals()
    const projects = await fetchProjects()
    const payouts = await fetchPayouts()

    // All succeeded → commit the full snapshot.
    await putSnapshot('users', users)
    await putSnapshot('companies', companies)
    await putSnapshot('deals', deals)
    await putSnapshot('projects', projects)
    await putSnapshot('payouts', payouts)

    const meta: SnapshotMeta = {
      syncedAt: new Date().toISOString(),
      ok: true,
      counts: {
        users: users.length,
        companies: companies.length,
        deals: deals.length,
        projects: projects.length,
        payouts: payouts.length,
      },
    }
    await putSnapshotMeta(meta)
    return meta
  } catch (err) {
    // Preserve the previous good snapshot; only record the failure in meta.
    const meta: SnapshotMeta = {
      syncedAt: prev?.syncedAt ?? null,
      ok: false,
      counts: prev?.counts ?? ZERO_COUNTS,
      error: err instanceof Error ? err.message : String(err),
    }
    await putSnapshotMeta(meta)
    throw err
  }
}
