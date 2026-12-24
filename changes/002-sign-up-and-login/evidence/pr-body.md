# 002 — Регистрация и вход

## Что и зачем
Человек создаёт аккаунт по почте, имени пользователя и паролю, входит и выходит. Без входа разделы закрыты. Язык и тема хранятся в аккаунте и одинаковы на всех устройствах.

| Вход | Регистрация | Меню «Ещё» |
|---|---|---|
| ![Вход](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC1.png?raw=true) | ![Регистрация](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/register-1280.png?raw=true) | ![Меню «Ещё»](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC38.png?raw=true) |

## Как
- Сессия хранится в базе, в браузере только случайный ключ в cookie `HttpOnly`. Сессия живёт 30 дней без посещений (`docs/adr/0005`).
- Вход проверяется дважды: `proxy.ts` не показывает разделы гостю, сервер не отдаёт данные без сессии (`docs/adr/0006`).
- Пароли хранятся как argon2id. Поля проверяет Zod на сайте и на сервере.
- 5 неверных паролей на логин с одного IP и 20 на IP закрывают вход на 15 минут. Счётчики лежат в памяти сервера (`docs/adr/0007`).
- Чужой сайт не может отправить изменяющий запрос от имени пользователя.

## Критерии
Все 76 проходят. Таблица по каждому: `changes/002-sign-up-and-login/evidence.md`.

| Критерии | О чём | Статус | Скриншоты |
|---|---|---|---|
| AC1–AC10, AC71, AC72 | гость, экраны входа и регистрации | ✅ | [AC1](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC1.png), [AC3](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC3.png), [AC4](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC4.png), [AC5](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC5.png), [AC7](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC7.png), [AC8](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC8.png), [AC9](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC9.png), [AC10](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC10.png), [AC71](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC71.png), [AC72](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC72.png) |
| AC11–AC20 | регистрация | ✅ | [AC11](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC11.png), [AC12](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC12.png), [AC13](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC13.png), [AC15](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC15.png), [AC16](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC16.png), [AC17](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC17.png), [AC20](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC20.png) |
| AC21–AC34, AC66, AC69, AC70, AC73 | вход, сессия, выход | ✅ | [AC21](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC21.png), [AC23](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC23.png), [AC24](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC24.png), [AC25](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC25.png), [AC28](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC28.png), [AC31](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC31.png), [AC32](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC32.png), [AC33](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC33.png), [AC34](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC34.png), [AC66](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC66.png), [AC69](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC69.png), [AC73](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC73.png) |
| AC35–AC38 | меню «Ещё» | ✅ | [AC35](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC35.png), [AC36](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC36.png), [AC37](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC37.png), [AC38](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC38.png) |
| AC39–AC43 | язык и тема в аккаунте | ✅ | [AC39](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC39.png), [AC40](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC40.png), [AC41](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC41.png), [AC42](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC42.png), [AC43](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC43.png) |
| AC44–AC47, AC68 | ошибки форм | ✅ | [AC44](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC44.png), [AC45](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC45.png), [AC46](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC46.png), [AC47](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC47.png), [AC68](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC68.png) |
| AC48–AC55, AC75, AC76 | защита сессии, пароля и чужих данных | ✅ | тесты |
| AC56–AC65, AC67, AC74 | ограничения попыток | ✅ | [AC57](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC57.png), [AC63](https://github.com/mrurazaliev/insta-clone/blob/work/2026-12-23-002-sign-up-and-login/changes/002-sign-up-and-login/evidence/002-AC63.png) |

Тесты: сервер 152/152, сайт 64/64, браузер 119/119. Типы и правила кода без ошибок.

## Отклонения и не сделано
- Не сделано: ничего.
- Ревью нашло три ошибки, повторное ревью ещё две в исправлениях. Все пять исправлены. Последние два исправления и упрощение кода после них проверены тестами, но не отдельным ревью.
- Необязательные замечания и изменённые тесты перечислены в `evidence.md`.
- Подтверждение почты кодом войдёт в фичу 013.

## Как проверить руками
1. В `backend`: `npm install`, `npm run migrate`, `npm run dev`. Файл `.env` описан в `README.md`.
2. В `web`: `npm install`, `npm run dev`.
3. Открыть http://localhost:3000/reels без входа: появится экран входа.
4. Зарегистрироваться, выбрать в «Ещё» русский язык и тёмную тему, выйти.
5. Войти в другом браузере: язык и тема те же.
6. Ввести неверный пароль 5 раз: шестая попытка покажет, через сколько минут можно войти.

## Риски
- До публикации в интернет нужно настроить `TRUST_PROXY` и закрыть прямой доступ к серверу (фича 003). Без этого ограничения по IP работают неверно.
- Счётчики попыток обнуляются при перезапуске сервера.
- Браузерные тесты идут только в Chromium.

## Файлы
- `backend/prisma` — таблицы аккаунтов и сессий, миграция
- `backend/src` — регистрация, вход, сессии, аккаунт, ограничения; `backend/test` — тесты
- `web/src/proxy.ts`, `web/src/app/(auth)`, `web/src/features/auth` — экраны и проверка входа
- `web/src/shared` — меню «Ещё», поля, запросы к серверу
- `web/e2e`, `web/test` — тесты сайта
- `docs/adr/0005`–`0007`, `changes/002-sign-up-and-login` — решения, требования, доказательства

🤖 Generated with [Claude Code](https://claude.com/claude-code)
