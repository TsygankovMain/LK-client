import { resolveContext } from '../utils/acl'
import { requireAuth } from '../utils/context'

export default defineEventHandler((event) => {
  const auth = requireAuth(event)
  const orgId = getQuery(event).org as string | undefined
  const ctx = resolveContext(auth.memberships, orgId)
  return { user: auth.user, memberships: auth.memberships, context: ctx }
})
