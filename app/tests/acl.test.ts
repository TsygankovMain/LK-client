import { describe, it, expect } from 'vitest'
import { resolveContext, canSeeFinance, type Membership } from '../server/utils/acl'

const memberships: Membership[] = [
  { orgId: 'org-a', orgType: 'agent', role: 'owner', status: 'active' },
  { orgId: 'org-c', orgType: 'client', role: 'client_viewer', status: 'active' },
]

describe('acl', () => {
  it('resolves requested org context', () => {
    expect(resolveContext(memberships, 'org-c')?.role).toBe('client_viewer')
  })
  it('defaults to first active membership when no org requested', () => {
    expect(resolveContext(memberships, undefined)?.orgId).toBe('org-a')
  })
  it('returns null for org the user does not belong to', () => {
    expect(resolveContext(memberships, 'org-x')).toBeNull()
  })
  it('hides finance from viewer roles (П1)', () => {
    expect(canSeeFinance('owner')).toBe(true)
    expect(canSeeFinance('accountant')).toBe(true)
    expect(canSeeFinance('viewer')).toBe(false)
  })
})
