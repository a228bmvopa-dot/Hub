export const APP_NAME = 'ServerForge Hub';
export const APP_VERSION = '1.1.3';
export const APP_RELEASE_DATE = '2026-12-25';

export interface AppReleaseNote {
  version: string;
  date: string;
  changes: string[];
}

export const APP_CHANGELOG: AppReleaseNote[] = [
  {
    version: '1.1.3',
    date: '2026-12-25',
    changes: [
      'Запуск без GUI: -Djava.awt.headless=true, nogui (без --) и windowsHide: true',
      'Устранены лаги сервера: батчинг логов и записи на диск, безопасные G1GC-флаги',
      'Поддержка старых версий Minecraft (в т.ч. 1.2.5): классический server.properties и строгая Java 8',
      'Полный экспорт диагностики и логов приложения в Настройках → Решение проблем',
      'Установщик Windows: выбор «1. Обновить» / «2. Переустановить» с сохранением серверов и миров',
      'Загрузка установщика с SHA-256, паузой/повтором и автосбросом устаревшего кэша IndexedDB',
    ],
  },
  {
    version: '1.1.2',
    date: '2026-12-25',
    changes: [
      'Чанковая загрузка установщика (4 МБ) с проверкой заголовка MZ/PK',
      'Удалён спам [Monitor/INFO] из журнала сервера',
      'Автоустановка зависимостей модов и предупреждения о перезагрузке',
    ],
  },
];
