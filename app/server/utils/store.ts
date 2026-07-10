// Internal file-storage snapshot + sessions — the replacement for the removed
// Postgres/Drizzle layer. The cabinet works off a LOCAL snapshot of the Bitrix24
// NFR portal (offline-first); the only online operation is the "Синхронизировать"
// button, which fully overwrites `snapshot:*`.
//
// Thin wrapper over Nitro's `useStorage('data')`, which is bound to the fs driver
// in nuxt.config.ts (base `/data` — a named Docker volume — in prod, `./.data` in
// dev). Nitro maps ':' in a key to nested path segments under that base.
//
// Namespaces:
//   snapshot:users|companies|deals|projects|payouts  → domain row arrays
//   snapshot:meta                                     → last-sync metadata
//   sessions:<tokenHash>                              → one login session
//
// `useStorage` is also auto-imported by Nitro in the server context; it is
// imported explicitly here so the module type-checks without generated Nuxt types.
import { useStorage } from 'nitropack/runtime'

export type Role = 'owner' | 'agent' | 'viewer' | 'client'

// --- snapshot row shapes (see spec §1) ---------------------------------------

export interface User {
  contactId: number
  login: string
  password: string // PLAINTEXT — MVP, compared directly on login
  role: Role
  agentCompanyId: number | null
  fullName: string
  email: string | null
  phone: string | null
}

export interface Company {
  id: number
  title: string
  isAgent: boolean
  agentCompanyId: number | null
  projectId: number | null
  inn: string | null
  // Agent reward rate in PERCENT (Bitrix `ufCrmAgentRate`, double). Present for
  // agent companies; null when absent / non-agent. Consumed by the commission engine.
  rate: number | null
}

export interface Deal {
  id: number
  title: string
  companyId: number | null
  agentCompanyId: number | null
  projectId: number | null
  sum: number
  currency: string
  stage: string
}

export interface Project {
  id: number
  title: string
  isSupport: boolean
  companyId: number | null
}

export interface Payout {
  id: number
  agentCompanyId: number | null
  period: string
  amount: number
  // CANONICAL payout status code — one of: draft | in_registry | sent | confirmed | cancelled.
  // Derived in bitrix.ts (mapPayout) from the СПА enum field `ufCrm76Status` (enum id) via the
  // status-enum map; write-back resolves the canonical code back to the enum id.
  status: string
  method: string | null
  date: string | null
  dealIds: number[]
  doc: string | null
}

export interface SnapshotMeta {
  syncedAt: string | null // ISO timestamp of the last successful sync
  ok: boolean
  counts: {
    users: number
    companies: number
    deals: number
    projects: number
    payouts: number
  }
  error?: string
}

export interface Session {
  contactId: number
  login: string
  agentCompanyId: number | null
  role: Role
  // epoch ms OR ISO string; an expired session is treated as absent (see getSession).
  expiresAt: number | string
}

// Map each snapshot kind → its row type, so getSnapshot/putSnapshot stay typed.
export interface SnapshotRowMap {
  users: User
  companies: Company
  deals: Deal
  projects: Project
  payouts: Payout
}

export type SnapshotKind = keyof SnapshotRowMap

// --- keys --------------------------------------------------------------------

const DATA = 'data' // useStorage namespace → fs driver (nuxt.config nitro.storage)
const META_KEY = 'snapshot:meta'
const snapshotKey = (kind: SnapshotKind): string => `snapshot:${kind}`
const sessionKey = (tokenHash: string): string => `sessions:${tokenHash}`

function store() {
  return useStorage(DATA)
}

// --- snapshot ----------------------------------------------------------------

/** Read a snapshot array; `[]` when the snapshot has never been written. */
export async function getSnapshot<K extends SnapshotKind>(kind: K): Promise<SnapshotRowMap[K][]> {
  const rows = await store().getItem<SnapshotRowMap[K][]>(snapshotKey(kind))
  return Array.isArray(rows) ? rows : []
}

/** Overwrite a snapshot array (full replace — sync is idempotent). */
export async function putSnapshot<K extends SnapshotKind>(kind: K, rows: SnapshotRowMap[K][]): Promise<void> {
  await store().setItem(snapshotKey(kind), rows)
}

/** Read sync metadata, or `null` when never synced. */
export async function getSnapshotMeta(): Promise<SnapshotMeta | null> {
  return (await store().getItem<SnapshotMeta>(META_KEY)) ?? null
}

export async function putSnapshotMeta(meta: SnapshotMeta): Promise<void> {
  await store().setItem(META_KEY, meta)
}

// --- sessions ----------------------------------------------------------------

function isExpired(expiresAt: number | string): boolean {
  const t = typeof expiresAt === 'number' ? expiresAt : Date.parse(expiresAt)
  return !Number.isFinite(t) || t <= Date.now()
}

/**
 * Read a session by token hash. Returns `null` when absent OR expired; an expired
 * session is deleted as a side effect so it does not linger on disk.
 */
export async function getSession(tokenHash: string): Promise<Session | null> {
  const session = await store().getItem<Session>(sessionKey(tokenHash))
  if (!session) return null
  if (isExpired(session.expiresAt)) {
    await delSession(tokenHash)
    return null
  }
  return session
}

export async function putSession(tokenHash: string, data: Session): Promise<void> {
  await store().setItem(sessionKey(tokenHash), data)
}

export async function delSession(tokenHash: string): Promise<void> {
  await store().removeItem(sessionKey(tokenHash))
}
