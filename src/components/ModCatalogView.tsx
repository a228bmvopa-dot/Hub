import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Award,
  BarChart3,
  BookOpen,
  Bot,
  Box,
  Bug,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  CloudSun,
  Compass,
  Cpu,
  DollarSign,
  Download,
  ExternalLink,
  Eye,
  Feather,
  Film,
  Filter,
  Globe,
  Headphones,
  Heart,
  HelpCircle,
  IceCream,
  Info,
  Lamp,
  Layers,
  LayoutGrid,
  Lightbulb,
  Loader2,
  Megaphone,
  Monitor,
  Mountain,
  Paintbrush,
  Palette,
  Plus,
  RotateCcw,
  Search,
  Server,
  Shirt,
  SignalHigh,
  SignalLow,
  SignalMedium,
  Smartphone,
  Sparkles,
  Sun,
  Swords,
  Trees,
  Type,
  Users,
  Wand2,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { CATALOG_PROJECTS } from '../data/seedData';
import type {
  CatalogExclusionFlag,
  CatalogFilterState,
  CatalogProject,
  CatalogSortBy,
  CatalogSourceFilter,
  CatalogTab,
  ProjectSourcePlatform,
  ServerCore,
  ServerInstance,
} from '../types/server';
import {
  getCachedCatalogSearch,
  mergeCatalogResults,
  prefetchCatalogSearch,
  searchCatalogOnline,
} from '../utils/catalogApi';
import {
  filterAndSortCatalogProjects,
  isCatalogProjectInstalled,
} from '../utils/serverLogic';

interface ModCatalogViewProps {
  servers: ServerInstance[];
  activeServer: ServerInstance | null;
  filters: CatalogFilterState;
  onChangeFilters: (
    updater: CatalogFilterState | ((prev: CatalogFilterState) => CatalogFilterState),
  ) => void;
  accentColor: string;
  onInstallMod: (serverId: string, project: CatalogProject) => void;
  onInstallServerPack: (project: CatalogProject) => void;
  onSelectServer: (serverId: string) => void;
  onOpenProject: (project: CatalogProject, knownProjects: CatalogProject[]) => void;
  onOpenAuthor: (
    authorName: string,
    authorId: string | undefined,
    source: ProjectSourcePlatform | undefined,
    knownProjects: CatalogProject[],
  ) => void;
}

const CATALOG_TABS: { id: CatalogTab; label: string; placeholder: string }[] = [
  { id: 'serverpacks', label: 'Готовые серверы', placeholder: 'Искать серверы...' },
  { id: 'mods', label: 'Моды', placeholder: 'Искать мода...' },
  { id: 'resourcepacks', label: 'Наборы ресурсов', placeholder: 'Искать набора ресурсов...' },
  { id: 'datapacks', label: 'Датапаки', placeholder: 'Искать датапака...' },
  { id: 'shaders', label: 'Шейдеры', placeholder: 'Искать шейдера...' },
  { id: 'plugins', label: 'Плагины', placeholder: 'Искать плагина...' },
];

const SORT_OPTIONS: { id: CatalogSortBy; label: string }[] = [
  { id: 'relevance', label: 'Relevance' },
  { id: 'downloads', label: 'Downloads' },
  { id: 'likes', label: 'Followers' },
  { id: 'newest', label: 'Date published' },
  { id: 'updated', label: 'Date updated' },
];

const PAGE_SIZE_OPTIONS = [10, 20, 50];

const PRIMARY_GAME_VERSIONS = [
  '1.21.11',
  '1.21.10',
  '1.21.9',
  '1.21.8',
  '1.21.4',
  '1.21.1',
  '1.20.4',
  '1.20.1',
];

const EXTRA_GAME_VERSIONS = ['1.20.6', '1.19.4', '1.18.2', '1.16.5'];

const LOADER_OPTIONS: ServerCore[] = [
  'Fabric',
  'Forge',
  'NeoForge',
  'Quilt',
  'Paper',
];

const SHADER_LOADERS_PRIMARY = [
  { id: 'Iris', label: 'Iris', icon: Sparkles },
  { id: 'OptiFine', label: 'OptiFine', icon: Compass },
  { id: 'Ванильный шейдер', label: 'Ванильный шейдер', icon: Box },
];

const SHADER_LOADERS_EXTRA = [
  { id: 'Canvas', label: 'Canvas', icon: Layers },
];

const DEFAULT_CATEGORIES: { id: string; label: string; icon: typeof Swords }[] = [
  { id: 'Всё подряд', label: 'Всё подряд', icon: Layers },
  { id: 'Бой', label: 'Бой', icon: Swords },
  { id: 'Испытания', label: 'Испытания', icon: BarChart3 },
  { id: 'Квесты', label: 'Квесты', icon: BookOpen },
  { id: 'Легковесные', label: 'Легковесные', icon: Feather },
  { id: 'Магия', label: 'Магия', icon: Wand2 },
  { id: 'Оптимизация', label: 'Оптимизация', icon: Zap },
  { id: 'Приключения', label: 'Приключения', icon: Compass },
  { id: 'Сетевая игра', label: 'Сетевая игра', icon: Globe },
  { id: 'Технологии', label: 'Технологии', icon: Cpu },
];

const RESOURCEPACK_CATEGORIES: { id: string; label: string; icon: typeof Swords }[] = [
  { id: 'Бой', label: 'Бой', icon: Swords },
  { id: 'Ванильный вид', label: 'Ванильный вид', icon: IceCream },
  { id: 'Модовые', label: 'Модовые', icon: Plus },
  { id: 'Оформление', label: 'Оформление', icon: HelpCircle },
  { id: 'Простые', label: 'Простые', icon: Box },
  { id: 'Реализм', label: 'Реализм', icon: Camera },
  { id: 'Странные', label: 'Странные', icon: Bug },
  { id: 'Тематические', label: 'Тематические', icon: Paintbrush },
  { id: 'Улучшения', label: 'Улучшения', icon: Wand2 },
  { id: 'Утилиты', label: 'Утилиты', icon: Wrench },
];

const RESOURCEPACK_FEATURES: { id: string; label: string; icon: typeof Box }[] = [
  { id: 'Блоки', label: 'Блоки', icon: Box },
  { id: 'Звуки', label: 'Звуки', icon: Headphones },
  { id: 'Интерфейс', label: 'Интерфейс', icon: LayoutGrid },
  { id: 'Модели', label: 'Модели', icon: Layers },
  { id: 'Окружение', label: 'Окружение', icon: Sun },
  { id: 'Предметы', label: 'Предметы', icon: Smartphone },
  { id: 'Снаряжение', label: 'Снаряжение', icon: Shirt },
  { id: 'Сущности', label: 'Сущности', icon: Users },
  { id: 'Шейдеры', label: 'Шейдеры', icon: Cpu },
  { id: 'Шрифты', label: 'Шрифты', icon: Type },
  { id: 'Языки', label: 'Языки', icon: Globe },
];

const RESOURCEPACK_RESOLUTIONS = [
  '8x и ниже',
  '16x',
  '32x',
  '48x',
  '64x',
  '128x',
  '256x',
  '512x и выше',
];

const SHADER_CATEGORIES: { id: string; label: string; icon: typeof Swords }[] = [
  { id: 'Ванильный вид', label: 'Ванильный вид', icon: IceCream },
  { id: 'Мультяшные', label: 'Мультяшные', icon: Paintbrush },
  { id: 'Полуреализм', label: 'Полуреализм', icon: Film },
  { id: 'Реализм', label: 'Реализм', icon: Camera },
  { id: 'Странные', label: 'Странные', icon: Bug },
  { id: 'Фэнтези', label: 'Фэнтези', icon: Wand2 },
];

const SHADER_FEATURES: { id: string; label: string; icon: typeof CloudSun }[] = [
  { id: 'Атмосфера', label: 'Атмосфера', icon: CloudSun },
  { id: 'Отражения', label: 'Отражения', icon: Sparkles },
  { id: 'Поддержка PBR', label: 'Поддержка PBR', icon: Lightbulb },
  { id: 'Растительность', label: 'Растительность', icon: Trees },
  { id: 'Свечение', label: 'Свечение', icon: Lamp },
  { id: 'Тени', label: 'Тени', icon: Mountain },
  { id: 'Трассировка пути', label: 'Трассировка пути', icon: Compass },
  { id: 'Цветное освещение', label: 'Цветное освещение', icon: Palette },
];

const SHADER_REQUIREMENTS: { id: string; label: string; icon: typeof SignalLow }[] = [
  { id: 'Калькулятор', label: 'Калькулятор', icon: Cpu },
  { id: 'Низкие', label: 'Низкие', icon: SignalLow },
  { id: 'Средние', label: 'Средние', icon: SignalMedium },
  { id: 'Высокие', label: 'Высокие', icon: SignalHigh },
  { id: 'Суперкомпьютер', label: 'Суперкомпьютер', icon: Monitor },
];

const ALL_EXCLUSIONS: {
  id: CatalogExclusionFlag;
  label: string;
  icon: typeof Sparkles;
  hasChevron?: boolean;
}[] = [
  { id: 'ai_content', label: 'ИИ-контент', icon: Sparkles, hasChevron: true },
  { id: 'ai_features', label: 'Функциональность на ИИ', icon: Bot },
  { id: 'ads', label: 'Реклама', icon: Megaphone },
  { id: 'flashing_lights', label: 'Вспышки света', icon: Eye },
  { id: 'system_access', label: 'Взаимодействие с системой', icon: Monitor },
  { id: 'telemetry', label: 'Телеметрия', icon: Award, hasChevron: true },
  { id: 'paid', label: 'Платный контент', icon: DollarSign },
  { id: 'archived', label: 'Архивированные', icon: Archive },
];

const INCLUDED_QUICK_CHIPS = [
  'Fabric API',
  'Lithium',
  'FerriteCore',
  'Simple Voice Chat',
  'LuckPerms',
  'Terralith',
];

export function ModCatalogView({
  servers,
  activeServer,
  filters,
  onChangeFilters: setFilters,
  accentColor,
  onInstallMod,
  onInstallServerPack,
  onSelectServer,
  onOpenProject,
  onOpenAuthor,
}: ModCatalogViewProps) {
  const [targetServerId, setTargetServerId] = useState<string>(
    activeServer?.id ?? servers[0]?.id ?? '',
  );

  const [pageSize, setPageSize] = useState<number>(20);
  const [page, setPage] = useState<number>(1);
  const [versionSearch, setVersionSearch] = useState('');
  const [showAllVersions, setShowAllVersions] = useState(false);
  const [showAllShaderLoaders, setShowAllShaderLoaders] = useState(false);

  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const [pageSizeDropdownOpen, setPageSizeDropdownOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const initialCached = useMemo(
    () => getCachedCatalogSearch(filters, pageSize, (page - 1) * pageSize),
    // only read synchronously on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [liveModrinthHits, setLiveModrinthHits] = useState<CatalogProject[]>(
    () => initialCached?.modrinthHits ?? [],
  );
  const [liveCurseforgeHits, setLiveCurseforgeHits] = useState<CatalogProject[]>(
    () => initialCached?.curseforgeHits ?? [],
  );
  const [totalRemoteHits, setTotalRemoteHits] = useState<number>(
    () => initialCached?.totalHits ?? 0,
  );
  const [searchingOnline, setSearchingOnline] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);
  const [retrySeq, setRetrySeq] = useState(0);

  const sortMenuRef = useRef<HTMLDivElement>(null);
  const pageSizeMenuRef = useRef<HTMLDivElement>(null);

  const [openSections, setOpenSections] = useState({
    versions: false,
    loaders: true,
    categories: true,
    features: true,
    resolutions: true,
    requirements: true,
    license: true,
    dependency: true,
    environments: true,
    included: false,
    exclusions: true,
  });

  useEffect(() => {
    if (activeServer?.id) {
      setTargetServerId((prev) => prev || activeServer.id);
    }
  }, [activeServer?.id]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (sortMenuRef.current && !sortMenuRef.current.contains(e.target as Node)) {
        setSortDropdownOpen(false);
      }
      if (
        pageSizeMenuRef.current &&
        !pageSizeMenuRef.current.contains(e.target as Node)
      ) {
        setPageSizeDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const selectedServer = useMemo(
    () =>
      servers.find((s) => s.id === targetServerId) ??
      activeServer ??
      servers[0] ??
      null,
    [servers, targetServerId, activeServer],
  );

  // Instant cache hit + AbortController + fast live Modrinth/CurseForge search
  useEffect(() => {
    const offset = (page - 1) * pageSize;
    const cached = getCachedCatalogSearch(filters, pageSize, offset);
    if (cached && retrySeq === 0) {
      setLiveModrinthHits(cached.modrinthHits);
      setLiveCurseforgeHits(cached.curseforgeHits);
      setTotalRemoteHits(cached.totalHits || cached.totalModrinth || 0);
      setSearchFailed(false);
      setSearchingOnline(false);
      // Warm adjacent pages in background for instant paging
      if ((page * pageSize) < (cached.totalHits || 0)) {
        prefetchCatalogSearch(filters, pageSize, page * pageSize);
      }
      if (page > 1) {
        prefetchCatalogSearch(filters, pageSize, (page - 2) * pageSize);
      }
      return;
    }

    const controller = new AbortController();
    let cancelled = false;
    const delayMs = filters.query.trim() ? 120 : 0;

    const timer = window.setTimeout(() => {
      setSearchingOnline(true);
      setSearchFailed(false);
      searchCatalogOnline(filters, pageSize, offset, controller.signal)
        .then((res) => {
          if (cancelled) return;
          setLiveModrinthHits(res.modrinthHits);
          setLiveCurseforgeHits(res.curseforgeHits);
          setTotalRemoteHits(res.totalHits || res.totalModrinth || 0);
          setSearchingOnline(false);
          if (!res.liveModrinth && !res.liveCurseforge) {
            setSearchFailed(true);
          } else {
            // Prefetch adjacent pages immediately so flipping pages is instant
            if ((page * pageSize) < (res.totalHits || 0)) {
              prefetchCatalogSearch(filters, pageSize, page * pageSize);
            }
            if (page > 1) {
              prefetchCatalogSearch(filters, pageSize, (page - 2) * pageSize);
            }
          }
        })
        .catch((err: unknown) => {
          if (cancelled || (err instanceof DOMException && err.name === 'AbortError')) return;
          setSearchFailed(true);
          setSearchingOnline(false);
        });
    }, delayMs);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    filters.tab,
    filters.source,
    filters.query,
    filters.sortBy,
    filters.gameVersions,
    filters.loaders,
    filters.shaderLoaders,
    filters.categories,
    pageSize,
    page,
    retrySeq,
  ]);

  // Background prefetch sibling tabs once on mount so tab switching is instant
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const tabs: CatalogTab[] = ['mods', 'plugins', 'serverpacks', 'resourcepacks', 'datapacks', 'shaders'];
      for (const tabId of tabs) {
        if (tabId === filters.tab) continue;
        prefetchCatalogSearch({ ...filters, tab: tabId, query: '', categories: [], loaders: [], shaderLoaders: [] }, pageSize, 0);
      }
    }, 350);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hasLiveHits = liveModrinthHits.length > 0 || liveCurseforgeHits.length > 0;

  const combinedCatalog = useMemo(
    () =>
      mergeCatalogResults(
        liveModrinthHits,
        liveCurseforgeHits,
        // Never pollute real Modrinth/CurseForge live results with static seed cards
        hasLiveHits ? [] : CATALOG_PROJECTS,
        filters.source ?? 'all',
      ),
    [liveModrinthHits, liveCurseforgeHits, hasLiveHits, filters.source],
  );

  const filteredProjects = useMemo(
    () =>
      filterAndSortCatalogProjects(
        combinedCatalog,
        filters,
        servers,
        selectedServer,
        { isRemoteSearch: hasLiveHits },
      ),
    [combinedCatalog, filters, servers, selectedServer, hasLiveHits],
  );
  const effectiveTotal = hasLiveHits && totalRemoteHits > 0
    ? totalRemoteHits
    : filteredProjects.length;
  const totalPages = Math.max(1, Math.ceil(effectiveTotal / pageSize));
  const safePage = Math.min(page, totalPages);

  // Use offset-fetched items directly when live results are active so pages 2, 3, 4, 5+ never turn empty
  const paginatedProjects = useMemo(() => {
    if (hasLiveHits) {
      return filteredProjects.slice(0, pageSize);
    }
    const start = (safePage - 1) * pageSize;
    return filteredProjects.slice(start, start + pageSize);
  }, [filteredProjects, safePage, pageSize, hasLiveHits]);

  // Sliding pagination window centered on the active page (e.g. 2 [3] 4 → 3 [4] 5)
  const paginationItems = useMemo(() => {
    const items: (number | 'ellipsis-left' | 'ellipsis-right')[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) items.push(i);
      return items;
    }
    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);
    items.push(1);
    if (start > 2) items.push('ellipsis-left');
    for (let i = start; i <= end; i++) items.push(i);
    if (end < totalPages - 1) items.push('ellipsis-right');
    items.push(totalPages);
    return items;
  }, [safePage, totalPages]);

  const renderPaginationBar = (position: 'top' | 'bottom') => (
    <div
      data-testid={`catalog-pagination-${position}`}
      className="flex items-center gap-1 flex-wrap"
    >
      <button
        type="button"
        disabled={safePage <= 1}
        onClick={() => setPage((p) => Math.max(1, p - 1))}
        aria-label="Предыдущая страница"
        className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-white disabled:opacity-35 cursor-pointer disabled:cursor-default"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
      {paginationItems.map((item, idx) =>
        typeof item === 'number' ? (
          <button
            key={`${position}-p-${item}`}
            type="button"
            onClick={() => setPage(item)}
            className={`min-w-[28px] h-7 px-1.5 rounded-full text-xs font-bold flex items-center justify-center transition-colors cursor-pointer tabular-nums ${
              item === safePage
                ? 'text-[#14171a]'
                : 'text-slate-300 hover:bg-[#262a33]'
            }`}
            style={item === safePage ? { backgroundColor: accentColor } : undefined}
          >
            {item}
          </button>
        ) : (
          <span
            key={`${position}-${item}-${idx}`}
            className="px-1 text-xs text-slate-500 select-none"
          >
            …
          </span>
        ),
      )}
      <button
        type="button"
        disabled={safePage >= totalPages}
        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
        aria-label="Следующая страница"
        className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-white disabled:opacity-35 cursor-pointer disabled:cursor-default"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );

  const availableVersions = useMemo(() => {
    const list = showAllVersions
      ? [...PRIMARY_GAME_VERSIONS, ...EXTRA_GAME_VERSIONS]
      : PRIMARY_GAME_VERSIONS;
    const q = versionSearch.trim().toLowerCase();
    return q ? list.filter((v) => v.toLowerCase().includes(q)) : list;
  }, [showAllVersions, versionSearch]);

  const activeFilterCount =
    (filters.hideInstalled ? 1 : 0) +
    filters.gameVersions.length +
    filters.loaders.length +
    (filters.shaderLoaders?.length ?? 0) +
    filters.categories.length +
    filters.environments.length +
    (filters.includedQuery.trim() ? 1 : 0) +
    (filters.features?.length ?? 0) +
    (filters.resolutions?.length ?? 0) +
    (filters.requirements?.length ?? 0) +
    (filters.openSourceOnly ? 1 : 0) +
    (filters.dependencyQuery?.trim() ? 1 : 0) +
    filters.exclusions.length;

  const hasActiveFilters =
    filters.query.trim().length > 0 || activeFilterCount > 0;

  const toggleArrayFilter = <T extends string>(
    key:
      | 'gameVersions'
      | 'loaders'
      | 'shaderLoaders'
      | 'categories'
      | 'environments'
      | 'features'
      | 'resolutions'
      | 'requirements'
      | 'exclusions',
    value: T,
  ) => {
    setPage(1);
    setFilters((prev) => {
      const current = (prev[key] ?? []) as T[];
      const next = current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value];
      return { ...prev, [key]: next };
    });
  };

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const resetFilters = () => {
    setPage(1);
    setVersionSearch('');
    setFilters((prev) => ({
      ...prev,
      query: '',
      hideInstalled: false,
      gameVersions: [],
      loaders: [],
      shaderLoaders: [],
      categories: [],
      environments: [],
      includedQuery: '',
      features: [],
      resolutions: [],
      requirements: [],
      openSourceOnly: false,
      dependencyQuery: '',
      exclusions: [],
    }));
  };

  const isResourcePacksTab = filters.tab === 'resourcepacks';
  const isShadersTab = filters.tab === 'shaders';

  const activeCategoriesList = isResourcePacksTab
    ? RESOURCEPACK_CATEGORIES
    : isShadersTab
      ? SHADER_CATEGORIES
      : DEFAULT_CATEGORIES;

  const activeExclusionsList =
    isResourcePacksTab || isShadersTab
      ? ALL_EXCLUSIONS.filter(
          (ex) => ex.id !== 'system_access' && ex.id !== 'telemetry',
        )
      : ALL_EXCLUSIONS;

  const currentTabMeta =
    CATALOG_TABS.find((t) => t.id === filters.tab) ?? CATALOG_TABS[0];
  const currentSortLabel =
    SORT_OPTIONS.find((s) => s.id === filters.sortBy)?.label ?? 'Relevance';

  return (
    <div className="flex-1 flex min-w-0 min-h-0 overflow-hidden">
      {/* Main Discover List */}
      <div className="flex-1 overflow-y-auto px-3.5 py-3.5 sm:px-5 sm:py-4 space-y-3.5 min-w-0">
        {/* Top category pill bar + target server selector */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <nav
            aria-label="Категории каталога"
            className="flex items-center gap-1 p-1 rounded-2xl sm:rounded-full bg-[#1f2228] border border-[#2c303a] overflow-x-auto max-w-full"
          >
            {CATALOG_TABS.map((tab) => {
              const isActive = filters.tab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setPage(1);
                    setFilters((prev) => ({
                      ...prev,
                      tab: tab.id,
                      categories: [],
                      features: [],
                      resolutions: [],
                      requirements: [],
                      shaderLoaders: [],
                      loaders: [],
                    }));
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'text-white'
                      : 'text-slate-300 hover:text-white hover:bg-[#272b33]'
                  }`}
                  style={
                    isActive
                      ? { color: accentColor, backgroundColor: 'var(--hub-accent-soft)' }
                      : undefined
                  }
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {servers.length > 0 && (
            <div className="flex items-center gap-2.5 flex-wrap shrink-0">
              {/* Источники: Все / Modrinth / CurseForge */}
              <div
                role="group"
                aria-label="Источники каталога"
                className="inline-flex items-center gap-0.5 p-0.5 rounded-full bg-[#1f2228] border border-[#2c303a]"
              >
                {(
                  [
                    { id: 'all', label: 'Все' },
                    { id: 'modrinth', label: 'Modrinth' },
                    { id: 'curseforge', label: 'CurseForge' },
                  ] as { id: CatalogSourceFilter; label: string }[]
                ).map((src) => {
                  const active = (filters.source ?? 'all') === src.id;
                  return (
                    <button
                      key={src.id}
                      type="button"
                      onClick={() => {
                        setPage(1);
                        setFilters((prev) => ({ ...prev, source: src.id }));
                      }}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? src.id === 'curseforge'
                            ? 'bg-[#3d2518] text-[#ff8b5e]'
                            : ''
                          : 'text-slate-400 hover:text-white'
                      }`}
                      style={
                        active && src.id !== 'curseforge'
                          ? { backgroundColor: 'var(--hub-accent-soft)', color: accentColor }
                          : undefined
                      }
                    >
                      {src.label}
                    </button>
                  );
                })}
              </div>

              {filters.tab !== 'serverpacks' && (
                <div className="flex items-center gap-2 shrink-0">
                  <label
                    htmlFor="catalog-target-server"
                    className="text-xs text-slate-400 whitespace-nowrap"
                  >
                    Установить в:
                  </label>
                  <select
                    id="catalog-target-server"
                    value={selectedServer?.id ?? ''}
                    onChange={(e) => setTargetServerId(e.target.value)}
                    className="h-8 px-2.5 rounded-xl bg-[#22252b] border border-[#2f343f] text-xs font-medium text-white focus:outline-none cursor-pointer"
                  >
                    {servers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.core} {s.mcVersion})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Search input */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={filters.query}
            onChange={(e) => {
              setPage(1);
              setFilters((prev) => ({ ...prev, query: e.target.value }));
            }}
            placeholder={currentTabMeta.placeholder}
            aria-label="Поиск по каталогу"
            className="w-full h-10 pl-10 pr-9 rounded-xl bg-[#22252b] border border-[#2e333d] text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-slate-500"
          />
          {filters.query && (
            <button
              type="button"
              onClick={() => {
                setPage(1);
                setFilters((prev) => ({ ...prev, query: '' }));
              }}
              aria-label="Очистить поиск"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Photos 1-5: Custom Sort, View Count Dropdowns & Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Сортировка dropdown matching Photos 2, 3, 4 */}
            <div className="relative" ref={sortMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setSortDropdownOpen((v) => !v);
                  setPageSizeDropdownOpen(false);
                }}
                aria-expanded={sortDropdownOpen}
                aria-label="Сортировка"
                className={`h-9 px-3.5 rounded-full border text-xs flex items-center gap-1.5 transition-colors cursor-pointer ${
                  sortDropdownOpen
                    ? 'bg-[#282c34] border-[#525866] text-white'
                    : 'bg-[#22252b] border-[#2f343f] text-slate-300 hover:border-[#434957]'
                }`}
              >
                <span className="text-slate-400">Сортировка:</span>
                <span className="font-bold text-white">{currentSortLabel}</span>
                {sortDropdownOpen ? (
                  <ChevronUp className="w-3.5 h-3.5 text-slate-300 ml-0.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-300 ml-0.5" />
                )}
              </button>

              {sortDropdownOpen && (
                <div
                  role="menu"
                  aria-label="Варианты сортировки"
                  className="absolute left-0 mt-1.5 w-44 bg-[#2c3037] border border-[#3e434e] rounded-2xl shadow-2xl overflow-hidden py-1 z-40"
                >
                  {SORT_OPTIONS.map((opt) => {
                    const active = filters.sortBy === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setPage(1);
                          setFilters((prev) => ({ ...prev, sortBy: opt.id }));
                          setSortDropdownOpen(false);
                        }}
                        className={`w-full px-3.5 py-2 text-left text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? ''
                            : 'text-slate-200 hover:bg-[#353a43]'
                        }`}
                        style={
                          active
                            ? { backgroundColor: 'var(--hub-accent-soft)', color: accentColor }
                            : undefined
                        }
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Вид (Items per page) dropdown matching Photos 1 & 5 */}
            <div className="relative" ref={pageSizeMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setPageSizeDropdownOpen((v) => !v);
                  setSortDropdownOpen(false);
                }}
                aria-expanded={pageSizeDropdownOpen}
                aria-label="Вид"
                className={`h-9 px-3.5 rounded-full border text-xs flex items-center gap-1.5 transition-colors cursor-pointer ${
                  pageSizeDropdownOpen
                    ? 'bg-[#282c34] border-[#525866] text-white'
                    : 'bg-[#22252b] border-[#2f343f] text-slate-300 hover:border-[#434957]'
                }`}
              >
                <span className="text-slate-400">Вид:</span>
                <span className="font-bold text-white tabular-nums">
                  {pageSize}
                </span>
                {pageSizeDropdownOpen ? (
                  <ChevronUp className="w-3.5 h-3.5 text-slate-300 ml-0.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-300 ml-0.5" />
                )}
              </button>

              {pageSizeDropdownOpen && (
                <div
                  role="menu"
                  aria-label="Количество элементов на странице"
                  className="absolute left-0 mt-1.5 w-28 bg-[#2c3037] border border-[#3e434e] rounded-2xl shadow-2xl overflow-hidden py-1 z-40"
                >
                  {PAGE_SIZE_OPTIONS.map((num) => {
                    const active = pageSize === num;
                    return (
                      <button
                        key={num}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setPage(1);
                          setPageSize(num);
                          setPageSizeDropdownOpen(false);
                        }}
                        className={`w-full px-3.5 py-2 text-left text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                          active
                            ? ''
                            : 'text-slate-200 hover:bg-[#353a43]'
                        }`}
                        style={
                          active
                            ? { backgroundColor: 'var(--hub-accent-soft)', color: accentColor }
                            : undefined
                        }
                      >
                        {num}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileFiltersOpen(true)}
              aria-label="Фильтры каталога"
              className="lg:hidden h-9 px-3 rounded-full bg-[#22252b] border border-[#2f343f] hover:border-[#434957] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Filter className="w-3.5 h-3.5" style={{ color: accentColor }} />
              <span>Фильтры</span>
              {activeFilterCount > 0 && (
                <span
                  className="px-1.5 py-0.2 rounded-full text-[10px] font-bold text-[#14171a] tabular-nums"
                  style={{ backgroundColor: accentColor }}
                >
                  {activeFilterCount}
                </span>
              )}
            </button>

            <span className="text-xs text-slate-400 tabular-nums inline-flex items-center gap-1.5">
              {searchingOnline && (
                <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: accentColor }} />
              )}
              <span>
                Найдено: {effectiveTotal.toLocaleString('ru-RU')}
              </span>
            </span>
          </div>

          {/* Pagination (Top) */}
          {renderPaginationBar('top')}
        </div>

        {/* Photo 8: Active removable category/tag chips */}
        {(filters.categories.length > 0 || filters.loaders.length > 0 || filters.gameVersions.length > 0) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {filters.categories.map((cat) => (
              <button
                key={`chip-cat-${cat}`}
                type="button"
                onClick={() => toggleArrayFilter('categories', cat)}
                className="h-7 px-2.5 rounded-full bg-[#242730] hover:bg-[#2f333f] border border-[#343946] text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-3 h-3 text-slate-400" />
                <span>{cat}</span>
              </button>
            ))}
            {filters.loaders.map((ld) => (
              <button
                key={`chip-ld-${ld}`}
                type="button"
                onClick={() => toggleArrayFilter('loaders', ld)}
                className="h-7 px-2.5 rounded-full bg-[#242730] hover:bg-[#2f333f] border border-[#343946] text-xs font-medium text-amber-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-3 h-3 text-slate-400" />
                <span>{ld}</span>
              </button>
            ))}
            {filters.gameVersions.map((gv) => (
              <button
                key={`chip-gv-${gv}`}
                type="button"
                onClick={() => toggleArrayFilter('gameVersions', gv)}
                className="h-7 px-2.5 rounded-full bg-[#242730] hover:bg-[#2f333f] border border-[#343946] text-xs font-mono text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-3 h-3 text-slate-400" />
                <span>{gv}</span>
              </button>
            ))}
          </div>
        )}

        {/* Project Cards */}
        {paginatedProjects.length === 0 ? (
          <div className="bg-[#1b1d22] border border-[#2a2e37] rounded-xl p-10 text-center space-y-3">
            <p className="text-sm font-semibold text-white">
              {searchingOnline
                ? 'Загружаем проекты с Modrinth и CurseForge...'
                : searchFailed
                  ? 'Не удалось получить ответ от каталогов'
                  : 'По выбранным фильтрам ничего не найдено'}
            </p>
            <p className="text-xs text-slate-400">
              {searchFailed
                ? 'Проверьте соединение с интернетом и попробуйте обновить поиск.'
                : 'Попробуйте изменить поисковый запрос или сбросить фильтры в правой панели.'}
            </p>
            <div className="flex items-center justify-center gap-2">
              {searchFailed && (
                <button
                  type="button"
                  onClick={() => setRetrySeq((s) => s + 1)}
                  style={{ backgroundColor: accentColor }}
                  className="h-8 px-4 rounded-xl text-xs font-semibold text-[#14171a] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Повторить поиск</span>
                </button>
              )}
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="h-8 px-4 rounded-xl bg-[#252932] hover:bg-[#2e333f] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Сбросить фильтры</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3 pb-4">
            {paginatedProjects.map((project) => {
              const installed = isCatalogProjectInstalled(
                project,
                servers,
                selectedServer,
              );
              const matchedServer =
                project.tab === 'serverpacks'
                  ? servers.find(
                      (s) =>
                        s.name.trim().toLowerCase() ===
                        project.name.trim().toLowerCase(),
                    )
                  : null;
              const sourcesList =
                project.sources && project.sources.length > 0
                  ? project.sources
                  : [project.source ?? 'modrinth'];

              return (
                <article
                  key={project.id}
                  data-testid={`catalog-card-${project.id}`}
                  onClick={() => onOpenProject(project, combinedCatalog)}
                  className="group bg-[#1b1d22] hover:bg-[#20232a] border border-[#2a2e37] hover:border-[#393f4d] rounded-xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4 transition-colors cursor-pointer"
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    {project.iconUrl ? (
                      <img
                        src={project.iconUrl}
                        alt={project.name}
                        className="w-16 h-16 rounded-xl border border-white/10 object-cover shrink-0 bg-[#22252b]"
                      />
                    ) : (
                      <div
                        className="w-16 h-16 rounded-xl border border-white/10 bg-[#262a33] text-slate-200 flex items-center justify-center text-2xl font-bold shrink-0 select-none"
                      >
                        {(project.name.trim()[0] || '?').toUpperCase()}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <h2 className="text-[15px] font-bold text-white group-hover:underline leading-snug">
                          {project.name}
                        </h2>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenAuthor(
                              project.author,
                              project.organizationId || project.authorId,
                              project.source,
                              combinedCatalog,
                            );
                          }}
                          title={`Открыть проекты автора ${project.author}`}
                          className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer group/author"
                        >
                          <span>by</span>
                          <span className="group-hover/author:underline">
                            {project.author}
                          </span>
                          <ExternalLink className="w-3 h-3 opacity-70" />
                        </button>
                        {sourcesList.map((srcTag) => (
                          <span
                            key={srcTag}
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                              srcTag === 'curseforge'
                                ? 'bg-[#382317] border-[#f16436]/35 text-[#ff8b5e]'
                                : 'border-[var(--hub-accent-border)]'
                            }`}
                            style={
                              srcTag !== 'curseforge'
                                ? {
                                    backgroundColor: 'var(--hub-accent-soft)',
                                    color: accentColor,
                                  }
                                : undefined
                            }
                          >
                            {srcTag === 'curseforge' ? 'CurseForge' : 'Modrinth'}
                          </span>
                        ))}
                      </div>

                      <p className="text-xs text-slate-300 mt-1 leading-relaxed line-clamp-2">
                        {project.description}
                      </p>

                      {/* Tags row (Photo 7 & 8: clickable tags!) */}
                      <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                        {!isResourcePacksTab && !isShadersTab && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#242730] border border-[#313643] text-slate-300">
                            {project.environment === 'Клиент' ? (
                              <Monitor className="w-3 h-3 text-slate-400" />
                            ) : (
                              <Server className="w-3 h-3 text-slate-400" />
                            )}
                            <span>{project.environment}</span>
                          </span>
                        )}

                        {isResourcePacksTab &&
                          project.features?.slice(0, 1).map((feat) => (
                            <button
                              key={feat}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleArrayFilter('features', feat);
                              }}
                              className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#242730] hover:bg-[#313644] border border-[#313643] text-slate-300 hover:text-white cursor-pointer"
                            >
                              {feat}
                            </button>
                          ))}

                        {isShadersTab &&
                          project.features?.slice(0, 1).map((feat) => (
                            <button
                              key={feat}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleArrayFilter('features', feat);
                              }}
                              className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#242730] hover:bg-[#313644] border border-[#313643] text-slate-300 hover:text-white cursor-pointer"
                            >
                              {feat}
                            </button>
                          ))}

                        {project.categories.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleArrayFilter('categories', cat);
                            }}
                            title={`Фильтр: ${cat}`}
                            className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#242730] hover:bg-[#313644] border border-[#313643] text-slate-300 hover:text-white transition-colors cursor-pointer"
                          >
                            {cat}
                          </button>
                        ))}

                        {isShadersTab
                          ? project.shaderLoaders?.slice(0, 2).map((sl) => (
                              <button
                                key={sl}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleArrayFilter('shaderLoaders', sl);
                                }}
                                className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#242730] hover:bg-[#313644] border border-[#313643] text-slate-300 hover:text-white cursor-pointer"
                              >
                                {sl}
                              </button>
                            ))
                          : !isResourcePacksTab &&
                            project.loaders.slice(0, 2).map((loader) => (
                              <button
                                key={loader}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleArrayFilter('loaders', loader);
                                }}
                                className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#2b261d] hover:bg-[#383024] border border-amber-500/25 text-amber-200/90 cursor-pointer"
                              >
                                {loader}
                              </button>
                            ))}
                      </div>
                    </div>
                  </div>

                  {/* Right column / bottom row on mobile: Install / Add to server button & stats */}
                  <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between self-stretch shrink-0 gap-3 w-full sm:w-auto sm:min-w-[165px] pt-2 sm:pt-0 border-t sm:border-t-0 border-[#262a33]">
                    {installed ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (matchedServer) {
                            onSelectServer(matchedServer.id);
                          }
                        }}
                        className={`min-h-[40px] sm:min-h-0 sm:h-8 px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ${
                          matchedServer
                            ? 'bg-[#1e2f26] border-[#2d573e] text-[#6ce89d] hover:bg-[#233a2e] cursor-pointer'
                            : 'bg-[#22262e] border-[#313642] text-slate-300 cursor-default'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>
                          {matchedServer ? 'Открыть сервер' : 'Установлен'}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={
                          filters.tab !== 'serverpacks' && !selectedServer
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          if (project.tab === 'serverpacks') {
                            onInstallServerPack(project);
                          } else if (selectedServer) {
                            onInstallMod(selectedServer.id, project);
                          }
                        }}
                        title="Установить в сборку"
                        style={{
                          borderColor: accentColor,
                          color: accentColor,
                        }}
                        className="min-h-[40px] sm:min-h-0 sm:h-8 px-3.5 rounded-xl border bg-transparent hover:bg-emerald-500/10 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>
                          {project.tab === 'serverpacks'
                            ? 'Установить'
                            : 'Добавить в сервер'}
                        </span>
                      </button>
                    )}

                    <div className="text-right space-y-1">
                      <div className="flex items-center justify-end gap-3 text-xs text-slate-300 tabular-nums">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <Download className="w-3.5 h-3.5 text-slate-400" />
                          {project.downloadsLabel}
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <Heart className="w-3.5 h-3.5 text-slate-400" />
                          {project.likesCount.toLocaleString('ru-RU')}
                        </span>
                      </div>
                      <div className="flex items-center justify-end gap-1 text-[11px] text-slate-400">
                        <Clock className="w-3 h-3" />
                        <span>{project.updatedAtLabel}</span>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
            {/* Pagination (Bottom) */}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#252830]">
              <span className="text-xs text-slate-400 tabular-nums">
                Страница {safePage} из {totalPages} · Всего: {effectiveTotal.toLocaleString('ru-RU')}
              </span>
              {renderPaginationBar('bottom')}
            </div>
          </div>
        )}
      </div>

      {/* Right Filter Sidebar (Desktop + Mobile Sheet Drawer) */}
      {mobileFiltersOpen && (
        <div
          role="button"
          tabIndex={0}
          aria-label="Закрыть фильтры"
          onClick={() => setMobileFiltersOpen(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setMobileFiltersOpen(false);
          }}
          className="fixed inset-0 bg-black/65 backdrop-blur-xs z-40 lg:hidden"
        />
      )}
      <aside
        aria-label="Фильтры каталога"
        className={`${
          mobileFiltersOpen
            ? 'fixed inset-x-0 bottom-0 top-12 z-50 flex flex-col bg-[#1a1c21] border-t border-[#2a2d35] rounded-t-2xl overflow-y-auto select-none'
            : 'hidden lg:flex w-[270px] xl:w-[290px] bg-[#1a1c21] border-l border-[#2a2d35] flex-col overflow-y-auto shrink-0 select-none'
        }`}
      >
        {mobileFiltersOpen && (
          <div className="sticky top-0 z-10 px-4 py-3 bg-[#17191e] border-b border-[#2a2d35] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4" style={{ color: accentColor }} />
              <span className="text-sm font-bold text-white">Фильтры каталога</span>
            </div>
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="h-9 px-3.5 rounded-lg text-xs font-bold text-[#14171a] cursor-pointer"
              style={{ backgroundColor: accentColor }}
            >
              Готово
            </button>
          </div>
        )}
        {/* Hide installed toggle */}
        <div className="px-4 py-3.5 border-b border-[#262a33] flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-white">
            Скрывать установленные
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={filters.hideInstalled}
            aria-label="Скрывать установленные"
            onClick={() => {
              setPage(1);
              setFilters((prev) => ({
                ...prev,
                hideInstalled: !prev.hideInstalled,
              }));
            }}
            className="w-9 h-5 rounded-full relative transition-colors cursor-pointer shrink-0"
            style={{
              backgroundColor: filters.hideInstalled ? accentColor : '#343844',
            }}
          >
            <span
              className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                filters.hideInstalled ? 'left-[18px]' : 'left-0.5'
              }`}
            />
          </button>
        </div>

        {/* Game version */}
        <div className="border-b border-[#262a33]">
          <button
            type="button"
            onClick={() => toggleSection('versions')}
            className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-white hover:bg-[#21242b] cursor-pointer"
          >
            <span>
              Версия игры
              {filters.gameVersions.length > 0 &&
                ` (${filters.gameVersions.length})`}
            </span>
            {openSections.versions ? (
              <ChevronUp className="w-4 h-4 text-slate-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400" />
            )}
          </button>
          {openSections.versions && (
            <div className="px-4 pb-3 space-y-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={versionSearch}
                  onChange={(e) => setVersionSearch(e.target.value)}
                  placeholder="Поиск..."
                  className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-[#22252b] border border-[#2e333d] text-xs text-white placeholder:text-slate-500 focus:outline-none"
                />
              </div>
              <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                {availableVersions.map((ver) => {
                  const checked = filters.gameVersions.includes(ver);
                  return (
                    <label
                      key={ver}
                      className="flex items-center gap-2 py-1 px-1.5 rounded-lg hover:bg-[#23262e] text-xs text-slate-200 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleArrayFilter('gameVersions', ver)}
                        className="rounded border-slate-600 accent-emerald-500"
                      />
                      <span className="font-mono">{ver}</span>
                    </label>
                  );
                })}
              </div>
              <label className="flex items-center gap-2 pt-1 text-[11px] text-slate-400 hover:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showAllVersions}
                  onChange={(e) => setShowAllVersions(e.target.checked)}
                  className="rounded border-slate-600 accent-emerald-500"
                />
                <span>Показывать все версии</span>
              </label>
            </div>
          )}
        </div>

        {/* Loader (Shaders gets Iris/OptiFine/Ванильный шейдер/Canvas; Resource Packs hides Loader; others get Fabric/Forge/...) */}
        {!isResourcePacksTab && (
          <div className="border-b border-[#262a33]">
            <button
              type="button"
              onClick={() => toggleSection('loaders')}
              className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-white hover:bg-[#21242b] cursor-pointer"
            >
              <span>
                Загрузчик
                {isShadersTab
                  ? (filters.shaderLoaders?.length ?? 0) > 0 &&
                    ` (${filters.shaderLoaders?.length})`
                  : filters.loaders.length > 0 && ` (${filters.loaders.length})`}
              </span>
              {openSections.loaders ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>
            {openSections.loaders && (
              <div className="px-2.5 pb-3 space-y-0.5">
                {isShadersTab ? (
                  <>
                    {[
                      ...SHADER_LOADERS_PRIMARY,
                      ...(showAllShaderLoaders ? SHADER_LOADERS_EXTRA : []),
                    ].map((sl) => {
                      const Icon = sl.icon;
                      const active = (filters.shaderLoaders ?? []).includes(sl.id);
                      return (
                        <button
                          key={sl.id}
                          type="button"
                          onClick={() => toggleArrayFilter('shaderLoaders', sl.id)}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#1d3b29] text-white'
                              : 'text-slate-300 hover:bg-[#23262e] hover:text-white'
                          }`}
                          style={active ? { color: accentColor } : undefined}
                        >
                          <span className="flex items-center gap-2">
                            <Icon className="w-3.5 h-3.5 opacity-80" />
                            <span>{sl.label}</span>
                          </span>
                          {active && <Check className="w-3.5 h-3.5" />}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setShowAllShaderLoaders((v) => !v)}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
                    >
                      {showAllShaderLoaders ? (
                        <>
                          <ChevronUp className="w-3.5 h-3.5" />
                          <span>Показать меньше</span>
                        </>
                      ) : (
                        <>
                          <ChevronDown className="w-3.5 h-3.5" />
                          <span>Показать больше</span>
                        </>
                      )}
                    </button>
                  </>
                ) : (
                  LOADER_OPTIONS.map((loader) => {
                    const active = filters.loaders.includes(loader);
                    return (
                      <button
                        key={loader}
                        type="button"
                        onClick={() => toggleArrayFilter('loaders', loader)}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1d3b29] text-white'
                            : 'text-slate-300 hover:bg-[#23262e] hover:text-white'
                        }`}
                        style={active ? { color: accentColor } : undefined}
                      >
                        <span>{loader}</span>
                        {active && <Check className="w-3.5 h-3.5" />}
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>
        )}

        {/* Category */}
        <div className="border-b border-[#262a33]">
          <button
            type="button"
            onClick={() => toggleSection('categories')}
            className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-white hover:bg-[#21242b] cursor-pointer"
          >
            <span>
              Категория
              {filters.categories.length > 0 &&
                ` (${filters.categories.length})`}
            </span>
            {openSections.categories ? (
              <ChevronUp className="w-4 h-4 text-slate-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400" />
            )}
          </button>
          {openSections.categories && (
            <div className="px-2.5 pb-3 space-y-0.5">
              {activeCategoriesList.map((cat) => {
                const Icon = cat.icon;
                const active = filters.categories.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => toggleArrayFilter('categories', cat.id)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1d3b29] text-white'
                        : 'text-slate-300 hover:bg-[#23262e] hover:text-white'
                    }`}
                    style={active ? { color: accentColor } : undefined}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Icon className="w-3.5 h-3.5 shrink-0 opacity-80" />
                      <span className="truncate">{cat.label}</span>
                    </span>
                    {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Особенности (Resource Packs or Shaders) */}
        {(isResourcePacksTab || isShadersTab) && (
          <div className="border-b border-[#262a33]">
            <button
              type="button"
              onClick={() => toggleSection('features')}
              className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-white hover:bg-[#21242b] cursor-pointer"
            >
              <span>
                Особенности
                {(filters.features?.length ?? 0) > 0 &&
                  ` (${filters.features?.length})`}
              </span>
              {openSections.features ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>
            {openSections.features && (
              <div className="px-2.5 pb-3 space-y-0.5">
                {(isResourcePacksTab
                  ? RESOURCEPACK_FEATURES
                  : SHADER_FEATURES
                ).map((feat) => {
                  const Icon = feat.icon;
                  const active = (filters.features ?? []).includes(feat.id);
                  return (
                    <button
                      key={feat.id}
                      type="button"
                      onClick={() => toggleArrayFilter('features', feat.id)}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1d3b29] text-white'
                          : 'text-slate-300 hover:bg-[#23262e] hover:text-white'
                      }`}
                      style={active ? { color: accentColor } : undefined}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Icon className="w-3.5 h-3.5 shrink-0 opacity-80" />
                        <span className="truncate">{feat.label}</span>
                      </span>
                      {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Разрешение (Resource Packs only) */}
        {isResourcePacksTab && (
          <div className="border-b border-[#262a33]">
            <button
              type="button"
              onClick={() => toggleSection('resolutions')}
              className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-white hover:bg-[#21242b] cursor-pointer"
            >
              <span>
                Разрешение
                {(filters.resolutions?.length ?? 0) > 0 &&
                  ` (${filters.resolutions?.length})`}
              </span>
              {openSections.resolutions ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>
            {openSections.resolutions && (
              <div className="px-2.5 pb-3 space-y-0.5">
                {RESOURCEPACK_RESOLUTIONS.map((res) => {
                  const active = (filters.resolutions ?? []).includes(res);
                  return (
                    <button
                      key={res}
                      type="button"
                      onClick={() => toggleArrayFilter('resolutions', res)}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1d3b29] text-white'
                          : 'text-slate-300 hover:bg-[#23262e] hover:text-white'
                      }`}
                      style={active ? { color: accentColor } : undefined}
                    >
                      <span>{res}</span>
                      {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Требования (Shaders only) */}
        {isShadersTab && (
          <div className="border-b border-[#262a33]">
            <button
              type="button"
              onClick={() => toggleSection('requirements')}
              className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-white hover:bg-[#21242b] cursor-pointer"
            >
              <span>
                Требования
                {(filters.requirements?.length ?? 0) > 0 &&
                  ` (${filters.requirements?.length})`}
              </span>
              {openSections.requirements ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>
            {openSections.requirements && (
              <div className="px-2.5 pb-3 space-y-0.5">
                {SHADER_REQUIREMENTS.map((req) => {
                  const Icon = req.icon;
                  const active = (filters.requirements ?? []).includes(req.id);
                  return (
                    <button
                      key={req.id}
                      type="button"
                      onClick={() => toggleArrayFilter('requirements', req.id)}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1d3b29] text-white'
                          : 'text-slate-300 hover:bg-[#23262e] hover:text-white'
                      }`}
                      style={active ? { color: accentColor } : undefined}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Icon className="w-3.5 h-3.5 shrink-0 opacity-80" />
                        <span className="truncate">{req.label}</span>
                      </span>
                      {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Лицензия & Зависимость (Resource Packs & Shaders) */}
        {(isResourcePacksTab || isShadersTab) && (
          <>
            <div className="border-b border-[#262a33]">
              <button
                type="button"
                onClick={() => toggleSection('license')}
                className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-white hover:bg-[#21242b] cursor-pointer"
              >
                <span>Лицензия</span>
                {openSections.license ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>
              {openSections.license && (
                <div className="px-2.5 pb-3">
                  <button
                    type="button"
                    onClick={() => {
                      setPage(1);
                      setFilters((prev) => ({
                        ...prev,
                        openSourceOnly: !prev.openSourceOnly,
                      }));
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      filters.openSourceOnly
                        ? 'bg-[#1d3b29] text-white'
                        : 'text-slate-300 hover:bg-[#23262e] hover:text-white'
                    }`}
                    style={filters.openSourceOnly ? { color: accentColor } : undefined}
                  >
                    <span>Открытый исходный код</span>
                    {filters.openSourceOnly && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                </div>
              )}
            </div>

            <div className="border-b border-[#262a33]">
              <button
                type="button"
                onClick={() => toggleSection('dependency')}
                className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-white hover:bg-[#21242b] cursor-pointer"
              >
                <span>Зависимость</span>
                {openSections.dependency ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>
              {openSections.dependency && (
                <div className="px-4 pb-3">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={filters.dependencyQuery ?? ''}
                      onChange={(e) => {
                        setPage(1);
                        setFilters((prev) => ({
                          ...prev,
                          dependencyQuery: e.target.value,
                        }));
                      }}
                      placeholder="Поиск проекта..."
                      aria-label="Поиск зависимости проекта"
                      className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-[#22252b] border border-[#2e333d] text-xs text-white placeholder:text-slate-500 focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* Environment (Среда) & Включает в себя — for non-ResourcePack/non-Shader tabs */}
        {!isResourcePacksTab && !isShadersTab && (
          <>
            <div className="border-b border-[#262a33]">
              <button
                type="button"
                onClick={() => toggleSection('environments')}
                className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-white hover:bg-[#21242b] cursor-pointer"
              >
                <span>
                  Среда
                  {filters.environments.length > 0 &&
                    ` (${filters.environments.length})`}
                </span>
                {openSections.environments ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>
              {openSections.environments && (
                <div className="px-2.5 pb-3 space-y-0.5">
                  {(['Клиент', 'Сервер'] as const).map((env) => {
                    const active = filters.environments.includes(env);
                    const Icon = env === 'Клиент' ? Monitor : Server;
                    return (
                      <button
                        key={env}
                        type="button"
                        onClick={() => toggleArrayFilter('environments', env)}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1d3b29] text-white'
                            : 'text-slate-300 hover:bg-[#23262e] hover:text-white'
                        }`}
                        style={active ? { color: accentColor } : undefined}
                      >
                        <span className="flex items-center gap-2">
                          <Icon className="w-3.5 h-3.5 opacity-80" />
                          <span>{env}</span>
                        </span>
                        {active && <Check className="w-3.5 h-3.5" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="border-b border-[#262a33]">
              <button
                type="button"
                onClick={() => toggleSection('included')}
                className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-white hover:bg-[#21242b] cursor-pointer"
              >
                <span>Включает в себя</span>
                {openSections.included ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>
              {openSections.included && (
                <div className="px-4 pb-3 space-y-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={filters.includedQuery}
                      onChange={(e) => {
                        setPage(1);
                        setFilters((prev) => ({
                          ...prev,
                          includedQuery: e.target.value,
                        }));
                      }}
                      placeholder="Поиск контента..."
                      className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-[#22252b] border border-[#2e333d] text-xs text-white placeholder:text-slate-500 focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {INCLUDED_QUICK_CHIPS.map((chip) => {
                      const active =
                        filters.includedQuery.toLowerCase() === chip.toLowerCase();
                      return (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => {
                            setPage(1);
                            setFilters((prev) => ({
                              ...prev,
                              includedQuery: active ? '' : chip,
                            }));
                          }}
                          className={`px-2 py-0.5 rounded-md text-[11px] border cursor-pointer ${
                            active
                              ? 'bg-[#1d3b29] border-emerald-500/40 text-white'
                              : 'bg-[#22252b] border-[#2e333d] text-slate-300 hover:text-white'
                          }`}
                        >
                          {chip}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* Special Exclusions (Особые исключения) */}
        <div className="border-b border-[#262a33]">
          <button
            type="button"
            onClick={() => toggleSection('exclusions')}
            className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-white hover:bg-[#21242b] cursor-pointer"
          >
            <span>
              Особые исключения
              {filters.exclusions.length > 0 &&
                ` (${filters.exclusions.length})`}
            </span>
            {openSections.exclusions ? (
              <ChevronUp className="w-4 h-4 text-slate-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400" />
            )}
          </button>
          {openSections.exclusions && (
            <div className="px-2.5 pb-3 space-y-1">
              <div className="px-2 pb-1.5 flex items-start gap-2 text-[11px] text-slate-400 leading-relaxed">
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-500" />
                <span>
                  Особые исключения остаются между сеансами. Чужая ссылка с фильтрами перезапишет их.
                </span>
              </div>
              {activeExclusionsList.map((ex) => {
                const Icon = ex.icon;
                const active = filters.exclusions.includes(ex.id);
                return (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => toggleArrayFilter('exclusions', ex.id)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-rose-500/15 text-rose-300'
                        : 'text-slate-300 hover:bg-[#23262e] hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Icon className="w-3.5 h-3.5 shrink-0 opacity-80" />
                      <span className="truncate">{ex.label}</span>
                    </span>
                    {active ? (
                      <Check className="w-3.5 h-3.5 shrink-0" />
                    ) : ex.hasChevron ? (
                      <ChevronDown className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {hasActiveFilters && (
          <div className="p-3">
            <button
              type="button"
              onClick={resetFilters}
              className="w-full h-8 rounded-lg bg-[#232730] hover:bg-[#2d323e] border border-[#323744] text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Сбросить фильтры</span>
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
