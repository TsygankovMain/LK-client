# ЛК агента v2 — офлайн-снимок + Bitrix как единственная БД

**Статус:** одобрено пользователем 2026-07-09 · заменяет v1 (Postgres + live-read).

## Контекст и решения

Пивот от v1: убираем собственную БД (Postgres/Drizzle) и постоянный онлайн-обмен.

- **Данные** живут в стандартных сущностях Bitrix24 (NFR-портал): компании (агенты+клиенты), сделки, проекты (СПА 1102), выплаты (новый СПА).
- **Авторизация** — во внутреннем хранилище приложения (не Postgres, не живой запрос на каждый чих).
- **Обмен по кнопке** «Синхронизировать» — единственная онлайн-операция; кабинет работает с локальным снимком (офлайн-first).
- **Инфраструктура:** Docker, только `app`-контейнер (без `db`/`migrate`). Внутреннее хранилище — встроенный Nitro storage (fs-драйвер) в `/data` (volume).
- **Без публикации**, локально.

## Компоненты и границы

### 1. Внутреннее хранилище (`server/utils/store.ts`)
Обёртка над Nitro `useStorage('data')` (fs-драйвер → `/data`). Два неймспейса:

- `sessions:<tokenHash>` → `{ contactId, login, agentCompanyId, role, expiresAt }`
- `snapshot:meta` → `{ syncedAt, ok, counts: {users,companies,deals,projects,payouts}, error? }`
- `snapshot:users` → `[{ contactId, login, password, role, agentCompanyId, fullName, email, phone }]`
- `snapshot:companies` → `[{ id, title, isAgent, agentCompanyId, projectId, inn, ... }]`
- `snapshot:deals` → `[{ id, title, companyId, agentCompanyId, projectId, sum, currency, stage, ... }]`
- `snapshot:projects` → `[{ id, title, isSupport, companyId, ... }]`
- `snapshot:payouts` → `[{ id, agentCompanyId, period, amount, status, method, date, dealIds, doc }]`

Типизированные хелперы `getSnapshot(kind)`, `putSnapshot(kind, rows)`, `getSession`/`putSession`/`delSession`. Мелкие объёмы → фильтрация в памяти на чтении.

### 2. Bitrix-клиент синка (`server/utils/bitrix.ts`)
Server-only клиент entity-API (`https://vibecode.bitrix24.tech/v1`, `X-Api-Key`=`NFR_VIBE_KEY`). Устойчивый fetch: `AbortSignal.timeout(8000)` + ретраи на сетевых ошибках, `null` на детерминированный отказ. Методы: `fetchContacts`, `fetchCompanies`, `fetchDeals`, `fetchProjects`, `fetchPayouts`; запись выплат: `createPayout`, `updatePayout`. Пагинация по `meta.hasMore`.

### 3. Движок синка (`server/utils/sync.ts` + `server/api/sync.post.ts`)
`POST /api/sync` (для аутентифицированного пользователя): тянет все сущности → маппит в снимок → пишет `snapshot:*` + `snapshot:meta`. Идемпотентно, полностью перезаписывает снимок. Ошибка сети → 503, снимок не портится (старый остаётся).

### 4. Авторизация (`server/api/auth/login.post.ts` + `server/utils/session.ts`)
`{login,password}` → ищем в `snapshot:users`. Если снимок пуст/пользователя нет → **разовый живой запрос контакта по логину** (fallback), кэшируем в снимок. Пароль — plaintext-сравнение (MVP). Успех → создаём сессию в `sessions:*`, ставим httpOnly-cookie. Роль/агент — из контакта. Выход — удаляет сессию.

### 5. Контекст/ACL (`server/middleware/1.context.ts`, `server/utils/context.ts`, `server/utils/acl.ts`)
Middleware читает cookie → `sessions:*` → `event.context.auth = { contactId, login, agentCompanyId, role }`. `requireAgentContext` возвращает `{ agentCompanyId, role }`. `canSeeFinance(role)` сохраняется (owner/manager видят финансы; viewer/client — нет).

### 6. Чтение (`server/api/clients|deals/index.get.ts`, `server/api/dashboard.get.ts`)
Читают из снимка, фильтр `agentCompanyId === ctx.agentCompanyId`. Живых вызовов нет. Финансовые поля скрываются по `canSeeFinance`.

### 7. Система выплат — СПА «Выплаты»
Новый смарт-процесс на NFR. Поля: **Агент** (`crm`→компания), **Период** (string), **Сумма** (money), **Статус** (стадии: `DRAFT→IN_REGISTRY→SENT→CONFIRMED` / `CANCELLED`), **Метод** (enum), **Дата** (date), **Документ** (string/url), **Связанные сделки** (`crm`→сделки, множ.), **База**/**Ставка** (для расчёта). Кабинет: список из снимка + действия «создать / в реестр / отправлено» → запись в СПА (онлайн-действие). Начисление считается и хранится в записи выплаты.

### 8. Чат
Страница «Обращения» со встроенным виджетом Открытых линий (сниппет ОЛ портала).

## Что удаляем
`server/db/schema.ts`, `server/db/migrations/*`, `server/db/seed.ts`, `server/db/client.ts`, `scripts/migrate.mjs`, drizzle-зависимости; из `docker-compose.prod.yml` — сервисы `db` и `migrate`, `DATABASE_URL`; добавляем volume `/data`.

## План работ (фазы)
- **Ф1 — Фундамент (связанное, делаю аккуратно последовательно):** снос Postgres → слой хранилища → Bitrix-клиент синка → движок синка → auth v2 + контекст.
- **Ф2 — Параллельно (независимое, через Workflow-агентов):** переписать clients/deals/dashboard на снимок; страница+кнопка синка; страница чата (виджет ОЛ).
- **Ф3 — Выплаты:** создать СПА «Выплаты» (API или UI) → бэкенд выплат (синк+запись) → UI выплат.
- **Ф4 — Проверка:** локальный запуск → синк → вход обоими агентами → изоляция → выплаты → чат.

## Внешние зависимости
1. Способ создания СПА «Выплаты» (API `crm.type`/`/smart-processes` vs руками в UI) — проверить в Ф3.
2. Сниппет виджета Открытой линии — взять с портала/создать ОЛ на NFR.

## Тестирование
Юнит: слой хранилища, маппинг синка, auth (снимок+fallback), расчёт выплаты. E2E (локально, без публикации): синк → вход обоими → изоляция → создание выплаты → страница чата грузится.

## Отложено (не в MVP)
Пуш реального времени, частичный/инкрементальный синк, сложные формулы вознаграждения, кабинет клиента, приглашения/самоуправление команды.
