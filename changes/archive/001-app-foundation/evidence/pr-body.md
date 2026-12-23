# 001 — Основа: меню, два языка, две темы, пустые экраны и ошибки

## Что и зачем
Общая основа сайта и сервера, на которой дальше делаются все фичи. Человек видит меню из семи разделов, выбирает язык и тему и всегда понимает, что происходит: загрузка, пусто, ошибка или нет интернета.

| Компьютер | Телефон | Тёмная тема |
|---|---|---|
| ![Широкий экран](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC6.png?raw=true) | ![Телефон](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC4.png?raw=true) | ![Тёмная тема](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC16.png?raw=true) |

## Как
- Сервер: Express, TypeScript, Prisma 7, PostgreSQL. Пока один адрес, `GET /api/health`.
- Сайт: Next.js, Tailwind, shadcn/ui, RTK Query. Браузер обращается к `/api` на самом сайте, а сайт передаёт запрос серверу.
- Язык и тема хранятся в cookie, поэтому верны с первого показа страницы.
- Решения записаны в `docs/adr/0001`–`0004` и в `changes/001-app-foundation/plan.md`.

## Критерии
Все 40 проходят. Полная таблица: `changes/001-app-foundation/evidence.md`.

| Критерии | О чём | Статус | Скриншоты |
|---|---|---|---|
| AC1–AC8 | меню и ширина экрана | ✅ | [AC1](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC1.png), [AC3](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC3.png), [AC4](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC4.png), [AC5](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC5.png), [AC6](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC6.png), [AC7-360](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC7-360.png), [AC7-1920](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC7-1920.png) |
| AC9–AC12 | языки | ✅ | [AC9](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC9.png), [AC10](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC10.png), [AC11](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC11.png) |
| AC13–AC16 | темы и контраст | ✅ | [AC13](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC13.png), [AC14](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC14.png), [AC15](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC15.png), [AC16](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC16.png) |
| AC17–AC21 | загрузка, пустые экраны, ошибки | ✅ | [AC17](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC17.png), [AC18-home](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC18-home.png), [AC19](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC19.png), [AC20](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC20.png), [AC21](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC21.png) |
| AC22–AC25 | нет интернета | ✅ | [AC22](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC22.png), [AC23](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC23.png), [AC24](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC24.png), [AC25](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC25.png) |
| AC26–AC29 | нет страницы, поломка раздела | ✅ | [AC26](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC26.png), [AC27](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC27.png), [AC28](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC28.png), [AC29](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-001-app-foundation/changes/001-app-foundation/evidence/001-AC29.png) |
| AC30–AC31 | база пропала и вернулась | ✅ | тесты |
| AC32–AC40 | защита и ответы сервера | ✅ | тесты и запросы |

Тесты: сервер 25/25, сайт 17/17, браузер 36/36. Типы и правила кода без ошибок.

## Отклонения и не сделано
- Не сделано: ничего.
- Ревью нашло четыре ошибки, все исправлены. Необязательные замечания перечислены в `evidence.md`.
- Изменённые после тесты: AC5, AC6, AC16, AC35. Причины там же.

## Как проверить руками
1. Создать базу `insta_clone` и файл `backend/.env` (что в нём, написано в `README.md`).
2. `npm --prefix backend install`, затем `npm --prefix backend run dev`.
3. `npm --prefix web install`, затем `npm --prefix web run dev`.
4. Открыть http://localhost:3000, пройти по разделам, сменить язык и тему, сузить окно.
5. Остановить сервер и обновить страницу: появится ошибка загрузки и «Try again».

## Риски
- Сайт нельзя выкладывать в интернет до входа (фича 002).
- `npm audit` показывает 4 серьёзных замечания в инструменте командной строки Prisma; исправление требует Prisma 8.
- Поведение без интернета использует экспериментальную настройку Next.js `useOffline`.

## Файлы
- `backend/` — сервер и его тесты
- `web/src/app`, `web/src/shared`, `web/src/proxy.ts` — сайт
- `web/e2e`, `web/test` — тесты сайта
- `changes/001-app-foundation`, `tz/` — требования, план, доказательства

🤖 Generated with [Claude Code](https://claude.com/claude-code)
