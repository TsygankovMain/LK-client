// Server-only SYNC-SOURCE client for the Vibecode entity-API (the NFR Bitrix24
// portal, https://vibecode.bitrix24.tech/v1, auth via `X-Api-Key: NFR_VIBE_KEY`).
//
// This is the single online data source for the offline-first cabinet: the sync
// engine calls the paginated `fetch*` methods, maps the raw CRM rows to the
// snapshot row shapes in ./store, and overwrites `snapshot:*`. The cabinet then
// reads only from the snapshot. Write-back is limited to the payouts SPA
// (createPayout / updatePayout).
//
// Envelope: every endpoint returns `{ success, data, meta: { total, hasMore } }`.
// Field-name notes (verified live against the NFR portal): deal amount comes back
// as `amount` (not `opportunity`); the deal stage is `stageId`. CRM entity-links
// are stored as prefixed strings — company links "CO_<id>", SPA-1102 (project)
// links "DYNAMIC_1102_<id>" — parsed below.
import type { User, Company, Deal, Project, Payout, Role } from './store'

const BASE_URL = 'https://vibecode.bitrix24.tech/v1'
const TIMEOUT_MS = 8000
const MAX_RETRIES = 4 // initial attempt + up to 4 retries on thrown/timeout errors
const PAGE_SIZE = 50

/**
 * Thrown when the portal is unreachable/erroring after every retry. Distinct so
 * the sync engine / login handler can map it to a 503 ("temporarily unavailable")
 * instead of leaking a 500, and so a failed sync leaves the old snapshot intact.
 */
export class BitrixUnavailableError extends Error {
  constructor(message = 'Bitrix NFR portal unavailable', options?: { cause?: unknown }) {
    super(message, options)
    this.name = 'BitrixUnavailableError'
  }
}

interface VibeEnvelope<T = unknown> {
  success?: boolean
  data?: T
  meta?: { total?: number; hasMore?: boolean }
}

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/**
 * Resilient request to a Vibecode API path. Each attempt has an 8s timeout; a
 * timeout, network throw, non-2xx status, or `success:false` is retried (up to
 * MAX_RETRIES, small linear backoff). On definitive failure throws
 * BitrixUnavailableError. Returns the parsed `{success,data,meta}` envelope.
 */
async function vibeFetch<T = unknown>(path: string, init?: RequestInit): Promise<VibeEnvelope<T>> {
  const key = process.env.NFR_VIBE_KEY
  if (!key) throw new BitrixUnavailableError('NFR_VIBE_KEY is not set')

  let lastErr: unknown
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const res = await fetch(`${BASE_URL}${path}`, {
        ...init,
        headers: { 'X-Api-Key': key, 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const json = (await res.json()) as VibeEnvelope<T>
      if (json?.success === false) throw new Error('API returned success=false')
      return json
    } catch (err) {
      lastErr = err
      if (attempt < MAX_RETRIES) {
        await delay(400 * (attempt + 1))
        continue
      }
    }
  }
  throw new BitrixUnavailableError(`${init?.method ?? 'GET'} ${path} failed after ${MAX_RETRIES + 1} attempts`, { cause: lastErr })
}

/**
 * Fetch every page of a list endpoint, following `meta.hasMore`. Handles both a
 * flat `data: [...]` array and an `data: { items: [...] }` wrapper (SPA `/items`).
 */
async function vibeListAll(pathBase: string, params: Record<string, string> = {}): Promise<any[]> {
  const rows: any[] = []
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const usp = new URLSearchParams(params)
    usp.set('limit', String(PAGE_SIZE))
    usp.set('offset', String(offset))
    const sep = pathBase.includes('?') ? '&' : '?'
    const json = await vibeFetch<any>(`/${pathBase}${sep}${usp.toString()}`)
    const payload = json.data as any
    const page: any[] = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.items)
        ? payload.items
        : []
    rows.push(...page)
    if (json.meta?.hasMore !== true || page.length === 0) break
  }
  return rows
}

// --- small mapping helpers ---------------------------------------------------

function numOrNull(v: unknown): number | null {
  if (v == null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

function strOrNull(v: unknown): string | null {
  if (v == null) return null
  const s = String(v)
  return s === '' ? null : s
}

/** CRM company entity-link "CO_<id>" → numeric id (else null). */
function parseCoId(raw: unknown): number | null {
  if (raw == null) return null
  const m = /CO_(\d+)/.exec(String(raw))
  return m ? Number(m[1]) : null
}

/** SPA-1102 (project) entity-link "DYNAMIC_1102_<id>" → numeric id (else null). */
function parseProjectId(raw: unknown): number | null {
  if (raw == null) return null
  const m = /DYNAMIC_1102_(\d+)/.exec(String(raw))
  return m ? Number(m[1]) : null
}

/** Deal entity-links (e.g. "D_<id>" or plain ids, single or array) → numeric ids. */
function parseDealIds(raw: unknown): number[] {
  if (raw == null) return []
  const arr = Array.isArray(raw) ? raw : [raw]
  const ids: number[] = []
  for (const v of arr) {
    const m = /(\d+)/.exec(String(v))
    if (m) ids.push(Number(m[1]))
  }
  return ids
}

// --- role enum resolution (ufCrmRole) ----------------------------------------
// `ufCrmRole` stores the enum item ID; resolve ID → code via the field schema's
// items [{ID,VALUE}] (VALUE ∈ owner|agent|viewer|client). Cached on success.
let roleMapCache: Map<string, Role> | null = null

async function loadRoleMap(): Promise<Map<string, Role>> {
  if (roleMapCache) return roleMapCache
  const json = await vibeFetch<{ fields?: Record<string, { items?: { ID: unknown; VALUE: unknown }[] }> }>('/contacts/fields')
  const items = json.data?.fields?.ufCrmRole?.items
  const map = new Map<string, Role>()
  if (Array.isArray(items)) {
    for (const it of items) {
      if (it && it.ID != null) map.set(String(it.ID), String(it.VALUE ?? '') as Role)
    }
  }
  roleMapCache = map // cache only on success
  return map
}

/** Like loadRoleMap but never throws — used by the single-contact login fallback. */
async function loadRoleMapSafe(): Promise<Map<string, Role>> {
  try {
    return await loadRoleMap()
  } catch {
    return new Map()
  }
}

function resolveRole(raw: unknown, roleMap: Map<string, Role>): Role {
  if (raw == null || raw === '') return 'viewer'
  return roleMap.get(String(raw)) ?? 'viewer' // fail-safe: least privilege
}

// --- raw → domain row mappers ------------------------------------------------

function mapContact(r: any, roleMap: Map<string, Role>): User {
  return {
    contactId: Number(r.id),
    login: String(r.ufCrmLogin ?? ''),
    password: String(r.ufCrmPassword ?? ''),
    role: resolveRole(r.ufCrmRole, roleMap),
    agentCompanyId: numOrNull(r.companyId),
    fullName: `${r.name ?? ''} ${r.lastName ?? ''}`.trim(),
    email: strOrNull(r.email),
    phone: strOrNull(r.phone),
  }
}

function mapCompany(r: any): Company {
  return {
    id: Number(r.id),
    title: String(r.title ?? ''),
    isAgent: r.ufCrmIsAgent === 'Y',
    agentCompanyId: parseCoId(r.ufCrmAgent),
    projectId: parseProjectId(r.ufCrmProject),
    inn: strOrNull(r.ufCrm_1780389432692),
  }
}

// Bitrix deal stages (NEW/PREPARATION/EXECUTING/WON/LOSE/…) → the coarse status
// the cabinet UI + dashboard expect (won | progress | lost). Prefer the semantic
// id (S=success, F=fail, P=process); fall back to matching the stage-id name.
function normalizeStage(r: any): string {
  const sem = String(r.stageSemanticId ?? '').toUpperCase()
  if (sem === 'S') return 'won'
  if (sem === 'F') return 'lost'
  if (sem === 'P') return 'progress'
  const s = String(r.stageId ?? '').toUpperCase()
  if (s.includes('WON')) return 'won'
  if (s.includes('LOSE') || s.includes('LOST') || s.includes('FAIL')) return 'lost'
  return 'progress'
}

function mapDeal(r: any): Deal {
  return {
    id: Number(r.id),
    title: String(r.title ?? ''),
    companyId: Number(r.companyId) || null,
    agentCompanyId: parseCoId(r.ufCrmAgent),
    projectId: parseProjectId(r.ufCrmProject),
    sum: Number(r.amount) || 0,
    currency: String(r.currency ?? ''),
    stage: normalizeStage(r),
  }
}

function mapProject(r: any): Project {
  return {
    id: Number(r.id),
    title: String(r.title ?? ''),
    isSupport: r.ufCrm46IsSupport === 'Y',
    companyId: Number(r.companyId) || null,
  }
}

// money userfields come back as "12345|RUB" — take the numeric part.
function parseMoney(v: any): number {
  if (v == null) return 0
  const n = Number(String(v).split('|')[0])
  return Number.isFinite(n) ? n : 0
}

// stageId like "DT1152_82:CONFIRMED" → the coarse status code ("CONFIRMED").
function stageToStatus(stageId: any): string {
  const s = String(stageId ?? '')
  return (s.includes(':') ? s.split(':').pop()! : s) || 'NEW'
}

// СПА «Выплаты» fields carry the process-id prefix ufCrm76* (SPA id 76 / entityTypeId 1152).
function mapPayout(r: any, methodMap: Map<string, string>): Payout {
  const rawMethod = r.ufCrm76Method
  return {
    id: Number(r.id),
    agentCompanyId: parseCoId(r.ufCrm76Agent),
    period: strOrNull(r.ufCrm76Period) ?? '',
    amount: parseMoney(r.ufCrm76Amount),
    status: stageToStatus(r.stageId),
    method: rawMethod != null && rawMethod !== '' ? (methodMap.get(String(rawMethod)) ?? String(rawMethod)) : null,
    date: strOrNull(r.ufCrm76Paydate),
    dealIds: parseDealIds(r.ufCrm76Deals),
    doc: strOrNull(r.ufCrm76Doc),
  }
}

// Resolve the payout «Метод» enumeration (id → label), cached like the role map.
let payoutMethodMapCache: Map<string, string> | null = null
async function loadPayoutMethodMap(etId: string): Promise<Map<string, string>> {
  if (payoutMethodMapCache) return payoutMethodMapCache
  const map = new Map<string, string>()
  try {
    const json = await vibeFetch<{ fields?: Record<string, { items?: { ID: unknown; VALUE: unknown }[] }> }>(`/items/${etId}/fields`)
    const items = json.data?.fields?.ufCrm76Method?.items
    if (Array.isArray(items)) for (const it of items) if (it?.ID != null) map.set(String(it.ID), String(it.VALUE ?? ''))
    payoutMethodMapCache = map
  } catch { /* leave empty — method then shows the raw id */ }
  return map
}

// --- list fetchers -----------------------------------------------------------

/** All cabinet users (CRM contacts), with role resolved from the ufCrmRole enum. */
export async function fetchContacts(): Promise<User[]> {
  const roleMap = await loadRoleMap()
  const rows = await vibeListAll('contacts')
  return rows.map((r) => mapContact(r, roleMap))
}

/** All companies (agents + clients). */
export async function fetchCompanies(): Promise<Company[]> {
  const rows = await vibeListAll('companies')
  return rows.map(mapCompany)
}

/** All deals. */
export async function fetchDeals(): Promise<Deal[]> {
  const rows = await vibeListAll('deals')
  return rows.map(mapDeal)
}

/** All projects (SPA entityTypeId 1102). */
export async function fetchProjects(): Promise<Project[]> {
  const rows = await vibeListAll('items/1102')
  return rows.map(mapProject)
}

/**
 * All payouts (СПА «Выплаты»). The entityTypeId is read from
 * PAYOUTS_ENTITY_TYPE_ID; the SPA does not exist yet, so this returns [] until
 * the env var is set.
 */
export async function fetchPayouts(): Promise<Payout[]> {
  const etId = process.env.PAYOUTS_ENTITY_TYPE_ID
  if (!etId) return []
  const methodMap = await loadPayoutMethodMap(etId)
  const rows = await vibeListAll(`items/${etId}`)
  return rows.map((r) => mapPayout(r, methodMap))
}

// --- payout write-back -------------------------------------------------------

export interface PayoutInput {
  agentCompanyId?: number | null
  period?: string
  amount?: number
  status?: string
  method?: string | null
  date?: string | null
  dealIds?: number[]
  doc?: string | null
}

/**
 * Provisional PayoutInput → СПА fields mapping.
 * TODO: confirm the real ufCrm* field codes once the СПА «Выплаты» is created.
 */
function payoutInputToFields(data: PayoutInput): Record<string, unknown> {
  const fields: Record<string, unknown> = {}
  if (data.agentCompanyId != null) fields.ufCrmAgent = `CO_${data.agentCompanyId}`
  if (data.period != null) fields.ufCrmPeriod = data.period
  if (data.amount != null) fields.ufCrmAmount = data.amount
  if (data.status != null) fields.ufCrmStatus = data.status
  if (data.method != null) fields.ufCrmMethod = data.method
  if (data.date != null) fields.ufCrmDate = data.date
  if (data.doc != null) fields.ufCrmDoc = data.doc
  if (data.dealIds != null) fields.ufCrmDeals = data.dealIds.map((id) => `D_${id}`)
  return fields
}

/** Create a payout record in the СПА «Выплаты». Returns null when the SPA env is unset. */
export async function createPayout(data: PayoutInput): Promise<Payout | null> {
  const etId = process.env.PAYOUTS_ENTITY_TYPE_ID
  if (!etId) {
    // TODO: set PAYOUTS_ENTITY_TYPE_ID once the СПА «Выплаты» exists
    console.warn('[bitrix] createPayout skipped: PAYOUTS_ENTITY_TYPE_ID is not set')
    return null
  }
  const json = await vibeFetch<any>(`/items/${etId}`, {
    method: 'POST',
    body: JSON.stringify({ fields: payoutInputToFields(data) }),
  })
  const item = Array.isArray(json.data) ? json.data[0] : (json.data?.item ?? json.data)
  return item ? mapPayout(item) : null
}

/** Update a payout record in the СПА «Выплаты». Returns null when the SPA env is unset. */
export async function updatePayout(id: number, data: PayoutInput): Promise<Payout | null> {
  const etId = process.env.PAYOUTS_ENTITY_TYPE_ID
  if (!etId) {
    // TODO: set PAYOUTS_ENTITY_TYPE_ID once the СПА «Выплаты» exists
    console.warn('[bitrix] updatePayout skipped: PAYOUTS_ENTITY_TYPE_ID is not set')
    return null
  }
  const json = await vibeFetch<any>(`/items/${etId}/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ fields: payoutInputToFields(data) }),
  })
  const item = Array.isArray(json.data) ? json.data[0] : (json.data?.item ?? json.data)
  return item ? mapPayout(item) : null
}

// --- auth live-fallback ------------------------------------------------------

/**
 * Find one cabinet user by login (ufCrmLogin) via a live request. Used by the
 * auth handler as a fallback when the snapshot is empty / missing the user.
 * Returns the mapped user row, or null when no contact matches.
 */
export async function findContactByLogin(login: string): Promise<User | null> {
  const params = new URLSearchParams()
  params.set('filter[ufCrmLogin]', login)
  params.set('limit', '1')
  const json = await vibeFetch<any[]>(`/contacts?${params.toString()}`)
  const rows = Array.isArray(json.data) ? json.data : []
  const raw = rows[0]
  if (!raw) return null
  const roleMap = await loadRoleMapSafe()
  return mapContact(raw, roleMap)
}
