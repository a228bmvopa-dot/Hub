# AI_TASKS — Очередь задач ServerForge Hub

## Не трогать
- Поиск Modrinth и CurseForge без API-ключей (`api.curse.tools` и `api.modrinth.com`) — не добавлять запросы ключей.
- Десктопное оформление в стиле Modrinth (без рекламы, без правой панели телеметрии, без `:25565` в шапке сервера, только русский язык).
- Безопасные заглушки WebSocket в `/@vite/client` внутри `server.ts` (иначе появляются ошибки в консоли и падает `vite-plugin-pwa`).

## Приоритет 1
- [x] Собрать установщик Windows `.exe` (`dist-electron/ServerForge-Setup-1.1.1.exe`, 154 МБ, без портативной версии) через Wine-free `build/installer.nsi` (`npm run dist:win`).
- [ ] Собрать Android APK (`dist-apk/ServerForge-v1.1.1-debug.apk`) в окружении с JDK 21 и Android SDK (`npm run build:apk`) — в текущем контейнере gVisor установка SDK через `sdkmanager` зависает по таймауту.

## Приоритет 2
- (пусто)

## Приоритет 3
- (пусто)

## Потом
- [ ] Добавить отдельный переключатель «Показать снапшоты» в выборе версий Minecraft.

## Долгий ящик
- (пусто)
