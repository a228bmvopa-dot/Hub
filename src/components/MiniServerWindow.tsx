import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  AlignLeft,
  Check,
  ChevronRight,
  Copy,
  Cpu,
  Folder,
  Globe,
  Heart,
  History,
  Play,
  Power,
  Puzzle,
  RotateCw,
  Save,
  Search,
  Send,
  Shield,
  SlidersHorizontal,
  Square,
  Terminal,
  Trash2,
  UserPlus,
  Users,
  Utensils,
  Wifi,
} from 'lucide-react';
import type { ServerInstance } from '../types/server';
import { fetchHubNetworkInfo, type HubNetworkInfo } from '../utils/hubSync';
import { formatDuration } from '../utils/serverLogic';
import { SaturnLogo } from './SaturnLogo';
import { ServerIcon } from './ServerIcon';
import { TelemetryGrid } from './TelemetryCharts';

interface MiniServerWindowProps {
  server: ServerInstance | null;
  accentColor: string;
  onStart: (serverId: string) => void;
  onStop: (serverId: string) => void;
  onRestart: (serverId: string) => void;
  onSendCommand: (serverId: string, command: string) => void;
  onClearLogs?: (serverId: string) => void;
  onToggleMod?: (serverId: string, modId: string) => void;
  onUpdateServer: (serverId: string, patch: Partial<ServerInstance>) => void;
  onToast: (message: string) => void;
}

type MiniSection =
  | 'server'
  | 'console'
  | 'logs'
  | 'settings'
  | 'core'
  | 'content'
  | 'worlds'
  | 'players'
  | 'monitoring'
  | 'files'
  | 'backups';

interface NavEntry {
  id: MiniSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  chevron?: boolean;
  warn?: boolean;
  badge?: string | number;
}

const SECTION_TITLE: Record<MiniSection, string> = {
  server: 'Сервер',
  console: 'Консоль',
  logs: 'Журнал',
  settings: 'Настройки',
  core: 'Ядро',
  content: 'Контент',
  worlds: 'Миры',
  players: 'Игроки',
  monitoring: 'Мониторинг',
  files: 'Файлы',
  backups: 'Резервные копии',
};

export const MiniServerWindow: React.FC<MiniServerWindowProps> = ({
  server,
  accentColor,
  onStart,
  onStop,
  onRestart,
  onSendCommand,
  onClearLogs,
  onToggleMod,
  onUpdateServer,
  onToast,
}) => {
  const [section, setSection] = useState<MiniSection>('server');
  const [network, setNetwork] = useState<HubNetworkInfo | null>(null);
  const [command, setCommand] = useState('');
  const [newWhitelist, setNewWhitelist] = useState('');
  const [logLevelFilter, setLogLevelFilter] = useState<'ALL' | 'INFO' | 'WARN' | 'ERROR'>('ALL');
  const [logSearch, setLogSearch] = useState('');
  const [modSearch, setModSearch] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const logsEndRef = useRef<HTMLDivElement>(null);

  // Quick server.properties draft state
  const [motdDraft, setMotdDraft] = useState(server?.motd ?? '');
  const [maxPlayersDraft, setMaxPlayersDraft] = useState(server?.maxPlayers ?? 20);
  const [onlineModeDraft, setOnlineModeDraft] = useState(server?.onlineMode ?? true);
  const [hardcoreDraft, setHardcoreDraft] = useState(Boolean(server?.hardcore));
  const [pvpDraft, setPvpDraft] = useState(server?.pvp ?? true);
  const [gamemodeDraft, setGamemodeDraft] = useState<ServerInstance['gamemode']>(server?.gamemode ?? 'survival');
  const [difficultyDraft, setDifficultyDraft] = useState<ServerInstance['difficulty']>(server?.difficulty ?? 'normal');

  useEffect(() => {
    void fetchHubNetworkInfo().then((info) => {
      if (info) setNetwork(info);
    });
  }, []);

  useEffect(() => {
    if (!server) return;
    setMotdDraft(server.motd ?? '');
    setMaxPlayersDraft(server.maxPlayers ?? 20);
    setOnlineModeDraft(server.onlineMode ?? true);
    setHardcoreDraft(Boolean(server.hardcore));
    setPvpDraft(server.pvp ?? true);
    setGamemodeDraft(server.gamemode ?? 'survival');
    setDifficultyDraft(server.difficulty ?? 'normal');
  }, [server?.id]);

  const cleanLogs = useMemo(
    () => (server?.logs ?? []).filter((l) => l.source !== 'Monitor'),
    [server?.logs],
  );

  useEffect(() => {
    if (section === 'console') {
      logsEndRef.current?.scrollIntoView({ behavior: 'auto' });
    }
  }, [section, cleanLogs.length]);

  if (!server) {
    return (
      <div className="h-dvh w-full bg-[#15181d] text-slate-200 flex flex-col items-center justify-center p-6 text-center gap-3">
        <SaturnLogo size={48} color={accentColor} />
        <h1 className="text-lg font-bold text-white">Сервер не найден</h1>
        <p className="text-sm text-slate-400">
          Выбранный сервер был удалён или список серверов пока пуст.
        </p>
      </div>
    );
  }

  const isRunning = server.status === 'running' || server.status === 'restarting';
  const isTransitioning = server.status === 'starting' || server.status === 'restarting';
  const statusColor = isRunning
    ? '#10b981'
    : isTransitioning
      ? '#f59e0b'
      : '#f43f5e';
  const statusLabel =
    server.status === 'running'
      ? 'Онлайн'
      : server.status === 'restarting'
        ? 'Перезапуск'
        : server.status === 'starting'
          ? 'Запуск...'
          : 'Оффлайн';

  const lastPt = server.telemetry?.[server.telemetry.length - 1];
  const cpuPct = isRunning ? Math.round(lastPt?.cpu ?? 0) : 0;
  const ramUsedMb = isRunning ? Math.round(lastPt?.ramMb ?? 0) : 0;
  const ramPct = server.ramMb > 0 ? Math.min(100, Math.round((ramUsedMb / server.ramMb) * 100)) : 0;
  const localAddr = `127.0.0.1:${server.port}`;

  const backups = (server.files ?? []).filter((f) =>
    /backup|резерв|\.zip$/i.test(f.name) || /backup/i.test(f.path),
  );
  const filteredLogs = cleanLogs.filter((l) => {
    if (logLevelFilter !== 'ALL' && l.level !== logLevelFilter) return false;
    if (logSearch.trim()) {
      const q = logSearch.trim().toLowerCase();
      return (
        l.message.toLowerCase().includes(q) ||
        l.source.toLowerCase().includes(q)
      );
    }
    return true;
  });
  const filteredMods = (server.mods ?? []).filter((m) =>
    modSearch.trim()
      ? m.name.toLowerCase().includes(modSearch.trim().toLowerCase()) ||
        (m.fileName ?? '').toLowerCase().includes(modSearch.trim().toLowerCase())
      : true,
  );

  const navGroups: NavEntry[][] = [
    [
      { id: 'server', label: 'Сервер', icon: Power },
      { id: 'console', label: 'Консоль', icon: Terminal },
      { id: 'logs', label: 'Журнал', icon: AlignLeft },
    ],
    [
      { id: 'settings', label: 'Настройки', icon: SlidersHorizontal },
      { id: 'core', label: 'Ядро', icon: Cpu },
      {
        id: 'content',
        label: 'Контент',
        icon: Puzzle,
        badge: server.mods.length > 0 ? server.mods.length : undefined,
      },
      { id: 'worlds', label: 'Миры', icon: Globe },
    ],
    [
      {
        id: 'players',
        label: 'Игроки',
        icon: Users,
        chevron: true,
        badge: server.players.length > 0 ? server.players.length : undefined,
      },
      { id: 'monitoring', label: 'Мониторинг', icon: Activity },
      { id: 'files', label: 'Файлы', icon: Folder },
      {
        id: 'backups',
        label: 'Резервные копии',
        icon: History,
        warn: backups.length === 0,
      },
    ],
  ];

  const copyText = (val: string, key: string, label: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedKey(key);
    onToast(`Скопировано: ${label}`);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  };

  const handleCommandSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = command.trim();
    if (!trimmed) return;
    onSendCommand(server.id, trimmed);
    setCommand('');
  };

  const handleAddWhitelist = (e: React.FormEvent) => {
    e.preventDefault();
    const nick = newWhitelist.trim();
    if (!nick) return;
    const current = server.whitelist ?? [];
    if (!current.some((p) => p.toLowerCase() === nick.toLowerCase())) {
      onUpdateServer(server.id, { whitelist: [...current, nick] });
      onSendCommand(server.id, `whitelist add ${nick}`);
      onToast(`${nick} добавлен в белый список`);
    }
    setNewWhitelist('');
  };

  const handleRemoveWhitelist = (nick: string) => {
    const current = server.whitelist ?? [];
    onUpdateServer(server.id, { whitelist: current.filter((p) => p !== nick) });
    onSendCommand(server.id, `whitelist remove ${nick}`);
  };

  const handleSaveQuickSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const safeMax = Math.max(1, Math.min(500, Number(maxPlayersDraft) || 20));
    onUpdateServer(server.id, {
      motd: motdDraft.trim(),
      maxPlayers: safeMax,
      onlineMode: onlineModeDraft,
      hardcore: hardcoreDraft,
      pvp: pvpDraft,
      gamemode: gamemodeDraft,
      difficulty: difficultyDraft,
    });
    onToast('Настройки сервера сохранены');
  };

  return (
    <div className="h-dvh w-full bg-[#15181d] text-slate-100 flex overflow-hidden select-none">
      {/* Aternos-style Dark Sidebar styled for SaturnHub */}
      <aside className="w-[218px] sm:w-[228px] shrink-0 bg-[#1a1d23] border-r border-[#2a2f3a] flex flex-col overflow-hidden">
        {/* Server status header card with colored vertical edge bar */}
        <div className="relative p-3.5 bg-[#20242c] border-b border-[#2e3440] shrink-0">
          <div
            className="absolute right-0 top-0 bottom-0 w-1"
            style={{ backgroundColor: statusColor }}
          />
          <div className="flex items-center gap-2.5 min-w-0 pr-1.5">
            <ServerIcon
              iconId={server.iconId}
              customIconUrl={server.customIconUrl}
              name={server.name}
              size="sm"
            />
            <div className="min-w-0">
              <div className="font-bold text-sm text-white truncate" title={server.name}>
                {server.name}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span
                  className="inline-flex items-center justify-center w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: statusColor }}
                >
                  <span className="w-1.5 h-1.5 rounded-[1px] bg-[#1a1d23]" />
                </span>
                <span
                  className="text-xs font-semibold truncate"
                  style={{ color: statusColor }}
                >
                  {statusLabel}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Grouped Navigation */}
        <nav
          aria-label="Навигация по серверу"
          className="flex-1 overflow-y-auto py-2 px-2 space-y-2"
        >
          {navGroups.map((group, gIdx) => (
            <div key={gIdx}>
              {gIdx > 0 && <div className="h-px bg-[#292e39] mx-2 my-2" />}
              <div className="space-y-0.5">
                {group.map(({ id, label, icon: Icon, chevron, warn, badge }) => {
                  const active = section === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSection(id)}
                      data-testid={`mini-nav-${id}`}
                      className={`w-full h-9 px-2.5 rounded-lg flex items-center gap-2.5 text-sm font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#262b35] text-white border border-[#363d4b]'
                          : 'text-slate-300 hover:text-white hover:bg-[#22262f] border border-transparent'
                      }`}
                    >
                      <span
                        className="shrink-0 flex items-center justify-center"
                        style={active ? { color: accentColor } : undefined}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="truncate flex-1 text-left">{label}</span>
                      {warn && (
                        <AlertTriangle
                          className="w-3.5 h-3.5 text-amber-400 shrink-0"
                          aria-label="Нет резервных копий"
                        />
                      )}
                      {badge !== undefined && (
                        <span className="text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded bg-[#16191f] text-slate-300 shrink-0">
                          {badge}
                        </span>
                      )}
                      {chevron && (
                        <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Subtle SaturnHub footer */}
        <div className="px-3 py-2.5 border-t border-[#262b34] flex items-center gap-2 shrink-0 bg-[#171a20]">
          <SaturnLogo size={18} color={accentColor} />
          <span className="text-xs font-semibold text-slate-400 tracking-tight">
            SaturnHub
          </span>
        </div>
      </aside>

      {/* Main Content Pane */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* Pane Header */}
        <header className="h-12 px-4 bg-[#181b21] border-b border-[#2a2f3a] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="text-sm font-bold text-white truncate">
              {SECTION_TITLE[section]}
            </h1>
            <span className="text-xs text-slate-400 font-mono truncate hidden sm:inline">
              {server.core} {server.mcVersion} • :{server.port}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {!isRunning ? (
              <button
                type="button"
                onClick={() => onStart(server.id)}
                disabled={isTransitioning}
                className="h-8 px-3 rounded-lg text-xs font-bold text-[#101418] flex items-center gap-1.5 cursor-pointer hover:brightness-105 disabled:opacity-60"
                style={{ backgroundColor: accentColor }}
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Запустить</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onRestart(server.id)}
                  className="h-8 px-2.5 rounded-lg text-xs font-semibold bg-[#252a34] hover:bg-[#303643] border border-[#363d4b] text-slate-100 flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCw className={`w-3.5 h-3.5 ${server.status === 'restarting' ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">Рестарт</span>
                </button>
                <button
                  type="button"
                  onClick={() => onStop(server.id)}
                  className="h-8 px-2.5 rounded-lg text-xs font-semibold bg-rose-600/90 hover:bg-rose-500 text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <Square className="w-3 h-3 fill-current" />
                  <span className="hidden sm:inline">Стоп</span>
                </button>
              </>
            )}
          </div>
        </header>

        {/* Pane Body */}
        <main className="flex-1 overflow-y-auto p-4 space-y-3.5 select-text">
          {section === 'server' && (
            <div className="space-y-3.5">
              {/* Address card */}
              <div className="bg-[#1b1f26] border border-[#2d333e] rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs text-slate-400">Локальный адрес</div>
                    <div className="text-lg font-mono font-bold text-white select-all tabular-nums mt-0.5">
                      {localAddr}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(localAddr, 'local', localAddr)}
                    className="h-9 px-3.5 rounded-lg bg-[#252b35] hover:bg-[#303846] border border-[#374050] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedKey === 'local' ? (
                      <>
                        <Check className="w-3.5 h-3.5" style={{ color: accentColor }} />
                        <span style={{ color: accentColor }}>Скопировано</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Копировать IP</span>
                      </>
                    )}
                  </button>
                </div>

                {server.playitAddress && server.playitAddress.trim().length > 0 && (
                  <div className="flex items-center justify-between gap-2 bg-[#14171d] border border-[#2a303b] rounded-lg px-3 py-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Wifi className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
                      <div className="min-w-0">
                        <div className="text-[11px] text-slate-400">Публичный адрес (playit.gg)</div>
                        <div className="font-mono text-xs text-white truncate">{server.playitAddress}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(server.playitAddress!, 'playit', server.playitAddress!)}
                      className="h-7 px-2.5 rounded-md bg-[#232833] hover:bg-[#2d3442] text-xs text-slate-200 cursor-pointer shrink-0"
                    >
                      {copiedKey === 'playit' ? 'Готово' : 'Копия'}
                    </button>
                  </div>
                )}

                {(network?.radminIps ?? []).slice(0, 1).map((ip) => {
                  const addr = `${ip}:${server.port}`;
                  return (
                    <div
                      key={addr}
                      className="flex items-center justify-between gap-2 bg-[#14171d] border border-[#2a303b] rounded-lg px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] text-slate-400">Radmin VPN</div>
                        <div className="font-mono text-xs text-slate-200 truncate">{addr}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyText(addr, addr, addr)}
                        className="h-7 px-2.5 rounded-md bg-[#232833] hover:bg-[#2d3442] text-xs text-slate-200 cursor-pointer shrink-0"
                      >
                        Копия
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* KPI Grid */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-[#1b1f26] border border-[#2d333e] rounded-xl p-3.5">
                  <div className="text-xs text-slate-400">Процессор (CPU)</div>
                  <div className="text-xl font-bold text-white mt-1 tabular-nums">{cpuPct}%</div>
                  <div className="h-1.5 bg-[#292f3b] rounded-full mt-2 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${Math.min(100, cpuPct)}%`, backgroundColor: accentColor }}
                    />
                  </div>
                </div>
                <div className="bg-[#1b1f26] border border-[#2d333e] rounded-xl p-3.5">
                  <div className="text-xs text-slate-400">Память (ОЗУ)</div>
                  <div className="text-xl font-bold text-white mt-1 tabular-nums">
                    {ramUsedMb} <span className="text-xs font-normal text-slate-400">/ {server.ramMb} МБ</span>
                  </div>
                  <div className="h-1.5 bg-[#292f3b] rounded-full mt-2 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${ramPct}%`, backgroundColor: '#f59e0b' }}
                    />
                  </div>
                </div>
                <div className="bg-[#1b1f26] border border-[#2d333e] rounded-xl p-3.5 flex items-center justify-between">
                  <span className="text-xs text-slate-400">Аптайм</span>
                  <span className="font-mono font-semibold text-sm text-white tabular-nums">
                    {isRunning ? formatDuration(server.uptimeSeconds) : '00:00:00'}
                  </span>
                </div>
                <div className="bg-[#1b1f26] border border-[#2d333e] rounded-xl p-3.5 flex items-center justify-between">
                  <span className="text-xs text-slate-400">Игроки</span>
                  <span className="font-mono font-semibold text-sm text-white tabular-nums">
                    {server.players.length} / {server.maxPlayers}
                  </span>
                </div>
              </div>
            </div>
          )}

          {section === 'console' && (
            <div className="flex flex-col h-full min-h-[360px] bg-[#101216] border border-[#2d333e] rounded-xl overflow-hidden">
              <div className="px-3 py-2 border-b border-[#252a33] flex items-center justify-between bg-[#171a20]">
                <span className="text-xs font-medium text-slate-300">
                  Вывод сервера ({cleanLogs.length})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const raw = cleanLogs
                        .map((l) => `[${l.timestamp}] [${l.source}/${l.level}] ${l.message}`)
                        .join('\n');
                      copyText(raw, 'console', 'Консоль сервера');
                    }}
                    className="text-xs text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Копия</span>
                  </button>
                  {onClearLogs && (
                    <button
                      type="button"
                      onClick={() => onClearLogs(server.id)}
                      className="text-xs text-slate-400 hover:text-rose-400 flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Очистить</span>
                    </button>
                  )}
                </div>
              </div>
              <div className="flex-1 overflow-y-auto p-3 font-mono text-xs space-y-1">
                {cleanLogs.length === 0 ? (
                  <div className="text-slate-500">Консоль пуста. Запустите сервер для просмотра вывода.</div>
                ) : (
                  cleanLogs.map((l) => (
                    <div
                      key={l.id}
                      className={`break-words leading-relaxed ${
                        l.level === 'ERROR'
                          ? 'text-rose-400'
                          : l.level === 'WARN'
                            ? 'text-amber-300'
                            : 'text-slate-200'
                      }`}
                    >
                      <span className="text-slate-500">[{l.timestamp}]</span>{' '}
                      <span className="text-slate-400">[{l.source}/{l.level}]</span>{' '}
                      {l.message}
                    </div>
                  ))
                )}
                <div ref={logsEndRef} />
              </div>
            </div>
          )}

          {section === 'logs' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[160px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={logSearch}
                    onChange={(e) => setLogSearch(e.target.value)}
                    placeholder="Поиск по журналу..."
                    className="w-full h-8 pl-8 pr-3 rounded-lg bg-[#1b1f26] border border-[#2d333e] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-slate-500"
                  />
                </div>
                {(['ALL', 'INFO', 'WARN', 'ERROR'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setLogLevelFilter(lvl)}
                    className={`h-8 px-2.5 rounded-lg text-xs font-semibold cursor-pointer border ${
                      logLevelFilter === lvl
                        ? 'bg-[#262c37] border-[#3c4557] text-white'
                        : 'bg-[#1b1f26] border-[#2d333e] text-slate-400 hover:text-white'
                    }`}
                  >
                    {lvl === 'ALL' ? 'Все' : lvl}
                  </button>
                ))}
              </div>
              <div className="bg-[#101216] border border-[#2d333e] rounded-xl p-3 font-mono text-xs space-y-1 max-h-[420px] overflow-y-auto">
                {filteredLogs.length === 0 ? (
                  <div className="text-slate-500">Записи не найдены.</div>
                ) : (
                  filteredLogs.map((l) => (
                    <div
                      key={l.id}
                      className={`break-words leading-relaxed ${
                        l.level === 'ERROR'
                          ? 'text-rose-400'
                          : l.level === 'WARN'
                            ? 'text-amber-300'
                            : 'text-slate-300'
                      }`}
                    >
                      <span className="text-slate-500">[{l.timestamp}]</span>{' '}
                      <span className="text-slate-400">[{l.source}/{l.level}]</span>{' '}
                      {l.message}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {section === 'settings' && (
            <form onSubmit={handleSaveQuickSettings} className="space-y-3.5">
              <div className="bg-[#1b1f26] border border-[#2d333e] rounded-xl p-4 space-y-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Описание в списке серверов (motd)
                  </label>
                  <input
                    value={motdDraft}
                    onChange={(e) => setMotdDraft(e.target.value)}
                    placeholder="Мой сервер SaturnHub"
                    className="w-full h-9 px-3 rounded-lg bg-[#14171d] border border-[#2d333e] text-sm text-white focus:outline-none focus:border-slate-500"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Режим игры</label>
                    <select
                      value={gamemodeDraft}
                      onChange={(e) => setGamemodeDraft(e.target.value as ServerInstance['gamemode'])}
                      className="w-full h-9 px-2.5 rounded-lg bg-[#14171d] border border-[#2d333e] text-sm text-white"
                    >
                      <option value="survival">Выживание</option>
                      <option value="creative">Творческий</option>
                      <option value="adventure">Приключения</option>
                      <option value="spectator">Наблюдатель</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Сложность</label>
                    <select
                      value={difficultyDraft}
                      onChange={(e) => setDifficultyDraft(e.target.value as ServerInstance['difficulty'])}
                      className="w-full h-9 px-2.5 rounded-lg bg-[#14171d] border border-[#2d333e] text-sm text-white"
                    >
                      <option value="peaceful">Мирная</option>
                      <option value="easy">Лёгкая</option>
                      <option value="normal">Обычная</option>
                      <option value="hard">Сложная</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Макс. игроков</label>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={maxPlayersDraft}
                      onChange={(e) => setMaxPlayersDraft(Number(e.target.value))}
                      className="w-full h-9 px-3 rounded-lg bg-[#14171d] border border-[#2d333e] text-sm text-white font-mono"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setOnlineModeDraft((v) => !v)}
                    className={`h-9 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                      !onlineModeDraft
                        ? 'bg-[#192836] text-sky-300 border-sky-500/45'
                        : 'bg-[#14171d] text-slate-300 border-[#2d333e]'
                    }`}
                  >
                    Пиратский: {!onlineModeDraft ? 'Да' : 'Нет'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setHardcoreDraft((v) => !v)}
                    className={`h-9 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                      hardcoreDraft
                        ? 'bg-rose-500/15 text-rose-300 border-rose-500/45'
                        : 'bg-[#14171d] text-slate-300 border-[#2d333e]'
                    }`}
                  >
                    Хардкор: {hardcoreDraft ? 'Вкл' : 'Выкл'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPvpDraft((v) => !v)}
                    className={`h-9 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                      pvpDraft
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/45'
                        : 'bg-[#14171d] text-slate-300 border-[#2d333e]'
                    }`}
                  >
                    PvP: {pvpDraft ? 'Вкл' : 'Выкл'}
                  </button>
                </div>
                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    className="h-9 px-4 rounded-lg text-xs font-bold text-[#101418] flex items-center gap-1.5 cursor-pointer"
                    style={{ backgroundColor: accentColor }}
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Сохранить</span>
                  </button>
                </div>
              </div>
            </form>
          )}

          {section === 'core' && (
            <div className="bg-[#1b1f26] border border-[#2d333e] rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[#292f3b] pb-2.5">
                <span className="text-xs text-slate-400">Ядро сервера</span>
                <span className="text-sm font-bold text-white">{server.core}</span>
              </div>
              <div className="flex items-center justify-between border-b border-[#292f3b] pb-2.5">
                <span className="text-xs text-slate-400">Версия Minecraft</span>
                <span className="text-sm font-mono font-semibold text-white">{server.mcVersion}</span>
              </div>
              {server.core !== 'Vanilla' && (
                <div className="flex items-center justify-between border-b border-[#292f3b] pb-2.5">
                  <span className="text-xs text-slate-400">Версия загрузчика</span>
                  <span className="text-sm font-mono text-slate-200">{server.loaderVersion}</span>
                </div>
              )}
              <div className="flex items-center justify-between border-b border-[#292f3b] pb-2.5">
                <span className="text-xs text-slate-400">Выделено ОЗУ</span>
                <span className="text-sm font-mono text-white">{server.ramMb} МБ</span>
              </div>
              <div className="flex items-center justify-between border-b border-[#292f3b] pb-2.5">
                <span className="text-xs text-slate-400">Java Runtime</span>
                <span className="text-xs font-mono text-slate-300 truncate max-w-[260px]" title={server.javaPath || 'Автоподбор'}>
                  {server.javaPath || 'Автоподбор'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium text-white">Режим без GUI (nogui)</div>
                  <div className="text-xs text-slate-400">Скрывает стандартное окно сервера</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !(server.nogui ?? true);
                    onUpdateServer(server.id, { nogui: next });
                    onToast(next ? 'nogui включён' : 'nogui выключен');
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer border ${
                    (server.nogui ?? true)
                      ? 'bg-[#192836] text-sky-300 border-sky-500/45'
                      : 'bg-[#14171d] text-slate-400 border-[#2d333e]'
                  }`}
                >
                  {(server.nogui ?? true) ? 'Включён' : 'Выключен'}
                </button>
              </div>
            </div>
          )}

          {section === 'content' && (
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={modSearch}
                  onChange={(e) => setModSearch(e.target.value)}
                  placeholder="Поиск модов / плагинов..."
                  className="w-full h-9 pl-8 pr-3 rounded-lg bg-[#1b1f26] border border-[#2d333e] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-slate-500"
                />
              </div>
              <div className="space-y-2">
                {filteredMods.length === 0 ? (
                  <div className="bg-[#1b1f26] border border-[#2d333e] rounded-xl p-5 text-center text-xs text-slate-400">
                    Контент не найден.
                  </div>
                ) : (
                  filteredMods.map((mod) => (
                    <div
                      key={mod.id}
                      className="bg-[#1b1f26] border border-[#2d333e] rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">{mod.name}</div>
                        <div className="text-xs text-slate-400 font-mono truncate">
                          {mod.version} {mod.fileName ? `• ${mod.fileName}` : ''}
                        </div>
                      </div>
                      {onToggleMod && (
                        <button
                          type="button"
                          onClick={() => onToggleMod(server.id, mod.id)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer border shrink-0 ${
                            mod.enabled
                              ? 'bg-[#192836] text-sky-300 border-sky-500/45'
                              : 'bg-[#14171d] text-slate-400 border-[#2d333e]'
                          }`}
                        >
                          {mod.enabled ? 'Вкл' : 'Выкл'}
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {section === 'worlds' && (
            <div className="space-y-2.5">
              {(server.worlds ?? []).length === 0 ? (
                <div className="bg-[#1b1f26] border border-[#2d333e] rounded-xl p-5 text-center text-xs text-slate-400">
                  Миры появятся после первого запуска сервера.
                </div>
              ) : (
                (server.worlds ?? []).map((w) => (
                  <div
                    key={w.id}
                    className="bg-[#1b1f26] border border-[#2d333e] rounded-xl p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-white truncate">{w.name}</span>
                      <span className="text-xs font-mono text-slate-400">{w.sizeMb} МБ</span>
                    </div>
                    <div className="text-xs text-slate-400 font-mono truncate">
                      Сид: {w.seed || 'случайный'} • Измерение: {w.dimension}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {section === 'players' && (
            <div className="space-y-3">
              <div className="space-y-2">
                {server.players.length === 0 ? (
                  <div className="bg-[#1b1f26] border border-[#2d333e] rounded-xl p-4 text-center text-xs text-slate-400">
                    {isRunning
                      ? 'Сейчас на сервере нет игроков.'
                      : 'Запустите сервер, чтобы управлять игроками.'}
                  </div>
                ) : (
                  server.players.map((pl) => (
                    <div
                      key={pl.name}
                      className="bg-[#1b1f26] border border-[#2d333e] rounded-xl p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-white truncate">{pl.name}</div>
                          <div className="text-xs text-slate-400">
                            {pl.role === 'admin' ? 'Оператор' : 'Игрок'} • {pl.pingMs} мс
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSendCommand(server.id, `op ${pl.name}`)}
                          className="h-8 px-2 rounded-lg bg-[#252a34] hover:bg-[#313846] text-xs text-slate-200 flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Shield className="w-3 h-3" />
                          <span>OP</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onSendCommand(server.id, `effect give ${pl.name} minecraft:instant_health 1 5`)}
                          className="h-8 px-2 rounded-lg bg-[#252a34] hover:bg-[#313846] text-xs text-slate-200 flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Heart className="w-3 h-3" />
                          <span>Хил</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onSendCommand(server.id, `effect give ${pl.name} minecraft:saturation 1 10`)}
                          className="h-8 px-2 rounded-lg bg-[#252a34] hover:bg-[#313846] text-xs text-slate-200 flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Utensils className="w-3 h-3" />
                          <span>Еда</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onSendCommand(server.id, `tp ${pl.name} 0 80 0`)}
                          className="h-8 px-2 rounded-lg bg-[#252a34] hover:bg-[#313846] text-xs text-slate-200 cursor-pointer"
                        >
                          Спавн
                        </button>
                        <button
                          type="button"
                          onClick={() => onSendCommand(server.id, `kick ${pl.name} Отключён из окна управления`)}
                          className="h-8 px-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-xs text-amber-300 cursor-pointer"
                        >
                          Кик
                        </button>
                        <button
                          type="button"
                          onClick={() => onSendCommand(server.id, `ban ${pl.name} Забанен из окна управления`)}
                          className="h-8 px-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-xs text-rose-300 cursor-pointer"
                        >
                          Бан
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Whitelist */}
              <div className="bg-[#1b1f26] border border-[#2d333e] rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white">Белый список</span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !server.whitelistEnabled;
                      onUpdateServer(server.id, { whitelistEnabled: next });
                      onSendCommand(server.id, next ? 'whitelist on' : 'whitelist off');
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer border ${
                      server.whitelistEnabled
                        ? 'bg-[#192836] text-sky-300 border-sky-500/45'
                        : 'bg-[#14171d] text-slate-300 border-[#2d333e]'
                    }`}
                  >
                    {server.whitelistEnabled ? 'Включён' : 'Выключен'}
                  </button>
                </div>
                <form onSubmit={handleAddWhitelist} className="flex gap-2">
                  <input
                    value={newWhitelist}
                    onChange={(e) => setNewWhitelist(e.target.value)}
                    placeholder="Ник игрока"
                    className="flex-1 min-w-0 h-8 px-3 rounded-lg bg-[#14171d] border border-[#2d333e] text-xs text-white placeholder:text-slate-500 outline-none focus:border-slate-500"
                  />
                  <button
                    type="submit"
                    className="h-8 px-3 rounded-lg bg-[#252a34] hover:bg-[#313846] text-xs text-white flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Добавить</span>
                  </button>
                </form>
                {(server.whitelist ?? []).length > 0 && (
                  <div className="space-y-1 max-h-32 overflow-y-auto">
                    {(server.whitelist ?? []).map((nick) => (
                      <div
                        key={nick}
                        className="flex items-center justify-between bg-[#14171d] border border-[#292f3b] rounded-lg px-3 py-1.5 text-xs"
                      >
                        <span className="text-slate-200 truncate">{nick}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveWhitelist(nick)}
                          className="text-slate-400 hover:text-rose-400 cursor-pointer"
                          title="Удалить"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {section === 'monitoring' && (
            <TelemetryGrid
              telemetry={server.telemetry ?? []}
              maxRamMb={server.ramMb}
              showCpu
              showGpu
              showRam
              showTraffic
              accentColor={accentColor}
            />
          )}

          {section === 'files' && (
            <div className="bg-[#1b1f26] border border-[#2d333e] rounded-xl overflow-hidden">
              {(server.files ?? []).length === 0 ? (
                <div className="p-5 text-center text-xs text-slate-400">
                  Файлы сервера ещё не загружены.
                </div>
              ) : (
                <div className="divide-y divide-[#252a34]">
                  {(server.files ?? []).slice(0, 40).map((f) => (
                    <div
                      key={f.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Folder className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="font-mono text-slate-200 truncate">{f.name}</span>
                      </div>
                      <span className="text-slate-400 font-mono shrink-0">{f.sizeLabel}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {section === 'backups' && (
            <div className="space-y-3">
              {backups.length === 0 ? (
                <div className="bg-[#1b1f26] border border-amber-500/30 rounded-xl p-5 flex flex-col items-center text-center gap-2.5">
                  <AlertTriangle className="w-7 h-7 text-amber-400" />
                  <div className="text-sm font-bold text-white">Резервных копий нет</div>
                  <p className="text-xs text-slate-400 max-w-sm">
                    Сохраняйте мир командой <span className="font-mono text-slate-200">save-all</span> или создавайте архив перед установкой крупных модов.
                  </p>
                  {isRunning && (
                    <button
                      type="button"
                      onClick={() => {
                        onSendCommand(server.id, 'save-all');
                        onToast('Отправлена команда save-all для сохранения мира');
                      }}
                      className="mt-1 h-8 px-3.5 rounded-lg text-xs font-semibold text-[#101418] cursor-pointer"
                      style={{ backgroundColor: accentColor }}
                    >
                      Сохранить мир (save-all)
                    </button>
                  )}
                </div>
              ) : (
                backups.map((b) => (
                  <div
                    key={b.id}
                    className="bg-[#1b1f26] border border-[#2d333e] rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-mono text-slate-200 truncate">{b.name}</span>
                    <span className="text-slate-400 font-mono shrink-0">{b.sizeLabel}</span>
                  </div>
                ))
              )}
            </div>
          )}
        </main>

        {/* Bottom quick command bar */}
        <form
          onSubmit={handleCommandSubmit}
          className="px-3.5 py-2.5 bg-[#181b21] border-t border-[#2a2f3a] flex items-center gap-2 shrink-0"
        >
          <Terminal className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder={isRunning ? 'Команда сервера (say, op, save-all, stop)...' : 'Сервер остановлен'}
            className="flex-1 min-w-0 h-9 px-3 rounded-lg bg-[#12151a] border border-[#2d333e] text-xs text-white font-mono placeholder:text-slate-500 outline-none focus:border-slate-500"
          />
          <button
            type="submit"
            aria-label="Отправить команду"
            className="w-9 h-9 rounded-lg bg-[#252b35] hover:bg-[#313846] text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
