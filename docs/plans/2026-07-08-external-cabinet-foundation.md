# Внешний кабинет — Foundation + Auth + Clients. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Поднять реальный внешний кабинет (контур B) до вертикали «войти по паролю → попасть в оболочку кабинета → увидеть своих клиентов», работающей end-to-end на целевом стеке локально.

**Architecture:** Единое Nuxt 3 full-stack приложение — Vue-фронтенд + Nitro server API (порт 3000, один деплой-артефакт под Vibecode). Собственная парольная аутентификация с серверными сессиями (httpOnly cookie), row-level ACL по организации. Данные — собственный PostgreSQL (Drizzle ORM). CRM-данные в этом срезе засеяны фикстурами (реальная синхронизация через Vibecode entity-API — следующий срез). См. [ADR-001](../implementation/adr-001-stack-and-platform.md), ФТ [ft-00](../ft/ft-00-auth-access.md), [ft-03](../ft/ft-03-agent-clients.md), [ft-overview](../ft/ft-overview.md).

**Tech Stack:** Nuxt 3, TypeScript, Nitro server routes, PostgreSQL 16 (Docker), Drizzle ORM + drizzle-kit, bcryptjs (хэш паролей), Vitest (тесты), Docker Compose (локальная БД).

**Scope guard:** Этот план — первый срез. Модули deals / commission / payouts / documents / support / notifications / client-cabinet и реальная CRM-синхронизация — отдельные последующие планы, надстраиваемые на эту основу.

**Каталог приложения:** всё создаётся в `app/` в корне проекта.

---

## File Structure

```
app/
  package.json                     # зависимости и скрипты
  nuxt.config.ts                   # конфиг Nuxt (runtimeConfig, порт)
  tsconfig.json
  drizzle.config.ts                # конфиг drizzle-kit
  docker-compose.yml               # локальный Postgres
  .env.example / .env              # DATABASE_URL, SESSION_COOKIE, ...
  vitest.config.ts
  server/
    db/
      client.ts                    # подключение Drizzle
      schema.ts                    # таблицы (срез 1)
      seed.ts                      # сид-данные (агент, owner, клиенты)
    utils/
      password.ts                  # hash/verify пароля (bcryptjs)
      session.ts                   # генерация/хэш токена сессии
      acl.ts                       # контекст организации + проверка роли
      errors.ts                    # helpers ошибок API
    middleware/
      1.context.ts                 # резолв сессии -> event.context.auth
    api/
      health.get.ts
      auth/
        login.post.ts
        logout.post.ts
      me.get.ts
      clients/
        index.get.ts
        [id].get.ts
  app/
    app.vue
    layouts/cabinet.vue            # оболочка кабинета (сайдбар/топбар)
    pages/
      login.vue
      index.vue                    # дашборд (заглушка-оболочка среза 1)
      clients/index.vue
      clients/[id].vue
    composables/
      useApi.ts                    # обёртка $fetch с cookie
      useSession.ts                # состояние текущего пользователя/оргов
  tests/
    password.test.ts
    session.test.ts
    acl.test.ts
```

Разделение по ответственности: `server/db` — данные, `server/utils` — чистая логика (тестируется юнитами), `server/api` — тонкие HTTP-обработчики, `app/` — UI. Чистую логику (пароль/сессия/ACL) покрываем TDD; HTTP+БД проверяем прогоном приложения (раздел Verification).

---

## Task 0: Скаффолд приложения и локальная БД

**Files:**
- Create: `app/package.json`, `app/nuxt.config.ts`, `app/tsconfig.json`, `app/docker-compose.yml`, `app/.env.example`, `app/.gitignore`

- [ ] **Step 1: package.json**

```json
{
  "name": "agent-cabinet",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "nuxt dev",
    "build": "nuxt build",
    "start": "node .output/server/index.mjs",
    "db:up": "docker compose up -d",
    "db:generate": "drizzle-kit generate",
    "db:migrate": "drizzle-kit migrate",
    "db:seed": "tsx server/db/seed.ts",
    "test": "vitest run"
  },
  "dependencies": {
    "nuxt": "^3.13.0",
    "drizzle-orm": "^0.33.0",
    "postgres": "^3.4.4",
    "bcryptjs": "^2.4.3"
  },
  "devDependencies": {
    "drizzle-kit": "^0.24.0",
    "tsx": "^4.19.0",
    "vitest": "^2.0.0",
    "@types/bcryptjs": "^2.4.6"
  }
}
```

- [ ] **Step 2: docker-compose.yml (локальный Postgres)**

```yaml
services:
  db:
    image: postgres:16
    environment:
      POSTGRES_USER: cabinet
      POSTGRES_PASSWORD: cabinet
      POSTGRES_DB: cabinet
    ports:
      - "5433:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
volumes:
  pgdata:
```

- [ ] **Step 3: .env.example**

```
DATABASE_URL=postgres://cabinet:cabinet@localhost:5433/cabinet
SESSION_COOKIE=cab_session
NODE_ENV=development
```

- [ ] **Step 4: nuxt.config.ts**

```ts
export default defineNuxtConfig({
  compatibilityDate: '2025-01-01',
  runtimeConfig: {
    databaseUrl: process.env.DATABASE_URL,
    sessionCookie: process.env.SESSION_COOKIE || 'cab_session',
  },
  nitro: { preset: 'node-server' },
  devServer: { port: 3000 },
})
```

- [ ] **Step 5: tsconfig.json**

```json
{ "extends": "./.nuxt/tsconfig.json" }
```

- [ ] **Step 6: .gitignore**

```
node_modules
.nuxt
.output
.env
```

- [ ] **Step 7: Установить и поднять БД**

Run: `cd app && npm install && cp .env.example .env && npm run db:up`
Expected: контейнер `db` в статусе `running`; `docker compose ps` показывает порт 5433.

- [ ] **Step 8: Commit**

```bash
git add app && git commit -m "chore: scaffold nuxt full-stack app + local postgres"
```

---

## Task 1: Подключение к БД (Drizzle) и drizzle-kit

**Files:**
- Create: `app/server/db/client.ts`, `app/drizzle.config.ts`

- [ ] **Step 1: server/db/client.ts**

```ts
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from './schema'

const url = process.env.DATABASE_URL as string
if (!url) throw new Error('DATABASE_URL is not set')

const queryClient = postgres(url)
export const db = drizzle(queryClient, { schema })
export { schema }
```

- [ ] **Step 2: drizzle.config.ts**

```ts
import { defineConfig } from 'drizzle-kit'
export default defineConfig({
  schema: './server/db/schema.ts',
  out: './server/db/migrations',
  dialect: 'postgresql',
  dbCredentials: { url: process.env.DATABASE_URL! },
})
```

- [ ] **Step 3: Commit**

```bash
git add app/server/db/client.ts app/drizzle.config.ts && git commit -m "feat(db): drizzle client + kit config"
```

---

## Task 2: Схема БД (сущности среза 1)

**Files:**
- Create: `app/server/db/schema.ts`

Сущности среза: организации, пользователи, членство+роли, приглашения, сессии, проекция клиентов, аудит. Роли — enum из `ft-overview`.

- [ ] **Step 1: schema.ts**

```ts
import { pgTable, uuid, text, timestamp, integer, bigint, boolean, pgEnum } from 'drizzle-orm/pg-core'

export const orgType = pgEnum('org_type', ['agent', 'client'])
export const memberRole = pgEnum('member_role', [
  'owner', 'manager', 'accountant', 'viewer',
  'client_owner', 'client_manager', 'client_viewer',
])
export const memberStatus = pgEnum('member_status', ['invited', 'active', 'blocked', 'revoked'])
export const clientStatus = pgEnum('client_status', ['active', 'on_hold', 'archive'])

export const organizations = pgTable('organizations', {
  id: uuid('id').primaryKey().defaultRandom(),
  type: orgType('type').notNull(),
  name: text('name').notNull(),
  inn: text('inn'),
  status: text('status').notNull().default('active'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  phone: text('phone'),
  fullName: text('full_name').notNull(),
  passwordHash: text('password_hash'),
  status: memberStatus('status').notNull().default('invited'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const memberships = pgTable('memberships', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id),
  orgId: uuid('org_id').notNull().references(() => organizations.id),
  role: memberRole('role').notNull(),
  status: memberStatus('status').notNull().default('active'),
})

export const invitations = pgTable('invitations', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull().references(() => organizations.id),
  email: text('email').notNull(),
  role: memberRole('role').notNull(),
  tokenHash: text('token_hash').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  usedAt: timestamp('used_at'),
})

export const sessions = pgTable('sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id),
  tokenHash: text('token_hash').notNull().unique(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  expiresAt: timestamp('expires_at').notNull(),
  lastSeenAt: timestamp('last_seen_at').notNull().defaultNow(),
})

// Проекция клиента (в срезе 1 — сид; далее наполняется из Vibecode entity-API)
export const clients = pgTable('clients', {
  id: uuid('id').primaryKey().defaultRandom(),
  orgId: uuid('org_id').notNull().references(() => organizations.id),
  bitrixCompanyId: bigint('bitrix_company_id', { mode: 'number' }),
  name: text('name').notNull(),
  inn: text('inn'),
  kind: text('kind').notNull().default('Компания'),
  manager: text('manager'),
  status: clientStatus('status').notNull().default('active'),
  onSupport: boolean('on_support').notNull().default(false),
  contactsAllowed: boolean('contacts_allowed').notNull().default(false),
  dealsCount: integer('deals_count').notNull().default(0),
  dealsSum: bigint('deals_sum', { mode: 'number' }).notNull().default(0),
  lastActivity: timestamp('last_activity'),
})

export const auditLog = pgTable('audit_log', {
  id: uuid('id').primaryKey().defaultRandom(),
  actorUserId: uuid('actor_user_id'),
  action: text('action').notNull(),
  objectType: text('object_type'),
  objectId: text('object_id'),
  meta: text('meta'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})
```

- [ ] **Step 2: Сгенерировать и применить миграцию**

Run: `cd app && npm run db:generate && npm run db:migrate`
Expected: создан каталог `server/db/migrations` с SQL; таблицы созданы (проверка: `docker compose exec db psql -U cabinet -c "\dt"`).

- [ ] **Step 3: Commit**

```bash
git add app/server/db/schema.ts app/server/db/migrations && git commit -m "feat(db): schema + initial migration (slice 1 entities)"
```

---

## Task 3: Хэш пароля (TDD)

**Files:**
- Create: `app/server/utils/password.ts`, `app/tests/password.test.ts`, `app/vitest.config.ts`

- [ ] **Step 1: vitest.config.ts**

```ts
import { defineConfig } from 'vitest/config'
export default defineConfig({ test: { environment: 'node', include: ['tests/**/*.test.ts'] } })
```

- [ ] **Step 2: Написать падающий тест — tests/password.test.ts**

```ts
import { describe, it, expect } from 'vitest'
import { hashPassword, verifyPassword } from '../server/utils/password'

describe('password', () => {
  it('verifies a correct password and rejects a wrong one', async () => {
    const hash = await hashPassword('S3cret!')
    expect(hash).not.toContain('S3cret!')
    expect(await verifyPassword('S3cret!', hash)).toBe(true)
    expect(await verifyPassword('nope', hash)).toBe(false)
  })
})
```

- [ ] **Step 3: Запустить — убедиться, что падает**

Run: `cd app && npx vitest run tests/password.test.ts`
Expected: FAIL (module `../server/utils/password` not found).

- [ ] **Step 4: Реализация — server/utils/password.ts**

```ts
import bcrypt from 'bcryptjs'
export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10)
}
export function verifyPassword(plain: string, hash: string | null): Promise<boolean> {
  if (!hash) return Promise.resolve(false)
  return bcrypt.compare(plain, hash)
}
```

- [ ] **Step 5: Запустить — PASS**

Run: `cd app && npx vitest run tests/password.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add app/server/utils/password.ts app/tests/password.test.ts app/vitest.config.ts && git commit -m "feat(auth): password hashing with tests"
```

---

## Task 4: Токен сессии (TDD)

**Files:**
- Create: `app/server/utils/session.ts`, `app/tests/session.test.ts`

- [ ] **Step 1: Падающий тест — tests/session.test.ts**

```ts
import { describe, it, expect } from 'vitest'
import { newSessionToken, hashToken } from '../server/utils/session'

describe('session token', () => {
  it('generates a random token and a stable hash', () => {
    const a = newSessionToken()
    const b = newSessionToken()
    expect(a).toHaveLength(64)         // 32 байта в hex
    expect(a).not.toEqual(b)
    expect(hashToken(a)).toEqual(hashToken(a))   // стабильно
    expect(hashToken(a)).not.toEqual(a)          // хранится хэш, не сам токен
  })
})
```

- [ ] **Step 2: Запустить — FAIL**

Run: `cd app && npx vitest run tests/session.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Реализация — server/utils/session.ts**

```ts
import { randomBytes, createHash } from 'node:crypto'
export function newSessionToken(): string {
  return randomBytes(32).toString('hex')
}
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}
export const SESSION_TTL_DAYS = 7
export function sessionExpiry(from = new Date()): Date {
  return new Date(from.getTime() + SESSION_TTL_DAYS * 864e5)
}
```
> Примечание: `Date.now()`/`new Date()` в приложении разрешены (ограничение касается только workflow-скриптов).

- [ ] **Step 4: Запустить — PASS**

Run: `cd app && npx vitest run tests/session.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/server/utils/session.ts app/tests/session.test.ts && git commit -m "feat(auth): session token generation with tests"
```

---

## Task 5: ACL — контекст организации и роль (TDD)

**Files:**
- Create: `app/server/utils/acl.ts`, `app/tests/acl.test.ts`

Логика: по списку членств и запрошенному `orgId` вернуть активный контекст (org+role) или null; хелпер `canSeeFinance(role)` (решение П1 — `viewer` не видит финансы).

- [ ] **Step 1: Падающий тест — tests/acl.test.ts**

```ts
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
```

- [ ] **Step 2: Запустить — FAIL**

Run: `cd app && npx vitest run tests/acl.test.ts`
Expected: FAIL.

- [ ] **Step 3: Реализация — server/utils/acl.ts**

```ts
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
  return role !== 'viewer' && role !== 'client_viewer' && !role.startsWith('client_')
}
```

- [ ] **Step 4: Запустить — PASS**

Run: `cd app && npx vitest run tests/acl.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/server/utils/acl.ts app/tests/acl.test.ts && git commit -m "feat(acl): org context resolution + finance visibility (П1) with tests"
```

---

## Task 6: Сид-данные

**Files:**
- Create: `app/server/db/seed.ts`

Сеет: агентскую организацию «Агентство Вектор», owner-пользователя (`i.sokolov@vektor.ru` / пароль `demo12345`), несколько клиентов (из демо).

- [ ] **Step 1: server/db/seed.ts**

```ts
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
```

- [ ] **Step 2: Прогнать сид**

Run: `cd app && npm run db:seed`
Expected: в консоли `seeded org <uuid>`; `docker compose exec db psql -U cabinet -c "select count(*) from clients"` → 4.

- [ ] **Step 3: Commit**

```bash
git add app/server/db/seed.ts && git commit -m "feat(db): seed agent org, owner user, clients"
```

---

## Task 7: Auth API — login / logout

**Files:**
- Create: `app/server/utils/errors.ts`, `app/server/api/auth/login.post.ts`, `app/server/api/auth/logout.post.ts`, `app/server/api/health.get.ts`

- [ ] **Step 1: server/api/health.get.ts**

```ts
export default defineEventHandler(() => ({ ok: true }))
```

- [ ] **Step 2: server/utils/errors.ts**

```ts
export function badRequest(message: string) { return createError({ statusCode: 400, statusMessage: message }) }
export function unauthorized(message = 'Не авторизован') { return createError({ statusCode: 401, statusMessage: message }) }
export function forbidden(message = 'Нет доступа') { return createError({ statusCode: 403, statusMessage: message }) }
```

- [ ] **Step 3: server/api/auth/login.post.ts**

Нейтральные сообщения об ошибке (FR-AUTH-04): не раскрываем, что именно неверно.

```ts
import { eq } from 'drizzle-orm'
import { db, schema } from '../../db/client'
import { verifyPassword } from '../../utils/password'
import { newSessionToken, hashToken, sessionExpiry } from '../../utils/session'
import { unauthorized, badRequest } from '../../utils/errors'

export default defineEventHandler(async (event) => {
  const body = await readBody<{ login?: string; password?: string }>(event)
  if (!body?.login || !body?.password) throw badRequest('Укажите логин и пароль')

  const [user] = await db.select().from(schema.users).where(eq(schema.users.email, body.login)).limit(1)
  const ok = user && user.status === 'active' && await verifyPassword(body.password, user.passwordHash)
  if (!ok) throw unauthorized('Неверный логин или пароль')

  const token = newSessionToken()
  await db.insert(schema.sessions).values({
    userId: user.id, tokenHash: hashToken(token), expiresAt: sessionExpiry(),
  })
  await db.insert(schema.auditLog).values({ actorUserId: user.id, action: 'login', objectType: 'user', objectId: user.id })

  setCookie(event, useRuntimeConfig().sessionCookie, token, {
    httpOnly: true, sameSite: 'lax', path: '/', maxAge: 7 * 864e2,
  })
  return { ok: true }
})
```

- [ ] **Step 4: server/api/auth/logout.post.ts**

```ts
import { eq } from 'drizzle-orm'
import { db, schema } from '../../db/client'
import { hashToken } from '../../utils/session'

export default defineEventHandler(async (event) => {
  const cookieName = useRuntimeConfig().sessionCookie
  const token = getCookie(event, cookieName)
  if (token) await db.delete(schema.sessions).where(eq(schema.sessions.tokenHash, hashToken(token)))
  deleteCookie(event, cookieName, { path: '/' })
  return { ok: true }
})
```

- [ ] **Step 5: Проверка вручную (после Task 10 dev-сервера)** — см. Verification.

- [ ] **Step 6: Commit**

```bash
git add app/server/api app/server/utils/errors.ts && git commit -m "feat(auth): login/logout endpoints + health"
```

---

## Task 8: Middleware сессии + /me

**Files:**
- Create: `app/server/middleware/1.context.ts`, `app/server/api/me.get.ts`

- [ ] **Step 1: server/middleware/1.context.ts**

Резолвит сессию для `/api/**` (кроме auth/health) в `event.context.auth`.

```ts
import { and, eq, gt } from 'drizzle-orm'
import { db, schema } from '../db/client'
import { hashToken } from '../utils/session'
import type { Membership } from '../utils/acl'

export default defineEventHandler(async (event) => {
  const url = getRequestURL(event).pathname
  if (!url.startsWith('/api/')) return
  if (url.startsWith('/api/auth/') || url === '/api/health') return

  const token = getCookie(event, useRuntimeConfig().sessionCookie)
  if (!token) return
  const [sess] = await db.select().from(schema.sessions)
    .where(and(eq(schema.sessions.tokenHash, hashToken(token)), gt(schema.sessions.expiresAt, new Date())))
    .limit(1)
  if (!sess) return

  const [user] = await db.select().from(schema.users).where(eq(schema.users.id, sess.userId)).limit(1)
  if (!user || user.status !== 'active') return

  const rows = await db.select({
    orgId: schema.memberships.orgId, role: schema.memberships.role, status: schema.memberships.status,
    orgType: schema.organizations.type, orgName: schema.organizations.name,
  }).from(schema.memberships)
    .innerJoin(schema.organizations, eq(schema.memberships.orgId, schema.organizations.id))
    .where(eq(schema.memberships.userId, user.id))

  const memberships: (Membership & { orgName: string })[] = rows.map(r => ({
    orgId: r.orgId, orgType: r.orgType, role: r.role, status: r.status, orgName: r.orgName,
  }))
  event.context.auth = { user: { id: user.id, fullName: user.fullName, email: user.email }, memberships }
})
```

- [ ] **Step 2: server/api/me.get.ts**

```ts
import { resolveContext } from '../utils/acl'
import { unauthorized } from '../utils/errors'

export default defineEventHandler((event) => {
  const auth = event.context.auth
  if (!auth) throw unauthorized()
  const orgId = getQuery(event).org as string | undefined
  const ctx = resolveContext(auth.memberships, orgId)
  return { user: auth.user, memberships: auth.memberships, context: ctx }
})
```

- [ ] **Step 3: Commit**

```bash
git add app/server/middleware app/server/api/me.get.ts && git commit -m "feat(auth): session middleware + /me context"
```

---

## Task 9: Clients API (list + card) c ACL

**Files:**
- Create: `app/server/api/clients/index.get.ts`, `app/server/api/clients/[id].get.ts`

Правила: только клиенты активной организации (row-level, FR-CLI-01); фильтры `q`/`status`/`support`; контактные лица — по `contactsAllowed` (П4). Контакты в срезе 1 — заглушка (список пуст, если не разрешено).

- [ ] **Step 1: server/api/clients/index.get.ts**

```ts
import { and, eq, ilike } from 'drizzle-orm'
import { db, schema } from '../../db/client'
import { resolveContext } from '../../utils/acl'
import { unauthorized, forbidden } from '../../utils/errors'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth) throw unauthorized()
  const q = getQuery(event)
  const ctx = resolveContext(auth.memberships, q.org as string | undefined)
  if (!ctx || ctx.orgType !== 'agent') throw forbidden()

  const filters = [eq(schema.clients.orgId, ctx.orgId)]
  if (q.status) filters.push(eq(schema.clients.status, q.status as any))
  if (q.support === 'yes') filters.push(eq(schema.clients.onSupport, true))
  if (q.q) filters.push(ilike(schema.clients.name, `%${q.q}%`))

  const rows = await db.select().from(schema.clients).where(and(...filters))
  return { items: rows }
})
```

- [ ] **Step 2: server/api/clients/[id].get.ts**

```ts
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

  // П4: контактные лица — только при contactsAllowed (в срезе 1 — заглушка)
  const contacts = client.contactsAllowed
    ? [{ name: 'Контактное лицо', role: '—', phone: '—' }]
    : []
  return { client, contacts }
})
```

- [ ] **Step 3: Commit**

```bash
git add app/server/api/clients && git commit -m "feat(clients): list + card endpoints with org-level ACL and contact permission (П4)"
```

---

## Task 10: Frontend — сессия, API, экран входа

**Files:**
- Create: `app/app/app.vue`, `app/app/composables/useApi.ts`, `app/app/composables/useSession.ts`, `app/app/pages/login.vue`

- [ ] **Step 1: composables/useApi.ts**

```ts
export function useApi() {
  return $fetch.create({ baseURL: '/api', credentials: 'include' })
}
```

- [ ] **Step 2: composables/useSession.ts**

```ts
export function useSession() {
  const state = useState<any>('session', () => null)
  async function refresh() {
    try { state.value = await useApi()('/me') } catch { state.value = null }
    return state.value
  }
  return { state, refresh }
}
```

- [ ] **Step 3: app/pages/login.vue** (форма входа; поля предзаполнены сид-логином)

```vue
<script setup lang="ts">
const login = ref('i.sokolov@vektor.ru')
const password = ref('demo12345')
const error = ref('')
async function submit() {
  error.value = ''
  try {
    await useApi()('/auth/login', { method: 'POST', body: { login: login.value, password: password.value } })
    await navigateTo('/')
  } catch (e: any) { error.value = e?.data?.statusMessage || 'Ошибка входа' }
}
</script>
<template>
  <div class="login-wrap">
    <form class="login-card" @submit.prevent="submit">
      <h1>Личный кабинет</h1>
      <label>Email или телефон</label>
      <input v-model="login" />
      <label>Пароль</label>
      <input v-model="password" type="password" />
      <button type="submit">Войти</button>
      <p v-if="error" class="err">{{ error }}</p>
      <p class="meta">Вход по паролю · 2FA — Phase 2</p>
    </form>
  </div>
</template>
```

- [ ] **Step 4: app/app.vue**

```vue
<template><NuxtLayout><NuxtPage /></NuxtLayout></template>
```

- [ ] **Step 5: Commit**

```bash
git add app/app && git commit -m "feat(ui): session/api composables + login page"
```

---

## Task 11: Frontend — оболочка кабинета, дашборд-заглушка, клиенты

**Files:**
- Create: `app/app/layouts/cabinet.vue`, `app/app/pages/index.vue`, `app/app/pages/clients/index.vue`, `app/app/pages/clients/[id].vue`

- [ ] **Step 1: layouts/cabinet.vue** — сайдбар (Дашборд, Клиенты) + топбар (имя пользователя, орг, выход). Гейт: если `/me` не резолвится — редирект на `/login`.

```vue
<script setup lang="ts">
const { state, refresh } = useSession()
await refresh()
if (!state.value?.user && useRoute().path !== '/login') await navigateTo('/login')
async function logout() { await useApi()('/auth/logout', { method: 'POST' }); await navigateTo('/login') }
</script>
<template>
  <div class="shell">
    <aside class="sidebar">
      <div class="brand">Личный кабинет</div>
      <NuxtLink to="/">Дашборд</NuxtLink>
      <NuxtLink to="/clients">Клиенты</NuxtLink>
    </aside>
    <main>
      <header class="topbar">
        <span>{{ state?.context?.role }}</span>
        <span>{{ state?.user?.fullName }}</span>
        <button @click="logout">Выйти</button>
      </header>
      <div class="content"><slot /></div>
    </main>
  </div>
</template>
```

- [ ] **Step 2: pages/index.vue** — дашборд-заглушка среза 1 (приветствие + число клиентов).

```vue
<script setup lang="ts">
definePageMeta({ layout: 'cabinet' })
const { data } = await useAsyncData('clients-count', () => useApi()('/clients'))
</script>
<template>
  <div>
    <h1>Дашборд</h1>
    <p>Клиентов: {{ data?.items?.length ?? 0 }}</p>
    <NuxtLink to="/clients">Перейти к клиентам →</NuxtLink>
  </div>
</template>
```

- [ ] **Step 3: pages/clients/index.vue** — список с поиском и фильтрами (status, support).

```vue
<script setup lang="ts">
definePageMeta({ layout: 'cabinet' })
const q = reactive({ q: '', status: '', support: '' })
const { data, refresh } = await useAsyncData('clients', () =>
  useApi()('/clients', { query: { q: q.q || undefined, status: q.status || undefined, support: q.support || undefined } }),
  { watch: [q] })
</script>
<template>
  <div>
    <h1>Клиенты</h1>
    <div class="filters">
      <input v-model="q.q" placeholder="Поиск…" />
      <select v-model="q.status"><option value="">Все статусы</option><option value="active">Активные</option><option value="on_hold">На паузе</option><option value="archive">Архив</option></select>
      <label><input type="checkbox" :checked="q.support==='yes'" @change="q.support = q.support==='yes'?'':'yes'"> На сопровождении</label>
    </div>
    <table>
      <thead><tr><th>Клиент</th><th>Менеджер</th><th>Сделок</th><th>Сумма</th><th>Статус</th></tr></thead>
      <tbody>
        <tr v-for="c in data?.items" :key="c.id" @click="navigateTo(`/clients/${c.id}`)">
          <td>{{ c.name }} <b v-if="c.onSupport">· сопровождение</b></td>
          <td>{{ c.manager }}</td><td>{{ c.dealsCount }}</td><td>{{ c.dealsSum.toLocaleString('ru-RU') }} ₽</td><td>{{ c.status }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
```

- [ ] **Step 4: pages/clients/[id].vue** — карточка клиента + контакты (по разрешению).

```vue
<script setup lang="ts">
definePageMeta({ layout: 'cabinet' })
const id = useRoute().params.id
const { data } = await useAsyncData(`client-${id}`, () => useApi()(`/clients/${id}`))
</script>
<template>
  <div v-if="data">
    <h1>{{ data.client.name }}</h1>
    <p>ИНН {{ data.client.inn }} · менеджер {{ data.client.manager }} · сделок {{ data.client.dealsCount }}</p>
    <h3>Контактные лица</h3>
    <p v-if="!data.contacts.length">Показ контактов не разрешён (П4).</p>
    <ul><li v-for="(ct,i) in data.contacts" :key="i">{{ ct.name }} — {{ ct.role }} — {{ ct.phone }}</li></ul>
  </div>
</template>
```

- [ ] **Step 5: Commit**

```bash
git add app/app && git commit -m "feat(ui): cabinet shell, dashboard stub, clients list + card"
```

---

## Verification (end-to-end)

- [ ] **Юнит-тесты проходят**

Run: `cd app && npm test`
Expected: password/session/acl тесты — PASS.

- [ ] **Приложение поднимается**

Run: `cd app && npm run db:up && npm run db:migrate && npm run db:seed && npm run dev`
Expected: dev-сервер на `http://localhost:3000`.

- [ ] **API отвечает (через preview_* или curl)**

  - `GET /api/health` → `{ ok: true }`
  - `POST /api/auth/login` c `{login:"i.sokolov@vektor.ru",password:"demo12345"}` → `{ ok: true }` + cookie `cab_session`.
  - `GET /api/me` (с cookie) → user + memberships + context(role=owner).
  - `GET /api/clients` (с cookie) → 4 клиента; `?support=yes` → 3; `?q=Грин` → 1.
  - `GET /api/clients` без cookie → 401.

- [ ] **UI-поток (preview_* инструменты)**

  Открыть `/login` → «Войти» → редирект на `/` (дашборд: «Клиентов: 4») → «Клиенты» → список с фильтрами → клик по «ТехноСтрой» (contactsAllowed=true) показывает контакт; по «ГринФарм» (false) — «Показ контактов не разрешён». Снять скриншоты, проверить консоль на ошибки.

- [ ] **Финальный commit/tag среза**

```bash
git add -A && git commit -m "chore: external cabinet slice 1 (foundation + auth + clients) complete"
```

---

## Coverage vs ФТ (срез 1)

| Требование | Где реализовано |
|---|---|
| FR-AUTH-03/04 (вход по логину/паролю, нейтральные ошибки) | Task 7 login |
| Сессии, cookie, logout (FR-AUTH-06/07 частично) | Task 4, 7, 8 |
| Многоорганизационность, контекст (ft-overview §3) | Task 5, 8 |
| ACL row-level по организации (ft-overview §5) | Task 8, 9 |
| П1 (viewer не видит финансы) — хелпер готов | Task 5 (`canSeeFinance`) |
| FR-CLI-01/02/03 (список, поиск, фильтры) | Task 9, 11 |
| FR-CLI-04/05 (карточка, контакты по разрешению, П4) | Task 9, 11 |
| Аудит входа (ft-overview §7) | Task 7 |

**Вне среза 1 (следующие планы):** активация по приглашению (ft-00), блокировка/отзыв enforcement, дашборд-показатели (ft-01), сделки, вознаграждение, выплаты, документы, обращения, уведомления, клиентский кабинет, реальная CRM-синхронизация через Vibecode entity-API, деплой в Vibecode.
