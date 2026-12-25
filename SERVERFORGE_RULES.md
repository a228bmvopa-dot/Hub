# SERVERFORGE_RULES — Правила проекта ServerForge Hub

> Дополняет общие правила из `PROJECT_RULES.md`. При конфликте приоритет выше у `PROJECT_RULES.md`.

## 1. Жёсткие продуктовые правила
1. **Без API-ключей:** никогда не предлагать, не требовать и не добавлять в интерфейс ввод `CURSEFORGE_API_KEY` или любых других ключей. Поиск CurseForge работает через keyless-эндпоинт `https://api.curse.tools/v1/cf`, поиск Modrinth — напрямую.
2. **Оформление:** тёмный стиль Modrinth. На десктопе (`1440×900`) — без рекламы, без правой панели телеметрии, без `:25565` в шапке сервера, язык интерфейса — только русский.
3. **Мобильный вид (`390×844`):** `0px` горизонтальной прокрутки, удобные кнопки (`>= 44px`), нижняя навигация, синхронизация ПК ↔ телефон в реальном времени (SSE + REST).
4. **Ошибки:** уведомления об ошибках остаются на экране, пока пользователь сам их не закроет.

## 2. Версионирование и сборки
- **Единый источник версии:** поле `"version"` в `package.json` (меняется командой `npm run version:set -- <x.y.z>`).
- **Синхронизация версий:**
  - Android APK (`android/app/build.gradle`) читает `package.json` автоматически: задаёт `versionName`, считает `versionCode` и переименовывает файл в `ServerForge-v<version>.apk` (release) / `ServerForge-v<version>-debug.apk` (debug).
  - Windows installer (`electron-builder.json`) использует `ServerForge-Setup-${version}.exe`.
- **Сборки:**
  - Web: `npm run build`
  - Android APK: `timeout 600 npm run build:apk` (результат копируется в `dist-apk/`)
  - Windows EXE: `npm run dist:win` (требует восстановления отсутствующего `build/installer.nsh`)

## 3. Среда разработки (AI Studio / прокси)
- В `server.ts` в dev-режиме WebSocket/HMR Vite отключены (`hmr: false`, `ws: false`, `watch: null`), а клиент `/@vite/client` пропатчен на безопасные заглушки для `connect`/`disconnect`/`send`, чтобы не было ошибок `WebSocket closed without opened` и `Cannot read properties of undefined (reading 'send')` за обратным прокси.
