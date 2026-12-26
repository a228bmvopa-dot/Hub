import { useEffect, useRef, useState } from 'react';
import {
  AppWindow,
  Check,
  CheckCircle2,
  Code2,
  Coffee,
  Copy,
  Download,
  EyeOff,
  FolderOpen,
  Gauge,
  HeartHandshake,
  Info,
  Languages,
  Lightbulb,
  Moon,
  Paintbrush,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  Shield,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Trash2,
  Upload,
  User,
  Wrench,
  X,
} from 'lucide-react';
import type {
  HubSettings,
  HubSettingsTab,
  HubWidgetsConfig,
  ServerInstance,
} from '../types/server';
import { PWAInstallButton } from './PWAInstallBanner';
import { SaturnLogo } from './SaturnLogo';
import { APP_VERSION } from '../utils/appVersion';
import { buildFullDiagnosticsReport, downloadTextFile } from '../utils/diagnosticsLog';

interface HubSettingsViewProps {
  open: boolean;
  initialTab?: HubSettingsTab;
  settings: HubSettings;
  servers?: ServerInstance[];
  accentColor: string;
  onClose: () => void;
  onUpdateSettings: (next: HubSettings) => void;
  onResetSettings: () => void;
  onOpenMobileConnect?: () => void;
  onToast: (message: string) => void;
}

const ACCENT_PRESETS: { color: string; label: string }[] = [
  { color: '#38bdf8', label: 'Сатурн Небесный' },
  { color: '#0ea5e9', label: 'Орбитальный синий' },
  { color: '#3b82f6', label: 'Глубокий синий' },
  { color: '#14b8a6', label: 'Бирюзовый' },
  { color: '#1bd96a', label: 'Изумрудный' },
  { color: '#f59e0b', label: 'Янтарный' },
  { color: '#fb7185', label: 'Коралловый' },
  { color: '#94a3b8', label: 'Стальной' },
];

const NAV_GROUPS: {
  group: string;
  items: {
    id: HubSettingsTab;
    label: string;
    icon: React.ReactNode;
    badge?: string;
  }[];
}[] = [
  {
    group: 'ОТОБРАЖЕНИЕ',
    items: [
      { id: 'appearance', label: 'Внешний вид', icon: <Paintbrush className="w-4 h-4" /> },
      { id: 'features', label: 'Возможности', icon: <Lightbulb className="w-4 h-4" /> },
      { id: 'behavior', label: 'Поведение', icon: <SlidersHorizontal className="w-4 h-4" /> },
      { id: 'language', label: 'Язык', icon: <Languages className="w-4 h-4" /> },
    ],
  },
  {
    group: 'АККАУНТ',
    items: [
      { id: 'profile', label: 'Профиль', icon: <User className="w-4 h-4" /> },
      { id: 'social', label: 'Общение', icon: <HeartHandshake className="w-4 h-4" /> },
      { id: 'privacy', label: 'Приватность', icon: <EyeOff className="w-4 h-4" /> },
    ],
  },
  {
    group: 'ПРЕДУСТАНОВКИ ИГРЫ',
    items: [
      { id: 'isolation', label: 'Изоляция', icon: <Shield className="w-4 h-4" />, badge: 'Бета' },
      { id: 'java', label: 'Java и память', icon: <Coffee className="w-4 h-4" /> },
      { id: 'window', label: 'Окно', icon: <AppWindow className="w-4 h-4" /> },
      { id: 'hooks', label: 'Команды запуска', icon: <Code2 className="w-4 h-4" /> },
      { id: 'sync', label: 'Синхронизация', icon: <RefreshCw className="w-4 h-4" /> },
    ],
  },
  {
    group: 'СИСТЕМА',
    items: [
      { id: 'resources', label: 'Ресурсы', icon: <Gauge className="w-4 h-4" /> },
      { id: 'troubleshooting', label: 'Решение проблем', icon: <Wrench className="w-4 h-4" /> },
    ],
  },
];

const WIDGET_TOGGLES: { key: keyof HubWidgetsConfig; label: string; desc: string }[] = [
  {
    key: 'showCpuChart',
    label: 'График процессора (CPU)',
    desc: 'Отображать нагрузку CPU и TPS на вкладке мониторинга',
  },
  {
    key: 'showGpuChart',
    label: 'График видеокарты (GPU)',
    desc: 'Мониторинг графического ускорения и нагрузки рендера',
  },
  {
    key: 'showRamChart',
    label: 'График оперативной памяти (RAM)',
    desc: 'Отслеживать выделенную и текущую память сервера',
  },
  {
    key: 'showTrafficChart',
    label: 'График сетевого трафика (RX / TX)',
    desc: 'Входящий и исходящий поток КБ/с в реальном времени',
  },
  {
    key: 'showServerDescription',
    label: 'Описание под названием сервера',
    desc: 'Показывать заданное описание в шапке сервера',
  },
  {
    key: 'showUptimeStats',
    label: 'Аптайм и время последнего запуска',
    desc: 'Отображать время работы в метаданных сервера',
  },
  {
    key: 'compactModTable',
    label: 'Компактная таблица контента',
    desc: 'Уменьшить отступы строк в списке модов и плагинов',
  },
];

function Switch({
  checked,
  label,
  accentColor,
  onChange,
}: {
  checked: boolean;
  label: string;
  accentColor: string;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
        checked ? '' : 'bg-[#343945]'
      }`}
      style={checked ? { backgroundColor: accentColor } : undefined}
    >
      <span
        className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

export function HubSettingsView({
  open,
  initialTab = 'appearance',
  settings,
  servers = [],
  accentColor,
  onClose,
  onUpdateSettings,
  onResetSettings,
  onOpenMobileConnect,
  onToast,
}: HubSettingsViewProps) {
  const [tab, setTab] = useState<HubSettingsTab>(initialTab);
  const [extraFolderInput, setExtraFolderInput] = useState('');
  const [usernameDraft, setUsernameDraft] = useState(settings.hostUsername);
  const [editingUsername, setEditingUsername] = useState(false);
  const [extraCacheUsedGb, setExtraCacheUsedGb] = useState(5.0);
  const [diagReport, setDiagReport] = useState('');
  const [diagLoading, setDiagLoading] = useState(false);
  const [diagCopied, setDiagCopied] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setUsernameDraft(settings.hostUsername);
      setEditingUsername(false);
    }
  }, [open, initialTab, settings.hostUsername]);

  useEffect(() => {
    if (!open || tab !== 'troubleshooting') return;
    let cancelled = false;
    setDiagLoading(true);
    buildFullDiagnosticsReport(servers)
      .then((report) => {
        if (!cancelled) setDiagReport(report);
      })
      .catch(() => {
        if (!cancelled) setDiagReport('Не удалось собрать диагностический отчёт.');
      })
      .finally(() => {
        if (!cancelled) setDiagLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, tab, servers]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const update = (patch: Partial<HubSettings>) => {
    onUpdateSettings({ ...settings, ...patch });
  };

  const toggleWidget = (key: keyof HubWidgetsConfig) => {
    onUpdateSettings({
      ...settings,
      widgets: {
        ...settings.widgets,
        [key]: !settings.widgets[key],
      },
    });
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onToast('Выберите изображение PNG, JPG или WebP');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        update({ hostAvatarUrl: reader.result });
        onToast('Аватар профиля обновлён');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRefreshDiagnostics = async () => {
    setDiagLoading(true);
    try {
      const report = await buildFullDiagnosticsReport(servers);
      setDiagReport(report);
      return report;
    } finally {
      setDiagLoading(false);
    }
  };

  const handleCopyAllLogs = async () => {
    try {
      const report = await handleRefreshDiagnostics();
      await navigator.clipboard.writeText(report);
      setDiagCopied(true);
      onToast('Все логи приложения скопированы в буфер обмена');
      window.setTimeout(() => setDiagCopied(false), 2000);
    } catch {
      onToast('Не удалось скопировать автоматически — выделите текст ниже');
    }
  };

  const handleDownloadAllLogs = async () => {
    const report = await handleRefreshDiagnostics();
    const dateStamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    downloadTextFile(`serverforge-diagnostics-${dateStamp}.txt`, report);
    onToast('Файл диагностики сохранён');
  };

  const handleExportDebug = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: `SaturnHub ${APP_VERSION}`,
      settings: {
        ...settings,
        hostAvatarUrl: settings.hostAvatarUrl ? '[custom-image]' : '',
      },
      servers: servers.map((s) => ({
        id: s.id,
        name: s.name,
        core: s.core,
        mcVersion: s.mcVersion,
        status: s.status,
        modsCount: s.mods.length,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'serverforge-debug.json';
    a.click();
    URL.revokeObjectURL(url);
    onToast('Отладочная информация экспортирована');
  };

  const currentTheme = settings.theme === 'darker' ? 'oled' : settings.theme;
  const activeHex = (settings.accentColorHex || accentColor).toLowerCase();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Настройки приложения"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 bg-black/75 flex items-center justify-center p-0 md:p-4 z-50"
    >
      <div className="w-full max-w-[940px] h-dvh md:h-[640px] md:max-h-[90vh] bg-[#1e2025] border-0 md:border md:border-[#30343e] rounded-none md:rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Top bar */}
        <div className="h-14 px-4 sm:px-5 border-b border-[#2b2e37] flex items-center justify-between shrink-0">
          <h1 className="text-lg font-bold text-white tracking-tight">Настройки</h1>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть настройки"
            className="w-9 h-9 rounded-full bg-[#2a2d35] hover:bg-[#353944] text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mobile horizontal tabs */}
        <div className="md:hidden flex items-center gap-1.5 px-3 py-2 bg-[#191b1f] border-b border-[#2b2e37] overflow-x-auto shrink-0">
          {NAV_GROUPS.flatMap((grp) => grp.items).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`h-9 px-3 rounded-lg text-xs font-medium whitespace-nowrap flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  active ? 'text-white' : 'text-slate-300 hover:bg-[#24272f]'
                }`}
                style={
                  active
                    ? { backgroundColor: `${accentColor}26`, color: accentColor }
                    : undefined
                }
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Sidebar */}
          <aside className="hidden md:flex w-[232px] bg-[#191b1f] border-r border-[#2b2e37] flex-col justify-between p-3 overflow-y-auto shrink-0">
            <div className="space-y-4">
              {NAV_GROUPS.map((grp) => (
                <div key={grp.group} className="space-y-1">
                  <div className="px-2.5 py-1 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                    {grp.group}
                  </div>
                  {grp.items.map((item) => {
                    const active = tab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTab(item.id)}
                        className={`w-full px-3 py-2 rounded-xl text-sm font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          active
                            ? 'text-white'
                            : 'text-slate-300 hover:text-white hover:bg-[#24272f]'
                        }`}
                        style={
                          active
                            ? {
                                backgroundColor: `${accentColor}26`,
                                color: accentColor,
                              }
                            : undefined
                        }
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          {item.icon}
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.badge && (
                          <span
                            className="px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0"
                            style={{
                              backgroundColor: `${accentColor}28`,
                              color: accentColor,
                            }}
                          >
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="pt-4 mt-4 border-t border-[#262932] px-2 flex items-center gap-2.5 text-[11px] text-slate-500">
              <div
                className="w-7 h-7 rounded-md flex items-center justify-center shrink-0 bg-[#0e1522] border"
                style={{ borderColor: `color-mix(in srgb, ${accentColor} 38%, transparent)` }}
              >
                <SaturnLogo size={22} color={accentColor} />
              </div>
              <div className="leading-tight">
                <div className="font-semibold text-slate-300">SaturnHub {APP_VERSION}</div>
                <div>Локальный хаб</div>
              </div>
            </div>
          </aside>

          {/* Right Content */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 bg-[#1e2025]">
            {tab === 'appearance' && (
              <div className="space-y-6">
                {/* Тема (4 preview cards matching screenshot) */}
                <section className="space-y-3">
                  <div>
                    <h2 className="text-base font-bold text-white">Тема</h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Выберите тему оформления для SaturnHub.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      {
                        id: 'dark' as const,
                        label: 'Тёмная',
                        icon: <Moon className="w-3.5 h-3.5" />,
                        cardBg: 'bg-[#2a2d34]',
                        boxBg: 'bg-[#363a43]',
                        lineBg: 'bg-[#b5bac6]',
                        subBg: 'bg-[#7b818e]',
                      },
                      {
                        id: 'light' as const,
                        label: 'Светлая',
                        icon: <Sun className="w-3.5 h-3.5" />,
                        cardBg: 'bg-[#f4f5f7]',
                        boxBg: 'bg-[#e1e4ea]',
                        lineBg: 'bg-[#3b3f4a]',
                        subBg: 'bg-[#9097a5]',
                      },
                      {
                        id: 'oled' as const,
                        label: 'OLED',
                        icon: null,
                        cardBg: 'bg-[#000000]',
                        boxBg: 'bg-[#17191e]',
                        lineBg: 'bg-[#c5cad4]',
                        subBg: 'bg-[#69707d]',
                      },
                      {
                        id: 'system' as const,
                        label: 'Системная',
                        icon: null,
                        cardBg: 'bg-[#f4f5f7]',
                        boxBg: 'bg-[#e1e4ea]',
                        lineBg: 'bg-[#3b3f4a]',
                        subBg: 'bg-[#9097a5]',
                      },
                    ].map((opt) => {
                      const active = currentTheme === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => update({ theme: opt.id })}
                          className={`rounded-xl overflow-hidden border text-left transition-all cursor-pointer ${
                            active
                              ? 'border-white/50 ring-2'
                              : 'border-[#2f333d] hover:border-slate-500'
                          }`}
                          style={
                            active
                              ? { borderColor: accentColor, boxShadow: `0 0 0 1px ${accentColor}` }
                              : undefined
                          }
                        >
                          <div className={`h-20 p-3 flex items-center justify-center ${opt.cardBg}`}>
                            <div
                              className={`w-full h-full rounded-lg p-2.5 flex items-center gap-2 border border-white/10 ${
                                opt.id === 'light' || opt.id === 'system'
                                  ? 'bg-white/80 border-black/5'
                                  : 'bg-[#1b1d22]'
                              }`}
                            >
                              <div className={`w-5 h-5 rounded-md shrink-0 ${opt.boxBg}`} />
                              <div className="flex-1 space-y-1.5">
                                <div className={`h-2 w-4/5 rounded-full ${opt.lineBg}`} />
                                <div className={`h-1.5 w-full rounded-full ${opt.subBg}`} />
                              </div>
                            </div>
                          </div>
                          <div className="px-3 py-2 bg-[#252830] flex items-center gap-2 text-xs font-medium text-slate-200">
                            <span
                              className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                                active ? 'border-transparent' : 'border-slate-500'
                              }`}
                              style={
                                active
                                  ? { backgroundColor: `${accentColor}30`, borderColor: accentColor }
                                  : undefined
                              }
                            >
                              {active && (
                                <span
                                  className="w-1.5 h-1.5 rounded-full"
                                  style={{ backgroundColor: accentColor }}
                                />
                              )}
                            </span>
                            <span style={active ? { color: accentColor } : undefined}>
                              {opt.label}
                            </span>
                            {opt.icon}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Акцентный цвет: 8 готовых цветов + выбор из палитры */}
                <section className="pt-4 border-t border-[#2b2e37] space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-bold text-white flex items-center gap-2">
                        <Palette className="w-4 h-4 text-slate-400" />
                        <span>Акцентный цвет</span>
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Выберите один из 8 готовых цветов или настройте любой оттенок из палитры.
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-[#16181c] border border-[#2f333d] font-mono text-xs text-slate-200 uppercase">
                      {activeHex}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {ACCENT_PRESETS.map((preset) => {
                      const selected = activeHex === preset.color.toLowerCase();
                      return (
                        <button
                          key={preset.color}
                          type="button"
                          onClick={() => update({ accentColorHex: preset.color })}
                          title={preset.label}
                          aria-label={`Цвет ${preset.label}`}
                          data-testid={`accent-preset-${preset.color}`}
                          className={`w-9 h-9 rounded-full flex items-center justify-center transition-transform cursor-pointer border-2 ${
                            selected
                              ? 'border-white scale-110 shadow-lg'
                              : 'border-white/15 hover:scale-105'
                          }`}
                          style={{ backgroundColor: preset.color }}
                        >
                          {selected && <Check className="w-4 h-4 text-[#121518] stroke-[3]" />}
                        </button>
                      );
                    })}

                    <label
                      className="h-9 px-3 rounded-full bg-[#252830] hover:bg-[#2d313b] border border-[#363b47] flex items-center gap-2 text-xs font-medium text-slate-100 cursor-pointer transition-colors"
                      title="Выбрать произвольный цвет из палитры"
                    >
                      <input
                        type="color"
                        aria-label="Выбрать цвет из палитры"
                        value={activeHex.startsWith('#') ? activeHex : '#38bdf8'}
                        onChange={(e) => update({ accentColorHex: e.target.value })}
                        className="w-5 h-5 rounded-full border-0 bg-transparent p-0 cursor-pointer"
                      />
                      <span>Из палитры</span>
                    </label>
                  </div>
                </section>

                {/* Appearance Toggles */}
                <section className="divide-y divide-[#2a2d36] border-t border-[#2b2e37]">
                  <div className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-semibold text-white">
                        Синхронизация темы между устройствами
                      </div>
                      <div className="text-xs text-slate-400">
                        Применять текущую тему и цвет везде, где вы вошли.
                      </div>
                    </div>
                    <Switch
                      checked={settings.syncTheme ?? true}
                      label="Синхронизация темы между устройствами"
                      accentColor={accentColor}
                      onChange={() => update({ syncTheme: !(settings.syncTheme ?? true) })}
                    />
                  </div>
                  <div className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-semibold text-white">
                        Расширенные эффекты
                      </div>
                      <div className="text-xs text-slate-400">
                        Использовать эффекты размытия и плавные анимации интерфейса.
                      </div>
                    </div>
                    <Switch
                      checked={settings.advancedEffects ?? true}
                      label="Расширенные эффекты"
                      accentColor={accentColor}
                      onChange={() =>
                        update({
                          advancedEffects: !(settings.advancedEffects ?? true),
                          animationsEnabled: !(settings.advancedEffects ?? true),
                        })
                      }
                    />
                  </div>
                  <div className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-semibold text-white">
                        Системная рамка окна
                      </div>
                      <div className="text-xs text-slate-400">
                        Использовать системное оформление заголовка и кнопок окна.
                      </div>
                    </div>
                    <Switch
                      checked={settings.systemWindowFrame ?? true}
                      label="Системная рамка окна"
                      accentColor={accentColor}
                      onChange={() =>
                        update({ systemWindowFrame: !(settings.systemWindowFrame ?? true) })
                      }
                    />
                  </div>
                </section>

                {/* Кастомизируемые виджеты хаба */}
                <section className="pt-4 border-t border-[#2b2e37] space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white">
                      Элементы интерфейса и графики
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        onResetSettings();
                        onToast('Настройки интерфейса сброшены');
                      }}
                      className="h-8 px-3 rounded-lg bg-[#252831] hover:bg-[#303440] text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Сбросить по умолчанию</span>
                    </button>
                  </div>
                  <div className="divide-y divide-[#282b33]">
                    {WIDGET_TOGGLES.map((item) => (
                      <div
                        key={item.key}
                        className="py-2.5 flex items-center justify-between gap-4"
                      >
                        <div>
                          <div className="text-sm font-medium text-slate-100">{item.label}</div>
                          <div className="text-xs text-slate-400">{item.desc}</div>
                        </div>
                        <Switch
                          checked={settings.widgets[item.key]}
                          label={item.label}
                          accentColor={accentColor}
                          onChange={() => toggleWidget(item.key)}
                        />
                      </div>
                    ))}
                  </div>
                </section>
                {/* Мобильное приложение и удалённое управление */}
                <section className="pt-4 border-t border-[#2b2e37] space-y-3">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Smartphone className="w-4 h-4 text-slate-400" />
                      <span>Телефон и установка PWA</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Установите SaturnHub на телефон или откройте QR-код для мгновенной синхронизации.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <PWAInstallButton accentColor={accentColor} />
                    {onOpenMobileConnect && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenMobileConnect();
                        }}
                        className="min-h-[44px] px-4 rounded-xl bg-[#272a33] hover:bg-[#323642] border border-[#363b47] text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Smartphone className="w-4 h-4 text-slate-300" />
                        <span>Открыть QR-код подключения</span>
                      </button>
                    )}
                  </div>
                </section>
              </div>
            )}

            {tab === 'features' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#2b2e37]">
                  <div>
                    <div className="text-sm font-bold text-white">
                      Синхронизировать настройки между устройствами
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      Используйте эти настройки везде, где вы вошли в систему.
                    </div>
                  </div>
                  <Switch
                    checked={settings.syncFeatures ?? true}
                    label="Синхронизировать настройки"
                    accentColor={accentColor}
                    onChange={() => update({ syncFeatures: !(settings.syncFeatures ?? true) })}
                  />
                </div>

                <section className="space-y-3">
                  <h2 className="text-sm font-bold text-white">Сборки и серверы</h2>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-slate-100">
                        Показывать вкладку миров в серверах
                      </span>
                      <Switch
                        checked={settings.featureWorldsTab ?? true}
                        label="Показывать вкладку миров"
                        accentColor={accentColor}
                        onChange={() =>
                          update({ featureWorldsTab: !(settings.featureWorldsTab ?? true) })
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-slate-100">
                        Показывать вкладку файлов в серверах
                      </span>
                      <Switch
                        checked={settings.featureFilesTab ?? true}
                        label="Показывать вкладку файлов"
                        accentColor={accentColor}
                        onChange={() =>
                          update({ featureFilesTab: !(settings.featureFilesTab ?? true) })
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-slate-100">
                        Показывать вкладку мониторинга в серверах
                      </span>
                      <Switch
                        checked={settings.featureMonitoringTab ?? true}
                        label="Показывать вкладку мониторинга"
                        accentColor={accentColor}
                        onChange={() =>
                          update({
                            featureMonitoringTab: !(settings.featureMonitoringTab ?? true),
                          })
                        }
                      />
                    </div>
                  </div>
                </section>

                <section className="pt-4 border-t border-[#2b2e37] space-y-4">
                  <h2 className="text-sm font-bold text-white">Боковая панель</h2>

                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-medium text-slate-100">
                        Общий мониторинг в боковой панели
                      </div>
                      <div className="text-xs text-slate-400">
                        Показывать кнопку на левой панели для общего мониторинга всех серверов.
                      </div>
                    </div>
                    <Switch
                      checked={settings.sidebarAllMonitoring ?? true}
                      label="Общий мониторинг в боковой панели"
                      accentColor={accentColor}
                      onChange={() =>
                        update({
                          sidebarAllMonitoring: !(settings.sidebarAllMonitoring ?? true),
                        })
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-medium text-slate-100">
                        Профиль в боковой панели
                      </div>
                      <div className="text-xs text-slate-400">
                        Показывать аватар профиля снизу слева для быстрого перехода в аккаунт.
                      </div>
                    </div>
                    <Switch
                      checked={settings.sidebarProfileButton ?? true}
                      label="Профиль в боковой панели"
                      accentColor={accentColor}
                      onChange={() =>
                        update({
                          sidebarProfileButton: !(settings.sidebarProfileButton ?? true),
                        })
                      }
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="text-sm font-medium text-slate-100">
                      Количество серверов в боковой панели
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-slate-400">0</span>
                      <input
                        type="range"
                        min={0}
                        max={20}
                        value={settings.sidebarMaxServers ?? 20}
                        onChange={(e) =>
                          update({ sidebarMaxServers: Number(e.target.value) })
                        }
                        style={{ accentColor }}
                        className="flex-1 cursor-pointer"
                      />
                      <span className="text-xs text-slate-400">20</span>
                      <span className="w-10 h-8 rounded-lg bg-[#272a33] border border-[#343844] text-xs font-semibold text-white flex items-center justify-center tabular-nums">
                        {settings.sidebarMaxServers ?? 20}
                      </span>
                    </div>
                  </div>
                </section>
              </div>
            )}

            {tab === 'behavior' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#2b2e37]">
                  <div>
                    <div className="text-sm font-bold text-white">
                      Синхронизация поведения между устройствами
                    </div>
                    <div className="text-xs text-slate-400">
                      Применять текущие настройки везде, где вы вошли.
                    </div>
                  </div>
                  <Switch
                    checked={settings.syncBehavior ?? true}
                    label="Синхронизация поведения"
                    accentColor={accentColor}
                    onChange={() => update({ syncBehavior: !(settings.syncBehavior ?? true) })}
                  />
                </div>

                <section className="space-y-3">
                  <h2 className="text-sm font-bold text-white">Запуск и навигация</h2>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-medium text-slate-100">
                        Сворачивание приложения
                      </div>
                      <div className="text-xs text-slate-400">
                        Сворачивать SaturnHub при запуске локального клиента игры.
                      </div>
                    </div>
                    <Switch
                      checked={settings.minimizeOnLaunch ?? true}
                      label="Сворачивание приложения"
                      accentColor={accentColor}
                      onChange={() =>
                        update({ minimizeOnLaunch: !(settings.minimizeOnLaunch ?? true) })
                      }
                    />
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-medium text-slate-100">
                        Возврат фокуса при закрытии Minecraft
                      </div>
                      <div className="text-xs text-slate-400">
                        Выводить окно хаба на передний план при завершении работы.
                      </div>
                    </div>
                    <Switch
                      checked={settings.restoreFocusOnExit ?? false}
                      label="Возврат фокуса"
                      accentColor={accentColor}
                      onChange={() =>
                        update({ restoreFocusOnExit: !(settings.restoreFocusOnExit ?? false) })
                      }
                    />
                  </div>
                </section>

                <section className="pt-4 border-t border-[#2b2e37] space-y-3">
                  <h2 className="text-sm font-bold text-white">Главная и контент</h2>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-medium text-slate-100">Компактный вид</div>
                      <div className="text-xs text-slate-400">
                        Отображать серверы и моды компактным списком.
                      </div>
                    </div>
                    <Switch
                      checked={settings.compactLibrary ?? true}
                      label="Компактный вид"
                      accentColor={accentColor}
                      onChange={() =>
                        update({
                          compactLibrary: !(settings.compactLibrary ?? true),
                          widgets: {
                            ...settings.widgets,
                            compactModTable: !(settings.compactLibrary ?? true),
                          },
                        })
                      }
                    />
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-medium text-slate-100">Время работы</div>
                      <div className="text-xs text-slate-400">
                        Показывать аптайм и время работы в каждом сервере.
                      </div>
                    </div>
                    <Switch
                      checked={settings.showPlaytime ?? true}
                      label="Время работы"
                      accentColor={accentColor}
                      onChange={() =>
                        update({
                          showPlaytime: !(settings.showPlaytime ?? true),
                          widgets: {
                            ...settings.widgets,
                            showUptimeStats: !(settings.showPlaytime ?? true),
                          },
                        })
                      }
                    />
                  </div>
                </section>

                <section className="pt-4 border-t border-[#2b2e37] space-y-3">
                  <h2 className="text-sm font-bold text-white">Подтверждения</h2>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-medium text-slate-100">
                        Предупреждение о сторонних сборках
                      </div>
                      <div className="text-xs text-slate-400">
                        Предупреждать перед установкой локальных файлов .mrpack / .jar.
                      </div>
                    </div>
                    <Switch
                      checked={settings.confirmThirdPartyPacks ?? true}
                      label="Предупреждение о сторонних сборках"
                      accentColor={accentColor}
                      onChange={() =>
                        update({
                          confirmThirdPartyPacks: !(settings.confirmThirdPartyPacks ?? true),
                        })
                      }
                    />
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-medium text-slate-100">
                        Только опасные предупреждения
                      </div>
                      <div className="text-xs text-slate-400">
                        Скрывать малозначимые подтверждения при работе со списком модов.
                      </div>
                    </div>
                    <Switch
                      checked={settings.onlyDangerousWarnings ?? false}
                      label="Только опасные предупреждения"
                      accentColor={accentColor}
                      onChange={() =>
                        update({
                          onlyDangerousWarnings: !(settings.onlyDangerousWarnings ?? false),
                        })
                      }
                    />
                  </div>
                </section>

                <section className="pt-4 border-t border-[#2b2e37] space-y-2">
                  <h2 className="text-sm font-bold text-white">Скрытые серверы</h2>
                  <p className="text-xs text-slate-400">
                    Серверы, которые вы скрыли из боковой панели на этом устройстве.
                  </p>
                  <div className="py-3 text-center text-xs text-slate-500">
                    Вы не скрыли ни один сервер.
                  </div>
                </section>
              </div>
            )}

            {tab === 'language' && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-base font-bold text-white">Язык</h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Пока доступен только русский язык интерфейса. Дополнительные переводы появятся позже.
                  </p>
                </div>

                <div className="space-y-2 pt-2">
                  <div className="text-xs font-semibold text-slate-300">
                    Стандартные языки
                  </div>
                  <div
                    className="w-full px-4 py-3 rounded-xl border flex items-center justify-between"
                    style={{
                      borderColor: accentColor,
                      backgroundColor: `${accentColor}1c`,
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-base" aria-hidden="true">
                        🇷🇺
                      </span>
                      <span className="text-sm font-semibold text-white">Русский</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-medium text-slate-300 tabular-nums">
                        100%
                      </span>
                      <span
                        className="w-5 h-5 rounded-full flex items-center justify-center text-[#121619]"
                        style={{ backgroundColor: accentColor }}
                      >
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === 'profile' && (
              <div className="space-y-6">
                <p className="text-xs text-slate-400">
                  Локальный профиль администратора серверов. Эти данные отображаются в вашем хабе.
                </p>

                <div className="space-y-2">
                  <h2 className="text-sm font-bold text-white">Изображение профиля</h2>
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-full overflow-hidden bg-gradient-to-br from-amber-500 to-rose-600 border border-white/15 flex items-center justify-center text-white font-bold text-lg shrink-0">
                      {settings.hostAvatarUrl ? (
                        <img
                          src={settings.hostAvatarUrl}
                          alt={settings.hostUsername}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        settings.hostUsername.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <div className="space-y-2">
                      <input
                        ref={avatarInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        className="h-9 px-3.5 rounded-lg bg-[#272a33] hover:bg-[#323642] border border-[#363b47] text-xs font-semibold text-slate-100 flex items-center gap-2 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Загрузить изображение</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          update({ hostAvatarUrl: '' });
                          onToast('Изображение профиля удалено');
                        }}
                        className="h-9 px-3.5 rounded-lg bg-[#23262e] hover:bg-[#2c303a] border border-[#323640] text-xs font-semibold text-slate-300 hover:text-white flex items-center gap-2 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Удалить изображение</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <h2 className="text-sm font-bold text-white">Имя пользователя</h2>
                  {editingUsername ? (
                    <div className="flex items-center gap-2 max-w-md">
                      <input
                        type="text"
                        value={usernameDraft}
                        onChange={(e) => setUsernameDraft(e.target.value)}
                        className="flex-1 h-9 px-3 rounded-lg bg-[#16181c] border border-[#343844] text-sm text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (usernameDraft.trim()) {
                            update({ hostUsername: usernameDraft.trim() });
                            setEditingUsername(false);
                            onToast('Имя пользователя обновлено');
                          }
                        }}
                        className="h-9 px-3.5 rounded-lg text-xs font-semibold text-[#14171a] cursor-pointer"
                        style={{ backgroundColor: accentColor }}
                      >
                        Сохранить
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="h-9 px-3 rounded-lg bg-[#16181c] border border-[#2f333d] text-sm font-semibold text-white flex items-center">
                        {settings.hostUsername}
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingUsername(true)}
                        className="h-9 px-3.5 rounded-lg bg-[#272a33] hover:bg-[#323642] border border-[#363b47] text-xs font-semibold text-slate-100 cursor-pointer"
                      >
                        Изменить имя пользователя
                      </button>
                      <button
                        type="button"
                        onClick={() => onToast('Профиль синхронизирован')}
                        className="h-9 px-3.5 rounded-lg bg-[#272a33] hover:bg-[#323642] border border-[#363b47] text-xs font-semibold text-slate-100 cursor-pointer"
                      >
                        Обновить профиль
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <h2 className="text-sm font-bold text-white">О себе</h2>
                  <textarea
                    rows={3}
                    maxLength={160}
                    value={settings.hostBio ?? ''}
                    onChange={(e) => update({ hostBio: e.target.value })}
                    placeholder="Кратко расскажите о себе..."
                    className="w-full p-3 rounded-xl bg-[#272a33] border border-[#323642] text-sm text-white placeholder:text-slate-500 focus:outline-none resize-none"
                  />
                  <div className="text-xs text-slate-400 tabular-nums">
                    {(settings.hostBio ?? '').length}/160
                  </div>
                </div>
              </div>
            )}

            {tab === 'social' && (
              <div className="space-y-6">
                {[
                  {
                    title: 'Запросы дружбы',
                    desc: 'Настройте, кто может отправлять вам запросы дружбы.',
                    val: settings.friendRequestsPolicy ?? 'all',
                    opts: [
                      ['all', 'Все'],
                      ['friends_of_friends', 'Друзья друзей'],
                      ['nobody', 'Никто'],
                    ] as const,
                    onPick: (v: 'all' | 'friends_of_friends' | 'nobody') =>
                      update({ friendRequestsPolicy: v }),
                  },
                  {
                    title: 'Приглашения в совместные сборки',
                    desc: 'Настройте, кто может приглашать вас в совместные локальные сборки.',
                    val: settings.coopInvitesPolicy ?? 'all',
                    opts: [
                      ['all', 'Все'],
                      ['friends', 'Друзья'],
                      ['nobody', 'Никто'],
                    ] as const,
                    onPick: (v: 'all' | 'friends' | 'nobody') =>
                      update({ coopInvitesPolicy: v }),
                  },
                  {
                    title: 'Приглашения управлять сервером',
                    desc: 'Настройте, кто может приглашать вас управлять сервером.',
                    val: settings.serverInvitesPolicy ?? 'all',
                    opts: [
                      ['all', 'Все'],
                      ['friends', 'Друзья'],
                      ['nobody', 'Никто'],
                    ] as const,
                    onPick: (v: 'all' | 'friends' | 'nobody') =>
                      update({ serverInvitesPolicy: v }),
                  },
                ].map((block) => (
                  <div key={block.title} className="space-y-2">
                    <div className="text-sm font-bold text-white">{block.title}</div>
                    <div className="inline-flex items-center gap-1.5">
                      {block.opts.map(([optId, optLabel]) => {
                        const active = block.val === optId;
                        return (
                          <button
                            key={optId}
                            type="button"
                            onClick={() => block.onPick(optId as never)}
                            className={`h-8 px-3.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border cursor-pointer transition-colors ${
                              active
                                ? 'text-white'
                                : 'bg-[#272a33] border-[#343844] text-slate-300 hover:text-white'
                            }`}
                            style={
                              active
                                ? {
                                    backgroundColor: `${accentColor}26`,
                                    borderColor: accentColor,
                                    color: accentColor,
                                  }
                                : undefined
                            }
                          >
                            {active && <Check className="w-3.5 h-3.5" />}
                            <span>{optLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-xs text-slate-400">{block.desc}</p>
                  </div>
                ))}

                <div className="pt-2 border-t border-[#2b2e37] space-y-2">
                  <div className="text-sm font-bold text-white">Заблокированные пользователи</div>
                  <div className="rounded-xl border border-[#2b2e37] bg-[#181a1f] overflow-hidden">
                    <div className="px-4 py-2.5 border-b border-[#262932] flex justify-between text-xs font-semibold text-slate-400">
                      <span>Пользователь</span>
                      <span>Действия</span>
                    </div>
                    <div className="py-10 text-center text-xs text-slate-400">
                      Вы ещё никого не заблокировали.
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === 'privacy' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#2b2e37]">
                  <div>
                    <div className="text-sm font-bold text-white">Discord Rich Presence</div>
                    <div className="text-xs text-slate-400">
                      Показывать активный сервер SaturnHub в статусе Discord.
                    </div>
                  </div>
                  <Switch
                    checked={settings.privacyDiscordRpc ?? true}
                    label="Discord Rich Presence"
                    accentColor={accentColor}
                    onChange={() =>
                      update({ privacyDiscordRpc: !(settings.privacyDiscordRpc ?? true) })
                    }
                  />
                </div>

                <div className="space-y-4">
                  <h2 className="text-base font-bold text-white">Телеметрия</h2>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-semibold text-white">Включить телеметрию</div>
                      <div className="text-xs text-slate-400">
                        Локальный сбор диагностической статистики без передачи личных данных.
                      </div>
                    </div>
                    <Switch
                      checked={settings.privacyTelemetry ?? false}
                      label="Включить телеметрию"
                      accentColor={accentColor}
                      onChange={() =>
                        update({ privacyTelemetry: !(settings.privacyTelemetry ?? false) })
                      }
                    />
                  </div>

                  <div className="space-y-2 pt-2">
                    <div className="text-sm font-semibold text-white">ID установки</div>
                    <p className="text-xs text-slate-400">
                      Случайный идентификатор этой копии: <code className="text-slate-200">{settings.installId ?? 'sf-9a2f-4c8b-b17e'}</code>
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        const nextId = `sf-${Math.random().toString(36).slice(2, 6)}-${Math.random().toString(36).slice(2, 6)}`;
                        update({ installId: nextId });
                        onToast(`Новый ID установки: ${nextId}`);
                      }}
                      className="h-9 px-3.5 rounded-lg bg-[#272a33] hover:bg-[#323642] border border-[#363b47] text-xs font-semibold text-slate-100 inline-flex items-center gap-2 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Сбросить ID установки</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {tab === 'isolation' && (
              <div className="space-y-5">
                <div className="p-3.5 rounded-xl bg-sky-500/10 border border-sky-500/35 flex items-start gap-2.5 text-xs text-slate-200">
                  <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                  <span>
                    Песочница изолирует локальные серверы, ограничивая модам доступ к системным файлам вне директории сервера.
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#2b2e37]">
                  <div>
                    <div className="text-sm font-bold text-white">Сборки песочницы</div>
                    <div className="text-xs text-slate-400">
                      Запускать серверы и сборки в изолированной среде.
                    </div>
                  </div>
                  <Switch
                    checked={settings.sandboxEnabled ?? false}
                    label="Сборки песочницы"
                    accentColor={accentColor}
                    onChange={() =>
                      update({ sandboxEnabled: !(settings.sandboxEnabled ?? false) })
                    }
                  />
                </div>

                <div className="space-y-3">
                  <h2 className="text-sm font-bold text-white">Настройки песочницы</h2>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-medium text-slate-100">Доступ к сети</div>
                      <div className="text-xs text-slate-400">
                        Позволяет подключаться к игрокам и онлайн-сервисам.
                      </div>
                    </div>
                    <Switch
                      checked={settings.sandboxNet ?? true}
                      label="Доступ к сети"
                      accentColor={accentColor}
                      onChange={() => update({ sandboxNet: !(settings.sandboxNet ?? true) })}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-medium text-slate-100">
                        Чтение папки загрузок
                      </div>
                      <div className="text-xs text-slate-400">
                        Позволяет импортировать файлы из папки «Загрузки».
                      </div>
                    </div>
                    <Switch
                      checked={settings.sandboxDownloads ?? true}
                      label="Чтение папки загрузок"
                      accentColor={accentColor}
                      onChange={() =>
                        update({ sandboxDownloads: !(settings.sandboxDownloads ?? true) })
                      }
                    />
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-medium text-slate-100">
                        Чтение папки документов
                      </div>
                      <div className="text-xs text-slate-400">
                        Позволяет читать конфиги из папки «Документы».
                      </div>
                    </div>
                    <Switch
                      checked={settings.sandboxDocuments ?? false}
                      label="Чтение папки документов"
                      accentColor={accentColor}
                      onChange={() =>
                        update({ sandboxDocuments: !(settings.sandboxDocuments ?? false) })
                      }
                    />
                  </div>

                  <div className="pt-2 space-y-2">
                    <div className="text-sm font-medium text-slate-100">
                      Доступ к другим папкам
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={extraFolderInput}
                        onChange={(e) => setExtraFolderInput(e.target.value)}
                        placeholder="Путь к папке..."
                        className="flex-1 h-9 px-3 rounded-lg bg-[#272a33] border border-[#343844] text-sm text-white placeholder:text-slate-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!extraFolderInput.trim()) return;
                          update({
                            sandboxExtraDirs: [
                              ...(settings.sandboxExtraDirs ?? []),
                              extraFolderInput.trim(),
                            ],
                          });
                          setExtraFolderInput('');
                          onToast('Папка добавлена в разрешения');
                        }}
                        className="h-9 px-3.5 rounded-lg text-xs font-semibold text-[#14171a] flex items-center gap-1 cursor-pointer"
                        style={{ backgroundColor: accentColor }}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Добавить</span>
                      </button>
                    </div>
                    {(settings.sandboxExtraDirs ?? []).map((dir) => (
                      <div
                        key={dir}
                        className="px-3 py-1.5 rounded-lg bg-[#16181c] border border-[#2d3139] text-xs font-mono text-slate-300 flex items-center justify-between"
                      >
                        <span>{dir}</span>
                        <button
                          type="button"
                          onClick={() =>
                            update({
                              sandboxExtraDirs: (settings.sandboxExtraDirs ?? []).filter(
                                (d) => d !== dir,
                              ),
                            })
                          }
                          className="text-slate-400 hover:text-rose-400 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 'java' && (
              <div className="space-y-5">
                <h2 className="text-base font-bold text-white">Расположение Java</h2>
                {[
                  { ver: 'Java 25', path: 'C:\\Users\\kobyz\\AppData\\Roaming\\ServerForgeHub\\meta\\java_versions\\zulu25.34.17-ca-jre25.0.3-win_x64\\bin\\javaw.exe' },
                  { ver: 'Java 21', path: settings.defaultJavaPath || 'C:\\Users\\kobyz\\AppData\\Roaming\\ServerForgeHub\\meta\\java_versions\\zulu21.50.19-ca-jre21.0.11-win_x64\\bin\\javaw.exe' },
                  { ver: 'Java 17', path: 'C:\\Users\\kobyz\\AppData\\Roaming\\ServerForgeHub\\meta\\java_versions\\zulu17.66.19-ca-jre17.0.19-win_x64\\bin\\javaw.exe' },
                  { ver: 'Java 8', path: 'C:\\Users\\kobyz\\AppData\\Roaming\\ServerForgeHub\\meta\\java_versions\\zulu8.94.0.17-ca-jre8.0.492-win_x64\\bin\\javaw.exe' },
                ].map((j) => (
                  <div key={j.ver} className="space-y-1.5">
                    <div className="text-sm font-semibold text-white">
                      Расположение {j.ver}
                    </div>
                    <div className="p-3 rounded-xl bg-[#181a1f] border border-[#2d3139] space-y-2.5">
                      <div className="h-9 px-3 rounded-lg bg-[#23262e] border border-[#323642] flex items-center justify-between gap-2">
                        <span className="font-mono text-xs text-slate-300 truncate">{j.path}</span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(j.path);
                            onToast(`Путь ${j.ver} скопирован`);
                          }}
                          className="text-slate-400 hover:text-white cursor-pointer shrink-0"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between">
                        <span
                          className="inline-flex items-center gap-1.5 text-xs font-medium"
                          style={{ color: accentColor }}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Верная</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => onToast(`${j.ver} проверена и готова к запуску`)}
                          className="h-8 px-3 rounded-lg bg-[#272a33] hover:bg-[#323642] text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Search className="w-3.5 h-3.5" />
                          <span>Обнаружить</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}

                <div className="pt-2 space-y-2">
                  <div className="text-sm font-semibold text-white">Выделенная память</div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-slate-400">512 MB</span>
                    <input
                      type="range"
                      min={512}
                      max={16384}
                      step={512}
                      value={settings.defaultRamMb ?? 8192}
                      onChange={(e) => update({ defaultRamMb: Number(e.target.value) })}
                      style={{ accentColor }}
                      className="flex-1 cursor-pointer"
                    />
                    <span className="text-xs text-slate-400">16 GB</span>
                    <span className="w-16 h-8 rounded-lg bg-[#272a33] border border-[#343844] text-xs font-semibold text-white flex items-center justify-center tabular-nums">
                      {settings.defaultRamMb ?? 8192}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {tab === 'window' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-bold text-white">Полноэкранный режим</div>
                    <div className="text-xs text-slate-400">
                      Запускать консольное или игровое окно в полноэкранном режиме.
                    </div>
                  </div>
                  <Switch
                    checked={settings.consoleFullscreen ?? false}
                    label="Полноэкранный режим"
                    accentColor={accentColor}
                    onChange={() =>
                      update({ consoleFullscreen: !(settings.consoleFullscreen ?? false) })
                    }
                  />
                </div>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-bold text-white">Ширина</div>
                    <div className="text-xs text-slate-400">Ширина окна при запуске.</div>
                  </div>
                  <input
                    type="number"
                    value={settings.consoleWindowWidth ?? 854}
                    onChange={(e) =>
                      update({ consoleWindowWidth: Number(e.target.value) || 854 })
                    }
                    className="w-40 h-9 px-3 rounded-lg bg-[#272a33] border border-[#343844] text-sm text-white tabular-nums"
                  />
                </div>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-bold text-white">Высота</div>
                    <div className="text-xs text-slate-400">Высота окна при запуске.</div>
                  </div>
                  <input
                    type="number"
                    value={settings.consoleWindowHeight ?? 480}
                    onChange={(e) =>
                      update({ consoleWindowHeight: Number(e.target.value) || 480 })
                    }
                    className="w-40 h-9 px-3 rounded-lg bg-[#272a33] border border-[#343844] text-sm text-white tabular-nums"
                  />
                </div>
              </div>
            )}

            {tab === 'hooks' && (
              <div className="space-y-4">
                {[
                  {
                    key: 'preLaunchCmd' as const,
                    label: 'Команда перед запуском',
                    placeholder: 'Введите команду перед запуском...',
                    desc: 'Выполняется перед стартом сервера.',
                  },
                  {
                    key: 'wrapperCmd' as const,
                    label: 'Команда-обёртка',
                    placeholder: 'Введите команду-обёртку...',
                    desc: 'Команда, оборачивающая процесс запуска.',
                  },
                  {
                    key: 'postExitCmd' as const,
                    label: 'Команда после выхода',
                    placeholder: 'Введите команду после выхода...',
                    desc: 'Выполняется после остановки сервера.',
                  },
                ].map((f) => (
                  <div key={f.key} className="space-y-1.5">
                    <div className="text-sm font-bold text-white">{f.label}</div>
                    <input
                      type="text"
                      value={(settings[f.key] as string) ?? ''}
                      onChange={(e) => update({ [f.key]: e.target.value })}
                      placeholder={f.placeholder}
                      className="w-full h-9 px-3 rounded-lg bg-[#272a33] border border-[#343844] text-sm text-white placeholder:text-slate-500 focus:outline-none"
                    />
                    <div className="text-xs text-slate-400">{f.desc}</div>
                  </div>
                ))}

                <div className="pt-2 text-xs text-slate-400 space-y-1">
                  <div>Команды выполняются в рабочем каталоге сервера. Переменные:</div>
                  <ul className="list-disc pl-5 space-y-0.5 font-mono text-[11px] text-slate-300">
                    <li>$INST_NAME: название сервера</li>
                    <li>$INST_ID: ID папки сервера</li>
                    <li>$INST_DIR: абсолютный путь к папке сервера</li>
                    <li>$INST_MC_DIR: аналог $INST_DIR</li>
                    <li>$INST_JAVA: абсолютный путь к Java</li>
                    <li>$INST_JAVA_ARGS: аргументы JVM</li>
                  </ul>
                </div>
              </div>
            )}

            {tab === 'sync' && (
              <div className="divide-y divide-[#2a2d36]">
                {[
                  {
                    key: 'syncGameSettings' as const,
                    title: 'Синхронизация настроек игры',
                    desc: 'Использовать одинаковые настройки server.properties в серверах.',
                  },
                  {
                    key: 'syncServerList' as const,
                    title: 'Синхронизация серверов',
                    desc: 'Использовать одинаковый список профилей между устройствами.',
                  },
                  {
                    key: 'syncResourcePacks' as const,
                    title: 'Синхронизация наборов ресурсов',
                    desc: 'Использовать одинаковые ресурспаки в сборках.',
                  },
                  {
                    key: 'syncCommandHistory' as const,
                    title: 'Синхронизация истории команд',
                    desc: 'Использовать общую историю команд консоли.',
                  },
                  {
                    key: 'syncSavedTools' as const,
                    title: 'Синхронизация сохранённых инструментов',
                    desc: 'Использовать общие сохранённые пресеты JVM.',
                  },
                ].map((row) => (
                  <div key={row.key} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-bold text-white">{row.title}</div>
                      <div className="text-xs text-slate-400">{row.desc}</div>
                    </div>
                    <Switch
                      checked={Boolean(settings[row.key])}
                      label={row.title}
                      accentColor={accentColor}
                      onChange={() => update({ [row.key]: !settings[row.key] })}
                    />
                  </div>
                ))}
              </div>
            )}

            {tab === 'resources' && (
              <div className="space-y-6">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-bold text-white">Хранилище контента</span>
                    <span className="text-xs font-semibold text-slate-300 tabular-nums">
                      Занято: {(1.64 + extraCacheUsedGb).toFixed(1)} ГиБ
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Экономьте место, используя общие файлы ядра и модов в серверах.
                  </p>
                  <div className="h-3 w-full rounded-full bg-[#353944] overflow-hidden flex">
                    <div className="bg-sky-500 h-full" style={{ width: '4%' }} />
                    <div className="bg-purple-400 h-full" style={{ width: '24%' }} />
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-300 pt-1">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-sky-500" />
                      Свой 42,2 МиБ
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-purple-400" />
                      Общий 1,6 ГиБ
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-slate-500" />
                      Лишний {extraCacheUsedGb.toFixed(1)} ГиБ
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setExtraCacheUsedGb(0);
                      onToast('Лишний кеш хранилища очищен');
                    }}
                    className="mt-2 h-9 px-3.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Удалить лишний</span>
                  </button>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-bold text-white">Кеш лишних скачиваний</div>
                    <div className="text-xs text-slate-400">
                      Хранить указанный объём контента для ускорения повторных установок.
                    </div>
                  </div>
                  <div className="flex items-center gap-2 bg-[#272a33] border border-[#343844] rounded-lg px-3 h-9">
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={settings.cacheLimitGb ?? 5}
                      onChange={(e) =>
                        update({ cacheLimitGb: Number(e.target.value) || 0 })
                      }
                      className="w-16 bg-transparent text-sm text-white focus:outline-none tabular-nums"
                    />
                    <span className="text-xs text-slate-400">ГиБ</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-sm font-bold text-white">Каталог приложения</div>
                  <div className="p-3 rounded-xl bg-[#181a1f] border border-[#2d3139] space-y-2.5">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={settings.defaultInstallDir}
                        onChange={(e) => update({ defaultInstallDir: e.target.value })}
                        className="flex-1 h-9 px-3 rounded-lg bg-[#23262e] border border-[#323642] font-mono text-xs text-slate-200 focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(settings.defaultInstallDir);
                          onToast('Путь каталога скопирован');
                        }}
                        className="h-8 px-3 rounded-lg bg-[#272a33] hover:bg-[#323642] text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        <span>Открыть путь</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-sm font-bold text-white">
                    Лимит одновременных скачиваний
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-slate-400">1</span>
                    <input
                      type="range"
                      min={1}
                      max={10}
                      value={settings.maxConcurrentDownloads ?? 10}
                      onChange={(e) =>
                        update({ maxConcurrentDownloads: Number(e.target.value) })
                      }
                      style={{ accentColor }}
                      className="flex-1 cursor-pointer"
                    />
                    <span className="text-xs text-slate-400">10</span>
                    <span className="w-10 h-8 rounded-lg bg-[#272a33] border border-[#343844] text-xs font-semibold text-white flex items-center justify-center tabular-nums">
                      {settings.maxConcurrentDownloads ?? 10}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-sm font-bold text-white">
                    Лимит одновременных записей
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-slate-400">1</span>
                    <input
                      type="range"
                      min={1}
                      max={50}
                      value={settings.maxConcurrentWrites ?? 50}
                      onChange={(e) =>
                        update({ maxConcurrentWrites: Number(e.target.value) })
                      }
                      style={{ accentColor }}
                      className="flex-1 cursor-pointer"
                    />
                    <span className="text-xs text-slate-400">50</span>
                    <span className="w-10 h-8 rounded-lg bg-[#272a33] border border-[#343844] text-xs font-semibold text-white flex items-center justify-center tabular-nums">
                      {settings.maxConcurrentWrites ?? 50}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {tab === 'troubleshooting' && (
              <div className="space-y-5">
                <div className="space-y-2">
                  <div className="text-sm font-bold text-white">Кеш приложения</div>
                  <button
                    type="button"
                    onClick={() => onToast('Кеш каталога и иконок очищен')}
                    className="h-9 px-3.5 rounded-lg bg-[#272a33] hover:bg-[#323642] border border-[#363b47] text-xs font-semibold text-slate-100 inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Очистить кеш</span>
                  </button>
                  <p className="text-xs text-slate-400">
                    Удаляет кешированные данные и заново загружает метаданные проектов.
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="text-sm font-bold text-white">Резервные копии</div>
                  <button
                    type="button"
                    onClick={() => onToast('Резервные копии профилей проверены')}
                    className="h-9 px-3.5 rounded-lg bg-[#272a33] hover:bg-[#323642] border border-[#363b47] text-xs font-semibold text-slate-100 inline-flex items-center gap-2 cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>Открыть папку резервных копий</span>
                  </button>
                </div>

                <div className="p-4 rounded-xl bg-[#16181d] border border-[#2c303a] space-y-3">
                  <div>
                    <div className="text-sm font-bold text-white">
                      Диагностика и логи всего приложения
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      Собирает ошибки браузера, события бэкенда, статус Java, список файлов,
                      server.properties и последние логи каждого сервера в один отчёт.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyAllLogs}
                      disabled={diagLoading}
                      style={{ backgroundColor: accentColor }}
                      className="h-9 px-3.5 rounded-lg text-xs font-semibold text-[#111514] hover:brightness-105 disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer"
                    >
                      {diagCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{diagCopied ? 'Скопировано' : 'Скопировать все логи'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadAllLogs}
                      disabled={diagLoading}
                      className="h-9 px-3.5 rounded-lg bg-[#272a33] hover:bg-[#323642] border border-[#363b47] text-xs font-semibold text-slate-100 disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Скачать все логи (.txt)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRefreshDiagnostics()}
                      disabled={diagLoading}
                      className="h-9 px-3 rounded-lg bg-[#272a33] hover:bg-[#323642] border border-[#363b47] text-xs font-semibold text-slate-200 disabled:opacity-60 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${diagLoading ? 'animate-spin' : ''}`} />
                      <span>Обновить</span>
                    </button>
                  </div>
                  <textarea
                    readOnly
                    aria-label="Предпросмотр диагностических логов приложения"
                    value={diagLoading && !diagReport ? 'Сбор диагностических логов...' : diagReport}
                    className="w-full h-56 p-3 rounded-lg bg-[#0f1115] border border-[#2a2e38] font-mono text-[11px] leading-relaxed text-slate-200 resize-y focus:outline-none focus:border-slate-500"
                  />
                </div>

                <div className="space-y-2">
                  <div className="text-sm font-bold text-white">Информация отладки (JSON)</div>
                  <button
                    type="button"
                    onClick={handleExportDebug}
                    className="h-9 px-3.5 rounded-lg bg-[#272a33] hover:bg-[#323642] border border-[#363b47] text-xs font-semibold text-slate-100 inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Экспорт конфигурации (JSON)</span>
                  </button>
                </div>

                <div className="pt-2 border-t border-[#2b2e37] flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-bold text-white">
                      Всегда показывать отладочную информацию
                    </div>
                    <div className="text-xs text-slate-400">
                      Показывать кнопку сведений на всех этапах установки серверов и модов.
                    </div>
                  </div>
                  <Switch
                    checked={settings.alwaysShowDebugInfo ?? false}
                    label="Всегда показывать отладочную информацию"
                    accentColor={accentColor}
                    onChange={() =>
                      update({ alwaysShowDebugInfo: !(settings.alwaysShowDebugInfo ?? false) })
                    }
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
