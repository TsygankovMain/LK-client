import { and, eq } from 'drizzle-orm'
import { db, schema } from '../../db/client'
import { canSeeFinance } from '../../utils/acl'
import { requireAgentContext } from '../../utils/context'

export default defineEventHandler(async (event) => {
  const { ctx } = requireAgentContext(event)

  const id = getRouterParam(event, 'id')!
  const [client] = await db.select().from(schema.clients)
    .where(and(eq(schema.clients.id, id), eq(schema.clients.orgId, ctx.orgId))).limit(1)
  if (!client) throw createError({ statusCode: 404, statusMessage: 'Клиент не найден' })

  const contacts = client.contactsAllowed
    ? [{ name: 'Контактное лицо', role: '—', phone: '—' }]
    : []
  const payload = canSeeFinance(ctx.role) ? client : { ...client, dealsSum: null }
  return { client: payload, contacts }
})
