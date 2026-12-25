import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  AppWindow,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Code2,
  Coffee,
  Copy,
  Hammer,
  Info,
  Pencil,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import type { ServerCore, ServerInstance } from '../types/server';
import { CORE_LOADERS, MINECRAFT_VERSIONS } from '../utils/serverLogic';
import { IconEditorModal } from './IconEditorModal';
import { ServerIcon } from './ServerIcon';

type SettingsSection =
  | 'general'
  | 'installation'
  | 'isolation'
  | 'java'
  | 'network'
  | 'hooks'
  | 'sync';

interface ServerSettingsModalProps {
  server: ServerInstance | null;
  open: boolean;
  accentColor: string;
  onClose: () => void;
  onSave: (serverId: string, patch: Partial<ServerInstance>) => void;
  onDuplicate: (serverId: string) => void;
  onRepair: (serverId: string) => void;
  onDelete: (serverId: string) => void;
  onOpenGlobalSettings: () => void;
  onToast: (message: string) => void;
}

const CORES: ServerCore[] = ['Fabric', 'Paper', 'Forge', 'NeoForge', 'Quilt', 'Vanilla'];

const JAVA_VERSIONS = [
  'C:\\Program Files\\ServerForge\\runtime\\zulu21.50.19-ca-jre21.0.11-win_x64\\bin\\javaw.exe',
  'C:\\Program Files\\Eclipse Adoptium\\jdk-21.0.5.11-hotspot\\bin\\java.exe',
  'C:\\Program Files\\Java\\jdk-17\\bin\\java.exe',
];

export function ServerSettingsModal({
  server,
  open,
  accentColor,
  onClose,
  onSave,
  onDuplicate,
  onRepair,
  onDelete,
  onOpenGlobalSettings,
  onToast,
}: ServerSettingsModalProps) {
  const [section, setSection] = useState<SettingsSection>('general');

  // Form states
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [iconId, setIconId] = useState('frog');
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [updateChannel, setUpdateChannel] = useState<'release' | 'beta' | 'alpha'>('release');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [core, setCore] = useState<ServerCore>('Fabric');
  const [mcVersion, setMcVersion] = useState('1.21.11');
  const [loaderVersion, setLoaderVersion] = useState('0.16.10');
  const [editingInstall, setEditingInstall] = useState(false);
  const [advancedInstallOpen, setAdvancedInstallOpen] = useState(false);

  const [ramMb, setRamMb] = useState(6144);
  const [javaPath, setJavaPath] = useState(JAVA_VERSIONS[0]);
  const [javaMenuOpen, setJavaMenuOpen] = useState(false);
  const [jvmFlags, setJvmFlags] = useState('');
  const [envVars, setEnvVars] = useState('');
  const [overrideGlobal, setOverrideGlobal] = useState(false);

  const [port, setPort] = useState(25565);
  const [maxPlayers, setMaxPlayers] = useState(20);
  const [gamemode, setGamemode] = useState<ServerInstance['gamemode']>('survival');
  const [difficulty, setDifficulty] = useState<ServerInstance['difficulty']>('normal');
  const [motd, setMotd] = useState('');
  const [nogui, setNogui] = useState(true);
  const [consoleWidth, setConsoleWidth] = useState(854);
  const [consoleHeight, setConsoleHeight] = useState(480);

  const [onlineMode, setOnlineMode] = useState(false);
  const [autoRestart, setAutoRestart] = useState(true);

  const [preLaunchCmd, setPreLaunchCmd] = useState('');
  const [wrapperCmd, setWrapperCmd] = useState('');
  const [postExitCmd, setPostExitCmd] = useState('');

  const [syncOverrides, setSyncOverrides] = useState({
    serverProps: false,
    playersList: false,
    resourcePacks: false,
    commandHistory: false,
    savedTools: false,
  });

  useEffect(() => {
    if (server && open) {
      setSection('general');
      setName(server.name);
      setDescription(server.description);
      setIconId(server.iconId);
      setIconPickerOpen(false);
      setUpdateChannel(server.updateChannel ?? 'release');
      setConfirmDelete(false);

      setCore(server.core);
      setMcVersion(server.mcVersion);
      setLoaderVersion(server.loaderVersion);
      setEditingInstall(false);
      setAdvancedInstallOpen(false);

      setRamMb(server.ramMb);
      setJavaPath(server.javaPath ?? JAVA_VERSIONS[0]);
      setJavaMenuOpen(false);
      setJvmFlags(server.jvmFlags);
      setEnvVars(server.envVars ?? '');
      setOverrideGlobal(server.overrideGlobalSettings ?? false);

      setPort(server.port);
      setMaxPlayers(server.maxPlayers);
      setGamemode(server.gamemode);
      setDifficulty(server.difficulty);
      setMotd(server.motd);
      setNogui(server.nogui ?? true);
      setConsoleWidth(server.consoleWidth ?? 854);
      setConsoleHeight(server.consoleHeight ?? 480);

      setOnlineMode(server.onlineMode);
      setAutoRestart(server.autoRestart);

      setPreLaunchCmd(server.preLaunchCmd ?? '');
      setWrapperCmd(server.wrapperCmd ?? '');
      setPostExitCmd(server.postExitCmd ?? '');

      setSyncOverrides(
        server.syncOverrides ?? {
          serverProps: false,
          playersList: false,
          resourcePacks: false,
          commandHistory: false,
          savedTools: false,
        },
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [server?.id, open]);

  if (!open || !server) return null;

  const persistPatch = (patch: Partial<ServerInstance>, silent = false) => {
    onSave(server.id, patch);
    if (!silent) {
      onToast('Настройки сервера сохранены');
    }
  };

  const handleSaveAllAndClose = () => {
    const cleanName = name.trim() || server.name;
    onSave(server.id, {
      name: cleanName,
      description: description.trim(),
      iconId,
      updateChannel,
      core,
      mcVersion,
      loaderVersion,
      ramMb,
      javaPath,
      jvmFlags,
      envVars,
      overrideGlobalSettings: overrideGlobal,
      port,
      maxPlayers,
      gamemode,
      difficulty,
      motd,
      nogui,
      consoleWidth,
      consoleHeight,
      onlineMode,
      autoRestart,
      preLaunchCmd,
      wrapperCmd,
      postExitCmd,
      syncOverrides,
    });
    onClose();
  };

  const loaders = CORE_LOADERS[core] ?? ['official'];

  const renderSectionHeader = (title: string, subtitle: string, showOverrideBtn = true) => (
    <div className="pb-4 mb-5 border-b border-[#2e323c] flex flex-wrap items-center justify-between gap-3">
      <div>
        <h3 className="text-base font-bold text-white">{title}</h3>
        <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenGlobalSettings();
          }}
          className="h-8 px-3 rounded-lg bg-[#2a2e37] hover:bg-[#343944] border border-[#383d49] text-xs font-semibold text-slate-100 flex items-center gap-1.5 cursor-pointer"
        >
          <Settings className="w-3.5 h-3.5 text-slate-300" />
          <span>Настройки</span>
        </button>

        {showOverrideBtn && (
          <button
            type="button"
            onClick={() => {
              const next = !overrideGlobal;
              setOverrideGlobal(next);
              persistPatch({ overrideGlobalSettings: next });
            }}
            className="h-8 px-3.5 rounded-lg text-xs font-semibold text-[#14171a] flex items-center gap-1.5 cursor-pointer hover:brightness-105"
            style={{ backgroundColor: accentColor }}
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>{overrideGlobal ? 'Переопределено' : 'Переопределить'}</span>
          </button>
        )}
      </div>
    </div>
  );

  const navItemClass = (id: SettingsSection) => {
    const active = section === id;
    return `w-full px-3 py-2 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 transition-colors cursor-pointer ${
      active
        ? 'bg-[#22392d] text-white'
        : 'text-slate-300 hover:text-white hover:bg-[#272b33]'
    }`;
  };

  const renderSwitch = (checked: boolean, onChange: () => void, label: string) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`w-10 h-5.5 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
        checked ? '' : 'bg-[#363b47]'
      }`}
      style={checked ? { backgroundColor: accentColor } : undefined}
    >
      <span
        className={`block w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-4.5' : 'translate-x-0'
        }`}
      />
    </button>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Настройки сервера ${server.name}`}
      className="fixed inset-0 bg-black/75 backdrop-blur-xs flex items-center justify-center p-0 md:p-4 z-50"
    >
      <div className="w-full max-w-[920px] h-dvh md:h-[610px] md:max-h-[90vh] bg-[#202329] border-0 md:border md:border-[#323642] rounded-none md:rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Top Modal Header matching screenshots: [Icon] sa > Настройки ... [X] */}
        <div className="h-14 px-3.5 sm:px-5 bg-[#1b1e23] border-b border-[#2c303a] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <ServerIcon
              iconId={iconId}
              customIconUrl={server.customIconUrl}
              name={name || server.name}
              size="xs"
            />
            <span className="text-sm font-medium text-slate-300 truncate max-w-[200px]">
              {name || server.name}
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <h2 className="text-sm font-bold text-white">Настройки</h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSaveAllAndClose}
              className="h-8 px-3.5 rounded-lg text-xs font-semibold text-[#14171a] cursor-pointer hover:brightness-105"
              style={{ backgroundColor: accentColor }}
            >
              Сохранить и закрыть
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть настройки сервера"
              className="w-8 h-8 rounded-full bg-[#272b33] hover:bg-[#323742] text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile horizontal section tabs */}
        <div className="md:hidden flex items-center gap-1.5 px-3 py-2 bg-[#1b1e23] border-b border-[#2c303a] overflow-x-auto shrink-0">
          {(
            [
              ['general', 'Основные'],
              ['installation', 'Установка'],
              ['isolation', 'Изоляция'],
              ['java', 'Java и память'],
              ['network', 'Сеть и окно'],
              ['hooks', 'Команды'],
              ['sync', 'Синхронизация'],
            ] as const
          ).map(([id, label]) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                className={`h-9 px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'bg-[#22392d] text-white' : 'text-slate-300 hover:bg-[#272b33]'
                }`}
                style={active ? { color: accentColor } : undefined}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Two-column body */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Left sidebar navigation */}
          <aside className="hidden md:flex w-56 bg-[#1b1e23] border-r border-[#2c303a] p-3.5 flex-col gap-5 overflow-y-auto shrink-0">
            <div className="space-y-1">
              <div className="px-3 pb-1 text-[11px] font-bold tracking-wider text-slate-400">
                СЕРВЕР
              </div>
              <button
                type="button"
                onClick={() => setSection('general')}
                className={navItemClass('general')}
                style={section === 'general' ? { color: accentColor } : undefined}
              >
                <Info className="w-4 h-4 shrink-0" />
                <span>Основные</span>
              </button>
              <button
                type="button"
                onClick={() => setSection('installation')}
                className={navItemClass('installation')}
                style={section === 'installation' ? { color: accentColor } : undefined}
              >
                <Wrench className="w-4 h-4 shrink-0" />
                <span>Установка</span>
              </button>
            </div>

            <div className="space-y-1">
              <div className="px-3 pb-1 text-[11px] font-bold tracking-wider text-slate-400">
                СЕРВЕР И ЗАПУСК
              </div>
              <button
                type="button"
                onClick={() => setSection('isolation')}
                className={navItemClass('isolation')}
                style={section === 'isolation' ? { color: accentColor } : undefined}
              >
                <Shield className="w-4 h-4 shrink-0" />
                <span className="flex-1">Изоляция</span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-semibold">
                  Бета
                </span>
              </button>
              <button
                type="button"
                onClick={() => setSection('java')}
                className={navItemClass('java')}
                style={section === 'java' ? { color: accentColor } : undefined}
              >
                <Coffee className="w-4 h-4 shrink-0" />
                <span>Java и память</span>
              </button>
              <button
                type="button"
                onClick={() => setSection('network')}
                className={navItemClass('network')}
                style={section === 'network' ? { color: accentColor } : undefined}
              >
                <AppWindow className="w-4 h-4 shrink-0" />
                <span>Сеть и окно</span>
              </button>
              <button
                type="button"
                onClick={() => setSection('hooks')}
                className={navItemClass('hooks')}
                style={section === 'hooks' ? { color: accentColor } : undefined}
              >
                <Code2 className="w-4 h-4 shrink-0" />
                <span>Команды запуска</span>
              </button>
              <button
                type="button"
                onClick={() => setSection('sync')}
                className={navItemClass('sync')}
                style={section === 'sync' ? { color: accentColor } : undefined}
              >
                <SlidersHorizontal className="w-4 h-4 shrink-0" />
                <span>Синхронизация</span>
              </button>
            </div>
          </aside>

          {/* Right section content */}
          <div className="flex-1 bg-[#202329] p-4 sm:p-6 overflow-y-auto">
            {/* 1. Основные */}
            {section === 'general' && (
              <div className="space-y-6">
                <div className="flex flex-col-reverse sm:flex-row sm:items-start justify-between gap-4 sm:gap-6">
                  <div className="flex-1 space-y-4">
                    <div>
                      <label htmlFor="modal-srv-name" className="block text-sm font-bold text-white mb-1.5">
                        Название
                      </label>
                      <input
                        id="modal-srv-name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        onBlur={() => {
                          if (name.trim()) persistPatch({ name: name.trim() }, true);
                        }}
                        className="w-full h-9 px-3 rounded-lg bg-[#2a2e37] border border-[#363b47] text-sm text-white focus:outline-none focus:border-slate-400"
                      />
                    </div>

                    <div>
                      <label htmlFor="modal-srv-desc" className="block text-sm font-bold text-white mb-1.5">
                        Описание сервера
                      </label>
                      <input
                        id="modal-srv-desc"
                        type="text"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        onBlur={() => persistPatch({ description: description.trim() }, true)}
                        placeholder="Краткое описание локального сервера..."
                        className="w-full h-9 px-3 rounded-lg bg-[#2a2e37] border border-[#363b47] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-slate-400"
                      />
                    </div>
                  </div>

                  <div className="shrink-0">
                    <span className="block text-sm font-bold text-white mb-1.5">
                      Иконка
                    </span>
                    <button
                      type="button"
                      onClick={() => setIconPickerOpen(true)}
                      title="Нажмите чтобы открыть редактор иконок"
                      className="relative group cursor-pointer rounded-2xl focus:outline-none"
                    >
                      <ServerIcon
                        iconId={iconId}
                        customIconUrl={server.customIconUrl}
                        name={name || server.name}
                        size="lg"
                        className="w-20 h-20 text-4xl"
                      />
                      <span className="absolute inset-0 rounded-2xl bg-black/45 opacity-0 group-hover:opacity-100 flex items-center justify-center text-xs font-semibold text-white transition-opacity">
                        Изменить
                      </span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-sm font-bold text-white">Создание копии сервера</h4>
                  <button
                    type="button"
                    onClick={() => {
                      onDuplicate(server.id);
                      onClose();
                    }}
                    className="h-9 px-3.5 rounded-lg bg-[#2a2e37] hover:bg-[#353a46] border border-[#383e4b] text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 text-slate-300" />
                    <span>Создать копию</span>
                  </button>
                  <p className="text-xs text-slate-400">
                    Создаёт копию сервера, включая миры, настройки, моды и т. д.
                  </p>
                </div>

                <div className="space-y-2">
                  <h4 className="text-sm font-bold text-white">Канал обновления</h4>
                  <div className="flex items-center gap-2">
                    {(
                      [
                        ['release', 'Релиз'],
                        ['beta', 'Бета'],
                        ['alpha', 'Альфа'],
                      ] as const
                    ).map(([id, label]) => {
                      const active = updateChannel === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            setUpdateChannel(id);
                            persistPatch({ updateChannel: id });
                          }}
                          className={`h-8 px-3.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 cursor-pointer ${
                            active
                              ? 'bg-[#213a2d] border-emerald-500/60 text-white'
                              : 'bg-[#2a2e37] border-[#363b47] text-slate-300 hover:text-white'
                          }`}
                        >
                          {active && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-slate-400">
                    Только релизные версии будут отображаться как доступные обновления.
                  </p>
                </div>

                <div className="space-y-2 pt-2">
                  <h4 className="text-sm font-bold text-white">Удаление сервера</h4>
                  {!confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="h-9 px-4 rounded-lg bg-[#ff4d6d] hover:bg-[#ff375b] text-xs font-bold text-[#1a1014] flex items-center gap-2 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Удалить сервер</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onDelete(server.id);
                          onClose();
                        }}
                        className="h-9 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white cursor-pointer"
                      >
                        Да, удалить навсегда
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="h-9 px-3 rounded-lg bg-[#2a2e37] text-xs font-semibold text-slate-200 cursor-pointer"
                      >
                        Отмена
                      </button>
                    </div>
                  )}
                  <p className="text-xs text-slate-400">
                    Навсегда удаляет сервер с устройства, в том числе миры, настройки и весь установленный контент. Учтите, что после удаления сервера его невозможно восстановить.
                  </p>
                </div>
              </div>
            )}

            {/* 2. Установка */}
            {section === 'installation' && (
              <div className="space-y-5">
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-white">Сведения об установке</h3>
                  <div className="bg-[#1b1e23] border border-[#2f343f] rounded-xl p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Платформа</span>
                      <span className="font-semibold text-white">{core}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Версия игры</span>
                      <span className="font-semibold text-white font-mono">{mcVersion}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Версия {core}</span>
                      <span className="font-semibold text-white font-mono">{loaderVersion}</span>
                    </div>
                  </div>

                  {editingInstall && (
                    <div className="p-4 bg-[#1a1d22] border border-[#343945] rounded-xl grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label htmlFor="inst-core" className="block text-xs text-slate-400 mb-1">
                          Платформа
                        </label>
                        <select
                          id="inst-core"
                          value={core}
                          onChange={(e) => {
                            const nextCore = e.target.value as ServerCore;
                            const nextLoader = (CORE_LOADERS[nextCore] ?? ['official'])[0];
                            setCore(nextCore);
                            setLoaderVersion(nextLoader);
                            persistPatch({ core: nextCore, loaderVersion: nextLoader });
                          }}
                          className="w-full h-8 px-2.5 rounded-lg bg-[#252831] border border-[#363b47] text-xs text-white"
                        >
                          {CORES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="inst-mc" className="block text-xs text-slate-400 mb-1">
                          Версия игры
                        </label>
                        <select
                          id="inst-mc"
                          value={mcVersion}
                          onChange={(e) => {
                            setMcVersion(e.target.value);
                            persistPatch({ mcVersion: e.target.value });
                          }}
                          className="w-full h-8 px-2.5 rounded-lg bg-[#252831] border border-[#363b47] text-xs text-white"
                        >
                          {MINECRAFT_VERSIONS.map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="inst-loader" className="block text-xs text-slate-400 mb-1">
                          Версия {core}
                        </label>
                        <select
                          id="inst-loader"
                          value={loaderVersion}
                          disabled={core === 'Vanilla'}
                          onChange={(e) => {
                            setLoaderVersion(e.target.value);
                            persistPatch({ loaderVersion: e.target.value });
                          }}
                          className="w-full h-8 px-2.5 rounded-lg bg-[#252831] border border-[#363b47] text-xs text-white disabled:opacity-60"
                        >
                          {loaders.map((lv) => (
                            <option key={lv} value={lv}>
                              {lv}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setEditingInstall((v) => !v)}
                    className="h-9 px-4 rounded-lg bg-[#ff9b26] hover:bg-[#ffa842] text-xs font-bold text-[#1a1308] flex items-center gap-1.5 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>{editingInstall ? 'Готово' : 'Изменить'}</span>
                  </button>

                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>
                      Не рекомендуется изменять установку после добавления контента. Это может привести к ошибкам.
                    </span>
                  </div>
                </div>

                <div className="space-y-2.5 pt-2 border-t border-[#2c303a]">
                  <h4 className="text-sm font-bold text-white">Исправление сервера</h4>
                  <button
                    type="button"
                    onClick={() => onRepair(server.id)}
                    className="h-9 px-3.5 rounded-lg bg-[#2a2e37] hover:bg-[#353a46] border border-[#383e4b] text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
                  >
                    <Hammer className="w-3.5 h-3.5 text-slate-300" />
                    <span>Исправить</span>
                  </button>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Переустанавливает зависимости ядра и восстанавливает повреждённые файлы. Может устранить проблемы с запуском из-за ошибок лаунчера.
                  </p>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setAdvancedInstallOpen((v) => !v)}
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-white cursor-pointer"
                  >
                    <span>Расширенные</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${
                        advancedInstallOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {advancedInstallOpen && (
                    <div className="mt-3 p-3.5 rounded-xl bg-[#1a1d22] border border-[#2f343f] text-xs space-y-2 text-slate-300">
                      <div>Путь папки сервера: <code className="text-slate-100">{server.folderPath}</code></div>
                      <div>Автоматическое принятие EULA: <span className="text-emerald-400">eula=true</span></div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 3. Изоляция */}
            {section === 'isolation' && (
              <div className="space-y-5">
                {renderSectionHeader(
                  'Изоляция и безопасность',
                  'Управление сетевой доступностью, автоперезапуском и проверкой лицензии.',
                  false,
                )}
                <div className="divide-y divide-[#2b2f39]">
                  <div className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-semibold text-white">
                        Автоперезапуск при сбое
                      </div>
                      <div className="text-xs text-slate-400">
                        Автоматически перезапускать процесс сервера при критической ошибке.
                      </div>
                    </div>
                    {renderSwitch(
                      autoRestart,
                      () => {
                        const next = !autoRestart;
                        setAutoRestart(next);
                        persistPatch({ autoRestart: next });
                      },
                      'Автоперезапуск при сбое',
                    )}
                  </div>

                  <div className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-semibold text-white">
                        Проверка лицензии (online-mode)
                      </div>
                      <div className="text-xs text-slate-400">
                        Отключите, чтобы разрешить вход с локальных и оффлайн-аккаунтов.
                      </div>
                    </div>
                    {renderSwitch(
                      onlineMode,
                      () => {
                        const next = !onlineMode;
                        setOnlineMode(next);
                        persistPatch({ onlineMode: next });
                      },
                      'Проверка лицензии',
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* 4. Java и память */}
            {section === 'java' && (
              <div className="space-y-5">
                {renderSectionHeader(
                  'Настройки Java и памяти',
                  overrideGlobal
                    ? 'Используются индивидуальные настройки этого сервера.'
                    : 'Используются настройки по умолчанию из приложения.',
                )}

                <div className="space-y-2">
                  <div className="text-sm font-bold text-white">Выделенная память</div>
                  <div className="flex items-center gap-4">
                    <span className="text-xs text-slate-400 font-mono shrink-0">512 MB</span>
                    <input
                      type="range"
                      min={512}
                      max={16384}
                      step={512}
                      value={ramMb}
                      aria-label="Выделенная память"
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setRamMb(val);
                        persistPatch({ ramMb: val }, true);
                      }}
                      className="flex-1 accent-emerald-500 cursor-pointer"
                    />
                    <span className="text-xs text-slate-400 font-mono shrink-0">16 GB</span>
                    <input
                      type="number"
                      min={512}
                      max={65536}
                      step={512}
                      value={ramMb}
                      aria-label="Выделенная память в МБ"
                      onChange={(e) => {
                        const val = Math.max(512, Number(e.target.value) || 512);
                        setRamMb(val);
                        persistPatch({ ramMb: val }, true);
                      }}
                      className="w-20 h-9 px-2.5 rounded-lg bg-[#2a2e37] border border-[#363b47] text-sm font-mono text-white text-center tabular-nums"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-sm font-bold text-white">Расположение Java</div>
                  <p className="text-xs text-slate-400">
                    Для версии Minecraft {mcVersion} этого сервера рекомендуется Java 21.
                  </p>
                  <div className="p-3 rounded-xl bg-[#1b1e23] border border-[#2f343f] space-y-2.5">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={javaPath}
                        onChange={(e) => setJavaPath(e.target.value)}
                        onBlur={() => persistPatch({ javaPath }, true)}
                        aria-label="Путь к Java"
                        className="flex-1 h-9 px-3 rounded-lg bg-[#252932] border border-[#343945] font-mono text-xs text-slate-200 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(javaPath).catch(() => {});
                          onToast('Путь к Java скопирован');
                        }}
                        aria-label="Копировать путь Java"
                        className="h-9 w-9 rounded-lg bg-[#2a2e37] hover:bg-[#353a46] flex items-center justify-center text-slate-300 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between relative">
                      <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Верная</span>
                      </span>

                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setJavaMenuOpen((v) => !v)}
                          className="h-8 px-3 rounded-lg bg-[#2a2e37] hover:bg-[#353a46] border border-[#383e4b] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                        >
                          <Search className="w-3.5 h-3.5 text-slate-300" />
                          <span>Обнаружить</span>
                          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                        </button>
                        {javaMenuOpen && (
                          <div className="absolute right-0 mt-1.5 w-80 bg-[#1a1d22] border border-[#363b47] rounded-xl shadow-2xl p-1.5 z-20">
                            {JAVA_VERSIONS.map((jv) => (
                              <button
                                key={jv}
                                type="button"
                                onClick={() => {
                                  setJavaPath(jv);
                                  persistPatch({ javaPath: jv });
                                  setJavaMenuOpen(false);
                                }}
                                className="w-full px-2.5 py-2 rounded-lg text-left font-mono text-[11px] text-slate-200 hover:bg-[#2a2e37] truncate cursor-pointer"
                              >
                                {jv}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <label htmlFor="java-flags" className="block text-sm font-bold text-white mb-1.5">
                    Аргументы Java
                  </label>
                  <input
                    id="java-flags"
                    type="text"
                    value={jvmFlags}
                    onChange={(e) => setJvmFlags(e.target.value)}
                    onBlur={() => persistPatch({ jvmFlags }, true)}
                    placeholder="Введите аргументы Java..."
                    className="w-full h-9 px-3 rounded-lg bg-[#2a2e37] border border-[#363b47] font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="env-vars" className="block text-sm font-bold text-white mb-1.5">
                    Переменные среды
                  </label>
                  <input
                    id="env-vars"
                    type="text"
                    value={envVars}
                    onChange={(e) => setEnvVars(e.target.value)}
                    onBlur={() => persistPatch({ envVars }, true)}
                    placeholder="Введите переменные среды..."
                    className="w-full h-9 px-3 rounded-lg bg-[#2a2e37] border border-[#363b47] font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* 5. Сеть и окно */}
            {section === 'network' && (
              <div className="space-y-4">
                {renderSectionHeader(
                  'Настройки сети и окна консоли',
                  'Параметры локального порта, режима игры и окна консоли сервера.',
                )}

                <div className="flex items-center justify-between py-2">
                  <div>
                    <div className="text-sm font-bold text-white">Запуск без графического окна (nogui)</div>
                    <div className="text-xs text-slate-400">
                      Снижает потребление ОЗУ, выводя логи только в консоль ServerForge.
                    </div>
                  </div>
                  {renderSwitch(
                    nogui,
                    () => {
                      const next = !nogui;
                      setNogui(next);
                      persistPatch({ nogui: next });
                    },
                    'Режим nogui',
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="net-port" className="block text-xs font-bold text-white mb-1">
                      Порт сервера
                    </label>
                    <input
                      id="net-port"
                      type="number"
                      value={port}
                      onChange={(e) => setPort(Number(e.target.value))}
                      onBlur={() => persistPatch({ port }, true)}
                      className="w-full h-9 px-3 rounded-lg bg-[#2a2e37] border border-[#363b47] font-mono text-sm text-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="net-players" className="block text-xs font-bold text-white mb-1">
                      Максимум игроков
                    </label>
                    <input
                      id="net-players"
                      type="number"
                      value={maxPlayers}
                      onChange={(e) => setMaxPlayers(Number(e.target.value))}
                      onBlur={() => persistPatch({ maxPlayers }, true)}
                      className="w-full h-9 px-3 rounded-lg bg-[#2a2e37] border border-[#363b47] font-mono text-sm text-white tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="net-mode" className="block text-xs font-bold text-white mb-1">
                      Режим игры
                    </label>
                    <select
                      id="net-mode"
                      value={gamemode}
                      onChange={(e) => {
                        const val = e.target.value as ServerInstance['gamemode'];
                        setGamemode(val);
                        persistPatch({ gamemode: val });
                      }}
                      className="w-full h-9 px-3 rounded-lg bg-[#2a2e37] border border-[#363b47] text-xs text-white"
                    >
                      <option value="survival">Выживание</option>
                      <option value="creative">Творческий</option>
                      <option value="adventure">Приключение</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="net-diff" className="block text-xs font-bold text-white mb-1">
                      Сложность
                    </label>
                    <select
                      id="net-diff"
                      value={difficulty}
                      onChange={(e) => {
                        const val = e.target.value as ServerInstance['difficulty'];
                        setDifficulty(val);
                        persistPatch({ difficulty: val });
                      }}
                      className="w-full h-9 px-3 rounded-lg bg-[#2a2e37] border border-[#363b47] text-xs text-white"
                    >
                      <option value="peaceful">Мирная</option>
                      <option value="easy">Лёгкая</option>
                      <option value="normal">Нормальная</option>
                      <option value="hard">Сложная</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="net-motd" className="block text-xs font-bold text-white mb-1">
                    MOTD (описание в списке серверов)
                  </label>
                  <input
                    id="net-motd"
                    type="text"
                    value={motd}
                    onChange={(e) => setMotd(e.target.value)}
                    onBlur={() => persistPatch({ motd }, true)}
                    className="w-full h-9 px-3 rounded-lg bg-[#2a2e37] border border-[#363b47] text-xs text-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-bold text-white">Ширина</div>
                      <div className="text-xs text-slate-400">Ширина окна консоли при запуске.</div>
                    </div>
                    <input
                      type="number"
                      value={consoleWidth}
                      onChange={(e) => setConsoleWidth(Number(e.target.value))}
                      onBlur={() => persistPatch({ consoleWidth }, true)}
                      aria-label="Ширина окна"
                      className="w-24 h-9 px-3 rounded-lg bg-[#2a2e37] border border-[#363b47] font-mono text-sm text-white"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-bold text-white">Высота</div>
                      <div className="text-xs text-slate-400">Высота окна консоли при запуске.</div>
                    </div>
                    <input
                      type="number"
                      value={consoleHeight}
                      onChange={(e) => setConsoleHeight(Number(e.target.value))}
                      onBlur={() => persistPatch({ consoleHeight }, true)}
                      aria-label="Высота окна"
                      className="w-24 h-9 px-3 rounded-lg bg-[#2a2e37] border border-[#363b47] font-mono text-sm text-white"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 6. Команды запуска */}
            {section === 'hooks' && (
              <div className="space-y-4">
                {renderSectionHeader(
                  'Настройки команд запуска',
                  overrideGlobal
                    ? 'Используются команды запуска этого сервера.'
                    : 'Используются настройки по умолчанию из приложения.',
                )}

                <div>
                  <label htmlFor="hook-pre" className="block text-sm font-bold text-white mb-1">
                    Перед запуском
                  </label>
                  <input
                    id="hook-pre"
                    type="text"
                    value={preLaunchCmd}
                    onChange={(e) => setPreLaunchCmd(e.target.value)}
                    onBlur={() => persistPatch({ preLaunchCmd }, true)}
                    placeholder="Введите команду перед запуском..."
                    className="w-full h-9 px-3 rounded-lg bg-[#2a2e37] border border-[#363b47] font-mono text-xs text-white placeholder:text-slate-500"
                  />
                  <p className="text-xs text-slate-400 mt-1">Выполняется перед запуском сервера.</p>
                </div>

                <div>
                  <label htmlFor="hook-wrap" className="block text-sm font-bold text-white mb-1">
                    Обёртка
                  </label>
                  <input
                    id="hook-wrap"
                    type="text"
                    value={wrapperCmd}
                    onChange={(e) => setWrapperCmd(e.target.value)}
                    onBlur={() => persistPatch({ wrapperCmd }, true)}
                    placeholder="Введите команду-обёртку..."
                    className="w-full h-9 px-3 rounded-lg bg-[#2a2e37] border border-[#363b47] font-mono text-xs text-white placeholder:text-slate-500"
                  />
                  <p className="text-xs text-slate-400 mt-1">Команда-обёртка для запуска ядра сервера.</p>
                </div>

                <div>
                  <label htmlFor="hook-post" className="block text-sm font-bold text-white mb-1">
                    После выхода
                  </label>
                  <input
                    id="hook-post"
                    type="text"
                    value={postExitCmd}
                    onChange={(e) => setPostExitCmd(e.target.value)}
                    onBlur={() => persistPatch({ postExitCmd }, true)}
                    placeholder="Введите команду после остановки..."
                    className="w-full h-9 px-3 rounded-lg bg-[#2a2e37] border border-[#363b47] font-mono text-xs text-white placeholder:text-slate-500"
                  />
                  <p className="text-xs text-slate-400 mt-1">Выполняется после остановки сервера.</p>
                </div>

                <div className="pt-2 text-xs text-slate-400 space-y-1">
                  <div>Команды выполняются в рабочем каталоге сервера. Переменные:</div>
                  <ul className="list-disc pl-5 space-y-0.5 font-mono text-[11px] text-slate-300">
                    <li>$INST_NAME: название сервера</li>
                    <li>$INST_ID: имя папки сервера</li>
                    <li>$INST_DIR: абсолютный путь к папке сервера</li>
                    <li>$INST_MC_DIR: аналог $INST_DIR</li>
                    <li>$INST_JAVA: абсолютный путь к Java</li>
                    <li>$INST_JAVA_ARGS: аргументы JVM, передаваемые серверу</li>
                  </ul>
                </div>
              </div>
            )}

            {/* 7. Синхронизация */}
            {section === 'sync' && (
              <div className="space-y-4">
                {renderSectionHeader(
                  'Глобальные настройки',
                  'Включить переопределения для прекращения синхронизации для этого сервера.',
                  false,
                )}

                <div className="divide-y divide-[#2b2f39]">
                  {(
                    [
                      [
                        'serverProps',
                        'Рассинхронизация настроек сервера',
                        'Оставить server.properties этого сервера отдельно от общего шаблона.',
                      ],
                      [
                        'playersList',
                        'Рассинхронизация списков игроков',
                        'Оставить ops.json и whitelist.json этого сервера отдельно.',
                      ],
                      [
                        'resourcePacks',
                        'Рассинхронизация наборов ресурсов',
                        'Оставить наборы ресурсов этого сервера отдельно.',
                      ],
                      [
                        'commandHistory',
                        'Рассинхронизация истории команд',
                        'Оставить историю команд консоли этого сервера отдельно.',
                      ],
                      [
                        'savedTools',
                        'Рассинхронизация сохранённых инструментов',
                        'Оставить сохранённые скрипты и инструменты этого сервера отдельно.',
                      ],
                    ] as const
                  ).map(([key, title, desc]) => (
                    <div key={key} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-sm font-bold text-white">{title}</div>
                        <div className="text-xs text-slate-400">{desc}</div>
                      </div>
                      {renderSwitch(
                        syncOverrides[key],
                        () => {
                          const next = {
                            ...syncOverrides,
                            [key]: !syncOverrides[key],
                          };
                          setSyncOverrides(next);
                          persistPatch({ syncOverrides: next });
                        },
                        title,
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <IconEditorModal
        open={iconPickerOpen}
        initialIconId={iconId}
        serverName={name || server.name}
        accentColor={accentColor}
        onClose={() => setIconPickerOpen(false)}
        onSave={(nextIconId) => {
          setIconId(nextIconId);
          persistPatch({ iconId: nextIconId, customIconUrl: undefined });
        }}
      />
    </div>
  );
}
