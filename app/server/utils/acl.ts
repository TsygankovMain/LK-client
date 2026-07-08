export type Role =
  | 'owner' | 'manager' | 'accountant' | 'viewer'
  | 'client_owner' | 'client_manager' | 'client_viewer'

export interface Membership {
  orgId: string
  orgType: 'agent' | 'client'
  role: Role
  status: 'invited' | 'active' | 'blocked' | 'revoked'
}
export interface Context { orgId: string; orgType: 'agent' | 'client'; role: Role }

export function resolveContext(memberships: Membership[], orgId?: string): Context | null {
  const active = memberships.filter(m => m.status === 'active')
  const m = orgId ? active.find(x => x.orgId === orgId) : active[0]
  return m ? { orgId: m.orgId, orgType: m.orgType, role: m.role } : null
}

export function canSeeFinance(role: Role): boolean {
  return role !== 'viewer' && !role.startsWith('client_')
}
