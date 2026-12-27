---
status: approved
change: "040"
spec: changes/040-more-and-accounts/spec.md
created: 2026-12-27
---

# 040 — План

## Подход

Ветка `work/2026-12-27-040-more-and-accounts` от общей ветки, где уже есть 016. Сначала простое (меню, профиль), его можно слить раньше остального. Новых пакетов нет.

## Решения

- D1 — Cookie `session` остаётся сессией открытого аккаунта, поэтому `requireAccount` и проверка сессии на сайте не меняются. Сессии остальных лежат в новой cookie `others` с теми же настройками (HttpOnly, Secure, SameSite=Lax), через точку: в base64url точки не бывает.
- D2 — Переключение меняет местами две сессии. Аккаунт ищется по имени только среди сессий из `others`: чужое имя в запросе ничего не открывает. Таблица `Session` не меняется.
- D3 — Добавление аккаунта вызывает ту же `checkPassword`, что и вход, вместе с её пределами попыток.
- D4 — Вход и регистрация гостя заканчивают сессии, оставшиеся в `others`, и чистят эту cookie.
- D5 — После переключения `openPage('/')` открывает сайт заново, как после входа. Остальным вкладкам говорит `BroadcastChannel`.
- D6 — «Ваши действия» берут `available`, `gridFields` и `toPart`, как «Сохранённое». Лайки частями по 12, комментарии по 20.
- D7 — Миграция только добавляет: таблицу `ProblemReport` и индексы по аккаунту и дате у лайков и комментариев.
- D8 — Решение о нескольких сессиях записывается новым ADR рядом с ADR-0005.

## Запросы

| Запрос | Ответ | Отказы |
|---|---|---|
| `GET /api/auth/accounts` | `{ accounts: [{ username, avatar, current }] }` | `login_required` |
| `POST /api/auth/accounts` `{ login, password }` | аккаунт, как после входа | `wrong_credentials`, `too_many_attempts`, `too_many_accounts` |
| `POST /api/auth/switch` `{ username }` | аккаунт, как после входа | `not_found` |
| `DELETE /api/auth/accounts/:username` | `204` | `not_found` |
| `POST /api/auth/logout` | `204`, закончены все сессии браузера | `login_required` |
| `GET /api/activity/likes?after=…` | `{ posts, next }` | `bad_request` |
| `GET /api/activity/comments?after=…` | `{ comments: [{ id, text, createdAt, post }], next }` | `bad_request` |
| `POST /api/problems` `{ requestId, text }` | `204` | `bad_request`, `too_many_requests` |

## Задачи

- [x] T1 — «Настройки» в «Ещё»; «Посмотреть архив» и ряд Highlights в профиле · AC: 040-AC2, 040-AC3, 040-AC4, 040-AC5, 040-AC6 · файлы: `web/src/shared/layout/more-menu.tsx`, `web/src/features/profile/components/profile-view.tsx`, `web/src/features/highlights/components/highlights-row.tsx`, тексты, `web/e2e/more-menu.spec.ts`, `web/e2e/highlights.spec.ts`
- [x] T2 — Сервер: лайки, комментарии, сообщения о проблеме · AC: 040-AC7, 040-AC8, 040-AC9, 040-AC10, 040-AC11, 040-AC12 · файлы: `backend/prisma`, `activity` и `problem` (routes, controller, service, schema), `backend/src/app.ts`, тесты
- [x] T3 — Сайт: страница «Ваши действия» и окно «Сообщить о проблеме» · AC: 040-AC1, 040-AC2, 040-AC7, 040-AC10, 040-AC11 · файлы: `web/src/features/activity`, `web/src/features/problems`, `web/src/app/(main)/settings/activity/page.tsx`, `more-menu.tsx`, тексты, тесты
- [x] T4 — Сервер: несколько аккаунтов · AC: 040-AC13, 040-AC14, 040-AC15, 040-AC16, 040-AC18, 040-AC19, 040-AC20, 040-AC21 · файлы: `auth.routes.ts`, `auth.controller.ts`, `session.service.ts`, `sessionCookie.ts`, `errors.ts`, ADR, `backend/test`
- [x] T5 — Сайт: окно переключения, «Добавить аккаунт», «Убрать», другие вкладки · AC: 040-AC1, 040-AC13–040-AC20 · файлы: `web/src/features/accounts`, `more-menu.tsx`, тексты, `web/e2e/accounts.spec.ts`
- [x] T6 — Вид на 360, 375 и 1280 px, две темы, два языка, клавиатура · AC: 040-AC22

## Чем докажем

- Сервер: чужое имя в `switch` и в `DELETE`; закончившаяся сессия; шестой аккаунт; тот же аккаунт дважды; неверный пароль не меняет открытый аккаунт; после выхода обе сессии мертвы, а сессия другого устройства жива; закрытая и удалённая публикация не видна в «Ваших действиях».
- Браузер: два аккаунта и две вкладки. После переключения обе вкладки показывают новый аккаунт, пост публикуется от него.

## Риски

- Меню «Ещё» меняет только 040. Колонку чатов трогает 037, плеер Reels 038, окно отправки 039: пересечений в файлах быть не должно, кроме текстов и схемы базы.
- T4 меняет вход, поэтому перед слиянием обязательны все серверные тесты и все браузерные тесты входа.
- Если времени не хватит, T1–T3 сливаются без T4–T5; строка «Переключение между аккаунтами» появляется только вместе с T5.

## Log

- 2026-12-27 — утверждён автором в чате: «Утверждаю 040».
- 2026-12-27 — T1–T6 сделаны и слиты в общую ветку (566de59). Проверка и что осталось: `evidence.md`.
