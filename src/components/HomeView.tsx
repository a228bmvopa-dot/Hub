import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowDownAZ,
  ArrowUp,
  ArrowUpAZ,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  EyeOff,
  FolderPlus,
  Layers,
  Link2,
  MoreHorizontal,
  MoreVertical,
  Pencil,
  Play,
  Plus,
  RotateCw,
  Search,
  Server,
  SlidersHorizontal,
  Square,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { ServerCore, ServerInstance } from '../types/server';
import {
  formatDuration,
  formatExactRuDate,
  formatRelativeTime,
  pluralizeRuBuilds,
} from '../utils/serverLogic';
import { ServerIcon } from './ServerIcon';

type SortField =
  | 'name'
  | 'lastRunAt'
  | 'totalPlaySeconds'
  | 'createdAt'
  | 'modifiedAt'
  | 'core'
  | 'mcVersion';

type GroupByMode = 'none' | 'custom' | 'type' | 'core' | 'mcVersion';

interface HomeViewProps {
  servers: ServerInstance[];
  customGroups: string[];
  accentColor: string;
  hostUsername: string;
  onSelectServer: (serverId: string) => void;
  onStartServer: (serverId: string) => void;
  onStopServer: (serverId: string) => void;
  onRestartServer: (serverId: string) => void;
  onCreateShortcut: (serverId: string) => void;
  onOpenCreateModal: () => void;
  onUpdateServer: (serverId: string, patch: Partial<ServerInstance>) => void;
  onAddGroup: (groupName: string, initialServerIds?: string[]) => void;
  onRenameGroup: (oldName: string, newName: string) => void;
  onDeleteGroup: (groupName: string) => void;
  onReorderGroups: (nextGroups: string[]) => void;
  onAssignServersToGroup: (groupName: string, serverIds: string[]) => void;
  onToast: (message: string) => void;
}

const SORT_OPTIONS: { id: SortField; label: string; ascLabel: string; descLabel: string }[] = [
  { id: 'name', label: 'Название', ascLabel: 'А–Я', descLabel: 'Я–А' },
  { id: 'lastRunAt', label: 'Последний запуск', ascLabel: 'Сначала старые', descLabel: 'Сначала новые' },
  { id: 'totalPlaySeconds', label: 'Часы игры', ascLabel: 'Меньше', descLabel: 'Больше' },
  { id: 'createdAt', label: 'Дата создания', ascLabel: 'Сначала старые', descLabel: 'Сначала новые' },
  { id: 'modifiedAt', label: 'Дата изменения', ascLabel: 'Сначала старые', descLabel: 'Сначала новые' },
  { id: 'core', label: 'Загрузчик', ascLabel: 'А–Я', descLabel: 'Я–А' },
  { id: 'mcVersion', label: 'Версия игры', ascLabel: 'Старые', descLabel: 'Новые' },
];

const GROUP_OPTIONS: { id: GroupByMode; label: string }[] = [
  { id: 'none', label: 'Без группировки' },
  { id: 'custom', label: 'Своя группа' },
  { id: 'type', label: 'Тип сборки' },
  { id: 'core', label: 'Загрузчик' },
  { id: 'mcVersion', label: 'Версия игры' },
];

export function HomeView({
  servers,
  customGroups,
  accentColor,
  hostUsername,
  onSelectServer,
  onStartServer,
  onStopServer,
  onRestartServer,
  onCreateShortcut,
  onOpenCreateModal,
  onUpdateServer,
  onAddGroup,
  onRenameGroup,
  onDeleteGroup,
  onReorderGroups,
  onAssignServersToGroup,
  onToast,
}: HomeViewProps) {
  const [libTab, setLibTab] = useState<'installed' | 'cloud'>('installed');
  const [recentVisibleCount, setRecentVisibleCount] = useState(4);
  const [recentLimitHit, setRecentLimitHit] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortField>('lastRunAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [sortOpen, setSortOpen] = useState(false);
  const [groupBy, setGroupBy] = useState<GroupByMode>('none');
  const [groupOpen, setGroupOpen] = useState(false);

  const [filterOpen, setFilterOpen] = useState(false);
  const [filterVersion, setFilterVersion] = useState('');
  const [filterCore, setFilterCore] = useState<'' | ServerCore>('');
  const [filterAccess, setFilterAccess] = useState<'all' | 'local' | 'shared'>('all');
  const [filterOwner, setFilterOwner] = useState<'all' | 'me' | 'others'>('all');

  const [newGroupModal, setNewGroupModal] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupSearch, setNewGroupSearch] = useState('');
  const [newGroupSelectedIds, setNewGroupSelectedIds] = useState<string[]>([]);

  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [openGroupMenu, setOpenGroupMenu] = useState<string | null>(null);
  const [renameGroupModal, setRenameGroupModal] = useState<{ oldName: string; draft: string } | null>(null);
  const [addToGroupModal, setAddToGroupModal] = useState<{ groupName: string; search: string; selectedIds: string[] } | null>(null);

  const recentServers = useMemo(() => {
    return [...servers]
      .filter((s) => !s.hiddenFromHome)
      .sort((a, b) => (b.lastRunAt ?? b.createdAt) - (a.lastRunAt ?? a.createdAt));
  }, [servers]);

  const displayedRecent = recentServers.slice(0, recentVisibleCount);

  const availableVersions = useMemo(
    () => Array.from(new Set(servers.map((s) => s.mcVersion))).sort().reverse(),
    [servers],
  );
  const availableCores = useMemo(
    () => Array.from(new Set(servers.map((s) => s.core))).sort(),
    [servers],
  );

  const filteredLibrary = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = servers.filter((srv) => {
      if (libTab === 'cloud' && srv.accessScope !== 'shared') return false;
      if (q && !`${srv.name} ${srv.core} ${srv.mcVersion} ${srv.description}`.toLowerCase().includes(q)) return false;
      if (filterVersion && srv.mcVersion !== filterVersion) return false;
      if (filterCore && srv.core !== filterCore) return false;
      if (filterAccess !== 'all' && (srv.accessScope ?? 'local') !== filterAccess) return false;
      const isMine = !srv.ownerName || srv.ownerName === hostUsername || srv.ownerName === 'Вы';
      if (filterOwner === 'me' && !isMine) return false;
      if (filterOwner === 'others' && isMine) return false;
      return true;
    });

    const dir = sortDir === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      switch (sortBy) {
        case 'name':
          return a.name.localeCompare(b.name, 'ru') * dir;
        case 'lastRunAt':
          return ((a.lastRunAt ?? 0) - (b.lastRunAt ?? 0)) * dir;
        case 'totalPlaySeconds':
          return ((a.totalPlaySeconds ?? 0) - (b.totalPlaySeconds ?? 0)) * dir;
        case 'createdAt':
          return (a.createdAt - b.createdAt) * dir;
        case 'modifiedAt':
          return ((a.lastRunAt ?? a.createdAt) - (b.lastRunAt ?? b.createdAt)) * dir;
        case 'core':
          return a.core.localeCompare(b.core, 'ru') * dir;
        case 'mcVersion':
          return a.mcVersion.localeCompare(b.mcVersion, undefined, { numeric: true }) * dir;
      }
    });
    return list;
  }, [servers, libTab, query, filterVersion, filterCore, filterAccess, filterOwner, hostUsername, sortBy, sortDir]);

  const groupedLibrary = useMemo(() => {
    if (groupBy === 'none') return [{ label: '', items: filteredLibrary, isCustom: false, isUngrouped: false }];
    const map = new Map<string, ServerInstance[]>();
    if (groupBy === 'custom') {
      for (const g of customGroups) {
        map.set(g, []);
      }
    }
    for (const srv of filteredLibrary) {
      let key = 'Без группы';
      if (groupBy === 'custom') key = srv.groupName && customGroups.includes(srv.groupName) ? srv.groupName : 'Без группы';
      else if (groupBy === 'type') key = srv.accessScope === 'shared' ? 'Совместные' : 'Локальные';
      else if (groupBy === 'core') key = srv.core;
      else if (groupBy === 'mcVersion') key = `Minecraft ${srv.mcVersion}`;
      const bucket = map.get(key) ?? [];
      bucket.push(srv);
      map.set(key, bucket);
    }
    if (groupBy === 'custom') {
      const ordered: { label: string; items: ServerInstance[]; isCustom: boolean; isUngrouped: boolean }[] = [];
      for (const g of customGroups) {
        ordered.push({ label: g, items: map.get(g) ?? [], isCustom: true, isUngrouped: false });
      }
      const ungrouped = map.get('Без группы') ?? [];
      if (ungrouped.length > 0 || ordered.length === 0) {
        ordered.push({ label: 'Без группы', items: ungrouped, isCustom: false, isUngrouped: true });
      }
      return ordered;
    }
    return Array.from(map.entries()).map(([label, items]) => ({
      label,
      items,
      isCustom: false,
      isUngrouped: label === 'Без группы',
    }));
  }, [filteredLibrary, groupBy, customGroups]);

  const currentSort = SORT_OPTIONS.find((o) => o.id === sortBy) ?? SORT_OPTIONS[0];
  const currentGroup = GROUP_OPTIONS.find((o) => o.id === groupBy) ?? GROUP_OPTIONS[0];

  const handleRecentResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startCount = recentVisibleCount;
    const rowH = 72;
    const onMove = (ev: MouseEvent) => {
      const delta = Math.round((ev.clientY - startY) / rowH);
      const next = startCount + delta;
      if (next > recentServers.length || next < 1) {
        setRecentLimitHit(true);
      } else {
        setRecentLimitHit(false);
      }
      setRecentVisibleCount(Math.max(1, Math.min(Math.max(1, recentServers.length), next)));
    };
    const onUp = () => {
      setRecentLimitHit(false);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const renderServerCard = (srv: ServerInstance, isRecent = false) => {
    const isRunning = srv.status === 'running' || srv.status === 'restarting';
    const ts = srv.lastRunAt ?? srv.createdAt;
    const pingText = isRunning ? `${srv.lastPingMs ?? 12} мс` : '—';
    const playersCount = srv.players.length;
    const menuOpen = openMenuId === `${isRecent ? 'r' : 'l'}-${srv.id}`;

    return (
      <div
        key={`${isRecent ? 'recent' : 'lib'}-${srv.id}`}
        className="relative bg-[#1b1e23] hover:bg-[#21252c] border border-[#2c3039] rounded-xl p-3 flex items-center justify-between gap-3 transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => onSelectServer(srv.id)}
            className="shrink-0 cursor-pointer"
          >
            <ServerIcon iconId={srv.iconId} customIconUrl={srv.customIconUrl} name={srv.name} size="md" />
          </button>

          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => onSelectServer(srv.id)}
                className="font-bold text-white truncate hover:underline cursor-pointer text-left"
                title={srv.name}
              >
                {srv.name}
              </button>
              <span
                className={`inline-block w-2 h-2 rounded-full shrink-0 ${
                  isRunning ? 'bg-[#1bd96a]' : 'bg-slate-500'
                }`}
                title={isRunning ? 'Запущен' : 'Остановлен'}
              />
              <span className="text-slate-400 font-mono shrink-0">{pingText}</span>
              <span className="text-slate-400 inline-flex items-center gap-1 shrink-0">
                <Users className="w-3.5 h-3.5" />
                {playersCount} в игре
              </span>
            </div>

            <div className="flex items-center gap-2 text-slate-400 min-w-0">
              <button
                type="button"
                onClick={() => onSelectServer(srv.id)}
                className="inline-flex items-center gap-1 hover:text-white hover:underline truncate max-w-[200px] cursor-pointer"
                title={`${srv.core} ${srv.mcVersion}`}
              >
                <Server className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{srv.core} {srv.mcVersion}</span>
              </button>
              <span aria-hidden="true">•</span>
              <span
                className="truncate cursor-default"
                title={formatExactRuDate(ts)}
              >
                {formatRelativeTime(ts)}
              </span>
              {srv.totalPlaySeconds > 0 && (
                <>
                  <span aria-hidden="true">•</span>
                  <span className="truncate shrink-0">{formatDuration(srv.totalPlaySeconds)}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!isRunning ? (
            <button
              type="button"
              onClick={() => onStartServer(srv.id)}
              style={{ backgroundColor: accentColor }}
              className="h-9 px-3.5 rounded-lg font-semibold text-[#14171a] inline-flex items-center gap-1.5 cursor-pointer hover:brightness-105"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Играть</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onStopServer(srv.id)}
              className="h-9 px-3.5 rounded-lg font-semibold bg-rose-600/90 hover:bg-rose-500 text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Стоп</span>
            </button>
          )}

          <div className="relative">
            <button
              type="button"
              aria-label={`Действия для ${srv.name}`}
              onClick={() => setOpenMenuId(menuOpen ? null : `${isRecent ? 'r' : 'l'}-${srv.id}`)}
              className="w-9 h-9 rounded-lg bg-[#252932] hover:bg-[#313643] border border-[#343946] text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-1.5 w-60 bg-[#20232a] border border-[#353a46] rounded-xl shadow-2xl py-1.5 z-40">
                <button
                  type="button"
                  onClick={() => {
                    onStartServer(srv.id);
                    setOpenMenuId(null);
                  }}
                  className="w-full px-3.5 py-2 text-left text-slate-100 hover:bg-[#2b303a] flex items-center gap-2.5 cursor-pointer"
                >
                  <Play className="w-4 h-4 text-[#1bd96a]" />
                  <span>Запустить сборку</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSelectServer(srv.id);
                    setOpenMenuId(null);
                  }}
                  className="w-full px-3.5 py-2 text-left text-slate-100 hover:bg-[#2b303a] flex items-center gap-2.5 cursor-pointer"
                >
                  <Layers className="w-4 h-4 text-slate-400" />
                  <span>Посмотреть сборку</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRestartServer(srv.id);
                    setOpenMenuId(null);
                  }}
                  className="w-full px-3.5 py-2 text-left text-slate-100 hover:bg-[#2b303a] flex items-center gap-2.5 cursor-pointer"
                >
                  <RotateCw className="w-4 h-4 text-slate-400" />
                  <span>Перезагрузить</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const addr = `127.0.0.1:${srv.port}`;
                    navigator.clipboard?.writeText(addr).catch(() => {});
                    onToast(`Адрес скопирован: ${addr}`);
                    setOpenMenuId(null);
                  }}
                  className="w-full px-3.5 py-2 text-left text-slate-100 hover:bg-[#2b303a] flex items-center gap-2.5 cursor-pointer"
                >
                  <Copy className="w-4 h-4 text-slate-400" />
                  <span>Копировать адрес</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateServer(srv.id, { hiddenFromHome: !srv.hiddenFromHome });
                    onToast(
                      srv.hiddenFromHome
                        ? `"${srv.name}" снова показывается на главной`
                        : `"${srv.name}" скрыт из недавних`,
                    );
                    setOpenMenuId(null);
                  }}
                  className="w-full px-3.5 py-2 text-left text-slate-100 hover:bg-[#2b303a] flex items-center gap-2.5 cursor-pointer"
                >
                  <EyeOff className="w-4 h-4 text-slate-400" />
                  <span>{srv.hiddenFromHome ? 'Показывать на главной' : 'Не показывать на главной'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCreateShortcut(srv.id);
                    setOpenMenuId(null);
                  }}
                  className="w-full px-3.5 py-2 text-left text-slate-100 hover:bg-[#2b303a] flex items-center gap-2.5 cursor-pointer"
                >
                  <Link2 className="w-4 h-4 text-slate-400" />
                  <span>Создать ярлык</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
      {/* Recent Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h1 className="font-bold text-white">Недавние</h1>
          <span className="text-slate-400">
            {displayedRecent.length} из {recentServers.length}
          </span>
        </div>

        {recentServers.length === 0 ? (
          <div className="bg-[#1b1e23] border border-[#2c3039] rounded-xl p-6 text-center space-y-2">
            <p className="text-slate-300 font-medium">Недавних серверов пока нет</p>
            <button
              type="button"
              onClick={onOpenCreateModal}
              style={{ backgroundColor: accentColor }}
              className="h-9 px-4 rounded-lg font-semibold text-[#14171a] cursor-pointer"
            >
              Создать сервер
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {displayedRecent.map((s) => renderServerCard(s, true))}
          </div>
        )}

        {/* Drag handle to resize Recent list */}
        <div
          role="separator"
          aria-orientation="horizontal"
          onMouseDown={handleRecentResize}
          title="Потяните для изменения размера"
          className={`py-2 flex flex-col items-center justify-center gap-1 cursor-ns-resize rounded-lg transition-colors ${
            recentLimitHit
              ? 'bg-rose-500/15 border border-rose-500/60 shadow-[0_0_12px_rgba(244,63,94,0.35)]'
              : 'hover:bg-[#1e2128]'
          }`}
        >
          <div className={`w-16 h-0.5 rounded-full ${recentLimitHit ? 'bg-rose-400' : 'bg-[#3c4250]'}`} />
          <span className={recentLimitHit ? 'text-rose-300 font-medium' : 'text-slate-500'}>
            {recentLimitHit ? 'Больше недавних серверов нет' : 'Потяните для изменения размера'}
          </span>
        </div>
      </section>

      {/* Library Section */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="font-bold text-white mr-2">Библиотека</h2>
            <button
              type="button"
              onClick={() => setLibTab('installed')}
              className={`h-9 px-3.5 rounded-lg font-medium cursor-pointer transition-colors ${
                libTab === 'installed'
                  ? 'bg-[#282c36] text-white border border-[#3a404f]'
                  : 'text-slate-400 hover:text-white hover:bg-[#1f232a]'
              }`}
            >
              Установлено ({servers.length})
            </button>
            <button
              type="button"
              onClick={() => setLibTab('cloud')}
              className={`h-9 px-3.5 rounded-lg font-medium cursor-pointer transition-colors ${
                libTab === 'cloud'
                  ? 'bg-[#282c36] text-white border border-[#3a404f]'
                  : 'text-slate-400 hover:text-white hover:bg-[#1f232a]'
              }`}
            >
              Облако ({servers.filter((s) => s.accessScope === 'shared').length})
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setNewGroupName(`Группа ${customGroups.length + 1}`);
                setNewGroupSearch('');
                setNewGroupSelectedIds([]);
                setNewGroupModal(true);
              }}
              className="h-9 px-3.5 rounded-lg bg-[#242832] hover:bg-[#2f3441] border border-[#353a46] text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FolderPlus className="w-4 h-4" />
              <span>Новая группа</span>
            </button>
            <button
              type="button"
              onClick={onOpenCreateModal}
              style={{ backgroundColor: accentColor }}
              className="h-9 px-3.5 rounded-lg text-[#14171a] font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:brightness-105"
            >
              <Plus className="w-4 h-4" />
              <span>Новая сборка</span>
            </button>
          </div>
        </div>

        {/* Search, Sort, Group & Filter toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Поиск по ${pluralizeRuBuilds(servers.length)}`}
              className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#1b1e23] border border-[#2c3039] text-white placeholder:text-slate-500 focus:outline-none focus:border-[#1bd96a]"
            />
          </div>

          {/* Sort dropdown with 2-way toggle */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setSortOpen((v) => !v);
                setGroupOpen(false);
              }}
              className="h-10 px-3 rounded-lg bg-[#1b1e23] hover:bg-[#242830] border border-[#2c3039] text-slate-200 inline-flex items-center gap-2 cursor-pointer"
            >
              {sortDir === 'asc' ? <ArrowDownAZ className="w-4 h-4" /> : <ArrowUpAZ className="w-4 h-4" />}
              <span>{currentSort.label}</span>
            </button>
            {sortOpen && (
              <div className="absolute right-0 mt-1.5 w-64 bg-[#20232a] border border-[#353a46] rounded-xl shadow-2xl p-1.5 z-40 space-y-0.5">
                {SORT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSortBy(opt.id)}
                    className={`w-full px-3 py-2 text-left rounded-lg cursor-pointer ${
                      sortBy === opt.id
                        ? 'bg-[#2c323f] text-white font-semibold'
                        : 'text-slate-300 hover:bg-[#282d38]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
                <div className="pt-1.5 mt-1 border-t border-[#2f343f] grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSortDir('asc');
                      setSortOpen(false);
                    }}
                    className={`h-8 rounded-lg cursor-pointer ${
                      sortDir === 'asc'
                        ? 'bg-[#1bd96a]/20 text-[#1bd96a] font-semibold'
                        : 'bg-[#181b21] text-slate-300 hover:bg-[#282d38]'
                    }`}
                  >
                    {currentSort.ascLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSortDir('desc');
                      setSortOpen(false);
                    }}
                    className={`h-8 rounded-lg cursor-pointer ${
                      sortDir === 'desc'
                        ? 'bg-[#1bd96a]/20 text-[#1bd96a] font-semibold'
                        : 'bg-[#181b21] text-slate-300 hover:bg-[#282d38]'
                    }`}
                  >
                    {currentSort.descLabel}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Group dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setGroupOpen((v) => !v);
                setSortOpen(false);
              }}
              className="h-10 px-3 rounded-lg bg-[#1b1e23] hover:bg-[#242830] border border-[#2c3039] text-slate-200 inline-flex items-center gap-2 cursor-pointer"
            >
              <Layers className="w-4 h-4" />
              <span>{currentGroup.label}</span>
            </button>
            {groupOpen && (
              <div className="absolute right-0 mt-1.5 w-52 bg-[#20232a] border border-[#353a46] rounded-xl shadow-2xl p-1.5 z-40 space-y-0.5">
                {GROUP_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setGroupBy(opt.id);
                      setGroupOpen(false);
                    }}
                    className={`w-full px-3 py-2 text-left rounded-lg cursor-pointer ${
                      groupBy === opt.id
                        ? 'bg-[#2c323f] text-white font-semibold'
                        : 'text-slate-300 hover:bg-[#282d38]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setFilterOpen((v) => !v)}
            className={`h-10 px-3 rounded-lg border inline-flex items-center gap-2 cursor-pointer ${
              filterOpen || filterVersion || filterCore || filterAccess !== 'all' || filterOwner !== 'all'
                ? 'bg-[#282d38] border-[#1bd96a]/50 text-white'
                : 'bg-[#1b1e23] border-[#2c3039] text-slate-200 hover:bg-[#242830]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Фильтр</span>
          </button>
        </div>

        {/* Extra Filters Panel */}
        {filterOpen && (
          <div className="bg-[#1b1e23] border border-[#2c3039] rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="space-y-1">
              <span className="text-slate-400">Версия игры</span>
              <select
                value={filterVersion}
                onChange={(e) => setFilterVersion(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg bg-[#14161a] border border-[#2d313b] text-white"
              >
                <option value="">Любая</option>
                {availableVersions.map((v) => (
                  <option key={v} value={v}>{v}</option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-slate-400">Загрузчик</span>
              <select
                value={filterCore}
                onChange={(e) => setFilterCore(e.target.value as '' | ServerCore)}
                className="w-full h-9 px-2.5 rounded-lg bg-[#14161a] border border-[#2d313b] text-white"
              >
                <option value="">Любой</option>
                {availableCores.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-slate-400">Доступ</span>
              <select
                value={filterAccess}
                onChange={(e) => setFilterAccess(e.target.value as 'all' | 'local' | 'shared')}
                className="w-full h-9 px-2.5 rounded-lg bg-[#14161a] border border-[#2d313b] text-white"
              >
                <option value="all">Все</option>
                <option value="local">Локальный</option>
                <option value="shared">Совместный</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-slate-400">Владелец</span>
              <select
                value={filterOwner}
                onChange={(e) => setFilterOwner(e.target.value as 'all' | 'me' | 'others')}
                className="w-full h-9 px-2.5 rounded-lg bg-[#14161a] border border-[#2d313b] text-white"
              >
                <option value="all">Все</option>
                <option value="me">Вы</option>
                <option value="others">Другие</option>
              </select>
            </label>
          </div>
        )}

        {/* Library Items */}
        {filteredLibrary.length === 0 && !(groupBy === 'custom' && customGroups.length > 0) ? (
          <div className="bg-[#1b1e23] border border-[#2c3039] rounded-xl p-6 text-center text-slate-400">
            {libTab === 'cloud'
              ? 'Нет сборок с совместным доступом. Отметьте сервер как «Совместный», чтобы он отображался здесь.'
              : 'Ничего не найдено по выбранным фильтрам.'}
          </div>
        ) : (
          <div className="space-y-4">
            {groupedLibrary.map((grp) => {
              const collapsed = grp.label ? Boolean(collapsedGroups[grp.label]) : false;
              const customIdx = grp.isCustom ? customGroups.indexOf(grp.label) : -1;
              const canMoveUp = grp.isCustom && customIdx > 0;
              const canMoveDown = grp.isCustom && customIdx !== -1 && customIdx < customGroups.length - 1;
              return (
                <div key={grp.label || 'all'} className="space-y-2">
                  {grp.label && (
                    <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#252932]">
                      <button
                        type="button"
                        onClick={() =>
                          setCollapsedGroups((prev) => ({
                            ...prev,
                            [grp.label]: !prev[grp.label],
                          }))
                        }
                        className="font-semibold text-slate-200 hover:text-white flex items-center gap-1.5 cursor-pointer"
                      >
                        {collapsed ? (
                          <ChevronRight className="w-4 h-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400" />
                        )}
                        <span>{grp.label}</span>
                        <span className="text-slate-500 font-normal">({grp.items.length})</span>
                      </button>

                      <div className="flex items-center gap-1 relative">
                        {grp.isCustom ? (
                          <>
                            <button
                              type="button"
                              aria-label={`Добавить сборку в группу ${grp.label}`}
                              title="Добавить сборки в группу"
                              onClick={() =>
                                setAddToGroupModal({
                                  groupName: grp.label,
                                  search: '',
                                  selectedIds: servers
                                    .filter((s) => s.groupName === grp.label)
                                    .map((s) => s.id),
                                })
                              }
                              className="w-7 h-7 rounded-lg text-slate-400 hover:text-white hover:bg-[#272b35] flex items-center justify-center cursor-pointer"
                            >
                              <Plus className="w-4 h-4" />
                            </button>

                            <div className="relative">
                              <button
                                type="button"
                                aria-label={`Меню группы ${grp.label}`}
                                onClick={() =>
                                  setOpenGroupMenu((prev) => (prev === grp.label ? null : grp.label))
                                }
                                className="w-7 h-7 rounded-lg text-slate-400 hover:text-white hover:bg-[#272b35] flex items-center justify-center cursor-pointer"
                              >
                                <MoreVertical className="w-3.5 h-3.5" />
                              </button>

                              {openGroupMenu === grp.label && (
                                <div className="absolute right-0 mt-1 w-48 bg-[#20232a] border border-[#353a46] rounded-xl shadow-2xl py-1 z-40">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRenameGroupModal({ oldName: grp.label, draft: grp.label });
                                      setOpenGroupMenu(null);
                                    }}
                                    className="w-full px-3 py-2 text-left text-xs text-slate-100 hover:bg-[#2b303a] flex items-center gap-2 cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5 text-slate-400" />
                                    <span>Переименовать группу</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteGroup(grp.label);
                                      setOpenGroupMenu(null);
                                    }}
                                    className="w-full px-3 py-2 text-left text-xs text-rose-400 hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Удалить группу</span>
                                  </button>
                                </div>
                              )}
                            </div>

                            <button
                              type="button"
                              disabled={!canMoveDown}
                              aria-label={`Переместить группу ${grp.label} вниз`}
                              title="Опустить группу ниже"
                              onClick={() => {
                                if (!canMoveDown) return;
                                const next = [...customGroups];
                                [next[customIdx], next[customIdx + 1]] = [next[customIdx + 1], next[customIdx]];
                                onReorderGroups(next);
                              }}
                              className="w-7 h-7 rounded-lg text-slate-400 hover:text-white hover:bg-[#272b35] disabled:opacity-30 disabled:cursor-default flex items-center justify-center cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={!canMoveUp}
                              aria-label={`Переместить группу ${grp.label} вверх`}
                              title="Поднять группу выше"
                              onClick={() => {
                                if (!canMoveUp) return;
                                const next = [...customGroups];
                                [next[customIdx], next[customIdx - 1]] = [next[customIdx - 1], next[customIdx]];
                                onReorderGroups(next);
                              }}
                              className="w-7 h-7 rounded-lg text-slate-400 hover:text-white hover:bg-[#272b35] disabled:opacity-30 disabled:cursor-default flex items-center justify-center cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : grp.isUngrouped ? (
                          <button
                            type="button"
                            aria-label="Создать новую сборку"
                            title="Создать новую сборку"
                            onClick={onOpenCreateModal}
                            className="w-7 h-7 rounded-lg text-slate-400 hover:text-white hover:bg-[#272b35] flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        ) : null}
                      </div>
                    </div>
                  )}

                  {!collapsed && (
                    <div className="space-y-2">
                      {grp.items.length === 0 ? (
                        <div className="px-4 py-3 rounded-xl bg-[#181a1f] border border-dashed border-[#2c3039] text-xs text-slate-500 flex items-center justify-between gap-2">
                          <span>В этой группе пока нет сборок</span>
                          {grp.isCustom && (
                            <button
                              type="button"
                              onClick={() =>
                                setAddToGroupModal({
                                  groupName: grp.label,
                                  search: '',
                                  selectedIds: [],
                                })
                              }
                              className="text-xs font-semibold hover:underline cursor-pointer"
                              style={{ color: accentColor }}
                            >
                              + Добавить
                            </button>
                          )}
                        </div>
                      ) : (
                        grp.items.map((srv) => (
                          <div key={srv.id} className="space-y-1">
                            {renderServerCard(srv, false)}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Modrinth-style Create Group Modal */}
      {newGroupModal && (() => {
        const q = newGroupSearch.trim().toLowerCase();
        const modalServers = servers.filter(
          (s) => !q || `${s.name} ${s.core} ${s.mcVersion}`.toLowerCase().includes(q),
        );
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Создать группу"
            className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50"
          >
            <div className="w-full max-w-md bg-[#20232a] border border-[#353a46] rounded-2xl shadow-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#2e323d] flex items-center justify-between">
                <h2 className="text-base font-bold text-white">Создать группу</h2>
                <button
                  type="button"
                  onClick={() => setNewGroupModal(false)}
                  aria-label="Закрыть окно создания группы"
                  className="w-8 h-8 rounded-lg text-slate-400 hover:text-white hover:bg-[#2c313c] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <div>
                  <label htmlFor="create-group-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Название группы
                  </label>
                  <input
                    id="create-group-name"
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    placeholder={`Группа ${customGroups.length + 1}`}
                    className="w-full h-10 px-3 rounded-lg bg-[#16181c] border border-[#2d313b] text-sm text-white outline-none focus:border-[#1bd96a]"
                    autoFocus
                  />
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-medium text-slate-300">
                    Добавить сборки ({newGroupSelectedIds.length})
                  </div>
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={newGroupSearch}
                      onChange={(e) => setNewGroupSearch(e.target.value)}
                      placeholder="Поиск сборки"
                      className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#16181c] border border-[#2d313b] text-xs text-white placeholder:text-slate-500 outline-none focus:border-[#1bd96a]"
                    />
                  </div>
                  <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                    {modalServers.length === 0 ? (
                      <div className="py-6 text-center text-xs text-slate-500">
                        Сборки не найдены
                      </div>
                    ) : (
                      modalServers.map((srv) => {
                        const selected = newGroupSelectedIds.includes(srv.id);
                        return (
                          <div
                            key={srv.id}
                            className="flex items-center justify-between gap-2.5 p-2 rounded-xl bg-[#181a1f] border border-[#2a2e37]"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <ServerIcon
                                iconId={srv.iconId}
                                customIconUrl={srv.customIconUrl}
                                name={srv.name}
                                size="sm"
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-white truncate">
                                  {srv.name}
                                </div>
                                <div className="text-[11px] text-slate-400 truncate">
                                  {srv.core} {srv.mcVersion}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setNewGroupSelectedIds((prev) =>
                                  selected
                                    ? prev.filter((id) => id !== srv.id)
                                    : [...prev, srv.id],
                                )
                              }
                              className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
                                selected
                                  ? 'bg-[#1d4c32] text-[#2ee67a] border border-[#2f5d42]'
                                  : 'bg-[#272b35] hover:bg-[#323845] text-slate-200 border border-[#353a46]'
                              }`}
                            >
                              {selected && <Check className="w-3.5 h-3.5" />}
                              <span>{selected ? 'Добавлен' : 'Добавить'}</span>
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-[#2e323d] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewGroupModal(false)}
                  className="h-9 px-4 rounded-lg bg-[#2a2f3a] hover:bg-[#353b48] text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  style={{ backgroundColor: accentColor }}
                  onClick={() => {
                    const trimmed = newGroupName.trim() || `Группа ${customGroups.length + 1}`;
                    onAddGroup(trimmed, newGroupSelectedIds);
                    setGroupBy('custom');
                    setNewGroupName('');
                    setNewGroupSearch('');
                    setNewGroupSelectedIds([]);
                    setNewGroupModal(false);
                  }}
                  className="h-9 px-4 rounded-lg text-xs font-semibold text-[#14171a] cursor-pointer hover:brightness-105"
                >
                  Создать группу
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Add servers to existing group modal */}
      {addToGroupModal && (() => {
        const q = addToGroupModal.search.trim().toLowerCase();
        const modalServers = servers.filter(
          (s) => !q || `${s.name} ${s.core} ${s.mcVersion}`.toLowerCase().includes(q),
        );
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Добавить сборки в группу ${addToGroupModal.groupName}`}
            className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50"
          >
            <div className="w-full max-w-md bg-[#20232a] border border-[#353a46] rounded-2xl shadow-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#2e323d] flex items-center justify-between">
                <h2 className="text-base font-bold text-white truncate">
                  Сборки в группе «{addToGroupModal.groupName}»
                </h2>
                <button
                  type="button"
                  onClick={() => setAddToGroupModal(null)}
                  className="w-8 h-8 rounded-lg text-slate-400 hover:text-white hover:bg-[#2c313c] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={addToGroupModal.search}
                    onChange={(e) =>
                      setAddToGroupModal((prev) => (prev ? { ...prev, search: e.target.value } : null))
                    }
                    placeholder="Поиск сборки"
                    className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#16181c] border border-[#2d313b] text-xs text-white placeholder:text-slate-500 outline-none focus:border-[#1bd96a]"
                    autoFocus
                  />
                </div>
                <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
                  {modalServers.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-500">Сборки не найдены</div>
                  ) : (
                    modalServers.map((srv) => {
                      const selected = addToGroupModal.selectedIds.includes(srv.id);
                      return (
                        <div
                          key={srv.id}
                          className="flex items-center justify-between gap-2.5 p-2 rounded-xl bg-[#181a1f] border border-[#2a2e37]"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <ServerIcon
                              iconId={srv.iconId}
                              customIconUrl={srv.customIconUrl}
                              name={srv.name}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-white truncate">{srv.name}</div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {srv.core} {srv.mcVersion}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setAddToGroupModal((prev) => {
                                if (!prev) return null;
                                const next = selected
                                  ? prev.selectedIds.filter((id) => id !== srv.id)
                                  : [...prev.selectedIds, srv.id];
                                return { ...prev, selectedIds: next };
                              })
                            }
                            className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
                              selected
                                ? 'bg-[#1d4c32] text-[#2ee67a] border border-[#2f5d42]'
                                : 'bg-[#272b35] hover:bg-[#323845] text-slate-200 border border-[#353a46]'
                            }`}
                          >
                            {selected && <Check className="w-3.5 h-3.5" />}
                            <span>{selected ? 'Добавлен' : 'Добавить'}</span>
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
              <div className="px-5 py-3.5 border-t border-[#2e323d] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAddToGroupModal(null)}
                  className="h-9 px-4 rounded-lg bg-[#2a2f3a] text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  style={{ backgroundColor: accentColor }}
                  onClick={() => {
                    onAssignServersToGroup(addToGroupModal.groupName, addToGroupModal.selectedIds);
                    setAddToGroupModal(null);
                  }}
                  className="h-9 px-4 rounded-lg text-xs font-semibold text-[#14171a] cursor-pointer"
                >
                  Сохранить
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Rename Group Modal */}
      {renameGroupModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Переименовать группу"
          className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50"
        >
          <div className="w-full max-w-sm bg-[#20232a] border border-[#353a46] rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-bold text-white">Переименовать группу</h2>
            <input
              value={renameGroupModal.draft}
              onChange={(e) =>
                setRenameGroupModal((prev) => (prev ? { ...prev, draft: e.target.value } : null))
              }
              className="w-full h-10 px-3 rounded-lg bg-[#16181c] border border-[#2d313b] text-sm text-white outline-none focus:border-[#1bd96a]"
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameGroupModal(null)}
                className="h-9 px-4 rounded-lg bg-[#2a2f3a] text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="button"
                style={{ backgroundColor: accentColor }}
                onClick={() => {
                  const next = renameGroupModal.draft.trim();
                  if (!next) return;
                  onRenameGroup(renameGroupModal.oldName, next);
                  setRenameGroupModal(null);
                }}
                className="h-9 px-4 rounded-lg text-xs font-semibold text-[#14171a] cursor-pointer"
              >
                Сохранить
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
