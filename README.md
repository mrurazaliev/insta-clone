# Insta Clone

Учебный клон Инстаграма. Две программы в одном репозитории: `backend` (Express, TypeScript, Prisma) и `web` (Next.js).

## Что нужно

- Node.js 24
- PostgreSQL 18, база `insta_clone`

## Настройки backend

Создайте файл `backend/.env` (он не попадает в репозиторий):

| Переменная | Пример |
|---|---|
| `PORT` | `4000` |
| `DATABASE_URL` | `postgresql://postgres:ПАРОЛЬ@localhost:5432/insta_clone` |
| `TRUST_PROXY` | не нужна на своём компьютере; сколько прокси перед сервером сами добавляют адрес посетителя (по умолчанию `0`) |
| `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | хранилище файлов, только проект `insta-clone-dev` в Neon |

Проверки `npm --prefix backend test` пишут в отдельную базу: к имени из `DATABASE_URL` добавляется `_test`. Она создаётся сама, поэтому пользователю нужно право создавать базы.

Четыре строки `AWS_…` копируются в Neon: проект `insta-clone-dev` → Connect → Storage → Parameters only. Ключи опубликованного проекта `insta-clone` сюда не вставляйте: проверки сохраняют и удаляют файлы. Без этих строк не проходит только `files.test.ts`.

## Запуск

```powershell
npm --prefix backend install
```

Перед первым запуском и после новых миграций создайте таблицы:

```powershell
npm --prefix backend run migrate
```

```powershell
npm --prefix backend run dev
```

```powershell
npm --prefix web install
```

```powershell
npm --prefix web run dev
```

Сайт откроется на http://localhost:3000. Запросы `/api/*` он передаёт серверу из `BACKEND_URL` (по умолчанию `http://localhost:4000`); на Render эту переменную нужно задать и для сборки, и для запуска. `E2E=1` на сервере задавать нельзя: такая сборка содержит специально ломающуюся страницу.

## Проверки

```powershell
npm --prefix backend run typecheck
```

```powershell
npm --prefix backend run lint
```

```powershell
npm --prefix backend test
```

```powershell
npm --prefix web run typecheck
```

```powershell
npm --prefix web run lint
```

```powershell
npm --prefix web test
```

Проверки в браузере (первый раз: `npx --prefix web playwright install chromium`):

```powershell
npm --prefix web run e2e
```

Они пишут в ту же тестовую базу и занимают порты 3100, 3101, 4100 и 4101.
