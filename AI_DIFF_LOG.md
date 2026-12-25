# AI_DIFF_LOG — Журнал последних 3 версий

## 1.1.1 — 2026-12-24 — `PATCH`
- **Файлы:** `package.json`, `.env.electron`, `electron-builder.json`, `build/installer.nsi`, `server.ts`, `src/utils/platform.ts`, `src/components/DownloadAppModal.tsx`, `src/components/TopBar.tsx`, `src/App.tsx`
- **Суть:** Добавлена кнопка **«Скачать»** в верхней панели и модальное окно `DownloadAppModal` (Windows `.exe` и Android `.apk`, реальная проверка и раздача файлов через `/api/app/downloads` и `/api/app/download/:target`, команды сборки с копированием, если файл ещё не собран). Кнопка скрыта и отключена в Electron-версии (`.env.electron` + `vite build --mode electron` + проверка `window.serverForgeDesktop.isDesktop` и `User-Agent`). Установлены `electron` и `electron-builder`, добавлен Wine-free NSIS-скрипт `build/installer.nsi` и собран `dist-electron/ServerForge-Setup-1.1.1.exe` (154 МБ).
- **Проверка:** `compile_applet` — ок, `lint_applet` (`tsc --noEmit`) — 0 ошибок, `GET /api/app/download/win` — HTTP `200` (`161229037` байт, `attachment`), `GET /` — HTTP `200`. Android APK (`1.1.1`) не собран: в gVisor-контейнере зависает `sdkmanager`.

## 1.1.0 — 2026-12-24 — `MINOR`
- **Файлы:** `package.json`, `server.ts`, `electron/main.cjs`, `electron-builder.json`, `src/index.css`, `src/App.tsx`, `src/types/server.ts`, `src/utils/serverLogic.ts`, `src/utils/serverLogic.test.ts`, `src/utils/hubSync.ts`, `src/utils/catalogApi.ts`, `src/components/CreateServerModal.tsx`, `src/components/ModCatalogView.tsx`, `src/components/ConsoleTab.tsx`, `src/components/ServerView.tsx`, `src/components/MonitoringAllView.tsx`
- **Суть:** Реализован релиз `1.1.0`: EULA-окно (`Да`/`Нет`), Java-проверка и автоустановка Temurin JDK, автоскачивание ядер `.jar`, реальный запуск Java-процесса, `0% / 0 МБ` для остановленных серверов, `0 МБ` мир у новых, история запусков, полный `server.properties`, глобальный акцентный цвет, полный список релизов Mojang, скрытие «Моды» для Vanilla, мини-проводник «Файлы», вкладка «Управление», подвкладки «Доступ» (Wi-Fi / Radmin VPN / PlayIt.gg), скользящая пагинация каталога (сверху и снизу) + `Вид: 10/20/50` + объединение Modrinth+CurseForge + буквенная заглушка, встроенный Express-бэкенд в Electron.
- **Проверка:** автотесты `serverLogic.test.ts` — 20/20, `npm run build` / `npm run build:server` — ок, `npm run lint` — 0 ошибок, Playwright (`1440×900` и `390×844`) — 0 ошибок, `0px` горизонтального скролла.

## 1.0.0 — 2026-12-24 — `PATCH`
- **Файлы:** `server.ts`
- **Суть:** Сделаны безопасные заглушки для отключённого WebSocket-транспорта Vite (`connect`, `disconnect`, `send`, `ws?.send`), чтобы устранить `TypeError: Cannot read properties of undefined (reading 'send')` при инициализации `vite-plugin-pwa`.
- **Проверка:** `npm run build` — ок, `npm run lint` — ок, проверка в браузере (Playwright) — 0 ошибок и 0 предупреждений.
