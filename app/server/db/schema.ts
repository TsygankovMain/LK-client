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
