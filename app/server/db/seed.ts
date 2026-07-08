import 'dotenv/config'
import { db, schema } from './client'
import { hashPassword } from '../utils/password'

async function seed() {
  const [org] = await db.insert(schema.organizations)
    .values({ type: 'agent', name: 'Агентство «Вектор»', inn: '7706112233', status: 'active' })
    .returning()

  const [user] = await db.insert(schema.users)
    .values({
      email: 'i.sokolov@vektor.ru', fullName: 'Игорь Соколов',
      passwordHash: await hashPassword('demo12345'), status: 'active',
    })
    .returning()

  await db.insert(schema.memberships)
    .values({ userId: user.id, orgId: org.id, role: 'owner', status: 'active' })

  await db.insert(schema.clients).values([
    { orgId: org.id, name: 'ООО «ТехноСтрой»', inn: '7701234567', manager: 'А. Петров', status: 'active', onSupport: true, contactsAllowed: true, dealsCount: 6, dealsSum: 4820000 },
    { orgId: org.id, name: 'АО «ГринФарм»', inn: '7733110022', manager: 'Е. Седова', status: 'active', onSupport: true, contactsAllowed: false, dealsCount: 9, dealsSum: 11200000 },
    { orgId: org.id, name: 'ООО «Север-Логистик»', inn: '7811220033', manager: 'А. Петров', status: 'active', onSupport: true, contactsAllowed: true, dealsCount: 5, dealsSum: 7350000 },
    { orgId: org.id, name: 'ООО «Мебель+»', inn: '5009881122', manager: 'Е. Седова', status: 'on_hold', onSupport: false, contactsAllowed: false, dealsCount: 2, dealsSum: 640000 },
  ])

  console.log('seeded org', org.id)
  process.exit(0)
}
seed()
