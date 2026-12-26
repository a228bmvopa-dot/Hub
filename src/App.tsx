import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Download, Loader2, ShieldCheck, X } from 'lucide-react';
import { AuthorProfileView } from './components/AuthorProfileView';
import { CreateServerModal } from './components/CreateServerModal';
import { DownloadAppModal } from './components/DownloadAppModal';
import { ErrorToastStack } from './components/ErrorToastStack';
import { HomeView } from './components/HomeView';
import { HubSettingsView } from './components/HubSettingsView';
import { IconEditorModal } from './components/IconEditorModal';
import { LeftRail } from './components/LeftRail';
import { MobileBottomNav } from './components/MobileBottomNav';
import { MobileConnectModal } from './components/MobileConnectModal';
import { MobileServersSheet } from './components/MobileServersSheet';
import { ModCatalogView } from './components/ModCatalogView';
import { MonitoringAllView } from './components/MonitoringAllView';
import { OfflineIndicator } from './components/PWAInstallBanner';
import { ProjectDetailView } from './components/ProjectDetailView';
import { ServerSettingsModal } from './components/ServerSettingsModal';
import { MiniServerWindow } from './components/MiniServerWindow';
import { ServerView } from './components/ServerView';
import { TopBar } from './components/TopBar';
import {
  CATALOG_PROJECTS,
  createInitialServers,
  DEFAULT_HUB_SETTINGS,
  INITIAL_DOWNLOAD_HISTORY,
} from './data/seedData';
import type {
  AccentTheme,
  AppErrorToast,
  CatalogFilterState,
  CatalogProject,
  CatalogProjectVersion,
  CreateServerInput,
  DownloadTask,
  HubSettings,
  HubSettingsTab,
  LaunchHistoryEntry,
  MainView,
  ModItem,
  ProjectSourcePlatform,
  ServerFileItem,
  ServerInstance,
  ServerTab,
  SurfaceContrast,
} from './types/server';
import {
  applyServerPowerAction,
  completeServerRestart,
  deleteModFromDisk,
  dispatchServerAction,
  dispatchServerCommand,
  downloadCoreJar,
  fetchHubState,
  getTabClientId,
  installJavaRuntime,
  installModToDisk,
  pushHubState,
  shouldAcceptIncomingState,
  type HubSyncState,
} from './utils/hubSync';
import {
  buildJvmLaunchArgs,
  checkModCompatibility,
  createServerFromCatalogProject,
  createServerInstance,
  duplicateServerInstance,
  executeConsoleCommand,
  formatTimeStamp,
  generateTelemetryTick,
  syncServerPropertiesFile,
} from './utils/serverLogic';
import { isDesktopElectron } from './utils/platform';

const LS_SERVERS = 'serverforge_servers_v1';
const LS_DOWNLOADS = 'serverforge_downloads_v1';
const LS_SETTINGS = 'serverforge_settings_v1';
const LS_ACTIVE_ID = 'serverforge_active_id_v1';
const LS_HUB_UPDATED_AT = 'serverforge_hub_updated_at_v1';

const ACCENT_HEX: Record<AccentTheme, string> = {
  emerald: '#1bd96a',
  sky: '#38bdf8',
  amber: '#f59e0b',
  violet: '#a78bfa',
};

const SURFACE_BG: Record<SurfaceContrast, string> = {
  slate: '#16181c',
  obsidian: '#111215',
  midnight: '#0c0e14',
};

const INITIAL_CATALOG_FILTERS: CatalogFilterState = {
  tab: 'mods',
  source: 'all',
  query: '',
  sortBy: 'relevance',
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
};

interface AuthorNavState {
  name: string;
  id?: string;
  source?: ProjectSourcePlatform;
}

interface HistoryItem {
  view: MainView;
  serverId: string;
  project?: CatalogProject | null;
  author?: AuthorNavState | null;
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [servers, setServers] = useState<ServerInstance[]>(() => {
    const loaded = loadJson(LS_SERVERS, createInitialServers());
    const legacySaDesc =
      'Основной локальный Fabric-сервер с голосовым чатом и профилировщиком spark.';
    return loaded.map((srv) => {
      const cleaned =
        srv.id === 'sa' && srv.description === legacySaDesc
          ? { ...srv, description: '' }
          : srv;
      const cleanLogs = Array.isArray(cleaned.logs)
        ? cleaned.logs.filter((entry) => entry.source !== 'Monitor')
        : [];
      // Always start cleanly stopped locally until the backend SSE confirms a live Java process.
      return {
        ...cleaned,
        status: 'stopped' as const,
        uptimeSeconds: 0,
        players: [],
        logs: cleanLogs,
        telemetry: Array.isArray(cleaned.telemetry)
          ? cleaned.telemetry.map((pt) => ({
              ...pt,
              cpu: 0,
              gpu: 0,
              ramMb: 0,
              rxKbps: 0,
              txKbps: 0,
              tps: 0,
            }))
          : [],
      };
    });
  });
  const [downloads, setDownloads] = useState<DownloadTask[]>(() =>
    loadJson(LS_DOWNLOADS, INITIAL_DOWNLOAD_HISTORY),
  );
  const [settings, setSettings] = useState<HubSettings>(() => {
    const saved = loadJson<Partial<HubSettings>>(LS_SETTINGS, DEFAULT_HUB_SETTINGS);
    return {
      ...DEFAULT_HUB_SETTINGS,
      ...saved,
      widgets: {
        ...DEFAULT_HUB_SETTINGS.widgets,
        ...(saved.widgets ?? {}),
      },
    };
  });

  const [activeServerId, setActiveServerId] = useState<string>(() => {
    const savedId = localStorage.getItem(LS_ACTIVE_ID);
    return savedId || '';
  });
  const [mainView, setMainView] = useState<MainView>('server');
  const [activeTab, setActiveTab] = useState<ServerTab>('content');
  const [catalogFilters, setCatalogFilters] = useState<CatalogFilterState>(
    INITIAL_CATALOG_FILTERS,
  );
  const [selectedProject, setSelectedProject] = useState<CatalogProject | null>(
    null,
  );
  const [selectedAuthor, setSelectedAuthor] = useState<AuthorNavState | null>(
    null,
  );
  const [catalogSnapshot, setCatalogSnapshot] =
    useState<CatalogProject[]>(CATALOG_PROJECTS);

  const [history, setHistory] = useState<HistoryItem[]>(() => [
    { view: 'server', serverId: localStorage.getItem(LS_ACTIVE_ID) || '' },
  ]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [serverSettingsOpen, setServerSettingsOpen] = useState(false);
  const [iconEditorServerId, setIconEditorServerId] = useState<string | null>(null);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [mobileConnectOpen, setMobileConnectOpen] = useState(false);
  const [downloadAppOpen, setDownloadAppOpen] = useState(false);
  const [mobileServersSheetOpen, setMobileServersSheetOpen] = useState(false);
  const isElectronApp = useMemo(() => isDesktopElectron(), []);
  const showWebDownload =
    import.meta.env.VITE_ELECTRON_BUILD !== 'true' && !isElectronApp;
  const [connectedClients, setConnectedClients] = useState(1);
  const [settingsInitialTab, setSettingsInitialTab] =
    useState<HubSettingsTab>('appearance');
  const [toast, setToast] = useState<string | null>(null);
  const [errors, setErrors] = useState<AppErrorToast[]>([]);
  const [eulaModalServerId, setEulaModalServerId] = useState<string | null>(null);
  const [javaErrorModal, setJavaErrorModal] = useState<{
    serverId: string;
    errorText: string;
    requiredJavaMajor: number;
    currentJavaMajor: number | null;
  } | null>(null);
  const [javaInstalling, setJavaInstalling] = useState(false);
  const [javaInstallMsg, setJavaInstallMsg] = useState<string | null>(null);
  const [restartPrompt, setRestartPrompt] = useState<{
    serverId: string;
    serverName: string;
    title: string;
    message: string;
  } | null>(null);

  const tabClientId = useMemo(() => getTabClientId(), []);
  const [structuralMutationSeq, setStructuralMutationSeq] = useState(0);
  const lastSyncedAtRef = useRef<number>(
    Number(loadJson<number>(LS_HUB_UPDATED_AT, 0)) || 0,
  );
  const hubHydratedRef = useRef(false);
  const syncTimerRef = useRef<number | null>(null);

  const markStructuralMutation = useCallback(() => {
    setStructuralMutationSeq((seq) => seq + 1);
  }, []);

  const openSettingsModal = useCallback((tab: HubSettingsTab = 'appearance') => {
    setSettingsInitialTab(tab);
    setSettingsModalOpen(true);
  }, []);

  const tickRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3000);
  }, []);

  const showError = useCallback((title: string, message: string) => {
    setErrors((prev) => [
      ...prev,
      {
        id: `err-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        message,
        createdAt: Date.now(),
      },
    ]);
  }, []);

  const dismissError = useCallback((id: string) => {
    setErrors((prev) => prev.filter((e) => e.id !== id));
  }, []);

  useEffect(() => {
    const handleOffline = () => {
      showError('Ошибка сети', 'Не удалось подключиться к API серверов');
    };
    window.addEventListener('offline', handleOffline);
    return () => window.removeEventListener('offline', handleOffline);
  }, [showError]);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(LS_SERVERS, JSON.stringify(servers));
    } catch {
      // ignore quota errors
    }
  }, [servers]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_DOWNLOADS, JSON.stringify(downloads));
    } catch {
      // ignore quota errors
    }
  }, [downloads]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_SETTINGS, JSON.stringify(settings));
    } catch {
      // ignore quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_ACTIVE_ID, activeServerId);
    } catch {
      // ignore
    }
  }, [activeServerId]);

  // Apply incoming synchronized hub state from server or another device (PC <-> Phone)
  const applyIncomingHubState = useCallback((incoming: HubSyncState) => {
    lastSyncedAtRef.current = incoming.updatedAt;
    try {
      localStorage.setItem(LS_HUB_UPDATED_AT, String(incoming.updatedAt));
    } catch {
      // ignore
    }
    setServers(
      incoming.servers.map((srv) => ({
        ...srv,
        logs: Array.isArray(srv.logs)
          ? srv.logs.filter((entry) => entry.source !== 'Monitor')
          : [],
      })),
    );
    if (Array.isArray(incoming.downloads)) {
      setDownloads(incoming.downloads);
    }
    if (incoming.settings) {
      setSettings({
        ...DEFAULT_HUB_SETTINGS,
        ...incoming.settings,
        widgets: {
          ...DEFAULT_HUB_SETTINGS.widgets,
          ...(incoming.settings.widgets ?? {}),
        },
      });
    }
    setActiveServerId((prev) =>
      incoming.servers.some((s) => s.id === prev)
        ? prev
        : incoming.servers[0]?.id ?? '',
    );
  }, []);

  // Latest snapshot ref for initial sync check without re-subscribing SSE
  const latestSnapshotRef = useRef({ servers, downloads, settings });
  latestSnapshotRef.current = { servers, downloads, settings };

  // Hydrate from backend hub state + subscribe to real-time SSE events
  useEffect(() => {
    let closed = false;
    const hadLocalServersBefore = (() => {
      try {
        return localStorage.getItem(LS_SERVERS) !== null;
      } catch {
        return false;
      }
    })();

    fetchHubState()
      .then((res) => {
        if (closed) return;
        setConnectedClients(Math.max(1, res.connectedClients || 1));
        const remote = res.state;
        if (remote && Array.isArray(remote.servers) && remote.servers.length > 0) {
          const localUpdatedAt = lastSyncedAtRef.current;
          const shouldPushExistingLocal =
            !remote.lastSourceClientId &&
            hadLocalServersBefore &&
            localUpdatedAt === 0;

          if (shouldPushExistingLocal) {
            const now = Date.now();
            lastSyncedAtRef.current = now;
            void pushHubState(
              { ...latestSnapshotRef.current, updatedAt: now },
              tabClientId,
            );
          } else if (remote.updatedAt > localUpdatedAt || !hadLocalServersBefore) {
            applyIncomingHubState(remote);
          }
        }
        hubHydratedRef.current = true;
      })
      .catch(() => {
        hubHydratedRef.current = true;
      });

    const es = new EventSource(`/api/hub/events?clientId=${encodeURIComponent(tabClientId)}`);
    es.addEventListener('clients', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as {
          connectedClients?: number;
        };
        if (typeof data.connectedClients === 'number') {
          setConnectedClients(Math.max(1, data.connectedClients));
        }
      } catch {
        // ignore
      }
    });

    es.addEventListener('javaError', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as {
          serverId?: string;
          errorText?: string;
          requiredJavaMajor?: number;
          currentJavaMajor?: number | null;
        };
        if (data.errorText) {
          setJavaInstallMsg(null);
          setJavaErrorModal({
            serverId: data.serverId ?? '',
            errorText: data.errorText,
            requiredJavaMajor: data.requiredJavaMajor ?? 21,
            currentJavaMajor: data.currentJavaMajor ?? null,
          });
        }
      } catch {
        // ignore
      }
    });

    es.addEventListener('state', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as {
          state?: HubSyncState;
          connectedClients?: number;
        };
        if (typeof data.connectedClients === 'number') {
          setConnectedClients(Math.max(1, data.connectedClients));
        }
        const incoming = data.state;
        if (!incoming) return;
        if (
          shouldAcceptIncomingState(
            lastSyncedAtRef.current,
            incoming.updatedAt,
            incoming.lastSourceClientId,
            tabClientId,
          )
        ) {
          applyIncomingHubState(incoming);
        }
      } catch {
        // ignore
      }
    });

    return () => {
      closed = true;
      es.close();
    };
  }, [applyIncomingHubState, tabClientId]);

  // Push structural edits (create/delete/mods/files/worlds/whitelist/settings) to server for PC <-> Phone sync
  useEffect(() => {
    if (structuralMutationSeq === 0 || !hubHydratedRef.current) return;
    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
    }
    syncTimerRef.current = window.setTimeout(() => {
      const now = Date.now();
      lastSyncedAtRef.current = now;
      try {
        localStorage.setItem(LS_HUB_UPDATED_AT, String(now));
      } catch {
        // ignore
      }
      void pushHubState({ servers, downloads, settings, updatedAt: now }, tabClientId);
    }, 120);

    return () => {
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, [structuralMutationSeq, servers, downloads, settings, tabClientId]);

  const activeServer = useMemo(
    () => servers.find((s) => s.id === activeServerId) ?? servers[0] ?? null,
    [servers, activeServerId],
  );

  const accentColor =
    settings.accentColorHex || ACCENT_HEX[settings.accent] || '#38bdf8';

  // Propagate selected accent color globally to CSS custom properties
  useEffect(() => {
    const root = document.documentElement.style;
    root.setProperty('--hub-accent', accentColor);
    root.setProperty('--hub-accent-hover', accentColor);
    root.setProperty('--hub-accent-soft', `color-mix(in srgb, ${accentColor} 16%, transparent)`);
    root.setProperty('--hub-accent-border', `color-mix(in srgb, ${accentColor} 52%, transparent)`);
  }, [accentColor]);

  const resolvedTheme =
    settings.theme === 'darker'
      ? 'oled'
      : settings.theme === 'system'
        ? 'dark'
        : settings.theme;
  const canvasBg =
    resolvedTheme === 'oled'
      ? '#000000'
      : resolvedTheme === 'light'
        ? '#f3f5f8'
        : SURFACE_BG[settings.surfaceContrast] ?? '#16181c';

  // Live telemetry & download queue engine
  useEffect(() => {
    const timer = window.setInterval(() => {
      tickRef.current += 1;
      const tick = tickRef.current;

      setDownloads((prev) => {
        const hasDownloading = prev.some((d) => d.status === 'downloading');
        if (!hasDownloading) return prev;
        return prev.map((task) => {
          if (task.status !== 'downloading') return task;
          const nextProg = Math.min(100, task.progress + 34);
          return {
            ...task,
            progress: nextProg,
            status: nextProg >= 100 ? 'completed' : 'downloading',
          };
        });
      });

      setServers((prev) => {
        let changed = false;
        const next = prev.map((srv) => {
          if (srv.status !== 'running') {
            if (tick % 3 === 0) {
              changed = true;
              const idlePoint = generateTelemetryTick(srv, tick);
              return {
                ...srv,
                telemetry: [...srv.telemetry.slice(-23), idlePoint],
              };
            }
            return srv;
          }

          changed = true;
          const point = generateTelemetryTick(srv, tick);

          return {
            ...srv,
            uptimeSeconds: srv.uptimeSeconds + 2,
            totalPlaySeconds: srv.totalPlaySeconds + 2,
            telemetry: [...srv.telemetry.slice(-23), point],
          };
        });
        return changed ? next : prev;
      });
    }, 1500);

    return () => window.clearInterval(timer);
  }, []);

  const navigateTo = useCallback(
    (
      view: MainView,
      serverId?: string,
      extra?: {
        project?: CatalogProject | null;
        author?: AuthorNavState | null;
      },
    ) => {
      const targetId = serverId ?? activeServerId;
      const nextProject =
        extra?.project !== undefined ? extra.project : selectedProject;
      const nextAuthor =
        extra?.author !== undefined ? extra.author : selectedAuthor;

      setMainView(view);
      if (serverId) {
        setActiveServerId(serverId);
      }
      if (extra?.project !== undefined) {
        setSelectedProject(extra.project);
      }
      if (extra?.author !== undefined) {
        setSelectedAuthor(extra.author);
      }

      setHistory((prev) => {
        const trimmed = prev.slice(0, historyIndex + 1);
        const last = trimmed[trimmed.length - 1];
        if (
          last &&
          last.view === view &&
          last.serverId === targetId &&
          (view !== 'project' || last.project?.id === nextProject?.id) &&
          (view !== 'author' || last.author?.name === nextAuthor?.name)
        ) {
          return trimmed;
        }
        const next: HistoryItem[] = [
          ...trimmed,
          {
            view,
            serverId: targetId,
            project: view === 'project' ? nextProject : undefined,
            author: view === 'author' ? nextAuthor : undefined,
          },
        ];
        setHistoryIndex(next.length - 1);
        return next;
      });
    },
    [activeServerId, historyIndex, selectedAuthor, selectedProject],
  );

  const handleBack = () => {
    if (historyIndex <= 0) return;
    const nextIdx = historyIndex - 1;
    const entry = history[nextIdx];
    setHistoryIndex(nextIdx);
    setMainView(entry.view);
    if (entry.serverId) setActiveServerId(entry.serverId);
    if (entry.project !== undefined) setSelectedProject(entry.project);
    if (entry.author !== undefined) setSelectedAuthor(entry.author);
  };

  const handleForward = () => {
    if (historyIndex >= history.length - 1) return;
    const nextIdx = historyIndex + 1;
    const entry = history[nextIdx];
    setHistoryIndex(nextIdx);
    setMainView(entry.view);
    if (entry.serverId) setActiveServerId(entry.serverId);
    if (entry.project !== undefined) setSelectedProject(entry.project);
    if (entry.author !== undefined) setSelectedAuthor(entry.author);
  };

  const mergeSnapshot = useCallback((knownProjects?: CatalogProject[]) => {
    if (!knownProjects || knownProjects.length === 0) return;
    setCatalogSnapshot((prev) => {
      const map = new Map<string, CatalogProject>();
      for (const p of prev) map.set(p.id, p);
      for (const p of knownProjects) map.set(p.id, p);
      return Array.from(map.values());
    });
  }, []);

  const handleOpenProject = useCallback(
    (project: CatalogProject, knownProjects?: CatalogProject[]) => {
      mergeSnapshot(knownProjects ? [project, ...knownProjects] : [project]);
      navigateTo('project', undefined, { project });
    },
    [mergeSnapshot, navigateTo],
  );

  const handleOpenAuthor = useCallback(
    (
      authorName: string,
      authorId?: string,
      source?: ProjectSourcePlatform,
      knownProjects?: CatalogProject[],
    ) => {
      mergeSnapshot(knownProjects);
      navigateTo('author', undefined, {
        author: { name: authorName, id: authorId, source },
      });
    },
    [mergeSnapshot, navigateTo],
  );

  const handleSelectCatalogTag = useCallback(
    (tag: string) => {
      setCatalogFilters((prev) => ({
        ...prev,
        tab: selectedProject?.tab ?? prev.tab,
        categories: [tag],
      }));
      navigateTo('discover');
    },
    [navigateTo, selectedProject],
  );

  const handleCreateServer = (input: CreateServerInput) => {
    const existingIds = new Set(servers.map((s) => s.id));
    const created = createServerInstance({ ...input, autoStart: false }, existingIds);

    const taskId = `dl-${Date.now()}`;
    const task: DownloadTask = {
      id: taskId,
      title: created.name,
      subtitle: `Ядро · ${created.core} ${created.mcVersion}`,
      kind: 'new_server',
      iconId: created.iconId,
      status: 'downloading',
      progress: 20,
      createdAt: Date.now(),
      serverId: created.id,
    };

    const nextServers = [...servers, created];
    const nextDownloads = [task, ...downloads];
    const now = Date.now();
    lastSyncedAtRef.current = now;
    setDownloads(nextDownloads);
    setServers(nextServers);
    markStructuralMutation();
    navigateTo('server', created.id);
    setActiveTab('content');

    // Push newly created server to backend FIRST so core download updates the real server record
    void pushHubState(
      { servers: nextServers, downloads: nextDownloads, settings, updatedAt: now },
      tabClientId,
    )
      .catch(() => null)
      .finally(() => {
        void downloadCoreJar({
          serverId: created.id,
          core: created.core,
          mcVersion: created.mcVersion,
          loaderVersion: created.loaderVersion,
        })
          .then((res) => {
            if (res.ok) {
              setDownloads((prev) =>
                prev.map((d) =>
                  d.id === taskId ? { ...d, progress: 100, status: 'completed' } : d,
                ),
              );
              setServers((prev) =>
                prev.map((s) =>
                  s.id === created.id
                    ? { ...s, coreJarDownloaded: true, coreJarPath: res.path }
                    : s,
                ),
              );
              showToast(`Ядро ${created.core} ${created.mcVersion} готово!`);
            } else {
              setDownloads((prev) =>
                prev.map((d) => (d.id === taskId ? { ...d, status: 'failed' } : d)),
              );
              showError(
                'Ошибка загрузки ядра',
                res.error || `Не удалось скачать ядро ${created.core} ${created.mcVersion}.`,
              );
            }
          })
          .catch((err) => {
            setDownloads((prev) =>
              prev.map((d) => (d.id === taskId ? { ...d, status: 'failed' } : d)),
            );
            showError('Ошибка загрузки ядра', String(err));
          });
      });

    if (input.autoStart) {
      setEulaModalServerId(created.id);
      showToast(`Сервер "${created.name}" создан. Подтвердите EULA для запуска.`);
    } else {
      showToast(`Сервер "${created.name}" создан, загружаем ядро...`);
    }
  };

  const executeServerStart = (serverId: string, sourceServers: ServerInstance[]) => {
    const now = Date.now();
    const res = applyServerPowerAction(sourceServers, serverId, 'start', now);
    if (!res.ok) {
      if (res.error) {
        showError(res.error.title, res.error.message);
      }
      return;
    }

    lastSyncedAtRef.current = now;
    try {
      localStorage.setItem(LS_HUB_UPDATED_AT, String(now));
    } catch {
      // ignore
    }
    setServers(res.servers);
    showToast('Сервер запущен');

    void dispatchServerAction(serverId, 'start', tabClientId)
      .then((remote) => {
        if (!remote.ok && remote.error) {
          showError(remote.error.title, remote.error.message);
        }
      })
      .catch(() => {
        // offline fallback keeps local optimistic state
      });
  };

  const handleStartServer = (serverId: string) => {
    const target = servers.find((s) => s.id === serverId);
    if (!target) return;
    if (!target.eulaAccepted) {
      setEulaModalServerId(serverId);
      return;
    }
    executeServerStart(serverId, servers);
  };

  const handleConfirmEula = (accepted: boolean) => {
    const serverId = eulaModalServerId;
    setEulaModalServerId(null);
    if (!serverId) return;
    if (!accepted) {
      showToast('Запуск отменён: согласие с EULA Minecraft не подтверждено');
      return;
    }
    const updatedServers = servers.map((srv) => {
      if (srv.id !== serverId) return srv;
      const hasEulaFile = srv.files.some((f) => f.name.toLowerCase() === 'eula.txt');
      const nextFiles = hasEulaFile
        ? srv.files.map((f) =>
            f.name.toLowerCase() === 'eula.txt'
              ? { ...f, content: '# Minecraft EULA accepted\neula=true\n', modifiedAt: 'Только что' }
              : f,
          )
        : [
            ...srv.files,
            {
              id: `file-eula-${Date.now()}`,
              name: 'eula.txt',
              path: '/eula.txt',
              type: 'file' as const,
              sizeLabel: '36 B',
              modifiedAt: 'Только что',
              content: '# Minecraft EULA accepted\neula=true\n',
            },
          ];
      return {
        ...srv,
        eulaAccepted: true,
        files: nextFiles,
      };
    });
    setServers(updatedServers);
    markStructuralMutation();
    const now = Date.now();
    lastSyncedAtRef.current = now;
    void pushHubState(
      { servers: updatedServers, downloads, settings, updatedAt: now },
      tabClientId,
    ).finally(() => {
      executeServerStart(serverId, updatedServers);
    });
  };

  const handleInstallJavaFromModal = async () => {
    if (!javaErrorModal || javaInstalling) return;
    setJavaInstalling(true);
    setJavaInstallMsg(`Скачивание и распаковка Temurin Java ${javaErrorModal.requiredJavaMajor}...`);
    try {
      const res = await installJavaRuntime(javaErrorModal.requiredJavaMajor);
      if (res.ok) {
        setJavaInstallMsg(res.message || `Java ${javaErrorModal.requiredJavaMajor} установлена!`);
        showToast(`Java ${javaErrorModal.requiredJavaMajor} успешно установлена`);
        window.setTimeout(() => {
          setJavaErrorModal(null);
          setJavaInstallMsg(null);
        }, 1200);
      } else {
        setJavaInstallMsg(res.error || 'Не удалось установить Java автоматически.');
      }
    } catch {
      setJavaInstallMsg('Ошибка соединения с сервером загрузки Java.');
    } finally {
      setJavaInstalling(false);
    }
  };

  const handleStopServer = (serverId: string) => {
    const now = Date.now();
    const res = applyServerPowerAction(servers, serverId, 'stop', now);
    if (!res.ok) return;

    const prevTarget = servers.find((s) => s.id === serverId);
    const enrichedServers = res.servers.map((srv) => {
      if (srv.id !== serverId) return srv;
      const startedAt = prevTarget?.lastRunAt ?? now - (prevTarget?.uptimeSeconds ?? 0) * 1000;
      const durationSeconds = Math.max(
        prevTarget?.uptimeSeconds ?? 0,
        Math.round((now - startedAt) / 1000),
      );
      const pts = prevTarget?.telemetry ?? [];
      const peakCpu = pts.reduce((max, p) => Math.max(max, p.cpu), 0);
      const peakRamMb = pts.reduce((max, p) => Math.max(max, p.ramMb), 0);
      const historyEntry: LaunchHistoryEntry = {
        id: `run-${now}`,
        startedAt,
        stoppedAt: now,
        durationSeconds,
        peakCpu,
        peakRamMb,
        logs: srv.logs.slice(-60),
      };
      const zeroPoint = {
        time: formatTimeStamp(new Date(now)),
        cpu: 0,
        gpu: 0,
        ramMb: 0,
        rxKbps: 0,
        txKbps: 0,
        tps: 0,
      };
      return {
        ...srv,
        launchHistory: [historyEntry, ...(srv.launchHistory ?? [])].slice(0, 30),
        telemetry: [...srv.telemetry.slice(-23), zeroPoint],
      };
    });

    lastSyncedAtRef.current = now;
    try {
      localStorage.setItem(LS_HUB_UPDATED_AT, String(now));
    } catch {
      // ignore
    }
    setServers(enrichedServers);
    showToast('Сервер остановлен');

    void dispatchServerAction(serverId, 'stop', tabClientId).catch(() => {});
  };

  const handleRestartServer = (serverId: string) => {
    const now = Date.now();
    const res = applyServerPowerAction(servers, serverId, 'restart', now);
    if (!res.ok) return;

    lastSyncedAtRef.current = now;
    try {
      localStorage.setItem(LS_HUB_UPDATED_AT, String(now));
    } catch {
      // ignore
    }
    setServers(res.servers);

    void dispatchServerAction(serverId, 'restart', tabClientId)
      .then((remote) => {
        if (remote.ok) return;
        throw new Error('fallback');
      })
      .catch(() => {
        window.setTimeout(() => {
          setServers((prev) => completeServerRestart(prev, serverId, Date.now()));
          showToast('Сервер быстро перезапущен');
        }, 850);
      });

    window.setTimeout(() => {
      setServers((prev) => {
        const srv = prev.find((s) => s.id === serverId);
        if (!srv || srv.status !== 'restarting') return prev;
        return completeServerRestart(prev, serverId, Date.now());
      });
      showToast('Сервер быстро перезапущен');
    }, 900);
  };

  const handleDuplicateServer = (serverId: string) => {
    const source = servers.find((s) => s.id === serverId);
    if (!source) return;
    const copy = duplicateServerInstance(
      source,
      new Set(servers.map((s) => s.id)),
      Date.now(),
      new Set(servers.map((s) => s.name.toLowerCase())),
    );
    setServers((prev) => [...prev, copy]);
    markStructuralMutation();
    navigateTo('server', copy.id);
    showToast(`Сервер "${copy.name}" создан`);
  };

  const handleExportServer = (serverId: string) => {
    const srv = servers.find((s) => s.id === serverId);
    if (!srv) return;
    const payload = JSON.stringify(
      {
        format: 'serverforge-server-v1',
        name: srv.name,
        description: srv.description,
        core: srv.core,
        mcVersion: srv.mcVersion,
        loaderVersion: srv.loaderVersion,
        port: srv.port,
        ramMb: srv.ramMb,
        mods: srv.mods,
      },
      null,
      2,
    );
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${srv.id}.server.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Сервер "${srv.name}" экспортирован`);
  };

  const handleCreateShortcut = (serverId: string) => {
    const srv = servers.find((s) => s.id === serverId);
    if (!srv) return;
    const jvmArgs = buildJvmLaunchArgs({
      ramMb: srv.ramMb,
      mcVersion: srv.mcVersion,
      nogui: srv.nogui ?? true,
      jvmFlags: srv.jvmFlags,
    });
    const bat = `@ECHO OFF
java ${jvmArgs.join(' ')}
pause
`;
    const blob = new Blob([bat], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Запуск-${srv.id}.bat`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Ярлык запуска для "${srv.name}" создан`);
  };

  const handleDeleteServer = (serverId: string) => {
    setServers((prev) => {
      const remaining = prev.filter((s) => s.id !== serverId);
      if (activeServerId === serverId) {
        setActiveServerId(remaining[0]?.id ?? '');
      }
      return remaining;
    });
    markStructuralMutation();
    showToast('Сервер удалён');
  };

  const handleUpdateServer = (serverId: string, patch: Partial<ServerInstance>) => {
    setServers((prev) =>
      prev.map((srv) =>
        srv.id === serverId ? syncServerPropertiesFile({ ...srv, ...patch }) : srv,
      ),
    );
    markStructuralMutation();
    showToast('Настройки сервера сохранены');
  };

  const handleToggleMod = (serverId: string, modId: string) => {
    const targetSrv = servers.find((s) => s.id === serverId);
    const targetMod = targetSrv?.mods.find((m) => m.id === modId);
    const isRunning = targetSrv?.status === 'running';
    const isDatapack = targetMod?.category === 'datapack';

    setServers((prev) =>
      prev.map((srv) => {
        if (srv.id !== serverId) return srv;
        const nextReasons =
          srv.status === 'running' && targetMod && !isDatapack
            ? Array.from(
                new Set([
                  ...(srv.pendingRestartReasons ?? []),
                  `${targetMod.enabled ? 'отключён' : 'включён'} ${targetMod.name}`,
                ]),
              ).slice(-5)
            : srv.pendingRestartReasons;
        return {
          ...srv,
          pendingRestartReasons: nextReasons,
          mods: srv.mods.map((m) =>
            m.id === modId ? { ...m, enabled: !m.enabled } : m,
          ),
        };
      }),
    );
    markStructuralMutation();
    if (isRunning && targetMod) {
      if (isDatapack) {
        void dispatchServerCommand(serverId, 'reload', tabClientId).catch(() => {});
        showToast(`Датапак ${targetMod.name} изменён — выполнена перезагрузка /reload`);
      } else {
        setRestartPrompt({
          serverId,
          serverName: targetSrv.name,
          title: 'Требуется перезапуск сервера',
          message: `Вы ${targetMod.enabled ? 'отключили' : 'включили'} "${targetMod.name}" на запущенном сервере "${targetSrv.name}".`,
        });
      }
    }
  };

  const handleDeleteMod = (serverId: string, modId: string) => {
    const targetSrv = servers.find((s) => s.id === serverId);
    const targetMod = targetSrv?.mods.find((m) => m.id === modId);
    const isRunning = targetSrv?.status === 'running';
    const isDatapack = targetMod?.category === 'datapack';

    if (targetMod) {
      void deleteModFromDisk({
        serverId,
        fileName: targetMod.fileName,
        category: targetMod.category,
      }).catch(() => {});
    }

    setServers((prev) =>
      prev.map((srv) => {
        if (srv.id !== serverId) return srv;
        const nextReasons =
          srv.status === 'running' && targetMod && !isDatapack
            ? Array.from(
                new Set([
                  ...(srv.pendingRestartReasons ?? []),
                  `удалён ${targetMod.name}`,
                ]),
              ).slice(-5)
            : srv.pendingRestartReasons;
        const targetLower = targetMod?.fileName.toLowerCase();
        return {
          ...srv,
          pendingRestartReasons: nextReasons,
          mods: srv.mods.filter((m) => m.id !== modId),
          files: targetLower
            ? srv.files.filter(
                (f) =>
                  f.name.toLowerCase() !== targetLower &&
                  f.name.toLowerCase() !== `${targetLower}.disabled`,
              )
            : srv.files,
        };
      }),
    );
    markStructuralMutation();
    if (isRunning && targetMod) {
      if (isDatapack) {
        void dispatchServerCommand(serverId, 'reload', tabClientId).catch(() => {});
        showToast(`Датапак ${targetMod.name} удалён — выполнена команда /reload`);
      } else {
        setRestartPrompt({
          serverId,
          serverName: targetSrv.name,
          title: 'Требуется перезапуск сервера',
          message: `Мод "${targetMod.name}" удалён с запущенного сервера "${targetSrv.name}". Перезапустите сервер, чтобы изменения вступили в силу.`,
        });
      }
    } else {
      showToast('Мод удалён из сервера и с диска');
    }
  };

  const handleUploadModFiles = (serverId: string, files: FileList) => {
    const allFiles = Array.from(files);
    const invalid = allFiles.filter((f) => !/\.(jar|zip)$/i.test(f.name));
    if (invalid.length > 0) {
      showError(
        'Ошибка загрузки файла',
        `Неподдерживаемый формат: ${invalid.map((f) => f.name).join(', ')}. Разрешены только .jar и .zip.`,
      );
    }
    const valid = allFiles.filter((f) => /\.(jar|zip)$/i.test(f.name));
    if (valid.length === 0) return;

    const newMods: ModItem[] = valid.map((f, idx) => {
      const cleanName = f.name.replace(/\.(jar|zip)$/i, '');
      return {
        id: `upload-${Date.now()}-${idx}`,
        name: cleanName,
        author: 'Загруженный файл',
        version: 'custom',
        fileName: f.name,
        category: f.name.endsWith('.zip') ? 'datapack' : 'mod',
        enabled: true,
        sizeKb: Math.max(12, Math.round(f.size / 1024)),
        iconBg: '#272a33',
        iconSymbol: 'box',
      };
    });

    setServers((prev) =>
      prev.map((srv) => {
        if (srv.id !== serverId) return srv;
        const addedFiles: ServerFileItem[] = [...srv.files];
        for (const m of newMods) {
          const folder =
            m.category === 'plugin'
              ? '/plugins'
              : m.category === 'datapack'
                ? '/datapacks'
                : '/mods';
          if (!addedFiles.some((f) => f.type === 'folder' && f.path === folder)) {
            addedFiles.push({
              id: `dir-${folder.slice(1)}-${Date.now()}`,
              name: folder.slice(1),
              path: folder,
              type: 'folder',
              sizeLabel: '—',
              modifiedAt: 'Только что',
            });
          }
          const fullPath = `${folder}/${m.fileName}`;
          if (!addedFiles.some((f) => f.path === fullPath)) {
            addedFiles.push({
              id: `file-${m.id}`,
              name: m.fileName,
              path: fullPath,
              type: 'file',
              sizeLabel: `${m.sizeKb} КБ`,
              modifiedAt: 'Только что',
            });
          }
        }
        const hasNonDatapack = newMods.some((m) => m.category !== 'datapack');
        const nextReasons =
          srv.status === 'running' && hasNonDatapack
            ? Array.from(
                new Set([
                  ...(srv.pendingRestartReasons ?? []),
                  ...newMods.filter((m) => m.category !== 'datapack').map((m) => m.name),
                ]),
              ).slice(-5)
            : srv.pendingRestartReasons;
        return {
          ...srv,
          pendingRestartReasons: nextReasons,
          mods: [...newMods, ...srv.mods],
          files: addedFiles,
        };
      }),
    );
    markStructuralMutation();
    const targetSrv = servers.find((s) => s.id === serverId);
    if (targetSrv?.status === 'running') {
      if (newMods.every((m) => m.category === 'datapack')) {
        void dispatchServerCommand(serverId, 'reload', tabClientId).catch(() => {});
        showToast(`Добавлено датапаков: ${newMods.length} — применено через /reload`);
      } else {
        setRestartPrompt({
          serverId,
          serverName: targetSrv.name,
          title: 'Перезапустите сервер для применения',
          message: `Загружены файлы (${newMods.map((m) => m.name).join(', ')}) на работающий сервер "${targetSrv.name}".`,
        });
      }
    } else {
      showToast(`Добавлено файлов: ${newMods.length}`);
    }
  };

  const handleInstallCatalogMod = (
    serverId: string,
    project: CatalogProject,
    specificVersion?: CatalogProjectVersion,
  ) => {
    const targetSrv = servers.find((s) => s.id === serverId);
    const versionStr = specificVersion?.versionNumber ?? project.version;
    const fileStr = specificVersion?.fileName ?? project.fileName;
    const sizeKb = specificVersion?.sizeKb ?? project.sizeKb;
    const category =
      project.modCategory ??
      (project.tab === 'plugins'
        ? 'plugin'
        : project.tab === 'datapacks'
          ? 'datapack'
          : 'mod');

    const compat = targetSrv
      ? checkModCompatibility(
          targetSrv,
          category,
          specificVersion?.loaders?.length ? specificVersion.loaders : project.loaders,
          specificVersion?.gameVersions?.length ? specificVersion.gameVersions : project.gameVersions,
        )
      : { ok: true, recommendedAction: 'none' as const };

    if (!compat.ok && compat.warning) {
      showError(`Совместимость: ${project.name}`, compat.warning);
    }

    const modItem: ModItem = {
      id: project.id,
      name: project.name,
      author: project.author,
      version: versionStr,
      fileName: fileStr,
      category,
      enabled: true,
      sizeKb,
      iconBg: project.iconBg,
      iconSymbol: 'box',
      iconUrl: project.iconUrl,
      description: project.description,
      sourcePlatform: project.source ?? 'modrinth',
      externalUrl: specificVersion?.externalUrl || project.externalUrl,
      projectSlug: project.slug,
    };

    const dlTask: DownloadTask = {
      id: `dl-mod-${Date.now()}`,
      title: modItem.name,
      subtitle: `${modItem.category === 'plugin' ? 'Плагин' : modItem.category === 'datapack' ? 'Датапак' : 'Мод'} · поиск библиотек...`,
      kind: 'mod',
      iconId: project.iconId || 'anvil',
      status: 'downloading',
      progress: 30,
      createdAt: Date.now(),
      serverId,
    };
    setDownloads((prev) => [dlTask, ...prev]);

    const existingSlugs = (targetSrv?.mods ?? [])
      .map((m) => m.projectSlug ?? '')
      .filter(Boolean);
    const existingFiles = (targetSrv?.mods ?? []).map((m) => m.fileName);

    setServers((prev) =>
      prev.map((srv) => {
        if (srv.id !== serverId) return srv;
        const folder =
          modItem.category === 'plugin'
            ? '/plugins'
            : modItem.category === 'datapack'
              ? '/datapacks'
              : '/mods';
        const nextFiles = [...srv.files];
        if (!nextFiles.some((f) => f.type === 'folder' && f.path === folder)) {
          nextFiles.push({
            id: `dir-${folder.slice(1)}-${Date.now()}`,
            name: folder.slice(1),
            path: folder,
            type: 'folder',
            sizeLabel: '—',
            modifiedAt: 'Только что',
          });
        }
        const fullPath = `${folder}/${fileStr}`;
        if (!nextFiles.some((f) => f.path === fullPath)) {
          nextFiles.push({
            id: `file-${srv.id}-${modItem.id}-${Date.now()}`,
            name: fileStr,
            path: fullPath,
            type: 'file',
            sizeLabel: `${sizeKb} КБ`,
            modifiedAt: 'Только что',
          });
        }

        const nextReasons =
          srv.status === 'running' && modItem.category !== 'datapack'
            ? Array.from(
                new Set([...(srv.pendingRestartReasons ?? []), modItem.name]),
              ).slice(-5)
            : srv.pendingRestartReasons;

        const existingIdx = srv.mods.findIndex(
          (m) => m.name.toLowerCase() === modItem.name.toLowerCase(),
        );
        if (existingIdx !== -1) {
          if (!specificVersion) return { ...srv, files: nextFiles, pendingRestartReasons: nextReasons };
          const nextMods = [...srv.mods];
          nextMods[existingIdx] = {
            ...nextMods[existingIdx],
            version: versionStr,
            fileName: fileStr,
            sizeKb,
            externalUrl: modItem.externalUrl,
          };
          return { ...srv, mods: nextMods, files: nextFiles, pendingRestartReasons: nextReasons };
        }
        return {
          ...srv,
          files: nextFiles,
          pendingRestartReasons: nextReasons,
          mods: [
            { ...modItem, id: `${srv.id}-${modItem.id}-${Date.now()}` },
            ...srv.mods,
          ],
        };
      }),
    );
    markStructuralMutation();
    showToast(`Устанавливается ${modItem.name} и обязательные библиотеки...`);

    void installModToDisk({
      serverId,
      category: modItem.category,
      fileName: fileStr,
      downloadUrl: specificVersion?.downloadUrl || project.downloadUrl,
      projectSource: project.source ?? 'modrinth',
      projectId: project.id,
      mcVersion: targetSrv?.mcVersion,
      loader: targetSrv?.core,
      existingModSlugs: existingSlugs,
      existingFileNames: existingFiles,
    })
      .then((res) => {
        const deps = res.installedDependencies ?? [];
        const depNames = deps.map((d) => d.name);

        if (res.ok) {
          const subtitle =
            deps.length > 0
              ? `${modItem.fileName} + ${deps.length} библ. (${depNames.slice(0, 2).join(', ')})`
              : res.fileName || modItem.fileName;
          setDownloads((prev) =>
            prev.map((d) =>
              d.id === dlTask.id
                ? { ...d, progress: 100, status: 'completed', subtitle }
                : d,
            ),
          );

          if (deps.length > 0 || (res.fileName && res.fileName !== fileStr)) {
            setServers((prev) =>
              prev.map((srv) => {
                if (srv.id !== serverId) return srv;
                const folder =
                  modItem.category === 'plugin'
                    ? '/plugins'
                    : modItem.category === 'datapack'
                      ? '/datapacks'
                      : '/mods';
                const nextFiles = [...srv.files];
                const nextMods = [...srv.mods];

                for (const dep of deps) {
                  const alreadyMod = nextMods.some(
                    (m) =>
                      (dep.slug && m.projectSlug?.toLowerCase() === dep.slug.toLowerCase()) ||
                      m.fileName.toLowerCase() === dep.fileName.toLowerCase() ||
                      m.name.toLowerCase() === dep.name.toLowerCase(),
                  );
                  if (!alreadyMod) {
                    nextMods.unshift({
                      id: `${srv.id}-${dep.id}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                      name: dep.name,
                      author: dep.author,
                      version: dep.version,
                      fileName: dep.fileName,
                      category: modItem.category,
                      enabled: true,
                      sizeKb: Math.max(1, Math.round(dep.sizeBytes / 1024)),
                      iconBg: '#232834',
                      iconSymbol: 'box',
                      iconUrl: dep.iconUrl,
                      description: `Обязательная библиотека для "${modItem.name}" (скачана автоматически).`,
                      sourcePlatform: dep.sourcePlatform,
                      projectSlug: dep.slug,
                      isDependency: true,
                    });
                  }
                  const depPath = `${folder}/${dep.fileName}`;
                  if (!nextFiles.some((f) => f.path === depPath)) {
                    nextFiles.push({
                      id: `file-${srv.id}-${dep.id}-${Date.now()}`,
                      name: dep.fileName,
                      path: depPath,
                      type: 'file',
                      sizeLabel: `${Math.max(1, Math.round(dep.sizeBytes / 1024))} КБ`,
                      modifiedAt: 'Только что',
                    });
                  }
                }
                return { ...srv, mods: nextMods, files: nextFiles };
              }),
            );
            markStructuralMutation();
          }

          if (res.incompatibleWarnings && res.incompatibleWarnings.length > 0) {
            showError(
              `Возможный конфликт: ${modItem.name}`,
              res.incompatibleWarnings.join(' · '),
            );
          }

          const depsText =
            deps.length > 0
              ? ` + автоматически скачано библиотек: ${deps.length} (${depNames.join(', ')})`
              : '';

          if (targetSrv?.status === 'running' && modItem.category === 'datapack') {
            if (!res.autoReloaded) {
              void dispatchServerCommand(serverId, 'reload', tabClientId).catch(() => {});
            }
            showToast(`Датапак ${modItem.name} установлен и применён командой /reload${depsText}`);
          } else if (targetSrv?.status === 'running' || res.requiresRestart) {
            setRestartPrompt({
              serverId,
              serverName: targetSrv?.name ?? serverId,
              title: 'Требуется перезапуск сервера',
              message: `Установлен "${modItem.name}"${depsText}. Сервер запущен — перезапустите его, чтобы новые файлы загрузились.`,
            });
            showToast(`${modItem.name} установлен${depsText}. Требуется перезапуск.`);
          } else {
            showToast(`${modItem.name} установлен${depsText}`);
          }
        } else {
          setDownloads((prev) =>
            prev.map((d) =>
              d.id === dlTask.id
                ? { ...d, status: 'failed', subtitle: res.error || 'Ошибка загрузки файла' }
                : d,
            ),
          );
          showError(
            `Не удалось скачать ${modItem.name}`,
            res.error || 'Проверьте подключение к Modrinth/CurseForge.',
          );
        }
      })
      .catch((err) => {
        setDownloads((prev) =>
          prev.map((d) =>
            d.id === dlTask.id ? { ...d, status: 'failed', subtitle: String(err) } : d,
          ),
        );
      });
  };

  const handleInstallServerPack = (project: CatalogProject) => {
    const existingIds = new Set(servers.map((s) => s.id));
    const created = createServerFromCatalogProject(
      project,
      existingIds,
      nextAvailablePort,
    );

    const dlTask: DownloadTask = {
      id: `dl-srv-${Date.now()}`,
      title: created.name,
      subtitle: `Готовый сервер · ${created.core} ${created.mcVersion}`,
      kind: 'ready_server',
      iconId: created.iconId,
      status: 'downloading',
      progress: 24,
      createdAt: Date.now(),
      serverId: created.id,
    };

    setDownloads((prev) => [dlTask, ...prev]);
    setServers((prev) => [...prev, created]);
    markStructuralMutation();
    void downloadCoreJar({
      serverId: created.id,
      core: created.core,
      mcVersion: created.mcVersion,
      loaderVersion: created.loaderVersion,
    }).catch(() => {});
    showToast(`Готовый сервер "${created.name}" установлен в хаб`);
  };

  const handleSaveFileContent = (
    serverId: string,
    fileId: string,
    content: string,
  ) => {
    setServers((prev) =>
      prev.map((srv) => {
        if (srv.id !== serverId) return srv;
        return {
          ...srv,
          files: srv.files.map((f) =>
            f.id === fileId ? { ...f, content, modifiedAt: 'Только что' } : f,
          ),
        };
      }),
    );
    markStructuralMutation();
    showToast('Файл конфигурации сохранён');
  };

  const handleRepairServer = (serverId: string) => {
    const srv = servers.find((s) => s.id === serverId);
    if (!srv) return;
    const dlTask: DownloadTask = {
      id: `dl-repair-${Date.now()}`,
      title: srv.name,
      subtitle: `Исправление ядра · ${srv.core} ${srv.mcVersion}`,
      kind: 'core_update',
      iconId: srv.iconId,
      status: 'downloading',
      progress: 35,
      createdAt: Date.now(),
      serverId: srv.id,
    };
    setDownloads((prev) => [dlTask, ...prev]);
    markStructuralMutation();
    showToast(`Восстановление файлов сервера "${srv.name}"...`);
  };

  const handleSendCommand = (serverId: string, command: string) => {
    const now = Date.now();
    lastSyncedAtRef.current = now;
    setServers((prev) =>
      prev.map((srv) => {
        if (srv.id !== serverId) return srv;
        const result = executeConsoleCommand(srv, command);
        if (result.clearLogs) {
          return { ...srv, logs: [] };
        }
        if (result.nextStatus === 'restarting') {
          window.setTimeout(() => handleRestartServer(serverId), 50);
        }
        return {
          ...srv,
          status: result.nextStatus ?? srv.status,
          players: result.nextPlayers ?? srv.players,
          bannedPlayers: result.nextBannedPlayers ?? srv.bannedPlayers,
          whitelist: result.nextWhitelist ?? srv.whitelist,
          whitelistEnabled: result.nextWhitelistEnabled ?? srv.whitelistEnabled,
          logs: [...srv.logs, ...result.logsToAdd].slice(-150),
        };
      }),
    );
    void dispatchServerCommand(serverId, command, tabClientId).catch(() => {});
  };

  const handleClearLogs = (serverId: string) => {
    setServers((prev) =>
      prev.map((srv) => (srv.id === serverId ? { ...srv, logs: [] } : srv)),
    );
    markStructuralMutation();
  };

  const nextAvailablePort = useMemo(() => {
    const used = new Set(servers.map((s) => s.port));
    let port = 25565;
    while (used.has(port)) port += 1;
    return port;
  }, [servers]);

  const runningServersCount = useMemo(
    () => servers.filter((s) => s.status === 'running' || s.status === 'restarting').length,
    [servers],
  );

  const miniServerId = useMemo(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('mini');
  }, []);

  const handleOpenMiniWindow = (serverId: string) => {
    if (window.serverForgeDesktop?.openMiniWindow) {
      void window.serverForgeDesktop.openMiniWindow(serverId);
      return;
    }
    const url = `${window.location.origin}/?mini=${encodeURIComponent(serverId)}`;
    window.open(url, `sf-mini-${serverId}`, 'popup=yes,width=920,height=640,resizable=yes');
  };

  if (miniServerId) {
    const miniTarget = servers.find((s) => s.id === miniServerId) ?? null;
    return (
      <div
        data-hub-theme={resolvedTheme}
        style={{ backgroundColor: canvasBg }}
        className="h-dvh w-full overflow-hidden text-slate-100"
      >
        <MiniServerWindow
          server={miniTarget}
          accentColor={accentColor}
          onStart={handleStartServer}
          onStop={handleStopServer}
          onRestart={handleRestartServer}
          onSendCommand={handleSendCommand}
          onClearLogs={handleClearLogs}
          onToggleMod={handleToggleMod}
          onUpdateServer={handleUpdateServer}
          onToast={showToast}
        />
        {toast && (
          <div className="fixed bottom-16 left-1/2 -translate-x-1/2 px-3.5 py-2 rounded-xl bg-[#22262e] border border-[#3a404d] text-white shadow-xl pointer-events-none z-50">
            {toast}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      data-hub-theme={resolvedTheme}
      style={{ backgroundColor: canvasBg }}
      className="h-dvh w-full flex flex-col overflow-hidden text-slate-100"
    >
      <TopBar
        mainView={mainView}
        activeServer={activeServer}
        servers={servers}
        downloads={downloads}
        canGoBack={historyIndex > 0}
        canGoForward={historyIndex < history.length - 1}
        accentColor={accentColor}
        discoverTab={catalogFilters.tab}
        projectCrumb={
          selectedProject
            ? {
                name: selectedProject.name,
                iconUrl: selectedProject.iconUrl,
                iconEmoji: selectedProject.iconEmoji,
                iconBg: selectedProject.iconBg,
              }
            : null
        }
        authorCrumb={
          selectedAuthor ? { name: selectedAuthor.name } : null
        }
        onBack={handleBack}
        onForward={handleForward}
        onBackToDiscover={() => navigateTo('discover')}
        onSelectServer={(id) => navigateTo('server', id)}
        onRestartServer={handleRestartServer}
        onStopServer={handleStopServer}
        onRemoveDownload={(id) =>
          setDownloads((prev) => prev.filter((d) => d.id !== id))
        }
        onClearDownloads={() =>
          setDownloads((prev) => prev.filter((d) => d.status === 'downloading'))
        }
        onOpenMobileConnect={() => setMobileConnectOpen(true)}
        showDownloadButton={showWebDownload}
        onOpenDownloadApp={showWebDownload ? () => setDownloadAppOpen(true) : undefined}
        connectedClients={connectedClients}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <LeftRail
          mainView={mainView}
          servers={servers}
          activeServerId={activeServer?.id ?? ''}
          accentColor={accentColor}
          hostUsername={settings.hostUsername}
          hostAvatarUrl={settings.hostAvatarUrl}
          settingsOpen={settingsModalOpen}
          showAllMonitoringButton={settings.sidebarAllMonitoring ?? true}
          showProfileButton={settings.sidebarProfileButton ?? true}
          maxServersVisible={settings.sidebarMaxServers ?? 20}
          visibleCount={settings.sidebarVisibleCount}
          onChangeVisibleCount={(count) => {
            setSettings((prev) => ({ ...prev, sidebarVisibleCount: count }));
            markStructuralMutation();
          }}
          onChangeView={(view) => navigateTo(view)}
          onSelectServer={(id) => navigateTo('server', id)}
          onStartServer={handleStartServer}
          onStopServer={handleStopServer}
          onOpenFolder={(id) => {
            const target = servers.find((s) => s.id === id);
            navigateTo('server', id);
            setActiveTab('files');
            if (target) showToast(`Открыта папка: ${target.folderPath}`);
          }}
          onOpenIconEditor={(id) => setIconEditorServerId(id)}
          onResetIcon={(id) => {
            handleUpdateServer(id, { customIconUrl: undefined, iconId: 'slate:terminal' });
            showToast('Иконка сервера сброшена');
          }}
          onDuplicateServer={handleDuplicateServer}
          onCreateShortcut={handleCreateShortcut}
          onOpenServerSettings={(id) => {
            setActiveServerId(id);
            setServerSettingsOpen(true);
          }}
          onDeleteServer={handleDeleteServer}
          onOpenCreateModal={() => setCreateModalOpen(true)}
          onOpenSettings={openSettingsModal}
        />

        <main className="flex-1 flex min-w-0 min-h-0 overflow-hidden">
          {mainView === 'home' && (
            <HomeView
              servers={servers}
              customGroups={settings.customGroups ?? []}
              accentColor={accentColor}
              hostUsername={settings.hostUsername}
              onSelectServer={(id) => navigateTo('server', id)}
              onStartServer={handleStartServer}
              onStopServer={handleStopServer}
              onRestartServer={handleRestartServer}
              onCreateShortcut={handleCreateShortcut}
              onOpenCreateModal={() => setCreateModalOpen(true)}
              onUpdateServer={handleUpdateServer}
              onAddGroup={(groupName, initialServerIds = []) => {
                const clean = groupName.trim();
                if (!clean) return;
                setSettings((prev) => {
                  const existing = prev.customGroups ?? [];
                  if (existing.some((g) => g.toLowerCase() === clean.toLowerCase())) return prev;
                  return { ...prev, customGroups: [...existing, clean] };
                });
                if (initialServerIds.length > 0) {
                  const idSet = new Set(initialServerIds);
                  setServers((prev) =>
                    prev.map((srv) => (idSet.has(srv.id) ? { ...srv, groupName: clean } : srv)),
                  );
                }
                markStructuralMutation();
                showToast(`Группа «${clean}» создана`);
              }}
              onRenameGroup={(oldName, newName) => {
                const clean = newName.trim();
                if (!clean || clean === oldName) return;
                setSettings((prev) => {
                  const existing = prev.customGroups ?? [];
                  if (existing.some((g) => g.toLowerCase() === clean.toLowerCase() && g !== oldName)) {
                    return prev;
                  }
                  return {
                    ...prev,
                    customGroups: existing.map((g) => (g === oldName ? clean : g)),
                  };
                });
                setServers((prev) =>
                  prev.map((srv) => (srv.groupName === oldName ? { ...srv, groupName: clean } : srv)),
                );
                markStructuralMutation();
                showToast(`Группа переименована в «${clean}»`);
              }}
              onDeleteGroup={(groupName) => {
                setSettings((prev) => ({
                  ...prev,
                  customGroups: (prev.customGroups ?? []).filter((g) => g !== groupName),
                }));
                setServers((prev) =>
                  prev.map((srv) =>
                    srv.groupName === groupName ? { ...srv, groupName: undefined } : srv,
                  ),
                );
                markStructuralMutation();
                showToast(`Группа «${groupName}» удалена`);
              }}
              onReorderGroups={(nextGroups) => {
                setSettings((prev) => ({ ...prev, customGroups: nextGroups }));
                markStructuralMutation();
              }}
              onAssignServersToGroup={(groupName, serverIds) => {
                const idSet = new Set(serverIds);
                setServers((prev) =>
                  prev.map((srv) => {
                    if (idSet.has(srv.id)) return { ...srv, groupName };
                    if (srv.groupName === groupName) return { ...srv, groupName: undefined };
                    return srv;
                  }),
                );
                markStructuralMutation();
                showToast(`Состав группы «${groupName}» обновлён`);
              }}
              onToast={showToast}
            />
          )}

          {mainView === 'server' && activeServer && (
            <ServerView
              server={activeServer}
              activeTab={activeTab}
              widgets={settings.widgets}
              accentColor={accentColor}
              showFilesTab={settings.featureFilesTab ?? true}
              showWorldsTab={settings.featureWorldsTab ?? true}
              showMonitoringTab={settings.featureMonitoringTab ?? true}
              onChangeTab={setActiveTab}
              onStart={handleStartServer}
              onStop={handleStopServer}
              onRestart={handleRestartServer}
              onOpenSettings={() => setServerSettingsOpen(true)}
              onOpenMiniWindow={handleOpenMiniWindow}
              onOpenDiscover={() => {
                setCatalogFilters((prev) => ({ ...prev, tab: 'mods' }));
                navigateTo('discover');
              }}
              onChangeIcon={(id, iconId) =>
                handleUpdateServer(id, { iconId })
              }
              onDuplicateServer={handleDuplicateServer}
              onExportServer={handleExportServer}
              onCreateShortcut={handleCreateShortcut}
              onDeleteServer={handleDeleteServer}
              onToggleMod={handleToggleMod}
              onDeleteMod={handleDeleteMod}
              onUploadModFiles={handleUploadModFiles}
              onSaveFileContent={handleSaveFileContent}
              onSendCommand={handleSendCommand}
              onClearLogs={handleClearLogs}
              onUpdateServer={handleUpdateServer}
              onToast={showToast}
              onError={showError}
            />
          )}

          {mainView === 'server' && !activeServer && (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-3">
              <h2 className="text-lg font-bold text-white">У вас пока нет серверов</h2>
              <p className="text-sm text-slate-400 max-w-md">
                Создайте свой первый локальный сервер Minecraft с нужной версией Fabric или Paper и запустите его в один клик.
              </p>
              <button
                type="button"
                onClick={() => setCreateModalOpen(true)}
                className="h-10 px-5 rounded-xl font-semibold text-sm text-[#14171a] cursor-pointer"
                style={{ backgroundColor: accentColor }}
              >
                Создать первый сервер
              </button>
            </div>
          )}

          {mainView === 'discover' && (
            <ModCatalogView
              servers={servers}
              activeServer={activeServer}
              filters={catalogFilters}
              onChangeFilters={setCatalogFilters}
              accentColor={accentColor}
              onInstallMod={handleInstallCatalogMod}
              onInstallServerPack={handleInstallServerPack}
              onSelectServer={(id) => navigateTo('server', id)}
              onOpenProject={handleOpenProject}
              onOpenAuthor={handleOpenAuthor}
            />
          )}

          {mainView === 'project' && selectedProject && (
            <ProjectDetailView
              project={selectedProject}
              servers={servers}
              selectedServerId={activeServer?.id ?? servers[0]?.id ?? ''}
              accentColor={accentColor}
              onSelectTargetServer={(id) => setActiveServerId(id)}
              onInstallProject={handleInstallCatalogMod}
              onInstallServerPack={handleInstallServerPack}
              onOpenAuthor={(name, id, src) =>
                handleOpenAuthor(name, id, src)
              }
              onSelectTag={handleSelectCatalogTag}
              onSelectServer={(id) => navigateTo('server', id)}
              onToast={showToast}
            />
          )}

          {mainView === 'author' && selectedAuthor && (
            <AuthorProfileView
              authorName={selectedAuthor.name}
              authorId={selectedAuthor.id}
              sourceHint={selectedAuthor.source}
              knownProjects={catalogSnapshot}
              servers={servers}
              selectedServerId={activeServer?.id ?? servers[0]?.id ?? ''}
              accentColor={accentColor}
              onOpenProject={(p) => handleOpenProject(p)}
              onInstallMod={handleInstallCatalogMod}
              onInstallServerPack={handleInstallServerPack}
              onSelectServer={(id) => navigateTo('server', id)}
              onSelectTag={handleSelectCatalogTag}
              onToast={showToast}
            />
          )}

          {mainView === 'monitoring_all' && (
            <MonitoringAllView
              servers={servers}
              accentColor={accentColor}
              onSelectServer={(id) => navigateTo('server', id)}
              onStart={handleStartServer}
              onRestart={handleRestartServer}
              onStop={handleStopServer}
            />
          )}
        </main>
      </div>

      <CreateServerModal
        open={createModalOpen}
        defaultPort={nextAvailablePort}
        accentColor={accentColor}
        onClose={() => setCreateModalOpen(false)}
        onCreate={handleCreateServer}
        onOpenDiscover={() => navigateTo('discover')}
        onImportPack={(file) => {
          const reader = new FileReader();
          reader.onload = () => {
            try {
              if (file.name.endsWith('.json') && typeof reader.result === 'string') {
                const parsed = JSON.parse(reader.result) as Partial<CreateServerInput>;
                if (parsed.name && parsed.core && parsed.mcVersion) {
                  handleCreateServer({
                    name: parsed.name,
                    description: parsed.description ?? '',
                    core: parsed.core,
                    mcVersion: parsed.mcVersion,
                    loaderVersion: parsed.loaderVersion ?? 'official',
                    ramMb: parsed.ramMb ?? 4096,
                    port: nextAvailablePort,
                    maxPlayers: parsed.maxPlayers ?? 20,
                    iconId: parsed.iconId ?? 'frog',
                    autoStart: false,
                  });
                  return;
                }
              }
              showToast(`Файл "${file.name}" принят — создайте сервер через мастер и загрузите файлы во вкладке «Файлы»`);
            } catch {
              showError('Ошибка импорта', `Не удалось прочитать файл "${file.name}".`);
            }
          };
          reader.readAsText(file);
        }}
      />

      <ServerSettingsModal
        server={activeServer}
        open={serverSettingsOpen}
        accentColor={accentColor}
        onClose={() => setServerSettingsOpen(false)}
        onSave={handleUpdateServer}
        onDuplicate={handleDuplicateServer}
        onRepair={handleRepairServer}
        onDelete={handleDeleteServer}
        onOpenGlobalSettings={() => {
          setServerSettingsOpen(false);
          openSettingsModal('appearance');
        }}
        onToast={showToast}
      />

      <HubSettingsView
        open={settingsModalOpen}
        initialTab={settingsInitialTab}
        settings={settings}
        servers={servers}
        accentColor={accentColor}
        onClose={() => setSettingsModalOpen(false)}
        onUpdateSettings={(next) => {
          setSettings(next);
          markStructuralMutation();
        }}
        onResetSettings={() => {
          setSettings(DEFAULT_HUB_SETTINGS);
          markStructuralMutation();
        }}
        onOpenMobileConnect={() => setMobileConnectOpen(true)}
        onToast={showToast}
      />

      <MobileServersSheet
        open={mobileServersSheetOpen}
        servers={servers}
        activeServerId={activeServer?.id ?? ''}
        accentColor={accentColor}
        hostUsername={settings.hostUsername}
        hostAvatarUrl={settings.hostAvatarUrl}
        onClose={() => setMobileServersSheetOpen(false)}
        onSelectServer={(id) => navigateTo('server', id)}
        onStartServer={handleStartServer}
        onStopServer={handleStopServer}
        onOpenCreateModal={() => setCreateModalOpen(true)}
        onOpenMobileConnect={() => setMobileConnectOpen(true)}
        onOpenSettings={openSettingsModal}
      />

      <MobileConnectModal
        open={mobileConnectOpen}
        accentColor={accentColor}
        connectedClients={connectedClients}
        onClose={() => setMobileConnectOpen(false)}
        onToast={showToast}
      />

      {import.meta.env.VITE_ELECTRON_BUILD !== 'true' && !isElectronApp && (
        <DownloadAppModal
          open={downloadAppOpen}
          accentColor={accentColor}
          onClose={() => setDownloadAppOpen(false)}
          onToast={showToast}
        />
      )}

      <MobileBottomNav
        mainView={mainView}
        sheetsOpen={mobileServersSheetOpen}
        accentColor={accentColor}
        runningCount={runningServersCount}
        onSelectActiveServer={() => {
          setMobileServersSheetOpen(false);
          navigateTo('server', activeServer?.id);
        }}
        onOpenMonitoring={() => {
          setMobileServersSheetOpen(false);
          navigateTo('monitoring_all');
        }}
        onOpenDiscover={() => {
          setMobileServersSheetOpen(false);
          navigateTo('discover');
        }}
        onOpenServersSheet={() => setMobileServersSheetOpen((v) => !v)}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-[76px] md:bottom-4 left-1/2 -translate-x-1/2 max-w-[calc(100vw-24px)] px-4 py-2 rounded-xl bg-[#242832] border border-[#3a404f] text-xs font-medium text-white shadow-2xl z-50 text-center"
        >
          {toast}
        </div>
      )}

      {eulaModalServerId && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Соглашение Minecraft EULA"
        >
          <div className="w-full max-w-md bg-[#1a1c21] border border-[#2f333e] rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#282c35] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 shrink-0" style={{ color: accentColor }} />
                <h2 className="text-base font-bold text-white">Согласие с Minecraft EULA</h2>
              </div>
              <button
                type="button"
                onClick={() => handleConfirmEula(false)}
                aria-label="Закрыть окно EULA"
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-[#2a2e38] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs text-slate-300 leading-relaxed">
              <p>
                В файле <code className="px-1.5 py-0.5 rounded bg-[#252830] text-slate-100">eula.txt</code> сейчас установлено значение{' '}
                <code className="px-1.5 py-0.5 rounded bg-[#252830] text-amber-300">eula=false</code>.
              </p>
              <p>
                Вы соглашаетесь с условиями лицензионного соглашения Minecraft (Mojang Studios EULA), чтобы запустить этот сервер?
              </p>
            </div>
            <div className="px-5 py-3.5 border-t border-[#282c35] flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => handleConfirmEula(false)}
                className="h-9 px-4 rounded-xl bg-[#272b34] hover:bg-[#323743] text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Нет
              </button>
              <button
                type="button"
                onClick={() => handleConfirmEula(true)}
                className="h-9 px-5 rounded-xl text-xs font-bold text-[#14171a] cursor-pointer"
                style={{ backgroundColor: accentColor }}
              >
                Да, согласен
              </button>
            </div>
          </div>
        </div>
      )}

      {javaErrorModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Требуется установка Java"
        >
          <div className="w-full max-w-lg bg-[#1a1c21] border border-amber-500/40 rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#282c35] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
                <h2 className="text-base font-bold text-white">
                  Требуется Java {javaErrorModal.requiredJavaMajor}
                </h2>
              </div>
              <button
                type="button"
                disabled={javaInstalling}
                onClick={() => {
                  setJavaErrorModal(null);
                  setJavaInstallMsg(null);
                }}
                aria-label="Закрыть окно ошибки Java"
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-[#2a2e38] cursor-pointer disabled:opacity-40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-xs text-slate-300">
                Обнаружена несовместимая или отсутствующая версия Java
                {javaErrorModal.currentJavaMajor
                  ? ` (сейчас установлена Java ${javaErrorModal.currentJavaMajor}, требуется Java ${javaErrorModal.requiredJavaMajor})`
                  : ''}.
              </p>
              <pre className="p-3 rounded-xl bg-[#111317] border border-[#2a2e38] text-[11px] font-mono text-rose-300 whitespace-pre-wrap break-words max-h-44 overflow-y-auto">
                {javaErrorModal.errorText}
              </pre>
              {javaInstallMsg && (
                <div className="px-3 py-2 rounded-lg bg-[#22262f] border border-[#323846] text-xs text-slate-200 flex items-center gap-2">
                  {javaInstalling && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
                  <span>{javaInstallMsg}</span>
                </div>
              )}
            </div>
            <div className="px-5 py-3.5 border-t border-[#282c35] flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={javaInstalling}
                onClick={() => {
                  setJavaErrorModal(null);
                  setJavaInstallMsg(null);
                }}
                className="h-9 px-4 rounded-xl bg-[#272b34] hover:bg-[#323743] text-xs font-semibold text-slate-200 cursor-pointer disabled:opacity-40"
              >
                Закрыть
              </button>
              <button
                type="button"
                disabled={javaInstalling}
                onClick={() => void handleInstallJavaFromModal()}
                className="h-9 px-5 rounded-xl text-xs font-bold text-[#14171a] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                style={{ backgroundColor: accentColor }}
              >
                {javaInstalling ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>{javaInstalling ? 'Установка...' : `Установить Java ${javaErrorModal.requiredJavaMajor}`}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {restartPrompt && (
        <div
          data-testid="restart-prompt-card"
          className="fixed bottom-16 right-4 z-50 w-[min(360px,calc(100vw-2rem))] bg-[#1e2128] border border-amber-500/50 rounded-2xl shadow-2xl p-4 flex flex-col gap-2.5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-amber-300 font-bold text-xs">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{restartPrompt.title}</span>
            </div>
            <button
              type="button"
              onClick={() => setRestartPrompt(null)}
              aria-label="Закрыть напоминание о перезапуске"
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">{restartPrompt.message}</p>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setRestartPrompt(null)}
              className="h-8 px-3 rounded-lg bg-[#2a2e38] hover:bg-[#353a47] text-xs font-semibold text-slate-200 cursor-pointer"
            >
              Позже
            </button>
            <button
              type="button"
              onClick={() => {
                const sid = restartPrompt.serverId;
                setRestartPrompt(null);
                handleRestartServer(sid);
              }}
              className="h-8 px-3.5 rounded-lg text-xs font-bold text-[#14171a] cursor-pointer"
              style={{ backgroundColor: accentColor }}
            >
              Перезапустить сейчас
            </button>
          </div>
        </div>
      )}

      {iconEditorServerId && (() => {
        const iconSrv = servers.find((s) => s.id === iconEditorServerId);
        if (!iconSrv) return null;
        return (
          <IconEditorModal
            open
            initialIconId={iconSrv.iconId}
            serverName={iconSrv.name}
            accentColor={accentColor}
            onClose={() => setIconEditorServerId(null)}
            onSave={(newIconId) => {
              handleUpdateServer(iconSrv.id, {
                iconId: newIconId,
                customIconUrl: undefined,
              });
              setIconEditorServerId(null);
            }}
          />
        );
      })()}

      <OfflineIndicator />
      <ErrorToastStack errors={errors} onDismiss={dismissError} />
    </div>
  );
}
