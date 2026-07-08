import { and, eq } from 'drizzle-orm'
import { db, schema } from '../../db/client'
import { resolveContext } from '../../utils/acl'
import { unauthorized, forbidden } from '../../utils/errors'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth) throw unauthorized()
  const ctx = resolveContext(auth.memberships, getQuery(event).org as string | undefined)
  if (!ctx || ctx.orgType !== 'agent') throw forbidden()

  const id = getRouterParam(event, 'id')!
  const [client] = await db.select().from(schema.clients)
    .where(and(eq(schema.clients.id, id), eq(schema.clients.orgId, ctx.orgId))).limit(1)
  if (!client) throw createError({ statusCode: 404, statusMessage: 'Клиент не найден' })

  const contacts = client.contactsAllowed
    ? [{ name: 'Контактное лицо', role: '—', phone: '—' }]
    : []
  return { client, contacts }
})
