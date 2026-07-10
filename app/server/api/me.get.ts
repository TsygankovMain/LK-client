import { requireAuth } from '../utils/context'
import { getSnapshot } from '../utils/store'

// GET /api/me — the current identity shaped for the cabinet shell as
// { user, context, memberships }. The session holds only {contactId, login,
// agentCompanyId, role}; the display name and org name are enriched from the
// local snapshot (best-effort — the shell still renders if the snapshot is empty).
export default defineEventHandler(async (event) => {
  const auth = requireAuth(event) // { contactId, login, agentCompanyId, role }
  const orgId = auth.agentCompanyId != null ? String(auth.agentCompanyId) : ''

  const [users, companies] = await Promise.all([getSnapshot('users'), getSnapshot('companies')])
  const u = users.find(x => x.contactId === auth.contactId)
  const orgName = companies.find(c => c.id === auth.agentCompanyId)?.title || ''

  return {
    user: {
      id: String(auth.contactId),
      login: auth.login,
      fullName: u?.fullName || auth.login,
      email: u?.email ?? null,
      role: auth.role,
    },
    context: { orgId, orgType: 'agent', role: auth.role },
    memberships: [{ orgId, orgName, orgType: 'agent', role: auth.role }],
  }
})
