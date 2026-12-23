# Insta Clone

Учебный клон Инстаграма. Две программы в одном репозитории: `backend` (Express, TypeScript, Prisma) и `web` (Next.js).

## Что нужно

- Node.js 24
- PostgreSQL 18, пустая база `insta_clone`

## Настройки backend

Создайте файл `backend/.env` (он не попадает в репозиторий):

| Переменная | Пример |
|---|---|
| `PORT` | `4000` |
| `DATABASE_URL` | `postgresql://postgres:ПАРОЛЬ@localhost:5432/insta_clone` |

## Запуск

```powershell
npm --prefix backend install
```

```powershell
npm --prefix backend run dev
```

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
