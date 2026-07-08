import { resolveContext } from '../utils/acl'
import { unauthorized } from '../utils/errors'

export default defineEventHandler((event) => {
  const auth = event.context.auth
  if (!auth) throw unauthorized()
  const orgId = getQuery(event).org as string | undefined
  const ctx = resolveContext(auth.memberships, orgId)
  return { user: auth.user, memberships: auth.memberships, context: ctx }
})
