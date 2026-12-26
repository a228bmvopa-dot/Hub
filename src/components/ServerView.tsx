import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpDown,
  Ban,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Compass,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  Filter,
  Flame,
  Folder,
  FolderOpen,
  Globe,
  HardDrive,
  Heart,
  Home,
  Layers,
  Lock,
  MapPin,
  MoreHorizontal,
  MoreVertical,
  Package,
  Palette,
  Pencil,
  Pickaxe,
  Play,
  Plus,
  RefreshCw,
  RotateCw,
  Save,
  Search,
  Settings,
  Shield,
  Skull,
  SlidersHorizontal,
  Sparkles,
  Square,
  Tag,
  Terminal,
  Trash2,
  Unlock,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import type {
  HubWidgetsConfig,
  ModEnvironment,
  ModItem,
  ServerFileItem,
  ServerInstance,
  ServerTab,
  WorldItem,
} from '../types/server';
import {
  fetchHostResources,
  fetchHubNetworkInfo,
  fetchServerDiskFiles,
  fetchServerPortStatus,
  launchPlayitTunnel,
  syncServerAccessFiles,
  uploadServerDiskFile,
  type HostResourcesInfo,
  type HubNetworkInfo,
  type ServerDiskFileEntry,
  type ServerPortStatus,
} from '../utils/hubSync';
import {
  buildStandardServerProperties,
  filterMods,
  formatDuration,
  formatRelativeTime,
  getWorldDimensions,
  isLegacyMcVersion,
  type WorldDimensionEntry,
} from '../utils/serverLogic';
import { ConsoleTab } from './ConsoleTab';
import { IconEditorModal } from './IconEditorModal';
import { ServerIcon } from './ServerIcon';
import { TelemetryGrid } from './TelemetryCharts';

interface ServerViewProps {
  server: ServerInstance;
  activeTab: ServerTab;
  widgets: HubWidgetsConfig;
  accentColor: string;
  showFilesTab?: boolean;
  showWorldsTab?: boolean;
  showMonitoringTab?: boolean;
  onChangeTab: (tab: ServerTab) => void;
  onStart: (serverId: string) => void;
  onStop: (serverId: string) => void;
  onRestart: (serverId: string) => void;
  onOpenSettings: () => void;
  onOpenMiniWindow?: (serverId: string) => void;
  onOpenDiscover: () => void;
  onChangeIcon: (serverId: string, iconId: string) => void;
  onDuplicateServer: (serverId: string) => void;
  onExportServer: (serverId: string) => void;
  onCreateShortcut: (serverId: string) => void;
  onDeleteServer: (serverId: string) => void;
  onToggleMod: (serverId: string, modId: string) => void;
  onDeleteMod: (serverId: string, modId: string) => void;
  onUploadModFiles: (serverId: string, files: FileList) => void;
  onSaveFileContent: (serverId: string, fileId: string, content: string) => void;
  onSendCommand: (serverId: string, command: string) => void;
  onClearLogs: (serverId: string) => void;
  onUpdateServer: (serverId: string, patch: Partial<ServerInstance>) => void;
  onToast: (message: string) => void;
  onError: (title: string, message: string) => void;
}

const ENVIRONMENT_LABELS: { id: ModEnvironment; label: string }[] = [
  { id: 'client_only', label: 'Только для клиента' },
  { id: 'server_only', label: 'Только для сервера' },
  { id: 'client_and_server', label: 'Клиент и сервер' },
  { id: 'singleplayer_only', label: 'Только для одиночной игры' },
];

const GAMEMODE_LABELS: Record<ServerInstance['gamemode'], string> = {
  survival: 'Режим выживания',
  creative: 'Творческий режим',
  adventure: 'Режим приключения',
  spectator: 'Режим наблюдателя',
};

export function ServerView({
  server,
  activeTab,
  widgets,
  accentColor,
  showFilesTab = true,
  showWorldsTab = true,
  showMonitoringTab = true,
  onChangeTab,
  onStart,
  onStop,
  onRestart,
  onOpenSettings,
  onOpenMiniWindow,
  onOpenDiscover,
  onChangeIcon,
  onDuplicateServer,
  onExportServer,
  onCreateShortcut,
  onDeleteServer,
  onToggleMod,
  onDeleteMod,
  onUploadModFiles,
  onSaveFileContent,
  onSendCommand,
  onClearLogs,
  onUpdateServer,
  onToast,
  onError,
}: ServerViewProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [iconSubmenuOpen, setIconSubmenuOpen] = useState(false);
  const [iconEditorOpen, setIconEditorOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Content tab state + Photos 7 & 8 Filter dropdown
  const [modSearch, setModSearch] = useState('');
  const [modCategory, setModCategory] = useState<'all' | 'mod' | 'plugin' | 'datapack'>('all');
  const [sortAsc, setSortAsc] = useState(true);
  const [selectedModIds, setSelectedModIds] = useState<Set<string>>(new Set());
  const [filterDropdownOpen, setFilterDropdownOpen] = useState(false);
  const [envSubmenuOpen, setEnvSubmenuOpen] = useState(false);
  const [envFilters, setEnvFilters] = useState<ModEnvironment[]>([]);
  const [openSourceOnly, setOpenSourceOnly] = useState(false);
  const [thirdPartyOnly, setThirdPartyOnly] = useState(false);
  const [openModMenuId, setOpenModMenuId] = useState<string | null>(null);

  // Files tab mini-explorer state
  const [fileSearch, setFileSearch] = useState('');
  const [currentDir, setCurrentDir] = useState<string>('/');
  const [dirHistory, setDirHistory] = useState<string[]>(['/']);
  const [dirHistoryIdx, setDirHistoryIdx] = useState<number>(0);
  const [diskEntries, setDiskEntries] = useState<ServerDiskFileEntry[]>([]);
  const [diskLoaded, setDiskLoaded] = useState<boolean>(false);
  const [editingFile, setEditingFile] = useState<ServerFileItem | null>(null);
  const [fileDraft, setFileDraft] = useState('');
  const [newFileModalOpen, setNewFileModalOpen] = useState(false);
  const [newFileName, setNewFileName] = useState('');
  const anyFileUploadRef = useRef<HTMLInputElement>(null);

  // Worlds tab state
  const [worldSearch, setWorldSearch] = useState('');
  const [worldFilter, setWorldFilter] = useState<'all' | 'modded'>('all');
  const [expandedWorlds, setExpandedWorlds] = useState<Record<string, boolean>>({});
  const [openWorldMenuId, setOpenWorldMenuId] = useState<string | null>(null);
  const [openedDimension, setOpenedDimension] = useState<WorldDimensionEntry | null>(null);
  const [editingWorldId, setEditingWorldId] = useState<string | null>(null);
  const [worldNameDraft, setWorldNameDraft] = useState('');
  const [worldSeedDraft, setWorldSeedDraft] = useState('');
  const [worldLevelTypeDraft, setWorldLevelTypeDraft] = useState('minecraft:normal');
  const [worldGenStructuresDraft, setWorldGenStructuresDraft] = useState(true);

  // Access tab state (Whitelist + extensible connection subtabs)
  const [newWhitelistNick, setNewWhitelistNick] = useState('');
  const [connSubtab, setConnSubtab] = useState<'lan' | 'radmin' | 'playit'>(
    server.connectionMethod === 'radmin' || server.connectionMethod === 'playit'
      ? server.connectionMethod
      : 'lan',
  );
  const [netInfo, setNetInfo] = useState<HubNetworkInfo | null>(null);
  const [portStatus, setPortStatus] = useState<ServerPortStatus | null>(null);
  const [playitDraft, setPlayitDraft] = useState(server.playitAddress ?? '');
  const [copiedAddrKey, setCopiedAddrKey] = useState<string | null>(null);

  // Host OS real resources (Monitoring tab)
  const [hostResources, setHostResources] = useState<HostResourcesInfo | null>(null);

  // Manage tab state (Players, inventory give/clear, death location, kill/resurrect, bans, quick actions)
  const [newPlayerName, setNewPlayerName] = useState('');
  const [playerSearch, setPlayerSearch] = useState('');
  const [broadcastText, setBroadcastText] = useState('');
  const [giveItemId, setGiveItemId] = useState('minecraft:diamond');
  const [giveCount, setGiveCount] = useState(1);
  const [openPlayerTabs, setOpenPlayerTabs] = useState<string[]>([]);
  const [activePlayerTab, setActivePlayerTab] = useState<string | null>(null);
  const [openPlayerMenu, setOpenPlayerMenu] = useState<string | null>(null);
  const [playerCommandDraft, setPlayerCommandDraft] = useState('');

  // Server properties tab draft state (separate MOTD from hub name/description)
  const [propMotd, setPropMotd] = useState(server.motd ?? '');
  const [propOnlineMode, setPropOnlineMode] = useState(Boolean(server.onlineMode));
  const [propHardcore, setPropHardcore] = useState(Boolean(server.hardcore));
  const [propPvp, setPropPvp] = useState(server.pvp ?? true);
  const [propGamemode, setPropGamemode] = useState<ServerInstance['gamemode']>(server.gamemode);
  const [propDifficulty, setPropDifficulty] = useState<ServerInstance['difficulty']>(server.difficulty);
  const [propMaxPlayers, setPropMaxPlayers] = useState(server.maxPlayers);
  const [propPort, setPropPort] = useState(server.port);
  const [propViewDistance, setPropViewDistance] = useState(server.viewDistance ?? 10);
  const [propSimDistance, setPropSimDistance] = useState(server.simulationDistance ?? 10);
  const [propSpawnMonsters, setPropSpawnMonsters] = useState(server.spawnMonsters ?? true);
  const [propCommandBlock, setPropCommandBlock] = useState(server.enableCommandBlock ?? false);
  const [propGenerateStructures, setPropGenerateStructures] = useState(server.generateStructures ?? true);
  const [propLevelSeed, setPropLevelSeed] = useState(server.worlds[0]?.seed ?? '');
  const [propLevelType, setPropLevelType] = useState(
    server.levelType || (isLegacyMcVersion(server.mcVersion) ? 'DEFAULT' : 'minecraft:normal'),
  );
  const [propWhitelist, setPropWhitelist] = useState(Boolean(server.whitelistEnabled));
  const [propAccessScope, setPropAccessScope] = useState<'local' | 'shared'>(server.accessScope ?? 'local');

  // Monitoring launch history expanded row
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  const menuRef = useRef<HTMLDivElement>(null);
  const filterMenuRef = useRef<HTMLDivElement>(null);
  const worldMenuRef = useRef<HTMLDivElement>(null);
  const modMenuRef = useRef<HTMLDivElement>(null);
  const playerMenuRef = useRef<HTMLDivElement>(null);
  const fileUploadRef = useRef<HTMLInputElement>(null);
  const iconFileUploadRef = useRef<HTMLInputElement>(null);

  const navigateDir = (nextPath: string) => {
    const clean = ('/' + nextPath.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '')).replace(/\/+/g, '/');
    const safe = clean === '/' ? '/' : clean;
    if (safe === currentDir) return;
    setCurrentDir(safe);
    setEditingFile(null);
    setDirHistory((prev) => {
      const sliced = prev.slice(0, dirHistoryIdx + 1);
      const next = [...sliced, safe];
      setDirHistoryIdx(next.length - 1);
      return next;
    });
  };

  const handleDirBack = () => {
    if (dirHistoryIdx <= 0) return;
    const idx = dirHistoryIdx - 1;
    setDirHistoryIdx(idx);
    setCurrentDir(dirHistory[idx]);
    setEditingFile(null);
  };

  const handleDirForward = () => {
    if (dirHistoryIdx >= dirHistory.length - 1) return;
    const idx = dirHistoryIdx + 1;
    setDirHistoryIdx(idx);
    setCurrentDir(dirHistory[idx]);
    setEditingFile(null);
  };

  useEffect(() => {
    if (activeTab !== 'files') return;
    let cancelled = false;
    fetchServerDiskFiles(server.id, currentDir)
      .then((res) => {
        if (!cancelled) {
          setDiskEntries(res.entries ?? []);
          setDiskLoaded(res.exists && (res.entries?.length ?? 0) > 0);
        }
      })
      .catch(() => {
        if (!cancelled) setDiskLoaded(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, server.id, currentDir]);

  useEffect(() => {
    if (activeTab !== 'access') return;
    fetchHubNetworkInfo()
      .then((info) => setNetInfo(info))
      .catch(() => {});
    fetchServerPortStatus(server.id)
      .then((ps) => setPortStatus(ps))
      .catch(() => {});
  }, [activeTab, server.id]);

  useEffect(() => {
    if (activeTab !== 'monitoring') return;
    let active = true;
    const loadRes = () => {
      fetchHostResources()
        .then((res) => {
          if (active) setHostResources(res);
        })
        .catch(() => {});
    };
    loadRes();
    const timer = window.setInterval(loadRes, 3000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [activeTab]);

  useEffect(() => {
    setMenuOpen(false);
    setIconSubmenuOpen(false);
    setConfirmDelete(false);
    setEditingFile(null);
    setFilterDropdownOpen(false);
    setEnvSubmenuOpen(false);
    setOpenWorldMenuId(null);
    setOpenedDimension(null);
    setEditingWorldId(null);
    setOpenPlayerTabs([]);
    setActivePlayerTab(null);
    setOpenPlayerMenu(null);
    setPlayerCommandDraft('');
    setPropMotd(server.motd ?? '');
    setPropOnlineMode(Boolean(server.onlineMode));
    setPropHardcore(Boolean(server.hardcore));
    setPropPvp(server.pvp ?? true);
    setPropGamemode(server.gamemode);
    setPropDifficulty(server.difficulty);
    setPropMaxPlayers(server.maxPlayers);
    setPropPort(server.port);
    setPropViewDistance(server.viewDistance ?? 10);
    setPropSimDistance(server.simulationDistance ?? 10);
    setPropSpawnMonsters(server.spawnMonsters ?? true);
    setPropCommandBlock(server.enableCommandBlock ?? false);
    setPropGenerateStructures(server.generateStructures ?? true);
    setPropLevelSeed(server.worlds[0]?.seed ?? '');
    setPropLevelType(
      server.levelType || (isLegacyMcVersion(server.mcVersion) ? 'DEFAULT' : 'minecraft:normal'),
    );
    setPropWhitelist(Boolean(server.whitelistEnabled));
    setPropAccessScope(server.accessScope ?? 'local');
    setPlayitDraft(server.playitAddress ?? '');
  }, [server.id]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setIconSubmenuOpen(false);
        setConfirmDelete(false);
      }
      if (filterMenuRef.current && !filterMenuRef.current.contains(e.target as Node)) {
        setFilterDropdownOpen(false);
        setEnvSubmenuOpen(false);
      }
      if (worldMenuRef.current && !worldMenuRef.current.contains(e.target as Node)) {
        setOpenWorldMenuId(null);
      }
      if (modMenuRef.current && !modMenuRef.current.contains(e.target as Node)) {
        setOpenModMenuId(null);
      }
      if (playerMenuRef.current && !playerMenuRef.current.contains(e.target as Node)) {
        setOpenPlayerMenu(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const isRunning = server.status === 'running' || server.status === 'restarting';
  const isBusy = server.status === 'starting' || server.status === 'restarting';

  const filteredMods = useMemo(
    () =>
      filterMods(server.mods, modSearch, modCategory, {
        environments: envFilters,
        openSourceOnly,
        thirdPartyOnly,
      }).sort((a, b) =>
        sortAsc ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name),
      ),
    [
      server.mods,
      modSearch,
      modCategory,
      envFilters,
      openSourceOnly,
      thirdPartyOnly,
      sortAsc,
    ],
  );

  const activeExtraFilterCount =
    envFilters.length + (openSourceOnly ? 1 : 0) + (thirdPartyOnly ? 1 : 0);

  const isVanillaNoMods =
    server.core === 'Vanilla' && !server.mods.some((m) => m.category === 'mod');

  useEffect(() => {
    if (isVanillaNoMods && modCategory === 'mod') {
      setModCategory('all');
    }
  }, [isVanillaNoMods, modCategory]);

  const filteredFiles = useMemo(() => {
    const q = fileSearch.trim().toLowerCase();
    const normCur = currentDir === '/' ? '' : currentDir.replace(/\/+$/, '');
    const virtualEntries = server.files.filter((f) => {
      const fDir = f.path.slice(0, f.path.lastIndexOf('/')) || '/';
      const matchDir = normCur === '' ? fDir === '/' : fDir === normCur;
      return matchDir && (!q || f.name.toLowerCase().includes(q));
    });

    if (!diskLoaded && diskEntries.length === 0) {
      return virtualEntries;
    }

    const byName = new Map<string, ServerFileItem>();
    for (const v of virtualEntries) {
      byName.set(v.name.toLowerCase(), v);
    }
    for (const d of diskEntries) {
      if (q && !d.name.toLowerCase().includes(q)) continue;
      if (!byName.has(d.name.toLowerCase())) {
        byName.set(d.name.toLowerCase(), {
          id: `disk-${d.path}`,
          name: d.name,
          path: d.path,
          type: d.type,
          sizeLabel: d.sizeLabel,
          modifiedAt: d.modifiedAt,
        });
      }
    }
    return Array.from(byName.values()).sort((a, b) =>
      a.type === b.type ? a.name.localeCompare(b.name, 'ru') : a.type === 'folder' ? -1 : 1,
    );
  }, [server.files, fileSearch, currentDir, diskEntries, diskLoaded]);

  const worldDimensions = useMemo(
    () => getWorldDimensions(server.worlds, server.mods),
    [server.worlds, server.mods],
  );

  const primaryWorld = server.worlds[0] ?? {
    id: `${server.id}-default-world`,
    name: 'world',
    dimension: 'Overworld',
    seed: '',
    sizeMb: 0,
    lastSaved: 'Ещё не создан',
  };

  const displayedDimensions = useMemo(() => {
    const q = worldSearch.trim().toLowerCase();
    return worldDimensions.filter((d) => {
      const matchesType = worldFilter === 'all' || d.dimensionType === 'Mod';
      const matchesQuery =
        !q ||
        d.name.toLowerCase().includes(q) ||
        d.label.toLowerCase().includes(q) ||
        (d.sourceMod ?? '').toLowerCase().includes(q);
      return matchesType && matchesQuery;
    });
  }, [worldDimensions, worldFilter, worldSearch]);

  const toggleSelectMod = (id: string) => {
    setSelectedModIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleEnvFilter = (env: ModEnvironment) => {
    setEnvFilters((prev) =>
      prev.includes(env) ? prev.filter((item) => item !== env) : [...prev, env],
    );
  };

  const handleAddWhitelistPlayer = (nick: string) => {
    const clean = nick.trim();
    if (!clean) return;
    const current = server.whitelist ?? [];
    if (current.some((n) => n.toLowerCase() === clean.toLowerCase())) {
      onToast(`Игрок ${clean} уже в белом списке`);
      return;
    }
    onUpdateServer(server.id, { whitelist: [...current, clean] });
    onToast(`Игроку ${clean} разрешён доступ (whitelist)`);
  };

  const handleRemoveWhitelistPlayer = (nick: string) => {
    const current = server.whitelist ?? [];
    onUpdateServer(server.id, {
      whitelist: current.filter((n) => n.toLowerCase() !== nick.toLowerCase()),
    });
    onToast(`Игрок ${nick} удалён из белого списка`);
  };

  const handleCreateCustomFile = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newFileName.trim();
    if (!clean) return;
    const newItem: ServerFileItem = {
      id: `file-${Date.now()}`,
      name: clean,
      path: `/${clean}`,
      type: 'file',
      sizeLabel: '0.2 KB',
      createdAt: 'Только что',
      modifiedAt: 'Только что',
      content: `# ${clean}\n`,
    };
    onUpdateServer(server.id, { files: [...server.files, newItem] });
    setEditingFile(newItem);
    setFileDraft(newItem.content ?? '');
    setNewFileName('');
    setNewFileModalOpen(false);
    onToast(`Файл ${clean} создан`);
  };

  const handleAddWorld = () => {
    const idx = server.worlds.length + 1;
    const newWorld: WorldItem = {
      id: `world-${Date.now()}`,
      name: `custom_world_${idx}`,
      dimension: `Пользовательский мир #${idx}`,
      seed: String(Math.floor(100000000 + Math.random() * 899999999)),
      sizeMb: 18.5,
      lastSaved: 'Только что',
    };
    onUpdateServer(server.id, { worlds: [...server.worlds, newWorld] });
    setExpandedWorlds((prev) => ({ ...prev, [primaryWorld.id]: true }));
    onToast(`Добавлен мир "${newWorld.name}"`);
  };

  const latestTelemetry = server.telemetry[server.telemetry.length - 1];

  const logIssueCounts = useMemo(() => {
    let errors = 0;
    let warns = 0;
    for (const entry of server.logs) {
      if (entry.level === 'ERROR') errors += 1;
      else if (entry.level === 'WARN') warns += 1;
    }
    return { errors, warns, total: errors + warns };
  }, [server.logs]);

  const propsPreview = useMemo(
    () =>
      buildStandardServerProperties({
        mcVersion: server.mcVersion,
        port: Math.min(65535, Math.max(1024, Number(propPort) || 25565)),
        motd: propMotd.trim() || server.name,
        maxPlayers: Math.max(1, Math.min(500, Number(propMaxPlayers) || 20)),
        gamemode: propGamemode,
        difficulty: propDifficulty,
        hardcore: propHardcore,
        pvp: propPvp,
        onlineMode: propOnlineMode,
        whitelistEnabled: propWhitelist,
        viewDistance: Math.max(2, Math.min(32, Number(propViewDistance) || 10)),
        simulationDistance: Math.max(2, Math.min(32, Number(propSimDistance) || 10)),
        spawnMonsters: propSpawnMonsters,
        enableCommandBlock: propCommandBlock,
        levelName: primaryWorld.name || 'world',
        levelSeed: propLevelSeed,
        levelType: propLevelType,
        generateStructures: propGenerateStructures,
      }),
    [
      server.mcVersion,
      server.name,
      primaryWorld.name,
      propPort,
      propMotd,
      propMaxPlayers,
      propGamemode,
      propDifficulty,
      propHardcore,
      propPvp,
      propOnlineMode,
      propWhitelist,
      propViewDistance,
      propSimDistance,
      propSpawnMonsters,
      propCommandBlock,
      propLevelSeed,
      propLevelType,
      propGenerateStructures,
    ],
  );

  const handleSaveProperties = () => {
    const safePort = Math.min(65535, Math.max(1024, Number(propPort) || 25565));
    const safeMaxPlayers = Math.max(1, Math.min(500, Number(propMaxPlayers) || 20));
    const safeViewDist = Math.max(2, Math.min(32, Number(propViewDistance) || 10));
    const safeSimDist = Math.max(2, Math.min(32, Number(propSimDistance) || 10));
    const nextWorlds =
      server.worlds.length > 0
        ? server.worlds.map((w, idx) => (idx === 0 ? { ...w, seed: propLevelSeed } : w))
        : [{ ...primaryWorld, seed: propLevelSeed }];
    onUpdateServer(server.id, {
      motd: propMotd.trim(),
      onlineMode: propOnlineMode,
      hardcore: propHardcore,
      pvp: propPvp,
      gamemode: propGamemode,
      difficulty: propDifficulty,
      maxPlayers: safeMaxPlayers,
      port: safePort,
      viewDistance: safeViewDist,
      simulationDistance: safeSimDist,
      spawnMonsters: propSpawnMonsters,
      enableCommandBlock: propCommandBlock,
      generateStructures: propGenerateStructures,
      levelType: propLevelType,
      whitelistEnabled: propWhitelist,
      accessScope: propAccessScope,
      worlds: nextWorlds,
    });
    void syncServerAccessFiles(server.id).catch(() => {});
    onToast(
      isRunning
        ? 'server.properties сохранён. Перезапустите сервер для применения изменений.'
        : 'server.properties сохранён на диск',
    );
  };

  const openPlayerTab = (nick: string) => {
    setOpenPlayerTabs((prev) => (prev.includes(nick) ? prev : [...prev, nick]));
    setActivePlayerTab(nick);
    setOpenPlayerMenu(null);
  };

  const closePlayerTab = (nick: string) => {
    setOpenPlayerTabs((prev) => {
      const next = prev.filter((item) => item !== nick);
      if (activePlayerTab === nick) {
        setActivePlayerTab(next.length > 0 ? next[next.length - 1] : null);
      }
      return next;
    });
  };

  const tabs: { id: ServerTab; label: string; icon: React.ReactNode; badge?: number; badgeTone?: 'error' | 'warn' }[] = [
    { id: 'content', label: 'Контент', icon: <Package className="w-3.5 h-3.5" /> },
    ...(showFilesTab
      ? [{ id: 'files' as const, label: 'Файлы', icon: <Folder className="w-3.5 h-3.5" /> }]
      : []),
    ...(showWorldsTab
      ? [{ id: 'worlds' as const, label: 'Миры', icon: <Globe className="w-3.5 h-3.5" /> }]
      : []),
    ...(showMonitoringTab
      ? [{ id: 'monitoring' as const, label: 'Мониторинг', icon: <Activity className="w-3.5 h-3.5" /> }]
      : []),
    {
      id: 'logs',
      label: 'Журнал',
      icon: <Terminal className="w-3.5 h-3.5" />,
      badge: logIssueCounts.total > 0 ? logIssueCounts.total : undefined,
      badgeTone: logIssueCounts.errors > 0 ? 'error' : 'warn',
    },
    { id: 'properties', label: 'Свойства', icon: <SlidersHorizontal className="w-3.5 h-3.5" /> },
    { id: 'manage', label: 'Управление', icon: <Users className="w-3.5 h-3.5" /> },
  ];

  const whitelistList = server.whitelist ?? [];
  const whitelistEnabled = Boolean(server.whitelistEnabled);

  return (
    <div className="flex-1 flex flex-col min-w-0 overflow-y-auto p-3.5 sm:p-5 gap-4">
      {/* Server Header */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0 flex-1">
          <ServerIcon
            iconId={server.iconId}
            customIconUrl={server.customIconUrl}
            name={server.name}
            size="lg"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl font-bold text-white tracking-tight truncate">
                {server.name}
              </h1>
              <span
                className={`text-xs font-medium px-2 py-0.5 rounded-md border tabular-nums ${
                  isRunning
                    ? 'border-[var(--hub-accent-border)]'
                    : 'bg-[#23262e] border-[#323640] text-slate-400'
                }`}
                style={
                  isRunning
                    ? { backgroundColor: 'var(--hub-accent-soft)', color: accentColor }
                    : undefined
                }
              >
                {server.status === 'running'
                  ? 'Работает'
                  : server.status === 'restarting'
                    ? 'Перезапуск...'
                    : server.status === 'starting'
                      ? 'Запуск...'
                      : 'Остановлен'}
              </span>
            </div>

            {widgets.showServerDescription && server.description.trim().length > 0 && (
              <p className="text-xs text-slate-400 mt-0.5 truncate max-w-2xl">
                {server.description}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-1.5 tabular-nums">
              <span className="inline-flex items-center gap-1.5 text-slate-200 font-medium">
                <Tag className="w-3.5 h-3.5 text-slate-400" />
                {server.core} {server.mcVersion}
                {server.core !== 'Vanilla' ? ` (${server.loaderVersion})` : ''}
              </span>
              {widgets.showUptimeStats && (
                <>
                  <span aria-hidden="true">•</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    {isRunning
                      ? `Аптайм ${formatDuration(server.uptimeSeconds)}`
                      : formatDuration(server.totalPlaySeconds)}
                  </span>
                  <span aria-hidden="true">•</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    Последний запуск {formatRelativeTime(server.lastRunAt)}
                  </span>
                </>
              )}
              <span aria-hidden="true">•</span>
              <span>
                {server.players.length}/{server.maxPlayers} игроков
              </span>
            </div>

            {/* Compact Local Address + Copy IP Bar (plus external address if configured) */}
            <div className="flex flex-wrap items-center gap-2 mt-2.5">
              <div
                className="inline-flex items-center gap-2 pl-2.5 pr-1 py-1 rounded-lg bg-[#1b1e24] border border-[#2e333e] text-xs"
                data-testid="local-address-bar"
              >
                <span className="text-slate-400">Локальный адрес</span>
                <span className="font-mono font-semibold text-white select-all tabular-nums">
                  127.0.0.1:{server.port}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const addr = `127.0.0.1:${server.port}`;
                    navigator.clipboard?.writeText(addr).catch(() => {});
                    setCopiedAddrKey('local');
                    onToast(`Скопирован IP: ${addr}`);
                    window.setTimeout(() => setCopiedAddrKey((prev) => (prev === 'local' ? null : prev)), 1800);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#252a34] hover:bg-[#303644] text-slate-200 hover:text-white font-medium transition-colors cursor-pointer"
                >
                  {copiedAddrKey === 'local' ? (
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
                <div
                  className="inline-flex items-center gap-2 pl-2.5 pr-1 py-1 rounded-lg bg-[#1b1e24] border border-[#2e333e] text-xs"
                  data-testid="external-address-bar"
                >
                  <Wifi className="w-3.5 h-3.5 shrink-0" style={{ color: accentColor }} />
                  <span className="font-mono font-semibold text-white select-all">
                    {server.playitAddress}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const addr = server.playitAddress!.trim();
                      navigator.clipboard?.writeText(addr).catch(() => {});
                      setCopiedAddrKey('external');
                      onToast(`Скопирован адрес: ${addr}`);
                      window.setTimeout(() => setCopiedAddrKey((prev) => (prev === 'external' ? null : prev)), 1800);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#252a34] hover:bg-[#303644] text-slate-200 hover:text-white font-medium transition-colors cursor-pointer"
                  >
                    {copiedAddrKey === 'external' ? (
                      <>
                        <Check className="w-3.5 h-3.5" style={{ color: accentColor }} />
                        <span style={{ color: accentColor }}>Скопировано</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Копировать</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isRunning ? (
            <button
              type="button"
              onClick={() => onStart(server.id)}
              disabled={isBusy}
              className="h-11 md:h-10 px-5 rounded-xl font-semibold text-sm text-[#14171a] flex items-center gap-2 transition-all hover:brightness-105 active:scale-[0.99] cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: accentColor }}
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Запустить</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onRestart(server.id)}
                disabled={isBusy}
                className="h-11 md:h-10 px-3.5 sm:px-4 rounded-xl font-semibold text-sm bg-[#272c35] hover:bg-[#323844] border border-[#3a404d] text-white flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCw className={`w-4 h-4 ${server.status === 'restarting' ? 'animate-spin' : ''}`} />
                <span>Перезапустить</span>
              </button>
              <button
                type="button"
                onClick={() => onStop(server.id)}
                className="h-11 md:h-10 px-3.5 sm:px-4 rounded-xl font-semibold text-sm bg-rose-600/90 hover:bg-rose-500 text-white flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Остановить</span>
              </button>
            </>
          )}

          {onOpenMiniWindow && (
            <button
              type="button"
              onClick={() => onOpenMiniWindow(server.id)}
              aria-label="Отдельное окно"
              title="Отдельное окно"
              className="w-11 h-11 md:w-10 md:h-10 rounded-full bg-[#262931] hover:bg-[#313540] border border-[#353944] text-slate-200 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ExternalLink className="w-4.5 h-4.5" />
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Настройки сервера"
            title="Настройки сервера"
            className="w-11 h-11 md:w-10 md:h-10 rounded-full bg-[#262931] hover:bg-[#313540] border border-[#353944] text-slate-200 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <Settings className="w-4.5 h-4.5" />
          </button>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Дополнительные действия сервера"
              aria-expanded={menuOpen}
              className="w-11 h-11 md:w-10 md:h-10 rounded-full bg-[#262931] hover:bg-[#313540] border border-[#353944] text-slate-200 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <MoreVertical className="w-4.5 h-4.5" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                aria-label="Действия с сервером"
                className="absolute right-0 mt-2 w-60 bg-[#22252b] border border-[#353a46] rounded-xl shadow-2xl py-1.5 z-50"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onChangeTab('files');
                    onToast(`Открыта папка: ${server.folderPath}`);
                    setMenuOpen(false);
                  }}
                  className="w-full px-3.5 py-2 text-left text-sm text-slate-100 hover:bg-[#2d323c] flex items-center gap-2.5 cursor-pointer"
                >
                  <FolderOpen className="w-4 h-4 text-slate-400" />
                  <span>Открыть папку</span>
                </button>

                <div
                  className="relative"
                  onMouseEnter={() => setIconSubmenuOpen(true)}
                  onMouseLeave={() => setIconSubmenuOpen(false)}
                >
                  <button
                    type="button"
                    role="menuitem"
                    aria-haspopup="menu"
                    aria-expanded={iconSubmenuOpen}
                    onClick={() => setIconSubmenuOpen((v) => !v)}
                    className={`w-full px-3.5 py-2 text-left text-sm flex items-center justify-between cursor-pointer ${
                      iconSubmenuOpen
                        ? 'bg-[#2d323c] text-white'
                        : 'text-slate-100 hover:bg-[#2d323c]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Pencil className="w-4 h-4 text-slate-400" />
                      <span>Изменить иконку</span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </button>

                  {iconSubmenuOpen && (
                    <div
                      role="menu"
                      aria-label="Действия с иконкой"
                      className="sm:absolute sm:top-0 sm:right-full sm:mr-1.5 sm:w-48 bg-[#1b1e24] sm:bg-[#22252b] border-y sm:border border-[#353a46] sm:rounded-xl sm:shadow-2xl py-1.5 z-50"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          iconFileUploadRef.current?.click();
                        }}
                        className="w-full px-3.5 py-2 text-left text-sm text-slate-100 hover:bg-[#2d323c] flex items-center gap-2.5 cursor-pointer"
                      >
                        <Upload className="w-4 h-4 text-slate-400" />
                        <span>Заменить иконку</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIconSubmenuOpen(false);
                          setMenuOpen(false);
                          setIconEditorOpen(true);
                        }}
                        className="w-full px-3.5 py-2 text-left text-sm text-slate-100 hover:bg-[#2d323c] flex items-center gap-2.5 cursor-pointer"
                      >
                        <Palette className="w-4 h-4 text-slate-400" />
                        <span>Изменить иконку</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          onUpdateServer(server.id, {
                            customIconUrl: undefined,
                            iconId: 'slate:terminal',
                          });
                          setIconSubmenuOpen(false);
                          setMenuOpen(false);
                          onToast('Иконка сервера сброшена');
                        }}
                        className="w-full px-3.5 py-2 text-left text-sm text-slate-100 hover:bg-[#2d323c] flex items-center gap-2.5 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4 text-slate-400" />
                        <span>Удалить иконку</span>
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onDuplicateServer(server.id);
                    setMenuOpen(false);
                  }}
                  className="w-full px-3.5 py-2 text-left text-sm text-slate-100 hover:bg-[#2d323c] flex items-center gap-2.5 cursor-pointer"
                >
                  <Copy className="w-4 h-4 text-slate-400" />
                  <span>Копировать сервер</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onExportServer(server.id);
                    setMenuOpen(false);
                  }}
                  className="w-full px-3.5 py-2 text-left text-sm text-slate-100 hover:bg-[#2d323c] flex items-center gap-2.5 cursor-pointer"
                >
                  <Download className="w-4 h-4 text-slate-400" />
                  <span>Экспортировать сервер</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onCreateShortcut(server.id);
                    setMenuOpen(false);
                  }}
                  className="w-full px-3.5 py-2 text-left text-sm text-slate-100 hover:bg-[#2d323c] flex items-center gap-2.5 cursor-pointer"
                >
                  <ExternalLink className="w-4 h-4 text-slate-400" />
                  <span>Создать ярлык</span>
                </button>

                <div className="my-1 border-t border-[#2f343e]" />

                {!confirmDelete ? (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => setConfirmDelete(true)}
                    className="w-full px-3.5 py-2 text-left text-sm text-rose-400 hover:bg-rose-500/10 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Удалить сервер</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onDeleteServer(server.id);
                      setMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-left text-sm font-semibold text-white bg-rose-600 hover:bg-rose-500 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Подтвердить удаление</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Navigation Sub-tabs matching Modrinth Photos 1 & 2 */}
      <nav
        aria-label="Разделы сервера"
        className="flex items-center gap-1 p-1 bg-[#22252b] border border-[#2f343f] rounded-full w-fit max-w-full overflow-x-auto shrink-0"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#1d4c32] text-[#2ee67a]'
                  : 'text-slate-300 hover:text-white hover:bg-[#2a2e37]'
              }`}
              style={
                active && accentColor !== '#1bd96a'
                  ? { color: accentColor }
                  : undefined
              }
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.badge && (
                <span
                  data-testid="logs-issue-badge"
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums ${
                    tab.badgeTone === 'error'
                      ? 'bg-rose-500/25 text-rose-300'
                      : 'bg-amber-500/25 text-amber-300'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {logIssueCounts.total > 0 && activeTab !== 'logs' && (
        <button
          type="button"
          onClick={() => onChangeTab('logs')}
          data-testid="log-issues-banner"
          className={`w-full px-4 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-left text-xs transition-colors cursor-pointer ${
            logIssueCounts.errors > 0
              ? 'bg-rose-500/12 border-rose-500/40 text-rose-200 hover:bg-rose-500/18'
              : 'bg-amber-500/10 border-amber-500/35 text-amber-200 hover:bg-amber-500/16'
          }`}
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <AlertTriangle
              className={`w-4 h-4 shrink-0 ${
                logIssueCounts.errors > 0 ? 'text-rose-400' : 'text-amber-400'
              }`}
            />
            <span>
              В журнале сервера найдено{' '}
              {logIssueCounts.errors > 0 && (
                <strong>ошибок: {logIssueCounts.errors}</strong>
              )}
              {logIssueCounts.errors > 0 && logIssueCounts.warns > 0 && ', '}
              {logIssueCounts.warns > 0 && (
                <strong>предупреждений: {logIssueCounts.warns}</strong>
              )}
              . Нажмите, чтобы открыть журнал.
            </span>
          </span>
          <span className="font-semibold underline shrink-0">Открыть журнал</span>
        </button>
      )}

      {server.status === 'running' && (server.pendingRestartReasons?.length ?? 0) > 0 && (
        <div
          data-testid="pending-restart-banner"
          className="px-4 py-2.5 rounded-xl bg-amber-500/12 border border-amber-500/40 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="text-xs text-amber-200 flex items-center gap-2 min-w-0">
            <RefreshCw className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>
              Изменены моды/плагины ({server.pendingRestartReasons!.join(', ')}). Для их применения нужен перезапуск сервера.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onRestart(server.id)}
            className="h-8 px-3.5 rounded-lg text-xs font-bold text-[#14171a] shrink-0 cursor-pointer"
            style={{ backgroundColor: accentColor }}
          >
            Перезапустить сейчас
          </button>
        </div>
      )}

      {/* Tab 1: Content (Mods / Plugins / Datapacks + Photos 7 & 8 Filter Menu) */}
      {activeTab === 'content' && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={modSearch}
                onChange={(e) => setModSearch(e.target.value)}
                placeholder={`Поиск по ${server.mods.length} проектам...`}
                aria-label="Поиск модов и плагинов"
                className="w-full h-9 pl-9 pr-3 bg-[#1e2026] border border-[#2d313b] rounded-xl text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-slate-500"
              />
            </div>

            <input
              ref={fileUploadRef}
              type="file"
              multiple
              accept=".jar,.zip"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  onUploadModFiles(server.id, e.target.files);
                  e.target.value = '';
                }
              }}
            />

            <button
              type="button"
              onClick={() => fileUploadRef.current?.click()}
              className="h-9 px-3.5 rounded-xl bg-[#252830] hover:bg-[#2f333e] border border-[#343945] text-xs font-semibold text-white flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-slate-300" />
              <span>Добавить файлы</span>
            </button>

            <button
              type="button"
              onClick={onOpenDiscover}
              className="h-9 px-4 rounded-xl text-xs font-semibold text-[#14171a] flex items-center gap-2 whitespace-nowrap hover:brightness-105 cursor-pointer"
              style={{ backgroundColor: accentColor }}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Найти проекты</span>
            </button>
          </div>

          {/* Sort & Filter bar + Photos 7 & 8 "+ Фильтр" dropdown */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSortAsc((v) => !v)}
                className="h-8 px-3 rounded-xl bg-[#1e2026] border border-[#2d313b] text-xs font-medium text-slate-200 hover:bg-[#262932] flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                <span>Название ({sortAsc ? 'А-Я' : 'Я-А'})</span>
              </button>

              <Filter className="w-4 h-4 text-slate-400 ml-1" />

              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    ['all', 'Всё'],
                    ...(isVanillaNoMods ? [] : [['mod', 'Моды'] as const]),
                    ['plugin', 'Плагины'],
                    ['datapack', 'Датапаки'],
                  ] as const
                ).map(([cat, label]) => {
                  const active = modCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setModCategory(cat)}
                      className={`h-8 px-3 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1d3b29] text-white'
                          : 'bg-[#1e2026] border-[#2d313b] text-slate-300 hover:text-white'
                      }`}
                      style={
                        active
                          ? { borderColor: accentColor, color: accentColor }
                          : undefined
                      }
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <div className="hidden sm:block h-5 w-px bg-[#2d313b] mx-0.5" />

              {/* Photos 7 & 8: + Фильтр dropdown with Среда submenu */}
              <div className="relative" ref={filterMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    setFilterDropdownOpen((v) => !v);
                    if (filterDropdownOpen) setEnvSubmenuOpen(false);
                  }}
                  aria-expanded={filterDropdownOpen}
                  className={`h-8 px-3 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    activeExtraFilterCount > 0 || filterDropdownOpen
                      ? 'bg-[#1d3b29] text-white'
                      : 'bg-[#1e2026] border-[#2d313b] text-slate-200 hover:bg-[#262932]'
                  }`}
                  style={
                    activeExtraFilterCount > 0
                      ? { borderColor: accentColor, color: accentColor }
                      : undefined
                  }
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    Фильтр
                    {activeExtraFilterCount > 0
                      ? ` (${activeExtraFilterCount})`
                      : ''}
                  </span>
                </button>

                {filterDropdownOpen && (
                  <div className="absolute left-0 mt-2 flex flex-col sm:flex-row items-stretch sm:items-start max-w-[calc(100vw-28px)] z-50">
                    {/* main dropdown */}
                    <div
                      role="menu"
                      aria-label="Дополнительные фильтры"
                      className="w-52 max-w-full bg-[#252830] border border-[#363b47] rounded-xl shadow-2xl py-1.5"
                    >
                      <button
                        type="button"
                        onMouseEnter={() => setEnvSubmenuOpen(true)}
                        onClick={() => setEnvSubmenuOpen((v) => !v)}
                        className={`w-full px-3.5 py-2 text-left text-xs font-medium flex items-center justify-between cursor-pointer ${
                          envSubmenuOpen || envFilters.length > 0
                            ? 'bg-[#2f3440] text-white'
                            : 'text-slate-200 hover:bg-[#2f3440]'
                        }`}
                      >
                        <span>
                          Среда
                          {envFilters.length > 0
                            ? ` (${envFilters.length})`
                            : ''}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setOpenSourceOnly((v) => !v)}
                        className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-200 hover:bg-[#2f3440] flex items-center justify-between cursor-pointer"
                      >
                        <span>Открытый код</span>
                        {openSourceOnly && (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setThirdPartyOnly((v) => !v)}
                        className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-200 hover:bg-[#2f3440] flex items-center justify-between cursor-pointer"
                      >
                        <span>Сторонние</span>
                        {thirdPartyOnly && (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        )}
                      </button>

                      {activeExtraFilterCount > 0 && (
                        <>
                          <div className="my-1 border-t border-[#343945]" />
                          <button
                            type="button"
                            onClick={() => {
                              setEnvFilters([]);
                              setOpenSourceOnly(false);
                              setThirdPartyOnly(false);
                            }}
                            className="w-full px-3.5 py-1.5 text-left text-xs text-slate-400 hover:text-white cursor-pointer"
                          >
                            Сбросить фильтры
                          </button>
                        </>
                      )}
                    </div>

                    {/* Среда submenu */}
                    {envSubmenuOpen && (
                      <div
                        role="menu"
                        aria-label="Среда выполнения"
                        className="ml-0 mt-1.5 sm:mt-0 sm:ml-1.5 w-60 max-w-[calc(100vw-28px)] bg-[#252830] border border-[#363b47] rounded-xl shadow-2xl overflow-hidden"
                      >
                        <div className="px-3.5 py-2 border-b border-[#343945] flex items-center justify-between text-[11px] text-slate-400">
                          <span>{envFilters.length} selected</span>
                          <button
                            type="button"
                            onClick={() => setEnvFilters([])}
                            className="hover:text-white cursor-pointer"
                          >
                            Clear
                          </button>
                        </div>
                        <div className="py-1">
                          {ENVIRONMENT_LABELS.map((env) => {
                            const selected = envFilters.includes(env.id);
                            return (
                              <button
                                key={env.id}
                                type="button"
                                onClick={() => toggleEnvFilter(env.id)}
                                className={`w-full px-3.5 py-2 text-left text-xs font-medium flex items-center justify-between cursor-pointer ${
                                  selected
                                    ? 'bg-[#1d3b29] text-white'
                                    : 'text-slate-200 hover:bg-[#2f3440]'
                                }`}
                                style={selected ? { color: accentColor } : undefined}
                              >
                                <span>{env.label}</span>
                                {selected && <Check className="w-3.5 h-3.5" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onToast('Список файлов сервера синхронизирован')}
              className="h-8 px-2.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-[#242730] flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Перезагрузить</span>
            </button>
          </div>

          <div className="bg-[#1b1d22] border border-[#2c3039] rounded-xl overflow-visible">
            <table className="w-full table-fixed sm:table-auto text-left border-collapse">
              <thead>
                <tr className="border-b border-[#2a2e37] text-xs font-medium text-slate-400">
                  <th className="w-9 sm:w-10 px-2.5 sm:px-3 py-2.5">
                    <input
                      type="checkbox"
                      aria-label="Выбрать все проекты"
                      checked={
                        filteredMods.length > 0 &&
                        filteredMods.every((m) => selectedModIds.has(m.id))
                      }
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedModIds(new Set(filteredMods.map((m) => m.id)));
                        } else {
                          setSelectedModIds(new Set());
                        }
                      }}
                      className="rounded border-slate-600 bg-transparent accent-emerald-500 cursor-pointer"
                    />
                  </th>
                  <th className="px-1.5 sm:px-2 py-2.5">Проект</th>
                  <th className="px-2 py-2.5 hidden sm:table-cell">Версия</th>
                  <th className="w-[116px] sm:w-[164px] px-2 sm:px-3 py-2.5 text-right">Действия</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#252830]">
                {filteredMods.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-sm text-slate-400">
                      Нет подходящих модов или плагинов по выбранным фильтрам.
                    </td>
                  </tr>
                ) : (
                  filteredMods.map((mod: ModItem) => {
                    const rowMenuOpen = openModMenuId === mod.id;
                    return (
                      <tr
                        key={mod.id}
                        className="hover:bg-[#22252c] transition-colors"
                      >
                        <td className="px-2.5 sm:px-3 py-2.5">
                          <input
                            type="checkbox"
                            aria-label={`Выбрать ${mod.name}`}
                            checked={selectedModIds.has(mod.id)}
                            onChange={() => toggleSelectMod(mod.id)}
                            className="rounded border-slate-600 bg-transparent accent-emerald-500 cursor-pointer"
                          />
                        </td>
                        <td className={widgets.compactModTable ? 'px-1.5 sm:px-2 py-2' : 'px-1.5 sm:px-2 py-3'}>
                          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                            {mod.iconUrl ? (
                              <img
                                src={mod.iconUrl}
                                alt={mod.name}
                                className="w-9 h-9 rounded-lg border border-white/10 object-cover shrink-0 bg-[#22252b]"
                              />
                            ) : (
                              <div
                                style={{ backgroundColor: mod.iconBg }}
                                className="w-9 h-9 rounded-lg border border-white/10 flex items-center justify-center text-slate-200 shrink-0"
                              >
                                <Package className="w-4 h-4" />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-semibold text-white truncate flex items-center gap-1.5">
                                <span className="truncate">{mod.name}</span>
                                {mod.isDependency && (
                                  <span
                                    title="Обязательная библиотека, скачана автоматически"
                                    className="inline-flex items-center text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-300 shrink-0"
                                  >
                                    Библиотека
                                  </span>
                                )}
                                {mod.frozen && (
                                  <span
                                    title="Версия заморожена"
                                    className="inline-flex items-center text-[10px] px-1.5 py-0.2 rounded bg-[#2a2e37] text-amber-300 shrink-0"
                                  >
                                    <Lock className="w-2.5 h-2.5 mr-0.5" />
                                    Закреплено
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-400 truncate">
                                {mod.author}
                              </div>
                              <div className="sm:hidden text-[11px] font-mono text-slate-500 truncate mt-0.5">
                                {mod.version}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-2 py-2.5 hidden sm:table-cell">
                          <div className="text-xs font-semibold text-slate-200 font-mono truncate max-w-[240px]">
                            {mod.version}
                          </div>
                          <div className="text-xs text-slate-500 font-mono truncate max-w-[240px]">
                            {mod.fileName}
                          </div>
                        </td>
                        <td className="px-2 sm:px-3 py-2.5">
                          <div className="flex items-center justify-end gap-0.5 sm:gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                onToast(
                                  mod.frozen
                                    ? `Версия ${mod.name} заморожена`
                                    : `Для ${mod.name} (${mod.version}) установлена актуальная версия`,
                                )
                              }
                              title="Проверить обновление / сменить версию"
                              aria-label={`Проверить обновления ${mod.name}`}
                              className="hidden sm:flex p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-[#2c303a] transition-colors cursor-pointer"
                            >
                              <ArrowLeftRight className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              role="switch"
                              aria-checked={mod.enabled}
                              aria-label={`${mod.enabled ? 'Отключить' : 'Включить'} ${mod.name}`}
                              onClick={() => onToggleMod(server.id, mod.id)}
                              className={`w-10 h-5.5 rounded-full p-0.5 transition-colors cursor-pointer ${
                                mod.enabled ? '' : 'bg-[#353945]'
                              }`}
                              style={mod.enabled ? { backgroundColor: accentColor } : undefined}
                            >
                              <span
                                className={`block w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${
                                  mod.enabled ? 'translate-x-4.5' : 'translate-x-0'
                                }`}
                              />
                            </button>

                            <button
                              type="button"
                              onClick={() => onDeleteMod(server.id, mod.id)}
                              aria-label={`Удалить ${mod.name}`}
                              title={`Удалить ${mod.name}`}
                              className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-[#2c303a] transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>

                            {/* Photo 1: Mod row ⋮ menu (Показать файл / Копировать ссылку / Заморозить версию) */}
                            <div
                              className="relative"
                              ref={rowMenuOpen ? modMenuRef : undefined}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenModMenuId((prev) =>
                                    prev === mod.id ? null : mod.id,
                                  )
                                }
                                aria-label={`Меню ${mod.name}`}
                                aria-expanded={rowMenuOpen}
                                className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-[#2c303a] transition-colors cursor-pointer"
                              >
                                <MoreVertical className="w-4 h-4" />
                              </button>

                              {rowMenuOpen && (
                                <div
                                  role="menu"
                                  aria-label={`Действия для ${mod.name}`}
                                  className="absolute right-0 mt-1.5 w-48 bg-[#24272f] border border-[#363b47] rounded-xl shadow-2xl py-1.5 z-50"
                                >
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      onChangeTab('files');
                                      onToast(
                                        `Файл: ${server.folderPath}\\mods\\${mod.fileName}`,
                                      );
                                      setOpenModMenuId(null);
                                    }}
                                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-200 hover:bg-[#313642] flex items-center gap-2.5 cursor-pointer"
                                  >
                                    <Folder className="w-3.5 h-3.5 text-slate-400" />
                                    <span>Показать файл</span>
                                  </button>

                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      const url =
                                        mod.externalUrl ||
                                        `https://modrinth.com/mod/${mod.projectSlug || mod.name.toLowerCase().replace(/[^a-z0-9-]+/g, '-')}`;
                                      navigator.clipboard?.writeText(url).catch(() => {});
                                      onToast(`Ссылка на ${mod.name} скопирована`);
                                      setOpenModMenuId(null);
                                    }}
                                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-200 hover:bg-[#313642] flex items-center gap-2.5 cursor-pointer"
                                  >
                                    <Copy className="w-3.5 h-3.5 text-slate-400" />
                                    <span>Копировать ссылку</span>
                                  </button>

                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      onUpdateServer(server.id, {
                                        mods: server.mods.map((m) =>
                                          m.id === mod.id
                                            ? { ...m, frozen: !m.frozen }
                                            : m,
                                        ),
                                      });
                                      onToast(
                                        mod.frozen
                                          ? `Версия ${mod.name} разморожена`
                                          : `Версия ${mod.name} заморожена`,
                                      );
                                      setOpenModMenuId(null);
                                    }}
                                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-200 hover:bg-[#313642] flex items-center gap-2.5 cursor-pointer"
                                  >
                                    {mod.frozen ? (
                                      <Unlock className="w-3.5 h-3.5 text-amber-400" />
                                    ) : (
                                      <Lock className="w-3.5 h-3.5 text-slate-400" />
                                    )}
                                    <span>
                                      {mod.frozen
                                        ? 'Разморозить версию'
                                        : 'Заморозить версию'}
                                    </span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Files (Mini File Explorer with Back/Forward, Breadcrumbs clamped to server root, Upload Any File) */}
      {activeTab === 'files' && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
              <button
                type="button"
                disabled={dirHistoryIdx <= 0}
                onClick={handleDirBack}
                aria-label="Назад по папкам"
                className="w-8 h-8 rounded-full bg-[#22252b] border border-[#2f333d] text-slate-300 hover:text-white disabled:opacity-35 flex items-center justify-center cursor-pointer disabled:cursor-default"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={dirHistoryIdx >= dirHistory.length - 1}
                onClick={handleDirForward}
                aria-label="Вперёд по папкам"
                className="w-8 h-8 rounded-full bg-[#22252b] border border-[#2f333d] text-slate-300 hover:text-white disabled:opacity-35 flex items-center justify-center cursor-pointer disabled:cursor-default"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => navigateDir('/')}
                aria-label="Корневая папка сервера"
                className="w-8 h-8 rounded-full bg-[#22252b] border border-[#2f333d] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <Home className="w-4 h-4" />
              </button>

              {/* Clickable breadcrumbs clamped strictly inside server root */}
              <nav
                aria-label="Путь к папке"
                className="flex items-center gap-1 px-2.5 h-8 rounded-xl bg-[#1b1d22] border border-[#2c3039] text-xs font-mono text-slate-300 overflow-x-auto max-w-full"
              >
                <button
                  type="button"
                  onClick={() => navigateDir('/')}
                  className="hover:text-white hover:underline cursor-pointer shrink-0"
                  style={currentDir === '/' ? { color: accentColor } : undefined}
                >
                  servers/{server.id}
                </button>
                {currentDir
                  .split('/')
                  .filter(Boolean)
                  .map((segment, idx, arr) => {
                    const targetPath = '/' + arr.slice(0, idx + 1).join('/');
                    const isLast = idx === arr.length - 1;
                    return (
                      <span key={targetPath} className="inline-flex items-center gap-1 shrink-0">
                        <ChevronRight className="w-3 h-3 text-slate-500" />
                        <button
                          type="button"
                          onClick={() => navigateDir(targetPath)}
                          className="hover:text-white hover:underline cursor-pointer"
                          style={isLast ? { color: accentColor } : undefined}
                        >
                          {segment}
                        </button>
                      </span>
                    );
                  })}
              </nav>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:flex-initial">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={fileSearch}
                  onChange={(e) => setFileSearch(e.target.value)}
                  placeholder="Поиск файлов"
                  aria-label="Поиск файлов"
                  className="w-full sm:w-44 h-8 pl-8 pr-3 rounded-xl bg-[#202329] border border-[#2f333d] text-xs text-white placeholder:text-slate-500 focus:outline-none"
                />
              </div>

              <input
                ref={anyFileUploadRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  e.target.value = '';
                  if (files.length === 0) return;
                  for (const file of files) {
                    const targetPath =
                      currentDir === '/' ? `/${file.name}` : `${currentDir}/${file.name}`;
                    const reader = new FileReader();
                    reader.onload = () => {
                      const dataUrl = String(reader.result ?? '');
                      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
                      void uploadServerDiskFile(server.id, currentDir, file.name, base64).then(() => {
                        fetchServerDiskFiles(server.id, currentDir)
                          .then((res) => setDiskEntries(res.entries ?? []))
                          .catch(() => {});
                      });
                      const newItem: ServerFileItem = {
                        id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                        name: file.name,
                        path: targetPath,
                        type: 'file',
                        sizeLabel: `${Math.max(1, Math.round(file.size / 1024))} KB`,
                        createdAt: 'Только что',
                        modifiedAt: 'Только что',
                      };
                      onUpdateServer(server.id, { files: [newItem, ...server.files] });
                    };
                    reader.readAsDataURL(file);
                  }
                  onToast(`Загружено в ${currentDir}: ${files.length}`);
                }}
              />

              <button
                type="button"
                onClick={() => anyFileUploadRef.current?.click()}
                className="h-8 px-3 rounded-xl bg-[#22252b] hover:bg-[#2b2f38] border border-[#2f333d] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Загрузить файл</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  fetchServerDiskFiles(server.id, currentDir)
                    .then((res) => {
                      setDiskEntries(res.entries ?? []);
                      setDiskLoaded(res.exists && (res.entries?.length ?? 0) > 0);
                    })
                    .catch(() => {});
                  onToast('Файловая структура обновлена');
                }}
                className="h-8 px-3 rounded-xl bg-[#22252b] hover:bg-[#2b2f38] border border-[#2f333d] text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Обновить</span>
              </button>
              <button
                type="button"
                onClick={() => setNewFileModalOpen((v) => !v)}
                aria-label="Создать файл"
                className="h-8 px-3 rounded-xl bg-[#22252b] hover:bg-[#2b2f38] border border-[#2f333d] text-xs font-semibold text-white flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Файл</span>
              </button>
            </div>
          </div>

          {newFileModalOpen && (
            <form
              onSubmit={handleCreateCustomFile}
              className="flex items-center gap-2 p-2.5 bg-[#1b1d22] border border-[#2c3039] rounded-xl"
            >
              <input
                type="text"
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                placeholder={`Имя нового файла в ${currentDir} (например: whitelist.json)`}
                className="flex-1 h-8 px-3 rounded-lg bg-[#14161a] border border-[#2d313b] text-xs font-mono text-white focus:outline-none"
              />
              <button
                type="submit"
                style={{ backgroundColor: accentColor }}
                className="h-8 px-3 rounded-lg text-xs font-semibold text-[#14171a] cursor-pointer"
              >
                Создать
              </button>
            </form>
          )}

          {showWorldsTab && /(^|\/)(world|worlds)(\/|$)/i.test(currentDir) && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#1a222c] border border-[#2b3b4e]">
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <Globe className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
                <span>Вы находитесь в папке мира. Измерения, сид и настройки доступны на вкладке «Миры».</span>
              </div>
              <button
                type="button"
                onClick={() => onChangeTab('worlds')}
                className="h-7 px-3 rounded-lg text-xs font-semibold text-[#11151a] cursor-pointer shrink-0 transition-opacity hover:opacity-90"
                style={{ backgroundColor: accentColor }}
              >
                Открыть Миры
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div
              className={`${
                editingFile ? 'lg:col-span-6' : 'lg:col-span-12'
              } bg-[#1b1d22] border border-[#2c3039] rounded-xl overflow-hidden`}
            >
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#2a2e37] text-xs font-medium text-slate-400">
                    <th className="px-4 py-2.5">Имя</th>
                    <th className="px-3 py-2.5">Размер</th>
                    <th className="px-3 py-2.5 hidden sm:table-cell">Создан</th>
                    <th className="px-3 py-2.5 hidden md:table-cell">Изменён</th>
                    <th className="px-4 py-2.5 text-right">Действия</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#252830]">
                  {filteredFiles.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-400">
                        Папка пуста. Вы можете загрузить сюда любой файл кнопкой «Загрузить файл».
                      </td>
                    </tr>
                  ) : (
                    filteredFiles.map((file) => (
                      <tr
                        key={file.id}
                        onClick={() => {
                          if (file.type === 'folder') {
                            navigateDir(file.path);
                          } else if (file.content !== undefined) {
                            setEditingFile(file);
                            setFileDraft(file.content);
                          } else {
                            onToast(`Файл ${file.path} (${file.sizeLabel})`);
                          }
                        }}
                        className={`hover:bg-[#23262e] transition-colors cursor-pointer ${
                          editingFile?.id === file.id ? 'bg-[#252932]' : ''
                        }`}
                      >
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {file.type === 'folder' ? (
                              <Folder className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
                            ) : (
                              <FileCode2 className="w-4 h-4 text-sky-400 shrink-0" />
                            )}
                            <span className="text-xs font-medium text-slate-100 truncate">
                              {file.name}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-400 tabular-nums whitespace-nowrap">
                          {file.sizeLabel}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-400 tabular-nums hidden sm:table-cell whitespace-nowrap">
                          {file.createdAt ?? '—'}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-400 tabular-nums hidden md:table-cell whitespace-nowrap">
                          {file.modifiedAt}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            aria-label={`Открыть ${file.name}`}
                            className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {editingFile && (
              <div className="lg:col-span-6 bg-[#1b1d22] border border-[#2c3039] rounded-xl p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white font-mono">
                    {editingFile.name}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSaveFileContent(server.id, editingFile.id, fileDraft);
                        setEditingFile({ ...editingFile, content: fileDraft });
                      }}
                      className="h-8 px-3 rounded-lg text-xs font-semibold text-[#14171a] flex items-center gap-1.5 cursor-pointer"
                      style={{ backgroundColor: accentColor }}
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Сохранить</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingFile(null)}
                      className="h-8 px-2.5 rounded-lg bg-[#252932] text-xs text-slate-300 hover:text-white cursor-pointer"
                    >
                      Закрыть
                    </button>
                  </div>
                </div>
                <textarea
                  value={fileDraft}
                  onChange={(e) => setFileDraft(e.target.value)}
                  rows={12}
                  aria-label={`Содержимое ${editingFile.name}`}
                  className="w-full p-3 bg-[#121418] border border-[#2a2e37] rounded-lg font-mono text-xs text-slate-200 focus:outline-none focus:border-slate-500 resize-y"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Worlds (Photos 4, 5, 6 — shifted icon + expand arrow for Nether, End & Mod Dimensions + ⋮ menu) */}
      {activeTab === 'worlds' && (
        <div className="flex flex-col gap-3">
          {/* Photo 4 top controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={worldSearch}
                onChange={(e) => setWorldSearch(e.target.value)}
                placeholder={`Поиск по ${worldDimensions.length} мирам и измерениям...`}
                aria-label="Поиск миров"
                className="w-full h-9 pl-9 pr-3 bg-[#1e2026] border border-[#2d313b] rounded-xl text-sm text-white placeholder:text-slate-500 focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleAddWorld}
              className="h-9 px-3.5 rounded-xl bg-[#252830] hover:bg-[#2f333e] border border-[#343945] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Добавить мир</span>
            </button>

            <button
              type="button"
              onClick={onOpenDiscover}
              className="h-9 px-4 rounded-xl text-xs font-semibold text-[#14171a] flex items-center gap-1.5 hover:brightness-105 cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: accentColor }}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Найти серверы</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-slate-400" />
              <button
                type="button"
                onClick={() => setWorldFilter('all')}
                className={`h-7 px-3 rounded-full text-xs font-semibold border cursor-pointer ${
                  worldFilter === 'all'
                    ? 'bg-[#1d3b29]'
                    : 'bg-[#1e2026] border-[#2d313b] text-slate-300'
                }`}
                style={
                  worldFilter === 'all'
                    ? { borderColor: accentColor, color: accentColor }
                    : undefined
                }
              >
                Всё ({worldDimensions.length})
              </button>
              <button
                type="button"
                onClick={() => setWorldFilter('modded')}
                className={`h-7 px-3 rounded-full text-xs font-semibold border cursor-pointer ${
                  worldFilter === 'modded'
                    ? 'bg-[#1d3b29]'
                    : 'bg-[#1e2026] border-[#2d313b] text-slate-300'
                }`}
                style={
                  worldFilter === 'modded'
                    ? { borderColor: accentColor, color: accentColor }
                    : undefined
                }
              >
                Из модов ({worldDimensions.filter((d) => d.dimensionType === 'Mod').length})
              </button>
            </div>

            <button
              type="button"
              onClick={() => onToast('Миры и измерения модов просканированы')}
              className="h-8 px-2.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-[#242730] flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Перезагрузить</span>
            </button>
          </div>

          {/* Photo 5 World Row with Arrow + Shifted Icon + Expandable Dimensions + Photo 6 ⋮ menu */}
          <div className="space-y-2.5">
            <div className="bg-[#1b1d22] border border-[#2c3039] rounded-2xl">
              <div className="px-3.5 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {/* Arrow left of shifted icon */}
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedWorlds((prev) => ({
                        ...prev,
                        [primaryWorld.id]: !prev[primaryWorld.id],
                      }))
                    }
                    aria-label="Развернуть измерения мира"
                    aria-expanded={Boolean(expandedWorlds[primaryWorld.id])}
                    data-testid="expand-world-dimensions"
                    className="w-8 h-8 rounded-lg bg-[#23262e] hover:bg-[#2d313c] border border-[#323642] text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    {expandedWorlds[primaryWorld.id] ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                  </button>

                  {/* Shifted-right world icon */}
                  <div className="ml-1 w-12 h-12 rounded-xl bg-gradient-to-br from-[#3b6e34] via-[#4a3928] to-[#2e2318] border border-white/15 flex items-center justify-center text-xl shadow-inner shrink-0">
                    🌍
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-white truncate">
                        {primaryWorld.name}
                      </span>
                      <span className="text-xs text-slate-400 inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" />
                        <span>Локальный мир · {worldDimensions.length} измер.</span>
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5 tabular-nums">
                      {primaryWorld.sizeMb > 0
                        ? `Размер: ${primaryWorld.sizeMb.toFixed(1)} МБ · Сохранено: ${primaryWorld.lastSaved}`
                        : '0 МБ · Ещё не создан'}
                      {primaryWorld.seed ? ` · Сид: ${primaryWorld.seed}` : ''}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4 ml-auto">
                  <span className="hidden md:inline-flex items-center gap-1.5 text-xs text-slate-300 font-medium">
                    <Pickaxe className="w-3.5 h-3.5 text-slate-400" />
                    <span>{GAMEMODE_LABELS[server.gamemode]}</span>
                  </span>

                  <div className="flex items-center gap-2 relative" ref={worldMenuRef}>
                    <button
                      type="button"
                      onClick={() => {
                        if (!isRunning) {
                          onStart(server.id);
                        } else {
                          onToast(`Мир "${primaryWorld.name}" уже активен на :${server.port}`);
                        }
                      }}
                      style={{ backgroundColor: accentColor }}
                      className="h-9 px-4 rounded-xl text-xs font-semibold text-[#14171a] flex items-center gap-1.5 hover:brightness-105 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{isRunning ? 'Открыть' : 'Запустить'}</span>
                    </button>

                    {/* Photo 6: ⋮ World Menu */}
                    <button
                      type="button"
                      onClick={() =>
                        setOpenWorldMenuId((prev) =>
                          prev === primaryWorld.id ? null : primaryWorld.id,
                        )
                      }
                      aria-label="Меню мира"
                      aria-expanded={openWorldMenuId === primaryWorld.id}
                      className="w-9 h-9 rounded-xl bg-[#252830] hover:bg-[#303440] border border-[#333844] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>

                    {openWorldMenuId === primaryWorld.id && (
                      <div
                        role="menu"
                        aria-label="Действия с миром"
                        className="absolute right-0 top-11 w-56 bg-[#22252b] border border-[#353a46] rounded-xl shadow-2xl py-1.5 z-50"
                      >
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            onToast(`Мир "${primaryWorld.name}" перезагружен`);
                            setOpenWorldMenuId(null);
                          }}
                          className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-100 hover:bg-[#2d323c] flex items-center gap-2.5 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
                          <span>Перезагрузить</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            const addr = `127.0.0.1:${server.port} (seed: ${primaryWorld.seed})`;
                            navigator.clipboard?.writeText(addr).catch(() => {});
                            onToast(`Адрес мира скопирован: 127.0.0.1:${server.port}`);
                            setOpenWorldMenuId(null);
                          }}
                          className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-100 hover:bg-[#2d323c] flex items-center gap-2.5 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5 text-slate-400" />
                          <span>Копировать адрес</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setEditingWorldId(primaryWorld.id);
                            setWorldNameDraft(primaryWorld.name);
                            setWorldSeedDraft(primaryWorld.seed);
                            setWorldLevelTypeDraft(server.levelType ?? 'minecraft:normal');
                            setWorldGenStructuresDraft(server.generateStructures ?? true);
                            setOpenWorldMenuId(null);
                          }}
                          className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-100 hover:bg-[#2d323c] flex items-center gap-2.5 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5 text-slate-400" />
                          <span>Изменить</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            onCreateShortcut(server.id);
                            setOpenWorldMenuId(null);
                          }}
                          className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-100 hover:bg-[#2d323c] flex items-center gap-2.5 cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                          <span>Создать ярлык</span>
                        </button>
                        <div className="my-1 border-t border-[#2f343e]" />
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            onToast(`Резервная копия перед очисткой "${primaryWorld.name}" создана`);
                            setOpenWorldMenuId(null);
                          }}
                          className="w-full px-3.5 py-2 text-left text-xs font-medium text-rose-400 hover:bg-rose-500/10 flex items-center gap-2.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Удалить</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Inline World Editor: seed, level-type, generate-structures, backup */}
              {editingWorldId === primaryWorld.id && (
                <div className="px-4 py-3 border-t border-[#282c35] bg-[#17191e] flex flex-wrap items-end gap-3">
                  <label className="text-xs text-slate-300 space-y-1">
                    <span className="block text-[11px] text-slate-400">Название мира</span>
                    <input
                      type="text"
                      value={worldNameDraft}
                      onChange={(e) => setWorldNameDraft(e.target.value)}
                      className="h-8 px-2.5 rounded-lg bg-[#22252b] border border-[#323642] text-xs text-white focus:outline-none"
                    />
                  </label>
                  <label className="text-xs text-slate-300 space-y-1">
                    <span className="block text-[11px] text-slate-400">Сид (Seed)</span>
                    <input
                      type="text"
                      value={worldSeedDraft}
                      onChange={(e) => setWorldSeedDraft(e.target.value)}
                      placeholder="Случайный"
                      className="h-8 px-2.5 rounded-lg bg-[#22252b] border border-[#323642] text-xs font-mono text-white focus:outline-none"
                    />
                  </label>
                  <label className="text-xs text-slate-300 space-y-1">
                    <span className="block text-[11px] text-slate-400">Тип мира</span>
                    <select
                      value={worldLevelTypeDraft}
                      onChange={(e) => setWorldLevelTypeDraft(e.target.value)}
                      className="h-8 px-2.5 rounded-lg bg-[#22252b] border border-[#323642] text-xs text-white focus:outline-none"
                    >
                      <option value="minecraft:normal">Обычный (normal)</option>
                      <option value="minecraft:flat">Плоский (flat)</option>
                      <option value="minecraft:large_biomes">Большие биомы</option>
                      <option value="minecraft:amplified">Расширенный</option>
                    </select>
                  </label>
                  <label className="flex items-center gap-2 h-8 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={worldGenStructuresDraft}
                      onChange={(e) => setWorldGenStructuresDraft(e.target.checked)}
                      style={{ accentColor }}
                      className="rounded cursor-pointer"
                    />
                    <span>Структуры</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const updatedWorlds = server.worlds.map((w, idx) =>
                        idx === 0
                          ? {
                              ...w,
                              name: worldNameDraft.trim() || w.name,
                              seed: worldSeedDraft.trim(),
                              lastSaved: 'Только что',
                            }
                          : w,
                      );
                      onUpdateServer(server.id, {
                        worlds: updatedWorlds,
                        levelType: worldLevelTypeDraft,
                        generateStructures: worldGenStructuresDraft,
                      });
                      setEditingWorldId(null);
                    }}
                    style={{ backgroundColor: accentColor }}
                    className="h-8 px-3 rounded-lg text-xs font-semibold text-[#14171a] cursor-pointer"
                  >
                    Сохранить
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingWorldId(null)}
                    className="h-8 px-3 rounded-lg bg-[#252932] text-xs text-slate-300 cursor-pointer"
                  >
                    Отмена
                  </button>
                </div>
              )}

              {/* Expanded Dimensions Tree: Overworld, Nether (Ад), End (Энд), & Auto-discovered Mod Dimensions */}
              {expandedWorlds[primaryWorld.id] && (
                <div className="border-t border-[#282c35] bg-[#16181d] px-4 py-3 space-y-2 rounded-b-2xl">
                  <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
                    <span>
                      Измерения мира и измерения из установленных модов
                    </span>
                    <span className="tabular-nums">
                      Всего: {displayedDimensions.length}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {displayedDimensions.map((dim) => {
                      const dimIcon =
                        dim.dimensionType === 'Nether' ? (
                          <Flame className="w-4 h-4 text-orange-400" />
                        ) : dim.dimensionType === 'End' ? (
                          <Sparkles className="w-4 h-4 text-purple-400" />
                        ) : dim.dimensionType === 'Mod' ? (
                          <Layers className="w-4 h-4 text-sky-400" />
                        ) : (
                          <Globe className="w-4 h-4 text-emerald-400" />
                        );

                      return (
                        <div
                          key={dim.id}
                          data-testid={`dimension-row-${dim.dimensionType.toLowerCase()}`}
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#1e2127] border border-[#2a2e38] hover:border-[#393f4d] transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-[#262a33] flex items-center justify-center shrink-0">
                              {dimIcon}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-semibold text-white">
                                  {dim.label}
                                </span>
                                {dim.sourceMod && (
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-300">
                                    Мод: {dim.sourceMod}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                                {dim.name} · {dim.sizeMb.toFixed(1)} МБ · Сид: {dim.seed}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenedDimension(dim);
                                onToast(`Открыто измерение: ${dim.label}`);
                              }}
                              className="h-7 px-3 rounded-lg bg-[#262a33] hover:bg-[#313643] border border-[#353a47] text-xs font-semibold text-white cursor-pointer"
                            >
                              Открыть
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onToast(`Бэкап измерения "${dim.label}" создан`)
                              }
                              className="h-7 px-2.5 rounded-lg bg-[#22252c] hover:bg-[#2c303a] border border-[#313542] text-xs text-slate-300 flex items-center gap-1 cursor-pointer"
                            >
                              <HardDrive className="w-3.5 h-3.5" />
                              <span>Бэкап</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {openedDimension && (
                    <div className="mt-2 p-3 rounded-xl bg-[#1b2220] border border-[#2b4939] flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="space-y-0.5">
                        <div className="font-semibold text-white">
                          Активное измерение: {openedDimension.label}
                        </div>
                        <div className="text-slate-300 font-mono text-[11px]">
                          Папка: {server.folderPath}\world\{openedDimension.name} · Размер: {openedDimension.sizeMb.toFixed(1)} МБ
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setOpenedDimension(null)}
                        className="px-2.5 py-1 rounded-lg bg-[#242a28] text-slate-300 hover:text-white cursor-pointer"
                      >
                        Скрыть
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Monitoring (CPU / GPU / RAM / Traffic + Alert Thresholds + Launch History) */}
      {activeTab === 'monitoring' && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-[#1b1d22] border border-[#2c3039] rounded-xl p-3">
              <div className="text-xs text-slate-400">CPU / TPS</div>
              <div className="text-lg font-bold text-white font-mono tabular-nums mt-0.5">
                {latestTelemetry?.cpu ?? 0}% · {(latestTelemetry?.tps ?? 0).toFixed(1)} TPS
              </div>
            </div>
            <div className="bg-[#1b1d22] border border-[#2c3039] rounded-xl p-3">
              <div className="text-xs text-slate-400">GPU загрузка</div>
              <div className="text-lg font-bold text-sky-400 font-mono tabular-nums mt-0.5">
                {latestTelemetry?.gpu ?? 0}%
              </div>
            </div>
            <div className="bg-[#1b1d22] border border-[#2c3039] rounded-xl p-3">
              <div className="text-xs text-slate-400">Оперативная память</div>
              <div className="text-lg font-bold text-amber-400 font-mono tabular-nums mt-0.5">
                {latestTelemetry?.ramMb ?? 0} / {server.ramMb} МБ
              </div>
            </div>
            <div className="bg-[#1b1d22] border border-[#2c3039] rounded-xl p-3">
              <div className="text-xs text-slate-400">Трафик (Вх / Исх)</div>
              <div className="text-lg font-bold text-teal-400 font-mono tabular-nums mt-0.5">
                {latestTelemetry?.rxKbps ?? 0} / {latestTelemetry?.txKbps ?? 0} КБ/с
              </div>
            </div>
          </div>

          {hostResources && (
            <div
              data-testid="server-host-resources"
              className="bg-[#17191e] border border-[#282c35] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <span className="font-semibold text-slate-300">
                Ресурсы компьютера (хост):
              </span>
              <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums text-slate-200">
                <span>CPU хоста: <strong style={{ color: accentColor }}>{hostResources.cpuPct}%</strong> ({hostResources.cpuCores} ядер)</span>
                <span>ОЗУ ПК: <strong className="text-amber-300">{(hostResources.ramUsedMb / 1024).toFixed(1)}/{(hostResources.ramTotalMb / 1024).toFixed(1)} ГБ</strong></span>
                <span>Диск свободно: <strong className="text-sky-300">{hostResources.diskFreeGb} ГБ</strong></span>
                <span>Java процессов: <strong>{hostResources.activeJavaProcesses}</strong></span>
              </div>
            </div>
          )}

          <div className="bg-[#1b1d22] border border-[#2c3039] rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-4 text-xs">
            <label className="flex items-center gap-2 text-slate-300">
              <span>Интервал обновления:</span>
              <select
                value={server.monitorIntervalMs ?? 2000}
                onChange={(e) =>
                  onUpdateServer(server.id, { monitorIntervalMs: Number(e.target.value) })
                }
                className="h-7 px-2 rounded-lg bg-[#14161a] border border-[#2f343f] text-white focus:outline-none"
              >
                <option value={1000}>1 сек</option>
                <option value={2000}>2 сек</option>
                <option value={5000}>5 сек</option>
              </select>
            </label>
            <span className="text-[11px] text-slate-400">
              Наведите курсор на любую точку графика, чтобы увидеть точное время и нагрузку в %.
            </span>
          </div>

          <TelemetryGrid
            telemetry={server.telemetry}
            maxRamMb={server.ramMb}
            showCpu={widgets.showCpuChart}
            showGpu={widgets.showGpuChart}
            showRam={widgets.showRamChart}
            showTraffic={widgets.showTrafficChart}
            accentColor={accentColor}
          />

          {/* Launch History */}
          <div className="bg-[#1b1d22] border border-[#2c3039] rounded-xl p-4 space-y-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Clock className="w-4 h-4" style={{ color: accentColor }} />
              <span>История запусков ({(server.launchHistory ?? []).length})</span>
            </h3>
            {(server.launchHistory ?? []).length === 0 ? (
              <p className="text-xs text-slate-400">
                После остановки запущенного сервера здесь появится запись: время старта и стопа, длительность, пик CPU/ОЗУ и логи прошлого запуска.
              </p>
            ) : (
              <div className="space-y-2">
                {(server.launchHistory ?? []).map((entry) => {
                  const isOpen = expandedHistoryId === entry.id;
                  return (
                    <div
                      key={entry.id}
                      className="rounded-xl bg-[#16181c] border border-[#2a2e37] overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedHistoryId(isOpen ? null : entry.id)}
                        className="w-full px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-left hover:bg-[#1f222a] cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-white">
                            {new Date(entry.startedAt).toLocaleString('ru-RU')} —{' '}
                            {new Date(entry.stoppedAt).toLocaleTimeString('ru-RU')}
                          </span>
                          <span className="text-slate-400 tabular-nums">
                            ({formatDuration(entry.durationSeconds)})
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-slate-300 font-mono tabular-nums">
                          <span>Пик CPU: {entry.peakCpu}%</span>
                          <span>Пик ОЗУ: {entry.peakRamMb} МБ</span>
                          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                        </div>
                      </button>
                      {isOpen && (
                        <div className="border-t border-[#262a33] p-3 bg-[#121418] max-h-48 overflow-y-auto font-mono text-[11px] space-y-1 text-slate-300">
                          {entry.logs.length === 0 ? (
                            <div className="text-slate-500">Логи отсутствуют</div>
                          ) : (
                            entry.logs.map((l) => (
                              <div key={l.id}>
                                <span className="text-slate-500">[{l.timestamp}]</span>{' '}
                                <span className={l.level === 'ERROR' ? 'text-rose-400' : l.level === 'WARN' ? 'text-amber-300' : 'text-slate-200'}>
                                  [{l.source}] {l.message}
                                </span>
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
          </div>
        </div>
      )}

      {/* Tab 5: Live Console Logs (Photos 9 & 10) */}
      {activeTab === 'logs' && (
        <ConsoleTab
          serverName={server.name}
          logs={server.logs}
          status={server.status}
          accentColor={accentColor}
          onSendCommand={(cmd) => onSendCommand(server.id, cmd)}
          onClearLogs={() => onClearLogs(server.id)}
        />
      )}

      {/* Tab 6: Access (Whitelist + Connection subtabs: LAN Wi-Fi, Radmin VPN, PlayIt.gg) */}
      {activeTab === 'access' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-[#1b1d22] border border-[#2c3039] rounded-xl p-4 space-y-4">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Wifi className="w-4 h-4" style={{ color: accentColor }} />
              <span>Способы подключения к серверу</span>
            </h3>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#14161a] border border-[#2a2e37] overflow-x-auto">
              {(
                [
                  { id: 'lan', label: 'Обычный Wi-Fi' },
                  { id: 'radmin', label: 'Radmin VPN' },
                  { id: 'playit', label: 'PlayIt.gg' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setConnSubtab(m.id);
                    onUpdateServer(server.id, { connectionMethod: m.id });
                  }}
                  className={`flex-1 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    connSubtab === m.id ? 'text-white' : 'text-slate-400 hover:text-white'
                  }`}
                  style={
                    connSubtab === m.id
                      ? { backgroundColor: 'var(--hub-accent-soft)', color: accentColor }
                      : undefined
                  }
                >
                  {m.label}
                </button>
              ))}
            </div>

            {connSubtab === 'lan' && (
              <div className="space-y-3">
                <div className="p-3 bg-[#14161a] border border-[#2a2e37] rounded-lg flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs text-slate-400">Локальный адрес (эта сеть Wi-Fi)</div>
                    <div className="text-sm font-mono font-semibold text-white tabular-nums">
                      127.0.0.1:{server.port}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(`127.0.0.1:${server.port}`).catch(() => {});
                      onToast(`Адрес 127.0.0.1:${server.port} скопирован`);
                    }}
                    className="h-8 px-3 rounded-lg bg-[#252932] hover:bg-[#303542] text-xs font-medium text-white cursor-pointer"
                  >
                    Копировать IP
                  </button>
                </div>
                {(netInfo?.lanUrls ?? []).length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] text-slate-400">Адреса в локальной сети:</div>
                    {netInfo!.lanUrls.map((u) => {
                      const host = u.replace(/^https?:\/\//, '').replace(/:\d+$/, '');
                      const mcAddr = `${host}:${server.port}`;
                      return (
                        <div
                          key={u}
                          className="px-3 py-2 rounded-lg bg-[#14161a] border border-[#262a33] flex items-center justify-between text-xs font-mono"
                        >
                          <span className="text-slate-200">{mcAddr}</span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(mcAddr).catch(() => {});
                              onToast(`Скопировано: ${mcAddr}`);
                            }}
                            className="text-slate-400 hover:text-white cursor-pointer"
                          >
                            Копировать
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {connSubtab === 'radmin' && (
              <div className="space-y-3 text-xs text-slate-300">
                <p className="text-slate-400 leading-relaxed">
                  Подключитесь с друзьями к одной сети Radmin VPN. Система автоматически ищет IP-адреса вида <code className="text-slate-200">26.x.x.x</code>.
                </p>
                {(netInfo?.radminIps ?? []).length > 0 ? (
                  netInfo!.radminIps!.map((ip) => {
                    const addr = `${ip}:${server.port}`;
                    return (
                      <div
                        key={ip}
                        className="p-3 bg-[#14161a] border border-[#2a2e37] rounded-lg flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="text-[11px] text-slate-400">Найден адрес Radmin VPN</div>
                          <div className="text-sm font-mono font-semibold text-white">{addr}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(addr).catch(() => {});
                            onToast(`Скопировано: ${addr}`);
                          }}
                          className="h-8 px-3 rounded-lg bg-[#252932] hover:bg-[#303542] text-xs font-medium text-white cursor-pointer"
                        >
                          Копировать
                        </button>
                      </div>
                    );
                  })
                ) : (
                  <div className="p-3 rounded-lg bg-[#14161a] border border-[#2a2e37] text-slate-400">
                    Адаптер Radmin VPN (26.x.x.x) сейчас не обнаружен на этом компьютере. Запустите Radmin VPN и обновите вкладку.
                  </div>
                )}
              </div>
            )}

            {connSubtab === 'playit' && (
              <div className="space-y-3 text-xs">
                <p className="text-slate-400 leading-relaxed">
                  PlayIt.gg даёт постоянный публичный адрес без проброса портов и без VPN у друзей.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={playitDraft}
                    onChange={(e) => setPlayitDraft(e.target.value)}
                    placeholder="Например: my-server.joinmc.link"
                    className="flex-1 min-w-[200px] h-9 px-3 rounded-lg bg-[#14161a] border border-[#2d313b] font-mono text-xs text-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => onUpdateServer(server.id, { playitAddress: playitDraft.trim() })}
                    style={{ backgroundColor: accentColor }}
                    className="h-9 px-3 rounded-lg text-xs font-semibold text-[#14171a] cursor-pointer"
                  >
                    Сохранить
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void launchPlayitTunnel(server.port).then((res) => {
                      if (res.ok) onToast(res.message);
                      else onError('PlayIt.gg', res.message);
                    });
                  }}
                  className="h-9 px-4 rounded-lg bg-[#252932] hover:bg-[#303542] border border-[#343a47] text-xs font-semibold text-white cursor-pointer"
                >
                  Запустить туннель PlayIt.gg
                </button>
              </div>
            )}

            <div className="pt-2 border-t border-[#262a33] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded-md border font-mono tabular-nums ${
                    portStatus?.listening
                      ? 'border-[var(--hub-accent-border)]'
                      : 'bg-[#14161a] border-[#2c3039] text-slate-400'
                  }`}
                  style={
                    portStatus?.listening
                      ? { backgroundColor: 'var(--hub-accent-soft)', color: accentColor }
                      : undefined
                  }
                >
                  Порт :{server.port} {portStatus?.listening ? 'открыт' : 'не прослушивается'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void fetchHubNetworkInfo().then(setNetInfo).catch(() => {});
                    void fetchServerPortStatus(server.id).then((ps) => {
                      setPortStatus(ps);
                      onToast(ps.listening ? `Порт :${server.port} активен и принимает подключения` : `Порт :${server.port} пока не открыт`);
                    }).catch(() => {});
                  }}
                  className="h-7 px-2.5 rounded-lg bg-[#252932] hover:bg-[#303542] text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Проверить сеть и порт</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  const preferredAddr =
                    connSubtab === 'playit' && server.playitAddress?.trim()
                      ? server.playitAddress.trim()
                      : connSubtab === 'radmin' && (netInfo?.radminIps?.[0])
                        ? `${netInfo.radminIps[0]}:${server.port}`
                        : netInfo?.lanUrls?.[0]
                          ? `${netInfo.lanUrls[0].replace(/^https?:\/\//, '').replace(/:\d+$/, '')}:${server.port}`
                          : `127.0.0.1:${server.port}`;
                  const invite = `Заходи на мой сервер Minecraft "${server.name}"!\nАдрес: ${preferredAddr}\nВерсия: ${server.core} ${server.mcVersion}\n${server.onlineMode ? 'Нужна лицензия' : 'Вход открыт без лицензии'}`;
                  navigator.clipboard?.writeText(invite).catch(() => {});
                  onToast(`Приглашение скопировано (${preferredAddr})`);
                }}
                style={{ backgroundColor: accentColor }}
                className="h-7 px-3 rounded-lg text-xs font-semibold text-[#14171a] inline-flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                <span>Скопировать приглашение</span>
              </button>
            </div>

            <div className="pt-2 border-t border-[#262a33] text-xs text-slate-400 space-y-1">
              <div>
                Режим игры:{' '}
                <span className="text-slate-200">{GAMEMODE_LABELS[server.gamemode]}</span>
              </div>
              <div>
                Сложность: <span className="text-slate-200">{server.difficulty}</span>
              </div>
              <div>
                Лицензия (online-mode):{' '}
                <span className="text-slate-200">
                  {server.onlineMode ? 'Включена' : 'Отключена (доступен вход без лицензии)'}
                </span>
              </div>
            </div>
          </div>

          {/* Whitelist Card */}
          <div className="bg-[#1b1d22] border border-[#2c3039] rounded-xl p-4 space-y-3 h-fit">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <UserCheck className="w-4 h-4" style={{ color: accentColor }} />
                  <span>Белый список (Whitelist)</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Если включён, зайти на сервер смогут только разрешённые игроки.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={whitelistEnabled}
                aria-label="Включить белый список"
                onClick={() => {
                  onUpdateServer(server.id, {
                    whitelistEnabled: !whitelistEnabled,
                  });
                  onToast(
                    !whitelistEnabled
                      ? 'Белый список включён — доступ только по списку'
                      : 'Белый список отключён',
                  );
                }}
                className={`w-10 h-5.5 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                  whitelistEnabled ? '' : 'bg-[#353945]'
                }`}
                style={whitelistEnabled ? { backgroundColor: accentColor } : undefined}
              >
                <span
                  className={`block w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${
                    whitelistEnabled ? 'translate-x-4.5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {whitelistEnabled ? (
              <div className="space-y-3 pt-1">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleAddWhitelistPlayer(newWhitelistNick);
                    setNewWhitelistNick('');
                  }}
                  className="flex flex-wrap items-center gap-2"
                >
                  <input
                    type="text"
                    value={newWhitelistNick}
                    onChange={(e) => setNewWhitelistNick(e.target.value)}
                    placeholder="Ник игрока для доступа..."
                    aria-label="Ник игрока для белого списка"
                    className="flex-1 min-w-[180px] min-h-[40px] sm:min-h-0 sm:h-8 px-3 rounded-lg bg-[#14161a] border border-[#2d313b] text-xs text-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    style={{ backgroundColor: accentColor }}
                    className="min-h-[40px] sm:min-h-0 sm:h-8 px-3 rounded-lg text-xs font-semibold text-[#14171a] flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Разрешить доступ</span>
                  </button>
                </form>

                <div className="space-y-1.5">
                  {whitelistList.length === 0 ? (
                    <p className="text-xs text-amber-300/80 py-2">
                      Белый список пуст — добавьте хотя бы один ник.
                    </p>
                  ) : (
                    whitelistList.map((nick) => (
                      <div
                        key={nick}
                        className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#23262e] text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: accentColor }}
                          />
                          <span className="font-semibold text-white">{nick}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveWhitelistPlayer(nick)}
                          aria-label={`Удалить ${nick} из белого списка`}
                          className="px-2 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 cursor-pointer"
                        >
                          Убрать
                        </button>
                      </div>
                    ))
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void syncServerAccessFiles(server.id).then((res) => {
                      if (res.ok) {
                        onToast(`Файлы доступа обновлены (${(res.writtenFiles ?? []).join(', ')})`);
                      } else {
                        onError('Синхронизация', res.error || 'Не удалось сохранить whitelist.json');
                      }
                    }).catch(() => {});
                  }}
                  className="h-7 px-3 rounded-lg bg-[#252932] hover:bg-[#303542] text-[11px] font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3 h-3" />
                  <span>Записать whitelist.json на диск</span>
                </button>
              </div>
            ) : (
              <div className="p-2.5 rounded-lg bg-[#14161a] border border-[#262a33] text-xs text-slate-400">
                Сейчас сервер открыт для всех игроков. Включите переключатель выше для фильтрации по никам.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab: Server Properties (dedicated server.properties editor) */}
      {activeTab === 'properties' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-7 bg-[#1b1d22] border border-[#2c3039] rounded-xl p-4 sm:p-5 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4" style={{ color: accentColor }} />
                  <span>Свойства сервера (server.properties)</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Настройки игрового ядра Minecraft {server.mcVersion}. Изменения MOTD здесь не меняют название и описание сервера в хабе.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSaveProperties}
                data-testid="save-properties-btn"
                style={{ backgroundColor: accentColor }}
                className="h-9 px-4 rounded-xl text-xs font-semibold text-[#14171a] inline-flex items-center gap-1.5 hover:brightness-105 cursor-pointer shrink-0"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Сохранить server.properties</span>
              </button>
            </div>

            {isRunning && (
              <div className="px-3.5 py-2 rounded-lg bg-amber-500/12 border border-amber-500/35 text-xs text-amber-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Сервер запущен. Чтобы новые параметры server.properties вступили в силу, перезапустите его.</span>
              </div>
            )}

            {/* Separate MOTD */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-200 block">
                Название/описание в списке серверов Minecraft (motd)
              </label>
              <input
                type="text"
                value={propMotd}
                onChange={(e) => setPropMotd(e.target.value)}
                placeholder="Например: Мой сервер выживания • 1.21.4"
                data-testid="prop-motd-input"
                className="w-full h-9 px-3 rounded-lg bg-[#14161a] border border-[#2d313b] text-sm text-white focus:outline-none focus:border-slate-500"
              />
              <p className="text-[11px] text-slate-500">
                Отдельно от имени «{server.name}» и описания в SaturnHub.
              </p>
            </div>

            {/* Key boolean toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(
                [
                  {
                    id: 'online-mode',
                    label: 'Пиратский режим (без лицензии)',
                    desc: propOnlineMode ? 'Лицензия обязательна (online-mode=true)' : 'Вход открыт без лицензии (online-mode=false)',
                    checked: !propOnlineMode,
                    onToggle: () => setPropOnlineMode((v) => !v),
                  },
                  {
                    id: 'hardcore',
                    label: 'Хардкор (hardcore)',
                    desc: 'Одна жизнь — после смерти режим наблюдателя',
                    checked: propHardcore,
                    onToggle: () => setPropHardcore((v) => !v),
                  },
                  {
                    id: 'pvp',
                    label: 'PvP между игроками',
                    desc: 'Разрешить урон от других игроков',
                    checked: propPvp,
                    onToggle: () => setPropPvp((v) => !v),
                  },
                  {
                    id: 'whitelist',
                    label: 'Белый список (white-list)',
                    desc: 'Вход только для игроков из списка доступа',
                    checked: propWhitelist,
                    onToggle: () => setPropWhitelist((v) => !v),
                  },
                  {
                    id: 'spawn-monsters',
                    label: 'Спавн монстров',
                    desc: 'Появление враждебных мобов ночью и в пещерах',
                    checked: propSpawnMonsters,
                    onToggle: () => setPropSpawnMonsters((v) => !v),
                  },
                  {
                    id: 'command-block',
                    label: 'Командные блоки',
                    desc: 'Разрешить работу command_block на сервере',
                    checked: propCommandBlock,
                    onToggle: () => setPropCommandBlock((v) => !v),
                  },
                  {
                    id: 'generate-structures',
                    label: 'Генерация структур',
                    desc: 'Деревни, храмы, крепости и аванпосты',
                    checked: propGenerateStructures,
                    onToggle: () => setPropGenerateStructures((v) => !v),
                  },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="switch"
                  aria-checked={item.checked}
                  data-testid={`prop-toggle-${item.id}`}
                  onClick={item.onToggle}
                  className="p-3 rounded-xl bg-[#14161a] border border-[#2a2e37] hover:border-[#3a404d] flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white">{item.label}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{item.desc}</div>
                  </div>
                  <span
                    className={`w-10 h-5.5 rounded-full p-0.5 transition-colors shrink-0 ${
                      item.checked ? '' : 'bg-[#353945]'
                    }`}
                    style={item.checked ? { backgroundColor: accentColor } : undefined}
                  >
                    <span
                      className={`block w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${
                        item.checked ? 'translate-x-4.5' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>
              ))}
            </div>

            {/* Numeric & select grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-slate-300 font-medium">Режим игры (gamemode)</span>
                <select
                  value={propGamemode}
                  onChange={(e) => setPropGamemode(e.target.value as ServerInstance['gamemode'])}
                  className="w-full h-9 px-2.5 rounded-lg bg-[#14161a] border border-[#2d313b] text-white focus:outline-none"
                >
                  <option value="survival">Выживание</option>
                  <option value="creative">Творческий</option>
                  <option value="adventure">Приключение</option>
                  <option value="spectator">Наблюдатель</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-slate-300 font-medium">Сложность (difficulty)</span>
                <select
                  value={propDifficulty}
                  onChange={(e) => setPropDifficulty(e.target.value as ServerInstance['difficulty'])}
                  className="w-full h-9 px-2.5 rounded-lg bg-[#14161a] border border-[#2d313b] text-white focus:outline-none"
                >
                  <option value="peaceful">Мирная</option>
                  <option value="easy">Лёгкая</option>
                  <option value="normal">Обычная</option>
                  <option value="hard">Сложная</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-slate-300 font-medium">Тип доступа в библиотеке</span>
                <select
                  value={propAccessScope}
                  onChange={(e) => setPropAccessScope(e.target.value as 'local' | 'shared')}
                  className="w-full h-9 px-2.5 rounded-lg bg-[#14161a] border border-[#2d313b] text-white focus:outline-none"
                >
                  <option value="local">Локальный</option>
                  <option value="shared">Совместный</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-slate-300 font-medium">Макс. игроков</span>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={propMaxPlayers}
                  onChange={(e) => setPropMaxPlayers(Number(e.target.value) || 20)}
                  className="w-full h-9 px-3 rounded-lg bg-[#14161a] border border-[#2d313b] font-mono text-white focus:outline-none"
                />
              </label>

              <label className="space-y-1">
                <span className="text-slate-300 font-medium">Порт (server-port)</span>
                <input
                  type="number"
                  min={1024}
                  max={65535}
                  value={propPort}
                  onChange={(e) => setPropPort(Number(e.target.value) || 25565)}
                  className="w-full h-9 px-3 rounded-lg bg-[#14161a] border border-[#2d313b] font-mono text-white focus:outline-none"
                />
              </label>

              <label className="space-y-1">
                <span className="text-slate-300 font-medium">Тип мира (level-type)</span>
                <select
                  value={propLevelType}
                  onChange={(e) => setPropLevelType(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg bg-[#14161a] border border-[#2d313b] font-mono text-white focus:outline-none"
                >
                  {isLegacyMcVersion(server.mcVersion) ? (
                    <>
                      <option value="DEFAULT">DEFAULT</option>
                      <option value="FLAT">FLAT</option>
                      <option value="LARGEBIOMES">LARGEBIOMES</option>
                    </>
                  ) : (
                    <>
                      <option value="minecraft:normal">minecraft:normal</option>
                      <option value="minecraft:flat">minecraft:flat</option>
                      <option value="minecraft:large_biomes">minecraft:large_biomes</option>
                      <option value="minecraft:amplified">minecraft:amplified</option>
                    </>
                  )}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-slate-300 font-medium">Прорисовка (view-distance)</span>
                <input
                  type="number"
                  min={2}
                  max={32}
                  value={propViewDistance}
                  onChange={(e) => setPropViewDistance(Number(e.target.value) || 10)}
                  className="w-full h-9 px-3 rounded-lg bg-[#14161a] border border-[#2d313b] font-mono text-white focus:outline-none"
                />
              </label>

              <label className="space-y-1">
                <span className="text-slate-300 font-medium">Симуляция (simulation-distance)</span>
                <input
                  type="number"
                  min={2}
                  max={32}
                  value={propSimDistance}
                  onChange={(e) => setPropSimDistance(Number(e.target.value) || 10)}
                  className="w-full h-9 px-3 rounded-lg bg-[#14161a] border border-[#2d313b] font-mono text-white focus:outline-none"
                />
              </label>

              <label className="space-y-1">
                <span className="text-slate-300 font-medium">Сид мира (level-seed)</span>
                <input
                  type="text"
                  value={propLevelSeed}
                  onChange={(e) => setPropLevelSeed(e.target.value)}
                  placeholder="Случайный"
                  className="w-full h-9 px-3 rounded-lg bg-[#14161a] border border-[#2d313b] font-mono text-white focus:outline-none"
                />
              </label>
            </div>
          </div>

          <div className="xl:col-span-5 bg-[#1b1d22] border border-[#2c3039] rounded-xl p-4 sm:p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-white font-mono">server.properties</h4>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(propsPreview).catch(() => {});
                  onToast('Содержимое server.properties скопировано');
                }}
                className="h-7 px-2.5 rounded-lg bg-[#252932] hover:bg-[#303542] text-xs text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                <span>Копировать</span>
              </button>
            </div>
            <pre className="flex-1 min-h-[360px] max-h-[600px] overflow-auto p-3.5 rounded-xl bg-[#111317] border border-[#262a33] font-mono text-[11px] leading-relaxed text-slate-300 whitespace-pre">
              {propsPreview}
            </pre>
          </div>
        </div>
      )}

      {/* Tab 7: Manage (Online Players with ⋯ menu & closable per-player sub-tabs, Quick World Actions, Bans) */}
      {activeTab === 'manage' && (
        <div className="space-y-4">
          {!isRunning && (
            <div className="bg-[#1f1c16] border border-amber-500/35 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="text-amber-200">
                Сервер сейчас остановлен. Запустите его, чтобы подключать игроков и выполнять команды управления.
              </div>
              <button
                type="button"
                onClick={() => onStart(server.id)}
                style={{ backgroundColor: accentColor }}
                className="h-8 px-3.5 rounded-lg text-xs font-semibold text-[#14171a] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Запустить сервер</span>
              </button>
            </div>
          )}

          {/* Quick World & Chat Actions */}
          <div className="bg-[#1b1d22] border border-[#2c3039] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">Быстрые действия с миром</h3>
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {[
                  { label: 'Сохранить мир', cmd: 'save-all' },
                  { label: 'День', cmd: 'time set day' },
                  { label: 'Ночь', cmd: 'time set night' },
                  { label: 'Ясно', cmd: 'weather clear' },
                  { label: 'Дождь', cmd: 'weather rain' },
                ].map((act) => (
                  <button
                    key={act.cmd}
                    type="button"
                    onClick={() => {
                      if (!isRunning) {
                        onToast('Сначала запустите сервер для выполнения команды');
                        return;
                      }
                      onSendCommand(server.id, act.cmd);
                      onToast(`Команда "${act.label}" отправлена`);
                    }}
                    className="h-7 px-2.5 rounded-lg bg-[#252932] hover:bg-[#313643] border border-[#343946] text-slate-200 cursor-pointer"
                  >
                    {act.label}
                  </button>
                ))}
              </div>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const msg = broadcastText.trim();
                if (!msg) return;
                if (!isRunning) {
                  onToast('Сначала запустите сервер, чтобы отправить сообщение');
                  return;
                }
                onSendCommand(server.id, `say ${msg}`);
                setBroadcastText('');
                onToast('Объявление отправлено всем игрокам');
              }}
              className="flex flex-wrap items-center gap-2"
            >
              <input
                type="text"
                value={broadcastText}
                onChange={(e) => setBroadcastText(e.target.value)}
                placeholder="Сообщение всем игрокам в чат (say)..."
                aria-label="Сообщение в чат сервера"
                className="flex-1 min-w-[200px] h-8 px-3 rounded-lg bg-[#14161a] border border-[#2d313b] text-xs text-white focus:outline-none"
              />
              <button
                type="submit"
                style={{ backgroundColor: accentColor }}
                className="h-8 px-3.5 rounded-lg text-xs font-semibold text-[#14171a] cursor-pointer"
              >
                Отправить в чат
              </button>
            </form>
          </div>

          <div className="bg-[#1b1d22] border border-[#2c3039] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Users className="w-4 h-4" style={{ color: accentColor }} />
                <span>Игроки онлайн ({server.players.length}/{server.maxPlayers})</span>
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={playerSearch}
                  onChange={(e) => setPlayerSearch(e.target.value)}
                  placeholder="Найти игрока..."
                  aria-label="Поиск игрока"
                  className="h-8 w-36 px-2.5 rounded-lg bg-[#14161a] border border-[#2d313b] text-xs text-white focus:outline-none"
                />
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const nick = newPlayerName.trim();
                    if (!nick) return;
                    if (!isRunning) {
                      onToast('Сначала запустите сервер, чтобы подключить игрока');
                      return;
                    }
                    onSendCommand(server.id, `join ${nick}`);
                    setNewPlayerName('');
                    onToast(`Обработан вход игрока ${nick}`);
                  }}
                  className="flex flex-wrap items-center gap-2"
                >
                  <input
                    type="text"
                    value={newPlayerName}
                    onChange={(e) => setNewPlayerName(e.target.value)}
                    placeholder="Ник игрока..."
                    aria-label="Ник игрока"
                    className="h-8 px-3 rounded-lg bg-[#14161a] border border-[#2d313b] text-xs text-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="h-8 px-3 rounded-lg text-xs font-semibold text-[#14171a] cursor-pointer"
                    style={{ backgroundColor: accentColor }}
                  >
                    Подключить
                  </button>
                </form>
              </div>
            </div>

            {/* Closable per-player sub-tabs */}
            {openPlayerTabs.length > 0 && (
              <div
                data-testid="player-subtabs"
                className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[#262a33]"
              >
                <button
                  type="button"
                  onClick={() => setActivePlayerTab(null)}
                  className={`h-8 px-3 rounded-lg text-xs font-semibold shrink-0 cursor-pointer transition-colors ${
                    activePlayerTab === null
                      ? 'bg-[#262c36] text-white'
                      : 'text-slate-400 hover:text-white hover:bg-[#22252d]'
                  }`}
                >
                  Все игроки ({server.players.length})
                </button>
                {openPlayerTabs.map((nick) => {
                  const active = activePlayerTab === nick;
                  return (
                    <div
                      key={nick}
                      className={`h-8 pl-3 pr-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 border transition-colors ${
                        active
                          ? 'bg-[#1d3b29] border-[var(--hub-accent-border)] text-white'
                          : 'bg-[#16181c] border-[#2a2e37] text-slate-300 hover:text-white'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActivePlayerTab(nick)}
                        className="cursor-pointer"
                        style={active ? { color: accentColor } : undefined}
                      >
                        {nick}
                      </button>
                      <button
                        type="button"
                        aria-label={`Закрыть вкладку игрока ${nick}`}
                        onClick={() => closePlayerTab(nick)}
                        className="w-5 h-5 rounded hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {activePlayerTab ? (
              (() => {
                const p = server.players.find(
                  (item) => item.name.toLowerCase() === activePlayerTab.toLowerCase(),
                );
                if (!p) {
                  return (
                    <div className="p-6 text-center text-xs text-slate-400 bg-[#14161a] border border-[#262a33] rounded-xl space-y-2">
                      <div>Игрок <strong className="text-white">{activePlayerTab}</strong> сейчас не в сети.</div>
                      <button
                        type="button"
                        onClick={() => closePlayerTab(activePlayerTab)}
                        className="h-8 px-3 rounded-lg bg-[#262a33] hover:bg-[#313642] text-white cursor-pointer"
                      >
                        Закрыть вкладку
                      </button>
                    </div>
                  );
                }
                return (
                  <div
                    data-testid={`player-detail-${p.name}`}
                    className="p-4 rounded-xl bg-[#16181c] border border-[#2a2e37] space-y-4 text-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-base font-bold text-white">{p.name}</span>
                          <span className="px-2 py-0.5 rounded bg-[#262a33] text-[11px] font-semibold text-slate-200">
                            {p.role === 'admin' ? 'Оператор (OP)' : 'Игрок'}
                          </span>
                          {p.dead && (
                            <span className="px-2 py-0.5 rounded bg-rose-500/20 text-[11px] font-semibold text-rose-300">
                              Мёртв
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                          Вход: {p.joinedAt || '—'} · Пинг: {p.pingMs} мс · Здоровье: {p.health ?? 20}/20 · Режим: {p.gamemode ?? server.gamemode}
                        </div>
                      </div>

                      <select
                        value={p.gamemode ?? server.gamemode}
                        onChange={(e) => onSendCommand(server.id, `gamemode ${e.target.value} ${p.name}`)}
                        aria-label={`Режим игры для ${p.name}`}
                        className="h-8 px-2.5 rounded-lg bg-[#22252b] border border-[#323642] text-xs text-white focus:outline-none"
                      >
                        <option value="survival">Выживание</option>
                        <option value="creative">Творческий</option>
                        <option value="adventure">Приключение</option>
                        <option value="spectator">Наблюдатель</option>
                      </select>
                    </div>

                    {/* Position & resources quick reset */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSendCommand(server.id, `tp ${p.name} 0 80 0`);
                          onToast(`Позиция ${p.name} сброшена на (0, 80, 0)`);
                        }}
                        className="h-9 px-3 rounded-lg bg-[#252932] hover:bg-[#313643] border border-[#343a47] text-slate-100 font-semibold cursor-pointer"
                      >
                        Сбросить позицию
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSendCommand(server.id, `clear ${p.name}`);
                          onToast(`Ресурсы и инвентарь ${p.name} очищены`);
                        }}
                        className="h-9 px-3 rounded-lg bg-[#252932] hover:bg-[#313643] border border-[#343a47] text-slate-100 font-semibold cursor-pointer"
                      >
                        Сбросить ресурсы
                      </button>
                      <button
                        type="button"
                        onClick={() => onSendCommand(server.id, `spawn ${p.name}`)}
                        className="h-9 px-3 rounded-lg bg-[#252932] hover:bg-[#313643] border border-[#343a47] text-slate-100 font-semibold cursor-pointer"
                      >
                        На спавн
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddWhitelistPlayer(p.name)}
                        className="h-9 px-3 rounded-lg bg-[#252932] hover:bg-[#313643] border border-[#343a47] text-slate-100 font-semibold cursor-pointer"
                      >
                        В белый список
                      </button>
                    </div>

                    {/* Inventory give / clear */}
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={giveItemId}
                        onChange={(e) => setGiveItemId(e.target.value)}
                        placeholder="minecraft:diamond"
                        aria-label="ID предмета для выдачи"
                        className="flex-1 min-w-[160px] h-8 px-2.5 rounded-lg bg-[#22252b] border border-[#323642] font-mono text-xs text-white focus:outline-none"
                      />
                      <input
                        type="number"
                        min={1}
                        max={640}
                        value={giveCount}
                        onChange={(e) => setGiveCount(Math.max(1, Number(e.target.value) || 1))}
                        className="w-16 h-8 px-2 rounded-lg bg-[#22252b] border border-[#323642] font-mono text-xs text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => onSendCommand(server.id, `give ${p.name} ${giveItemId.trim() || 'minecraft:diamond'} ${giveCount}`)}
                        style={{ backgroundColor: accentColor }}
                        className="h-8 px-3.5 rounded-lg text-[#14171a] font-semibold cursor-pointer"
                      >
                        Выдать предмет
                      </button>
                    </div>

                    {(p.inventory ?? []).length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {p.inventory!.map((item) => (
                          <span
                            key={item.id}
                            className="px-2 py-0.5 rounded bg-[#23262e] border border-[#313542] font-mono text-[11px] text-slate-200"
                          >
                            {item.item} ×{item.count}
                          </span>
                        ))}
                      </div>
                    )}

                    {p.lastDeathPos && (
                      <div className="px-3 py-2 rounded-lg bg-[#1d2028] border border-[#2c303a] flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 text-slate-300 font-mono">
                          <MapPin className="w-3.5 h-3.5 text-amber-400" />
                          Последняя смерть: {p.lastDeathPos.dimension} ({p.lastDeathPos.x}, {p.lastDeathPos.y}, {p.lastDeathPos.z})
                        </span>
                        <button
                          type="button"
                          onClick={() => onSendCommand(server.id, `tpdeath ${p.name}`)}
                          className="text-sky-400 hover:underline font-semibold cursor-pointer"
                        >
                          Телепорт к смерти
                        </button>
                      </div>
                    )}

                    {/* Health, role & moderation */}
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#252830]">
                      <button
                        type="button"
                        onClick={() => onSendCommand(server.id, `heal ${p.name}`)}
                        className="h-8 px-3 rounded-lg bg-[#2d323d] hover:bg-[#383e4b] text-slate-200 cursor-pointer"
                      >
                        Лечить
                      </button>
                      <button
                        type="button"
                        onClick={() => onSendCommand(server.id, `feed ${p.name}`)}
                        className="h-8 px-3 rounded-lg bg-[#2d323d] hover:bg-[#383e4b] text-slate-200 cursor-pointer"
                      >
                        Накормить
                      </button>
                      <button
                        type="button"
                        onClick={() => onSendCommand(server.id, `kill ${p.name}`)}
                        className="h-8 px-3 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Skull className="w-3.5 h-3.5" />
                        <span>Убить</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSendCommand(server.id, `resurrect ${p.name}`)}
                        style={{ backgroundColor: 'var(--hub-accent-soft)', color: accentColor }}
                        className="h-8 px-3 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer border border-[var(--hub-accent-border)]"
                      >
                        <Heart className="w-3.5 h-3.5" />
                        <span>Воскресить</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onSendCommand(server.id, p.role === 'admin' ? `deop ${p.name}` : `op ${p.name}`)
                        }
                        className="h-8 px-3 rounded-lg bg-[#2d323d] hover:bg-[#383e4b] text-slate-200 cursor-pointer"
                      >
                        {p.role === 'admin' ? 'Снять OP' : 'Выдать OP'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onSendCommand(server.id, `kick ${p.name}`)}
                        className="h-8 px-3 rounded-lg bg-[#2d323d] hover:bg-[#383e4b] text-amber-300 cursor-pointer"
                      >
                        Кик
                      </button>
                      <button
                        type="button"
                        onClick={() => onSendCommand(server.id, `ban ${p.name}`)}
                        className="h-8 px-3 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>Бан</span>
                      </button>
                    </div>

                    {/* Direct command for this player */}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const raw = playerCommandDraft.trim().replace(/^\//, '');
                        if (!raw) return;
                        const finalCmd = raw.includes('{player}')
                          ? raw.replaceAll('{player}', p.name)
                          : raw;
                        onSendCommand(server.id, finalCmd);
                        setPlayerCommandDraft('');
                        onToast(`Команда отправлена: ${finalCmd}`);
                      }}
                      className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#252830]"
                    >
                      <input
                        type="text"
                        value={playerCommandDraft}
                        onChange={(e) => setPlayerCommandDraft(e.target.value)}
                        placeholder={`Команда (можно использовать {player}, напр. effect give {player} speed 30)`}
                        className="flex-1 min-w-[200px] h-8 px-3 rounded-lg bg-[#111317] border border-[#2d313b] font-mono text-xs text-white focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="h-8 px-3.5 rounded-lg bg-[#2a2e38] hover:bg-[#353a46] text-xs font-semibold text-white cursor-pointer"
                      >
                        Выполнить
                      </button>
                    </form>
                  </div>
                );
              })()
            ) : server.players.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 bg-[#14161a] border border-[#262a33] rounded-xl">
                Нет активных игроков на сервере. Запустите сервер или подключите игрока выше.
              </div>
            ) : (
              <div className="space-y-2">
                {server.players
                  .filter((p) => !playerSearch.trim() || p.name.toLowerCase().includes(playerSearch.trim().toLowerCase()))
                  .map((p) => {
                    const isMenuOpen = openPlayerMenu === p.name;
                    return (
                      <div
                        key={p.name}
                        className="px-3.5 py-2.5 rounded-xl bg-[#16181c] border border-[#2a2e37] flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: accentColor }}
                          />
                          <button
                            type="button"
                            onClick={() => openPlayerTab(p.name)}
                            className="text-sm font-bold text-white hover:underline cursor-pointer truncate"
                          >
                            {p.name}
                          </button>
                          <span className="px-2 py-0.5 rounded bg-[#262a33] text-[10px] font-semibold text-slate-300 shrink-0">
                            {p.role === 'admin' ? 'Оператор' : 'Игрок'}
                          </span>
                          {p.dead && (
                            <span className="px-2 py-0.5 rounded bg-rose-500/20 text-[10px] font-semibold text-rose-300 shrink-0">
                              Мёртв
                            </span>
                          )}
                          <span className="hidden sm:inline text-[11px] text-slate-400 font-mono tabular-nums">
                            {p.pingMs} мс · {p.health ?? 20}/20 HP · {p.gamemode ?? server.gamemode}
                          </span>
                        </div>

                        <div className="relative flex items-center gap-1.5" ref={isMenuOpen ? playerMenuRef : undefined}>
                          <button
                            type="button"
                            onClick={() => openPlayerTab(p.name)}
                            className="h-7 px-2.5 rounded-lg bg-[#252932] hover:bg-[#313643] text-slate-200 font-medium cursor-pointer"
                          >
                            Открыть
                          </button>
                          <button
                            type="button"
                            aria-label={`Действия для ${p.name}`}
                            aria-expanded={isMenuOpen}
                            data-testid={`player-menu-${p.name}`}
                            onClick={() => setOpenPlayerMenu((prev) => (prev === p.name ? null : p.name))}
                            className="w-7 h-7 rounded-lg bg-[#252932] hover:bg-[#313643] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>

                          {isMenuOpen && (
                            <div
                              role="menu"
                              aria-label={`Меню игрока ${p.name}`}
                              className="absolute right-0 top-9 w-48 bg-[#22252b] border border-[#353a46] rounded-xl shadow-2xl py-1.5 z-50"
                            >
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => openPlayerTab(p.name)}
                                className="w-full px-3.5 py-2 text-left text-xs font-medium text-white hover:bg-[#2d323c] cursor-pointer"
                              >
                                Управление игроком
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  onSendCommand(server.id, p.role === 'admin' ? `deop ${p.name}` : `op ${p.name}`);
                                  setOpenPlayerMenu(null);
                                }}
                                className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-200 hover:bg-[#2d323c] cursor-pointer"
                              >
                                {p.role === 'admin' ? 'Снять OP' : 'OP'}
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  onSendCommand(server.id, `kick ${p.name}`);
                                  setOpenPlayerMenu(null);
                                }}
                                className="w-full px-3.5 py-2 text-left text-xs font-medium text-amber-300 hover:bg-[#2d323c] cursor-pointer"
                              >
                                Кик
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  onSendCommand(server.id, `ban ${p.name}`);
                                  setOpenPlayerMenu(null);
                                }}
                                className="w-full px-3.5 py-2 text-left text-xs font-medium text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                              >
                                Бан
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>

          {/* Banned Players */}
          <div className="bg-[#1b1d22] border border-[#2c3039] rounded-xl p-4 space-y-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Ban className="w-4 h-4 text-rose-400" />
              <span>Забаненные игроки ({(server.bannedPlayers ?? []).length})</span>
            </h3>
            {(server.bannedPlayers ?? []).length === 0 ? (
              <p className="text-xs text-slate-400">
                Список блокировок пуст. Забаненные игроки появятся здесь с кнопкой разбана.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {(server.bannedPlayers ?? []).map((nick) => (
                  <div
                    key={nick}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#16181c] border border-rose-500/30 text-xs"
                  >
                    <span className="font-semibold text-rose-200">{nick}</span>
                    <button
                      type="button"
                      onClick={() => {
                        onSendCommand(server.id, `pardon ${nick}`);
                        onToast(`Игрок ${nick} разбанен`);
                      }}
                      className="px-2 py-0.5 rounded bg-[#252932] hover:bg-[#313643] text-slate-200 cursor-pointer"
                    >
                      Разбанить
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      <input
        ref={iconFileUploadRef}
        type="file"
        accept="image/*"
        aria-label="Выбрать файл иконки с компьютера"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          if (!file.type.startsWith('image/')) {
            onError(
              'Ошибка файла иконки',
              `Файл "${file.name}" не является изображением. Выберите PNG, JPG, WEBP или GIF.`,
            );
            return;
          }
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              onUpdateServer(server.id, { customIconUrl: reader.result });
              setIconSubmenuOpen(false);
              setMenuOpen(false);
              onToast(`Иконка заменена на "${file.name}"`);
            }
          };
          reader.onerror = () => {
            onError('Ошибка чтения файла', 'Не удалось загрузить выбранное изображение.');
          };
          reader.readAsDataURL(file);
        }}
      />

      <IconEditorModal
        open={iconEditorOpen}
        initialIconId={server.iconId}
        serverName={server.name}
        accentColor={accentColor}
        onClose={() => setIconEditorOpen(false)}
        onSave={(newIconId) => {
          onUpdateServer(server.id, {
            iconId: newIconId,
            customIconUrl: undefined,
          });
          onChangeIcon(server.id, newIconId);
          onToast('Иконка сервера обновлена');
        }}
      />
    </div>
  );
}
