# AI_MEMORY — ServerForge Hub

## Паспорт проекта
- **Название:** ServerForge Hub
- **Назначение:** локальный хаб для создания, запуска и управления серверами Minecraft с ПК и телефона (PWA + Android Capacitor APK + Electron Windows)
- **Текущая версия:** `1.1.1` (источник истины — `package.json`)
- **Стек:** React 19, Vite 8, TypeScript 7, Tailwind CSS 4, Express, Capacitor 7 (Android), Electron Builder (Windows)

## Команды проверки и сборки
- Тесты: `npx --yes tsx --test src/utils/serverLogic.test.ts`
- Проверка типов: `npm run lint` (`tsc --noEmit`)
- Сборка веба: `npm run build`
- Смена версии: `npm run version:set -- <major.minor.patch>`
- Сборка бэкенда: `npm run build:server` (итог: `dist-server/server.mjs`)
- Сборка APK: `timeout 600 npm run build:apk` (итог: `dist-apk/ServerForge-v<version>-debug.apk`)
- Сборка EXE: `npm run dist:win` (итог: `dist-electron/ServerForge-Setup-<version>.exe`)

## Жёсткие границы
- Без пользовательских API-ключей (Modrinth + keyless CurseForge через `api.curse.tools`).
- Не хранить секреты в коде, UI или файлах памяти.
- В dev-режиме `server.ts` отключает Vite WS/HMR и глушит клиентский `wsTransport`, сохраняя работу `vite-plugin-pwa`.

## Карта ключевых файлов
| Файл | Что делает |
| --- | --- |
| `PROJECT_RULES.md` | Общие правила работы с ИИ |
| `SERVERFORGE_RULES.md` | Правила конкретного проекта ServerForge Hub |
| `AI_TASKS.md` | Очередь задач по приоритетам и список «Не трогать» |
| `AI_DIFF_LOG.md` | Журнал последних 3 версий изменений |
| `package.json` | Единый источник версии (`1.1.1`), зависимости и npm-скрипты |
| `server.ts` | Express-сервер, прокси каталогов Modrinth/CurseForge (кэш 120 с), версии Mojang, автоскачивание ядер и Temurin Java, реальный Java runner, SSE-дедупликация по `clientId`, мини-проводник файлов, раздача EXE/APK (`/api/app/downloads`), патч `/@vite/client` |
| `vite.config.ts` | Конфигурация Vite 8, Tailwind, `vite-plugin-pwa` |
| `capacitor.config.json` | Конфиг Capacitor 7 для Android APK (`cleartext`, `allowMixedContent`) |
| `android/app/build.gradle` | Читает версию из `package.json`, вычисляет `versionCode`, переименовывает APK |
| `android/app/src/main/AndroidManifest.xml` | Манифест Android (`usesCleartextTraffic="true"` для локальной сети) |
| `electron-builder.json` | Конфиг сборки Windows `.exe` (`ServerForge-Setup-${version}.exe`, `script: build/installer.nsi`, `warningsAsErrors: false`) |
| `build/installer.nsi` | Собственный NSIS-установщик (`Nsis7z::ExtractWithDetails`, русский/английский MUI2) без зависимости от Wine на Linux |
| `scripts/set-version.mjs` | Обновление `version` в `package.json` с предпросмотром имён APK/EXE |
| `scripts/build-apk.mjs` | Сборка `dist` + `cap sync android` + Gradle APK в `dist-apk/` |
| `src/App.tsx` | Главный контейнер, роутинг видов, синхронизация SSE ↔ состояние |
| `src/utils/hubSync.ts` | Логика синхронизации ПК ↔ телефон и REST-клиент хаба |
| `src/utils/catalogApi.ts` | Запросы к серверным маршрутам каталога Modrinth/CurseForge |
| `src/utils/catalogAdapters.ts` | Преобразование данных каталогов в формат UI |
| `src/utils/serverLogic.ts` | Чистая логика серверов, фильтрация логов, обработка консольных команд |
| `src/utils/serverLogic.test.ts` | Модульные тесты `node:test` для чистой логики |
| `src/utils/usePWAInstall.ts` | Хук установки PWA на телефон |
| `src/components/TopBar.tsx` | Верхняя панель, навигация и кнопка «С телефона / QR» |
| `src/components/LeftRail.tsx` | Левая панель серверов и навигации (десктоп) |
| `src/components/MobileBottomNav.tsx` | Нижняя панель навигации на телефоне |
| `src/components/MobileServersSheet.tsx` | Выдвижной список серверов и быстрые действия для телефона |
| `src/components/MobileConnectModal.tsx` | QR-код и ссылки подключения телефона к хабу |
| `electron/main.cjs` | Главный процесс Electron со встроенным запуском `dist-server/server.mjs` через `ELECTRON_RUN_AS_NODE=1` |
| `src/components/ServerView.tsx` | Карточка сервера: контент, мини-проводник файлов, миры, мониторинг с историей запусков, журнал, доступ (Wi-Fi / Radmin VPN / PlayIt.gg), управление игроками |
| `src/components/ConsoleTab.tsx` | Консоль, фильтры логов и быстрые команды |
| `src/components/MonitoringAllView.tsx` | Общий мониторинг всех серверов |
| `src/components/ModCatalogView.tsx` | Каталог модов/сборок/ресурспаков (Modrinth + CurseForge) |
| `src/components/HubSettingsView.tsx` | Настройки хаба, тема, акцент, PWA и QR |
| `src/components/ServerSettingsModal.tsx` | Настройки отдельного сервера |
| `src/components/ErrorToastStack.tsx` | Незакрывающиеся автоматически уведомления об ошибках |
