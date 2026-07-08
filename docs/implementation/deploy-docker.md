# Деплой через Docker (прод)

**Статус:** готово к использованию · 2026-07-08
**Относится к:** `app/` (Nuxt 3 full-stack, срез 1 — auth + clients)

Продовый деплой упакован в multi-stage Docker-образ (`app/Dockerfile`) и Docker Compose
(`app/docker-compose.prod.yml`): контейнер приложения, контейнер Postgres и одноразовый
контейнер миграций, поднимающиеся в правильном порядке через healthcheck'и.

## Предварительные требования

- На сервере установлены **Docker** и **Docker Compose** (плагин `docker compose`, не
  legacy `docker-compose`).
- Открыт исходящий доступ для `npm ci` при сборке образа (или используется приватный npm
  registry/прокси).
- Реверс-прокси с TLS перед приложением (см. раздел «HTTPS» ниже) — обязательно для прода.

## Настройка окружения

```bash
cd app
cp .env.prod.example .env.prod
```

В `.env.prod` задать боевые значения:

- `POSTGRES_PASSWORD` — сильный пароль (не значение по умолчанию из примера).
- `DATABASE_URL` — должен совпадать с `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB`,
  хост `db` (имя сервиса в compose), например:
  `postgres://cabinet:<тот_же_пароль>@db:5432/cabinet`.
- `APP_PORT` — порт на хосте, на который проксируется приложение (по умолчанию `3000`).

`.env.prod` **не коммитится** (исключён в `.gitignore`); в репозитории остаётся только
`.env.prod.example` как шаблон.

## Сборка и запуск

```bash
cd app
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
```

Что произойдёт:

1. Соберётся образ приложения (`Dockerfile`, multi-stage: `npm ci` + `nuxt build` →
   минимальный runtime-слой на `node:20-alpine`).
2. Поднимется `db` (Postgres 16) и дождётся готовности (`pg_isready`).
3. Разово отработает сервис `migrate` — применит SQL-миграции из
   `server/db/migrations/` (`node scripts/migrate.mjs`) и завершится с кодом 0.
4. Только после успешного завершения `migrate` стартует сервис `app` (`depends_on:
   condition: service_completed_successfully`).

Миграции применяются **автоматически** при каждом `up` — отдельно вызывать их не нужно.

## Демо-сид (опционально)

Для наполнения демо-данными (тестовый агент + пользователь + 4 клиента):

```bash
docker compose -f docker-compose.prod.yml --env-file .env.prod run --rm app \
  npx tsx server/db/seed.ts
```

Создаёт демо-организацию и пользователя с известным паролем — **для чистого прода этот
шаг нужно пропустить** и заводить реальных пользователей отдельно.

## HTTPS обязателен

Сессионные cookie выставляются с флагом `Secure` в проде (`NODE_ENV=production`) —
браузер не отправит такую cookie по обычному `http`. Приложение слушает `3000` внутри
контейнера и **должно быть закрыто реверс-прокси (nginx / Caddy / Traefik и т.п.) с
TLS-терминацией** — без HTTPS перед прокси логин не будет работать (cookie сессии просто
не долетит до сервера на повторных запросах).

## Внешний управляемый Postgres

Чтобы использовать внешнюю (управляемую) БД вместо бандл-контейнера:

1. Удалить сервис `db` из `docker-compose.prod.yml` (и volume `pgdata`, если не нужен).
2. Убрать `depends_on: db` у сервисов `migrate` и `app`.
3. Указать в `.env.prod` `DATABASE_URL` на внешний инстанс (хост/порт/креды управляемой БД).

Остальная схема (сначала `migrate`, потом `app`) не меняется.

## Проверка работоспособности

Health-эндпоинт: `GET /api/health` → `{"ok":true}`.

```bash
curl -s http://localhost:${APP_PORT:-3000}/api/health
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs migrate   # ожидаем "migrations applied"
```

## Примечание к ADR-001

Этот документ заменяет более раннее предположение из [ADR-001](adr-001-stack-and-platform.md)
о хостинге на Vibecode Black Hole — фактическая цель деплоя определяется этим гайдом
(Docker на произвольном сервере). Доступ к данным CRM по-прежнему может выполняться через
Vibecode entity-API независимо от того, где физически развёрнуто приложение.
