import type { H3Event } from 'h3'
import type { Role } from './store'
import { unauthorized, forbidden } from './errors'

// The authenticated identity, populated by middleware/1.context.ts from the
// session record. Mirrors the session fields (see store.ts Session).
export interface AuthState {
  contactId: number
  login: string
  agentCompanyId: number | null
  role: Role
}

// The resolved agent context consumed by the read endpoints (task 3). Narrower
// than AuthState: agentCompanyId is guaranteed non-null and the caller is a
// staff role (never 'client').
export interface AgentCtx {
  agentCompanyId: number
  role: Role
}

declare module 'h3' {
  interface H3EventContext {
    auth?: AuthState
  }
}

/** Require an authenticated request; 401 otherwise. */
export function requireAuth(event: H3Event): AuthState {
  const auth = event.context.auth
  if (!auth) throw unauthorized()
  return auth
}

/**
 * Require an authenticated agent-side request. Rejects clients and any user
 * without an agent company, returning the narrowed AgentCtx the read endpoints
 * filter their snapshot data by.
 */
export function requireAgentContext(event: H3Event): { auth: AuthState; ctx: AgentCtx } {
  const auth = requireAuth(event)
  if (auth.role === 'client' || auth.agentCompanyId == null) throw forbidden()
  return { auth, ctx: { agentCompanyId: auth.agentCompanyId, role: auth.role } }
}
