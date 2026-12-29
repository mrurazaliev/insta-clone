---
status: approved
change: "016"
spec: changes/016-archive-highlights/spec.md
created: 2026-12-26
---

# 016 — Plan

Код после утверждения spec и этого плана.

## Approach
Сначала сервер: архив владельца, возврат и стирание публикации, папки Highlights, доступ через уже существующий `openTo`, уборка файлов. Потом сайт: страница архива и готовый ряд Highlights. Профиль, меню, ленту, поиск, чаты и уведомления не трогаем.

Ветка: `work/2026-12-26-016-archive-highlights`. Новых пакетов нет. Миграция `20261226230000`.

Тесты этой копии пишут в свою базу. Рабочую `insta_clone` не открываем. Браузерные тесты не запускаем: порты заняты. Сайт T6–T7 после новой общей версии.

## Decisions
- D1 — Доступ к Highlights закрытого аккаунта берётся из `openTo`. Второе условие не пишется.
- D2 — Удалённый пост и Reels уже скрыты через `deletedAt` и хранят файлы, лайки и комментарии. Возврат снимает скрытие и оставляет прежнюю дату и репосты. Стирание навсегда убирает публикацию и её файлы.
- D3 — Истёкшая Story уже хранится целиком. Удалённая автором Story в архив не входит. Из архива её можно стереть навсегда тем же `eraseStory`. Вернуть в активные нельзя.
- D4 — Уборка сейчас удаляет только файлы без поста или без Story. Файлы архива и Highlights и дальше не попадают в эту выборку; после стирания навсегда файлы публикации уходят.
- D5 — Миграция только добавляет таблицы и поля (ADR-0008).
- D6 — Сайт: `web/src/features/archive` и `web/src/features/highlights`. Формы — `onSubmit` и `type="submit"`. Тексты в `web/src/shared/lib/i18n/`.
- D7 — Каждый критерий закрывается тестом с номером в названии: сначала красный тест, потом код.
- D8 — Папка `Highlight` и связь `HighlightStory` с `addedAt`. Обложка — Story с самым ранним `addedAt`. Пустых папок нет.
- D9 — Обычный просмотр Stories не меняется: 24 часа и «один раз». Архив и Highlights открывают сохранённую Story отдельными запросами. После 24 часов лайк и комментарий по-прежнему требуют активную Story.
- D10 — Пока Story в Highlights, `openFromChat` открывает её и после 24 часов. Файлы чата не меняются.
- D11 — Списки архива по 12, как сетка. Папки и Stories папки по 20, как ряд и комментарии. Новых папок 20 за час, как Stories и публикации. Название 1–15 символов после обрезки пробелов.

## Contracts
Всё ниже требует вход. Автор действия берётся из сессии.

| Request | Answer | Refusals |
|---|---|---|
| `GET /api/archive/stories?after=…` | `{ stories: [{ id, kind, createdAt, picture, color }], next }`, до 12, сначала новые | `bad_request` |
| `GET /api/archive/posts?after=…` | `{ posts: [{ id, createdAt, picture, photos }], next }`, до 12 | `bad_request` |
| `GET /api/archive/reels?after=…` | `{ reels: [{ id, createdAt, picture }], next }`, до 12 | `bad_request` |
| `GET /api/archive/stories/:id` | Story владельца и ссылки на 15 минут | `not_found` |
| `GET /api/archive/posts/:id` | удалённый пост владельца | `not_found` |
| `GET /api/archive/reels/:id` | удалённый Reels владельца | `not_found` |
| `POST /api/archive/posts/:id/restore` | `204`, дата и репосты на месте | `not_found` |
| `POST /api/archive/reels/:id/restore` | `204` | `not_found` |
| `DELETE /api/archive/posts/:id` | `204`, публикации больше нет | `not_found` |
| `DELETE /api/archive/reels/:id` | `204` | `not_found` |
| `DELETE /api/archive/stories/:id` | `204`, истёкшая Story стёрта | `not_found` |
| `GET /api/highlights?author=…&after=…` | `{ highlights: [{ id, name, cover }], next }`, до 20 | `not_found`, `forbidden` |
| `POST /api/highlights` `{ name, stories: [id] }` | `201` папка | `bad_request`, `too_many_requests` |
| `GET /api/highlights/:id?after=…` | `{ id, name, cover, stories, next }` | `not_found`, `forbidden` |
| `PATCH /api/highlights/:id` `{ name }` | папка | `bad_request`, `not_found`, `forbidden` |
| `POST /api/highlights/:id/stories` `{ story }` | папка | `bad_request`, `not_found`, `forbidden` |
| `DELETE /api/highlights/:id/stories/:storyId` | `204`; без последней Story папки нет | `not_found`, `forbidden` |
| `DELETE /api/highlights/:id` | `204` | `not_found`, `forbidden` |
| `GET /api/highlights/:id/stories/:storyId` | Story и ссылки, даже если уже смотрели | `not_found`, `forbidden` |
| `GET /api/stories/:id/viewers` | как сейчас, и для своей истёкшей Story | `forbidden`, `not_found` |
| `GET /api/stories/:id/comments` | сохранённые комментарии истёкшей Story из архива или Highlights | `not_found` |
| `GET /api/messages/:id/story` | Story из Highlights и после 24 часов | `not_found` |

Чужой номер в архиве — `not_found`. Гость — `login_required`.

```prisma
model Highlight {
  id        String           @id @default(uuid(7))
  ownerId   String
  name      String
  createdAt DateTime         @default(now())
  stories   HighlightStory[]
}

model HighlightStory {
  highlightId String
  storyId     String
  addedAt     DateTime @default(now())
  @@id([highlightId, storyId])
}
```

## Files
```
backend/
  prisma/schema.prisma, migrations/20261226230000_archive_highlights/
  src/app.ts
  src/routes/       archive.routes.ts  highlight.routes.ts
  src/controllers/  archive.controller.ts  highlight.controller.ts
  src/services/     archive.service.ts  highlight.service.ts
                    story.service.ts  storyView.service.ts  storyComment.service.ts
  src/validation/   archive.schema.ts  highlight.schema.ts
  test/             archive.test.ts  highlights.test.ts  archiveFiles.test.ts  stories.ts
web/                 T6–T7, сейчас не начинаем
```

Не входят в эту фичу: меню, `profile-view.tsx`, `profile-header.tsx`, лента, поиск, чаты, уведомления.

## Tasks
Сервер:
- [x] T1 — Таблицы Highlights; архив читает свои истёкшие Stories и удалённые публикации · AC: 016-AC1, 016-AC2, 016-AC4, 016-AC7, 016-AC8, 016-AC9, 016-AC26, 016-AC30, 016-AC31 · files: backend/prisma/schema.prisma, backend/prisma/migrations, backend/src/app.ts, backend/src/routes/archive.routes.ts, backend/src/controllers/archive.controller.ts, backend/src/services/archive.service.ts, backend/src/validation/archive.schema.ts, backend/test/archive.test.ts
- [x] T2 — Вернуть публикацию с лайками и комментариями; стереть навсегда · AC: 016-AC5, 016-AC6, 016-AC7, 016-AC9, 016-AC27, 016-AC28 · files: backend/src/routes/archive.routes.ts, backend/src/controllers/archive.controller.ts, backend/src/services/archive.service.ts, backend/src/services/story.service.ts, backend/test/archive.test.ts
- [x] T3 — Создать Highlight, назвать, добавить и убрать Stories, удалить папку; обложка — первая Story · AC: 016-AC10, 016-AC11, 016-AC12, 016-AC13, 016-AC14, 016-AC15, 016-AC19, 016-AC35, 016-AC36, 016-AC37, 016-AC38, 016-AC39, 016-AC42 · files: backend/src/app.ts, backend/src/routes/highlight.routes.ts, backend/src/controllers/highlight.controller.ts, backend/src/services/highlight.service.ts, backend/src/services/story.service.ts, backend/src/validation/highlight.schema.ts, backend/test/highlights.test.ts, backend/test/stories.ts
- [x] T4 — Кто видит Highlights: `openTo`, гость, чужая папка; просмотр, лайки, комментарии, чат · AC: 016-AC16, 016-AC18, 016-AC19, 016-AC32, 016-AC33, 016-AC34, 016-AC41 · files: backend/src/services/highlight.service.ts, backend/src/services/story.service.ts, backend/src/services/storyView.service.ts, backend/src/services/storyComment.service.ts, backend/test/highlights.test.ts
- [x] T5 — Уборка не стирает файлы архива и Highlights · AC: 016-AC20 · files: backend/src/services/photo.service.ts, backend/src/services/storyFile.service.ts, backend/src/services/reelFile.service.ts, backend/test/archiveFiles.test.ts

Сайт:
- [x] T6 — Страница архива: списки, возврат, стирание, пустой экран, ошибки, гость · AC: 016-AC1, 016-AC3, 016-AC5, 016-AC6, 016-AC21, 016-AC23, 016-AC24, 016-AC25, 016-AC26, 016-AC29, 016-AC40 · files: web/src/proxy.ts, web/src/app/(main)/archive/page.tsx, web/src/features/archive, web/src/shared/lib/i18n/en.ts, web/src/shared/lib/i18n/ru.ts, web/e2e/archive.spec.ts
- [x] T7 — Готовый ряд Highlights, создание, название, состав, удаление; в профиль не ставить · AC: 016-AC10, 016-AC11, 016-AC12, 016-AC13, 016-AC15, 016-AC17, 016-AC22, 016-AC23, 016-AC24, 016-AC25, 016-AC40 · files: web/src/features/highlights, web/src/app/(main)/highlights/[id]/page.tsx, web/src/shared/lib/i18n/en.ts, web/src/shared/lib/i18n/ru.ts, web/e2e/highlights.spec.ts

Задачи T6 и T7 сейчас не начинаются: общий код сильно изменился, сначала нужна новая версия. Браузерные тесты не запускать: порты заняты.

## Coverage matrix
| AC | Task | Proven by |
|---|---|---|
| 016-AC1 | T1, T6 | integration: свои истёкшие Stories и удалённые публикации; e2e: страница архива |
| 016-AC2 | T1 | integration: чужой архив не отдаётся |
| 016-AC3 | T6 | e2e: гость видит вход, после входа архив |
| 016-AC4 | T1 | integration: без сессии `login_required` |
| 016-AC5 | T2, T6 | integration: публикация снова доступна, лайки и комментарии на месте |
| 016-AC6 | T2, T6 | integration: после стирания публикации и файлов нет |
| 016-AC7 | T1, T2 | integration: без действия владельца запись остаётся в архиве |
| 016-AC8 | T1 | integration: ссылка на 15 минут только владельцу |
| 016-AC9 | T1, T2 | integration: чужой номер ничего не меняет |
| 016-AC10 | T3, T7 | integration и e2e: папка с названием |
| 016-AC11 | T3, T7 | integration: активная Story и Story из архива |
| 016-AC12 | T3, T7 | integration: Story убрана из папки и осталась в архиве |
| 016-AC13 | T3, T7 | integration: папки нет, Stories на месте |
| 016-AC14 | T3 | integration: после 24 часов Story, лайки и комментарии в папке |
| 016-AC15 | T3, T7 | integration: обложка — первая добавленная Story |
| 016-AC16 | T4 | integration: открытый аккаунт, подписчик, посторонний закрытого |
| 016-AC17 | T7 | e2e: гость видит вход |
| 016-AC18 | T4 | integration: без сессии `login_required` |
| 016-AC19 | T3, T4 | integration: чужая папка не меняется |
| 016-AC20 | T5 | integration: после уборки файлы архива и Highlights на месте |
| 016-AC21 | T6 | e2e: страница архива |
| 016-AC22 | T7 | e2e: ряд Highlights рисуется из своей папки, профиль не менялся |
| 016-AC23 | T6, T7 | e2e: отправка с `type="submit"` |
| 016-AC24 | T6, T7 | unit: тексты; e2e: оба языка |
| 016-AC25 | T6, T7 | e2e: ошибка и «Повторить», введённое на месте |
| 016-AC26 | T1, T6 | integration: три списка, сначала новые, есть картинка |
| 016-AC27 | T2 | integration: прежняя дата и репосты |
| 016-AC28 | T2 | integration: истёкшая Story стёрта, возврата нет |
| 016-AC29 | T6 | e2e: вопрос только перед стиранием |
| 016-AC30 | T1 | integration: часть из 12 |
| 016-AC31 | T1 | integration: в архиве только фото и видео Stories |
| 016-AC32 | T4 | integration: ссылки Highlights после просмотра |
| 016-AC33 | T4 | integration: после 24 часов комментарии видны, новый лайк отказ |
| 016-AC34 | T4 | integration: автор видит зрителей истёкшей Story |
| 016-AC35 | T3 | integration: удалённая Story пропала из папки |
| 016-AC36 | T3 | integration: одна Story в двух папках |
| 016-AC37 | T3 | integration: переименование и правила имени |
| 016-AC38 | T3 | integration: 101-я папка и 101-я Story отказ |
| 016-AC39 | T3 | integration: пустую папку не создать, последняя Story удаляет папку |
| 016-AC40 | T6, T7 | e2e: адреса `/archive` и `/highlights/<id>` |
| 016-AC41 | T4 | integration: Story из Highlights открывается из чата после 24 часов |
| 016-AC42 | T3 | integration: части по 20 и 21-я папка за час |

## Risks
- 010 сейчас не отдаёт истёкшую Story даже автору (010-AC96). Архив и Highlights открывают её отдельными запросами, обычный просмотр не расширяется.
- Удаление активной Story отвязывает файлы. Если Story лежит в Highlights, T3 убирает её из папок вместе с удалением.
- В этой копии нет `backend/.env`. Тесты пишут в базу с суффиксом `_test`.
- Общие порты: браузерные тесты не запускаем.

## Log
- 2026-12-26 — created as draft, together with the spec. Code is not started.
- 2026-12-26 — ответы автора внесены в черновик плана. Миграция `20261226230000`. T6–T7 ждут новую общую версию.
- 2026-12-27 — T1–T7 сделаны до записи об утверждении, слиты в общую ветку (`9f31dd0`). Автор утвердил в чате: «Утверждаю 016».
- 2026-12-29 — AC33 и AC34 доделаны на сайте (`ca18e07`): автор ответил в чате тимлида «Да, доделать». Файлы стёртой публикации ждут уборки, если хранилище не ответило (`60ef487`).
