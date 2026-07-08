import type { H3Event } from 'h3'
import { getQuery } from 'h3'
import type { Membership, Context } from './acl'
import { resolveContext } from './acl'
import { unauthorized, forbidden } from './errors'

export interface AuthUser { id: string; fullName: string; email: string }
export interface AuthState { user: AuthUser; memberships: (Membership & { orgName: string })[] }

declare module 'h3' {
  interface H3EventContext { auth?: AuthState }
}

export function requireAuth(event: H3Event): AuthState {
  const auth = event.context.auth
  if (!auth) throw unauthorized()
  return auth
}

export function requireAgentContext(event: H3Event): { auth: AuthState; ctx: Context } {
  const auth = requireAuth(event)
  const orgId = getQuery(event).org as string | undefined
  const ctx = resolveContext(auth.memberships, orgId)
  if (!ctx || ctx.orgType !== 'agent') throw forbidden()
  return { auth, ctx }
}
