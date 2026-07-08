import 'dotenv/config'
import { sql } from 'drizzle-orm'
import { db, schema } from './client'
import { hashPassword } from '../utils/password'

/** Parse demo date strings ('2026-03-04') into Date; null stays null. */
const d = (s: string | null): Date | null => (s ? new Date(s) : null)

type DemoClient = {
  code: string; name: string; inn: string; kind: string; manager: string
  status: 'active' | 'on_hold' | 'archive'
  onSupport: boolean; contactsAllowed: boolean
  dealsCount: number; dealsSum: number; last: string
}

type DemoDeal = {
  code: string; title: string; client: string
  stage: string; sum: number
  created: string; planClose: string; factClose: string | null
  pay: string; manager: string; commStatus: string
}

type DemoAccrual = {
  code: string; deal: string; client: string; period: string
  base: number; rate: string; type: string; amount: number
  status: string; formula: string; event: string
}

type DemoPayout = {
  number: string; period: string; status: string; amount: number
  method: string; date: string | null; accruals: string[]; doc: string
}

async function seed() {
  // Dev DB reset — idempotent re-seeding.
  await db.execute(sql`TRUNCATE payouts, accruals, deals, clients, memberships, sessions, invitations, audit_log, users, organizations RESTART IDENTITY CASCADE`)

  // ---------------------------------------------------------------------
  // Org + owner user + membership
  // ---------------------------------------------------------------------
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

  // ---------------------------------------------------------------------
  // 1) Clients — demo CLIENTS (c1..c6)
  // ---------------------------------------------------------------------
  const demoClients: DemoClient[] = [
    { code: 'c1', name: 'ООО «ТехноСтрой»', inn: '7701234567', kind: 'Компания', manager: 'А. Петров', status: 'active', onSupport: true, contactsAllowed: true, dealsCount: 6, dealsSum: 4820000, last: '2026-05-28' },
    { code: 'c2', name: 'ИП Каримов Р.Д.', inn: '770512345678', kind: 'Контакт', manager: 'А. Петров', status: 'active', onSupport: false, contactsAllowed: true, dealsCount: 3, dealsSum: 1290000, last: '2026-05-30' },
    { code: 'c3', name: 'АО «ГринФарм»', inn: '7733110022', kind: 'Компания', manager: 'Е. Седова', status: 'active', onSupport: true, contactsAllowed: false, dealsCount: 9, dealsSum: 11200000, last: '2026-05-31' },
    { code: 'c4', name: 'ООО «Мебель+»', inn: '5009881122', kind: 'Компания', manager: 'Е. Седова', status: 'on_hold', onSupport: false, contactsAllowed: false, dealsCount: 2, dealsSum: 640000, last: '2026-04-12' },
    { code: 'c5', name: 'ООО «Север-Логистик»', inn: '7811220033', kind: 'Компания', manager: 'А. Петров', status: 'active', onSupport: true, contactsAllowed: true, dealsCount: 5, dealsSum: 7350000, last: '2026-05-29' },
    { code: 'c6', name: 'ИП Власова Е.А.', inn: '500300445566', kind: 'Контакт', manager: 'Е. Седова', status: 'archive', onSupport: false, contactsAllowed: true, dealsCount: 1, dealsSum: 180000, last: '2025-12-02' },
  ]

  const clientId = new Map<string, string>()
  for (const c of demoClients) {
    const [row] = await db.insert(schema.clients).values({
      orgId: org.id, name: c.name, inn: c.inn, kind: c.kind, manager: c.manager,
      status: c.status, onSupport: c.onSupport, contactsAllowed: c.contactsAllowed,
      dealsCount: c.dealsCount, dealsSum: c.dealsSum, lastActivity: d(c.last),
    }).returning()
    clientId.set(c.code, row.id)
  }

  // ---------------------------------------------------------------------
  // 2) Deals — demo DEALS (d1..d9) + STAGE_HISTORY
  // ---------------------------------------------------------------------
  const demoStageHistory: Record<string, [string, string, string][]> = {
    d1: [['2026-03-04', 'Новая', 'done'], ['2026-03-20', 'Переговоры', 'done'], ['2026-04-15', 'Счёт выставлен', 'done'], ['2026-05-22', 'Сделка выиграна', 'done']],
    d3: [['2026-02-10', 'Новая', 'done'], ['2026-02-18', 'КП отправлено', 'done'], ['2026-02-26', 'Согласование', 'done'], ['2026-03-03', 'Сделка выиграна', 'done']],
    d9: [['2026-05-08', 'Новая', 'done'], ['2026-05-19', 'Согласование', 'done'], ['2026-05-31', 'Сделка выиграна', 'done']],
  }

  const demoDeals: DemoDeal[] = [
    { code: 'd1', title: 'Поставка оборудования Q2', client: 'c1', stage: 'won', sum: 1850000, created: '2026-03-04', planClose: '2026-05-20', factClose: '2026-05-22', pay: 'paid', manager: 'А. Петров', commStatus: 'paid' },
    { code: 'd2', title: 'Внедрение CRM', client: 'c1', stage: 'progress', sum: 980000, created: '2026-04-18', planClose: '2026-06-15', factClose: null, pay: 'partial', manager: 'А. Петров', commStatus: 'expected' },
    { code: 'd3', title: 'Годовое обслуживание', client: 'c3', stage: 'won', sum: 2400000, created: '2026-02-10', planClose: '2026-03-01', factClose: '2026-03-03', pay: 'paid', manager: 'Е. Седова', commStatus: 'confirmed' },
    { code: 'd4', title: 'Партия сырья (март)', client: 'c3', stage: 'won', sum: 3100000, created: '2026-03-01', planClose: '2026-03-25', factClose: '2026-03-28', pay: 'paid', manager: 'Е. Седова', commStatus: 'accrued' },
    { code: 'd5', title: 'Логистический контракт', client: 'c5', stage: 'progress', sum: 4200000, created: '2026-05-02', planClose: '2026-07-10', factClose: null, pay: 'unpaid', manager: 'А. Петров', commStatus: 'expected' },
    { code: 'd6', title: 'Доп. поставка комплектующих', client: 'c5', stage: 'won', sum: 1150000, created: '2026-04-01', planClose: '2026-05-10', factClose: '2026-05-12', pay: 'paid', manager: 'А. Петров', commStatus: 'accrued' },
    { code: 'd7', title: 'Пилотный проект', client: 'c2', stage: 'lost', sum: 430000, created: '2026-03-20', planClose: '2026-05-01', factClose: null, pay: 'unpaid', manager: 'А. Петров', commStatus: 'rejected' },
    { code: 'd8', title: 'Мебель для офиса', client: 'c4', stage: 'progress', sum: 640000, created: '2026-04-05', planClose: '2026-06-20', factClose: null, pay: 'partial', manager: 'Е. Седова', commStatus: 'expected' },
    { code: 'd9', title: 'Расширение лицензий', client: 'c3', stage: 'won', sum: 1700000, created: '2026-05-08', planClose: '2026-05-30', factClose: '2026-05-31', pay: 'partial', manager: 'Е. Седова', commStatus: 'adjusted' },
  ]

  const dealId = new Map<string, string>()
  for (const dl of demoDeals) {
    const history = demoStageHistory[dl.code]?.map(([date, title, done]) => ({ date, title, done })) ?? null
    const [row] = await db.insert(schema.deals).values({
      orgId: org.id, clientId: clientId.get(dl.client)!, code: dl.code, title: dl.title,
      stage: dl.stage, pay: dl.pay, sum: dl.sum, currency: 'RUB',
      createdAt: d(dl.created), planClose: d(dl.planClose), factClose: d(dl.factClose),
      manager: dl.manager, commStatus: dl.commStatus, stageHistory: history,
    }).returning()
    dealId.set(dl.code, row.id)
  }

  // ---------------------------------------------------------------------
  // 3) Accruals — demo ACCRUALS (a1..a8) + ADJUSTMENTS
  // ---------------------------------------------------------------------
  const demoAdjustments: Record<string, [string, string, string][]> = {
    a6: [
      ['2026-05-31', 'Начислено по базовой ставке 6%', '102 000 ₽'],
      ['2026-06-02', 'Индивидуальное условие по клиенту (ручная корректировка)', '−14 000 ₽'],
      ['2026-06-02', 'Итог после корректировки', '88 000 ₽'],
    ],
  }

  const demoAccruals: DemoAccrual[] = [
    { code: 'a1', deal: 'd1', client: 'c1', period: '2026-05', base: 1850000, rate: '7%', type: '% от суммы сделки', amount: 129500, status: 'paid', formula: 'Стандарт 7% · v3', event: 'Полная оплата' },
    { code: 'a2', deal: 'd3', client: 'c3', period: '2026-03', base: 2400000, rate: '6%', type: '% от суммы сделки', amount: 144000, status: 'confirmed', formula: 'ГринФарм индивид. · v2', event: 'Полная оплата' },
    { code: 'a3', deal: 'd4', client: 'c3', period: '2026-03', base: 3100000, rate: '6%', type: '% от суммы сделки', amount: 186000, status: 'accrued', formula: 'ГринФарм индивид. · v2', event: 'Полная оплата' },
    { code: 'a4', deal: 'd6', client: 'c5', period: '2026-05', base: 1150000, rate: '7%', type: '% от суммы сделки', amount: 80500, status: 'accrued', formula: 'Стандарт 7% · v3', event: 'Полная оплата' },
    { code: 'a5', deal: 'd2', client: 'c1', period: '2026-06', base: 980000, rate: '7%', type: '% от суммы сделки', amount: 68600, status: 'expected', formula: 'Стандарт 7% · v3', event: 'Ожидается полная оплата' },
    { code: 'a6', deal: 'd9', client: 'c3', period: '2026-05', base: 1700000, rate: 'инд.', type: 'Индивидуальное исключение', amount: 88000, status: 'adjusted', formula: 'ГринФарм индивид. · v2', event: 'Ручной пересчёт' },
    { code: 'a7', deal: 'd7', client: 'c2', period: '2026-05', base: 430000, rate: '7%', type: '% от суммы сделки', amount: 0, status: 'rejected', formula: 'Стандарт 7% · v3', event: 'Сделка проиграна' },
    { code: 'a8', deal: 'd8', client: 'c4', period: '2026-06', base: 640000, rate: '7%', type: '% от суммы сделки', amount: 44800, status: 'expected', formula: 'Стандарт 7% · v3', event: 'Ожидается полная оплата' },
  ]

  const accrualId = new Map<string, string>()
  for (const a of demoAccruals) {
    const adjustments = demoAdjustments[a.code] ?? null
    const [row] = await db.insert(schema.accruals).values({
      orgId: org.id, dealId: dealId.get(a.deal)!, clientId: clientId.get(a.client)!, code: a.code,
      period: a.period, base: a.base, rate: a.rate, type: a.type, amount: a.amount,
      status: a.status, formula: a.formula, event: a.event, adjustments,
    }).returning()
    accrualId.set(a.code, row.id)
  }

  // ---------------------------------------------------------------------
  // 4) Payouts — demo PAYOUTS (p1..p4)
  // ---------------------------------------------------------------------
  const demoPayouts: DemoPayout[] = [
    { number: 'PO-2026-014', period: '2026-05', status: 'confirmed', amount: 129500, method: 'Банковский перевод', date: '2026-05-31', accruals: ['a1'], doc: 'Реестр №14' },
    { number: 'PO-2026-015', period: '2026-06', status: 'sent', amount: 144000, method: 'Банковский перевод', date: '2026-06-01', accruals: ['a2'], doc: 'Реестр №15' },
    { number: 'PO-2026-016', period: '2026-06', status: 'in_registry', amount: 266500, method: 'Банковский перевод', date: null, accruals: ['a3', 'a4'], doc: '—' },
    { number: 'PO-2026-017', period: '2026-06', status: 'draft', amount: 88000, method: 'Банковский перевод', date: null, accruals: ['a6'], doc: '—' },
  ]

  for (const p of demoPayouts) {
    await db.insert(schema.payouts).values({
      orgId: org.id, number: p.number, period: p.period, status: p.status, amount: p.amount,
      method: p.method, date: d(p.date), doc: p.doc, accrualCodes: p.accruals,
    })
  }

  console.log('seeded:', {
    org: org.id,
    user: user.email,
    clients: demoClients.length,
    deals: demoDeals.length,
    accruals: demoAccruals.length,
    payouts: demoPayouts.length,
  })
  process.exit(0)
}

seed()
