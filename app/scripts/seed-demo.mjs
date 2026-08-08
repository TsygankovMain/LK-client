#!/usr/bin/env node
// Сид демо-снапшота для стенда — запасной путь, когда портал недоступен
// (нет ключа Vibecode, KEY_INACTIVE, нет сети). Пишет ровно те же файлы, что
// кладёт `putSnapshot` из server/utils/store.ts: fs-драйвер unstorage хранит
// ключ `snapshot:users` файлом `<base>/snapshot/users` с сырым JSON внутри.
//
// Использование:
//   node scripts/seed-demo.mjs                 # база ./.data (dev, nuxt dev)
//   node scripts/seed-demo.mjs --base /data    # том контейнера (docker)
//
// Скрипт ИДЕМПОТЕНТЕН и ПЕРЕЗАТИРАЕТ snapshot:* целиком — ровно как боевая
// синхронизация. Живые сессии в <base>/sessions он не трогает.
//
// ВАЖНО: пароли в снапшоте хранятся открытым текстом — так устроен MVP-логин
// (см. server/api/auth/login.post.ts). Это демо-данные, не заводи так реальных
// пользователей.

import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const baseArgIndex = process.argv.indexOf('--base')
const BASE = resolve(baseArgIndex === -1 ? './.data' : process.argv[baseArgIndex + 1])

// --- агентства и клиенты ------------------------------------------------------
// Два агентства взяты намеренно: «Ориентир» с собственным клиентом и сделкой
// существует только чтобы на стенде было видно, что кабинет «Вектора» чужого
// не показывает (фильтр по agentCompanyId в каждом эндпоинте).
const VEKTOR = 54
const ORIENTIR = 77

const companies = [
  { id: VEKTOR, title: 'Агентство «Вектор»', isAgent: true, agentCompanyId: null, projectId: null, inn: '7701234567', rate: 10 },
  { id: ORIENTIR, title: 'Агентство «Ориентир»', isAgent: true, agentCompanyId: null, projectId: null, inn: '7807654321', rate: 7 },

  { id: 101, title: 'ООО «Строймаркет»', isAgent: false, agentCompanyId: VEKTOR, projectId: 201, inn: '7712345678', rate: null },
  { id: 102, title: 'ООО «ТехноЛайн»', isAgent: false, agentCompanyId: VEKTOR, projectId: null, inn: '7723456789', rate: null },
  { id: 103, title: 'АО «Аквилон»', isAgent: false, agentCompanyId: VEKTOR, projectId: 202, inn: '7734567890', rate: null },
  { id: 104, title: 'ГК «Северный»', isAgent: false, agentCompanyId: VEKTOR, projectId: null, inn: '7745678901', rate: null },

  { id: 105, title: 'ООО «Дельта»', isAgent: false, agentCompanyId: ORIENTIR, projectId: null, inn: '7756789012', rate: null },
]

const projects = [
  { id: 201, title: 'Сопровождение «Строймаркет»', isSupport: true, companyId: 101 },
  { id: 202, title: 'Внедрение CRM «Аквилон»', isSupport: false, companyId: 103 },
]

// --- пользователи -------------------------------------------------------------
// Пароль у всех демо-учёток одинаковый: demo123.
const users = [
  { contactId: 6, login: 'i.sokolov@vektor.ru', password: 'demo123', role: 'owner', agentCompanyId: VEKTOR, fullName: 'Соколов Игорь', email: 'i.sokolov@vektor.ru', phone: '+7 916 100-10-10' },
  { contactId: 7, login: 'a.petrova@vektor.ru', password: 'demo123', role: 'agent', agentCompanyId: VEKTOR, fullName: 'Петрова Алина', email: 'a.petrova@vektor.ru', phone: '+7 916 100-20-20' },
  { contactId: 8, login: 'buh@vektor.ru', password: 'demo123', role: 'viewer', agentCompanyId: VEKTOR, fullName: 'Кузнецова Марина', email: 'buh@vektor.ru', phone: null },
  // Клиентская роль: финансовые поля для неё скрыты (canSeeFinance), а агентские
  // разделы отдают 403 (requireAgentContext).
  { contactId: 9, login: 'kontakt@stroymarket.ru', password: 'demo123', role: 'client', agentCompanyId: null, fullName: 'Логинов Пётр', email: 'kontakt@stroymarket.ru', phone: '+7 916 300-30-30' },
  // Чужое агентство — для проверки изоляции данных.
  { contactId: 10, login: 'd.orlov@orientir.ru', password: 'demo123', role: 'owner', agentCompanyId: ORIENTIR, fullName: 'Орлов Денис', email: 'd.orlov@orientir.ru', phone: null },
]

// --- сделки -------------------------------------------------------------------
// stage: 'won' → вознаграждение начислено, 'progress' → ожидается, 'lost' →
// в расчёт не входит вовсе (см. computeCommission).
const deals = [
  { id: 1001, title: 'Строймаркет — лицензии Битрикс24', companyId: 101, agentCompanyId: VEKTOR, projectId: 201, sum: 1_450_000, currency: 'RUB', stage: 'won' },
  { id: 1002, title: 'Строймаркет — сопровождение, год', companyId: 101, agentCompanyId: VEKTOR, projectId: 201, sum: 720_000, currency: 'RUB', stage: 'won' },
  { id: 1003, title: 'ТехноЛайн — внедрение CRM', companyId: 102, agentCompanyId: VEKTOR, projectId: null, sum: 2_300_000, currency: 'RUB', stage: 'progress' },
  { id: 1004, title: 'Аквилон — миграция с amoCRM', companyId: 103, agentCompanyId: VEKTOR, projectId: 202, sum: 3_100_000, currency: 'RUB', stage: 'progress' },
  { id: 1005, title: 'Аквилон — доработка отчётности', companyId: 103, agentCompanyId: VEKTOR, projectId: 202, sum: 480_000, currency: 'RUB', stage: 'won' },
  { id: 1006, title: 'Северный — коробка на 50 пользователей', companyId: 104, agentCompanyId: VEKTOR, projectId: null, sum: 1_150_000, currency: 'RUB', stage: 'progress' },
  { id: 1007, title: 'Северный — телефония', companyId: 104, agentCompanyId: VEKTOR, projectId: null, sum: 260_000, currency: 'RUB', stage: 'lost' },
  // Чужая сделка — в кабинете «Вектора» видна быть не должна.
  { id: 1008, title: 'Дельта — лицензии', companyId: 105, agentCompanyId: ORIENTIR, projectId: null, sum: 900_000, currency: 'RUB', stage: 'won' },
]

// --- выплаты ------------------------------------------------------------------
// status: draft | in_registry | sent | confirmed | cancelled.
// В KPI «выплачено» попадают только 'confirmed'.
const payouts = [
  { id: 5001, agentCompanyId: VEKTOR, period: '2026-05', amount: 145_000, status: 'confirmed', method: 'Банковский перевод', date: '2026-06-05', dealIds: [1001], doc: 'Акт №147 от 05.06.2026' },
  { id: 5002, agentCompanyId: VEKTOR, period: '2026-06', amount: 72_000, status: 'confirmed', method: 'Банковский перевод', date: '2026-07-04', dealIds: [1002], doc: 'Акт №163 от 04.07.2026' },
  { id: 5003, agentCompanyId: VEKTOR, period: '2026-07', amount: 48_000, status: 'sent', method: 'Банковский перевод', date: '2026-08-03', dealIds: [1005], doc: null },
  { id: 5004, agentCompanyId: VEKTOR, period: '2026-08', amount: 0, status: 'draft', method: null, date: null, dealIds: [], doc: null },
  { id: 5005, agentCompanyId: ORIENTIR, period: '2026-06', amount: 63_000, status: 'confirmed', method: 'Банковский перевод', date: '2026-07-04', dealIds: [1008], doc: 'Акт №9 от 04.07.2026' },
]

const meta = {
  // Метка демо-сида, а не настоящей синхронизации: в UI это возраст снапшота.
  syncedAt: new Date().toISOString(),
  ok: true,
  counts: {
    users: users.length,
    companies: companies.length,
    deals: deals.length,
    projects: projects.length,
    payouts: payouts.length,
  },
}

async function main() {
  const dir = join(BASE, 'snapshot')
  await mkdir(dir, { recursive: true })
  const rows = { users, companies, deals, projects, payouts, meta }
  for (const [name, value] of Object.entries(rows)) {
    await writeFile(join(dir, name), JSON.stringify(value), 'utf8')
  }
  console.log(`Демо-снапшот записан в ${dir}`)
  console.log(`  компании: ${companies.length}, пользователи: ${users.length}, сделки: ${deals.length}, проекты: ${projects.length}, выплаты: ${payouts.length}`)
  console.log('  вход: i.sokolov@vektor.ru / demo123 (owner агентства «Вектор»)')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
