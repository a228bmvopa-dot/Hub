import type {
  DownloadTask,
  HubSettings,
  ServerInstance,
} from '../types/server';
import { formatTimeStamp } from './serverLogic';

export type ServerPowerAction = 'start' | 'stop' | 'restart';

export interface HubSyncState {
  servers: ServerInstance[];
  downloads: DownloadTask[];
  settings: HubSettings;
  updatedAt: number;
  lastSourceClientId?: string;
}

export interface HubNetworkInfo {
  origin: string;
  appUrl: string;
  lanUrls: string[];
  radminIps?: string[];
  playitAvailable?: boolean;
  connectedClients: number;
}

export interface JavaStatusInfo {
  found: boolean;
  path: string | null;
  versionString: string | null;
  majorVersion: number | null;
  source: 'system' | 'managed' | 'none';
  installedManagedVersions: number[];
}

export interface ServerDiskFileEntry {
  name: string;
  path: string;
  type: 'file' | 'folder';
  sizeBytes: number;
  sizeLabel: string;
  modifiedAt: string;
}

export interface ServerPowerActionResult {
  ok: boolean;
  servers: ServerInstance[];
  error?: {
    title: string;
    message: string;
  };
}

export function applyServerPowerAction(
  servers: ServerInstance[],
  serverId: string,
  action: ServerPowerAction,
  now = Date.now(),
): ServerPowerActionResult {
  const target = servers.find((s) => s.id === serverId);
  if (!target) {
    return {
      ok: false,
      servers,
      error: {
        title: 'Сервер не найден',
        message: `Сервер "${serverId}" отсутствует в списке.`,
      },
    };
  }

  const ts = formatTimeStamp(new Date(now));

  if (action === 'start') {
    const conflict = servers.find(
      (s) => s.id !== serverId && s.status === 'running' && s.port === target.port,
    );
    if (conflict) {
      return {
        ok: false,
        servers,
        error: {
          title: 'Ошибка запуска сервера',
          message: `Порт :${target.port} уже занят активным сервером "${conflict.name}". Измените порт в настройках.`,
        },
      };
    }

    const nextServers = servers.map((srv) => {
      if (srv.id !== serverId) return srv;
      return {
        ...srv,
        status: 'running' as const,
        lastRunAt: now,
        uptimeSeconds: 0,
        pendingRestartReasons: [],
        logs: [
          ...srv.logs,
          {
            id: `start-${now}-1`,
            timestamp: ts,
            level: 'INFO' as const,
            source: 'ServerMain',
            message: `Запуск ядра ${srv.core} ${srv.mcVersion} (${srv.loaderVersion}) на порту ${srv.port}...`,
          },
          {
            id: `start-${now}-2`,
            timestamp: ts,
            level: 'INFO' as const,
            source: 'ServerMain',
            message: `Сервер "${srv.name}" успешно запущен! Локальный адрес: 127.0.0.1:${srv.port}`,
          },
        ].slice(-150),
      };
    });

    return { ok: true, servers: nextServers };
  }

  if (action === 'stop') {
    const nextServers = servers.map((srv) => {
      if (srv.id !== serverId) return srv;
      return {
        ...srv,
        status: 'stopped' as const,
        uptimeSeconds: 0,
        pendingRestartReasons: [],
        players: [],
        logs: [
          ...srv.logs,
          {
            id: `stop-${now}`,
            timestamp: ts,
            level: 'INFO' as const,
            source: 'ServerMain',
            message: `Сервер "${srv.name}" остановлен, миры сохранены.`,
          },
        ].slice(-150),
      };
    });

    return { ok: true, servers: nextServers };
  }

  // restart
  const nextServers = servers.map((srv) => {
    if (srv.id !== serverId) return srv;
    return {
      ...srv,
      status: 'restarting' as const,
      logs: [
        ...srv.logs,
        {
          id: `restart-1-${now}`,
          timestamp: ts,
          level: 'INFO' as const,
          source: 'ServerForge',
          message: 'Выполняется быстрый перезапуск сервера...',
        },
      ].slice(-150),
    };
  });

  return { ok: true, servers: nextServers };
}

export function completeServerRestart(
  servers: ServerInstance[],
  serverId: string,
  now = Date.now(),
): ServerInstance[] {
  const doneTs = formatTimeStamp(new Date(now));
  return servers.map((srv) => {
    if (srv.id !== serverId) return srv;
    return {
      ...srv,
      status: 'running' as const,
      uptimeSeconds: 0,
      lastRunAt: now,
      pendingRestartReasons: [],
      logs: [
        ...srv.logs,
        {
          id: `restart-2-${now}`,
          timestamp: doneTs,
          level: 'INFO' as const,
          source: 'ServerMain',
          message: `Сервер "${srv.name}" перезапущен и снова принимает подключения.`,
        },
      ].slice(-150),
    };
  });
}

export function shouldAcceptIncomingState(
  currentUpdatedAt: number,
  incomingUpdatedAt: number,
  incomingClientId: string | undefined,
  selfClientId: string,
): boolean {
  if (!Number.isFinite(incomingUpdatedAt) || incomingUpdatedAt <= 0) {
    return false;
  }
  if (incomingClientId && incomingClientId === selfClientId) {
    return false;
  }
  return incomingUpdatedAt > currentUpdatedAt;
}

export function getTabClientId(): string {
  const key = 'serverforge_tab_client_id_v1';
  try {
    const existing = window.sessionStorage.getItem(key);
    if (existing) return existing;
    const generated = `client-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    window.sessionStorage.setItem(key, generated);
    return generated;
  } catch {
    return `client-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }
}

export async function fetchHubState(): Promise<{
  state: HubSyncState | null;
  connectedClients: number;
}> {
  const res = await fetch('/api/hub/state');
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as {
    state: HubSyncState | null;
    connectedClients: number;
  };
}

export async function pushHubState(
  state: Omit<HubSyncState, 'lastSourceClientId'>,
  clientId: string,
): Promise<HubSyncState | null> {
  const res = await fetch('/api/hub/state', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ state, clientId }),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { state?: HubSyncState };
  return data.state ?? null;
}

export async function dispatchServerAction(
  serverId: string,
  action: ServerPowerAction,
  clientId: string,
): Promise<{
  ok: boolean;
  state?: HubSyncState;
  error?: { title: string; message: string };
}> {
  const res = await fetch(`/api/hub/servers/${encodeURIComponent(serverId)}/action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, clientId }),
  });
  const data = (await res.json()) as {
    ok?: boolean;
    state?: HubSyncState;
    error?: { title: string; message: string };
  };
  if (!res.ok) {
    return {
      ok: false,
      error: data.error ?? {
        title: 'Ошибка управления сервером',
        message: 'Не удалось выполнить действие с сервером.',
      },
    };
  }
  return { ok: true, state: data.state };
}

export async function dispatchServerCommand(
  serverId: string,
  command: string,
  clientId: string,
): Promise<{ ok: boolean; state?: HubSyncState }> {
  const res = await fetch(`/api/hub/servers/${encodeURIComponent(serverId)}/command`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ command, clientId }),
  });
  if (!res.ok) return { ok: false };
  const data = (await res.json()) as { state?: HubSyncState };
  return { ok: true, state: data.state };
}

export async function fetchHubNetworkInfo(): Promise<HubNetworkInfo> {
  const res = await fetch('/api/hub/network-info');
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as HubNetworkInfo;
}

export async function fetchMinecraftVersions(): Promise<{ versions: string[]; live: boolean }> {
  const res = await fetch('/api/minecraft/versions');
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as { versions: string[]; live: boolean };
}

export async function checkJavaStatus(requiredMajor?: number): Promise<JavaStatusInfo> {
  const q = requiredMajor ? `?required=${encodeURIComponent(String(requiredMajor))}` : '';
  const res = await fetch(`/api/java/status${q}`);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as JavaStatusInfo;
}

export async function installJavaRuntime(majorVersion: number): Promise<{
  ok: boolean;
  javaPath?: string;
  majorVersion?: number;
  message?: string;
  error?: string;
}> {
  const res = await fetch('/api/java/install', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ majorVersion }),
  });
  return (await res.json()) as {
    ok: boolean;
    javaPath?: string;
    majorVersion?: number;
    message?: string;
    error?: string;
  };
}

export async function downloadCoreJar(params: {
  serverId: string;
  core: string;
  mcVersion: string;
  loaderVersion?: string;
}): Promise<{
  ok: boolean;
  path?: string;
  sizeBytes?: number;
  cached?: boolean;
  error?: string;
}> {
  const res = await fetch('/api/cores/download', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return (await res.json()) as {
    ok: boolean;
    path?: string;
    sizeBytes?: number;
    cached?: boolean;
    error?: string;
  };
}

export async function launchPlayitTunnel(port: number): Promise<{ ok: boolean; message: string; address?: string }> {
  const res = await fetch('/api/hub/playit/launch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ port }),
  });
  return (await res.json()) as { ok: boolean; message: string; address?: string };
}

export async function fetchServerDiskFiles(
  serverId: string,
  subPath: string,
): Promise<{ path: string; entries: ServerDiskFileEntry[]; exists: boolean }> {
  const res = await fetch(
    `/api/hub/servers/${encodeURIComponent(serverId)}/files?path=${encodeURIComponent(subPath)}`,
  );
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as { path: string; entries: ServerDiskFileEntry[]; exists: boolean };
}

export async function uploadServerDiskFile(
  serverId: string,
  subPath: string,
  fileName: string,
  contentBase64: string,
): Promise<{ ok: boolean; path?: string; error?: string }> {
  const res = await fetch(
    `/api/hub/servers/${encodeURIComponent(serverId)}/files`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: subPath, fileName, contentBase64 }),
    },
  );
  return (await res.json()) as { ok: boolean; path?: string; error?: string };
}

export async function deleteServerDiskFile(
  serverId: string,
  targetPath: string,
): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch(
    `/api/hub/servers/${encodeURIComponent(serverId)}/files?path=${encodeURIComponent(targetPath)}`,
    { method: 'DELETE' },
  );
  return (await res.json()) as { ok: boolean; error?: string };
}

export interface HostResourcesInfo {
  cpuPct: number;
  cpuCores: number;
  ramUsedMb: number;
  ramTotalMb: number;
  ramPct: number;
  diskFreeGb: number;
  diskTotalGb: number;
  platform: string;
  arch: string;
  hostname: string;
  uptimeSec: number;
  activeJavaProcesses: number;
  runningServerIds: string[];
}

export interface ServerPortStatus {
  port: number;
  listening: boolean;
  managedProcessRunning: boolean;
  checkedAt: number;
}

export async function fetchLoaderVersions(
  core: string,
  mcVersion: string,
): Promise<{ versions: string[]; live: boolean }> {
  const res = await fetch(
    `/api/minecraft/loaders?core=${encodeURIComponent(core)}&mcVersion=${encodeURIComponent(mcVersion)}`,
  );
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as { versions: string[]; live: boolean };
}

export async function fetchHostResources(): Promise<HostResourcesInfo> {
  const res = await fetch('/api/hub/resources');
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as HostResourcesInfo;
}

export async function fetchServerPortStatus(serverId: string): Promise<ServerPortStatus> {
  const res = await fetch(`/api/hub/servers/${encodeURIComponent(serverId)}/port-status`);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as ServerPortStatus;
}

export async function syncServerAccessFiles(serverId: string): Promise<{
  ok: boolean;
  writtenFiles?: string[];
  reloadedLive?: boolean;
  error?: string;
}> {
  const res = await fetch(`/api/hub/servers/${encodeURIComponent(serverId)}/sync-access`, {
    method: 'POST',
  });
  return (await res.json()) as {
    ok: boolean;
    writtenFiles?: string[];
    reloadedLive?: boolean;
    error?: string;
  };
}

export interface InstalledDependencyInfo {
  id: string;
  name: string;
  slug?: string;
  author: string;
  version: string;
  fileName: string;
  sizeBytes: number;
  iconUrl?: string;
  sourcePlatform: 'modrinth' | 'curseforge';
}

export interface InstallModResult {
  ok: boolean;
  path?: string;
  fileName?: string;
  sizeBytes?: number;
  skipped?: boolean;
  installedDependencies?: InstalledDependencyInfo[];
  skippedDependencies?: string[];
  incompatibleWarnings?: string[];
  requiresRestart?: boolean;
  autoReloaded?: boolean;
  error?: string;
}

export async function installModToDisk(params: {
  serverId: string;
  category: 'mod' | 'plugin' | 'datapack';
  fileName: string;
  downloadUrl?: string;
  projectSource?: 'modrinth' | 'curseforge';
  projectId?: string;
  mcVersion?: string;
  loader?: string;
  existingModSlugs?: string[];
  existingFileNames?: string[];
}): Promise<InstallModResult> {
  const res = await fetch(
    `/api/hub/servers/${encodeURIComponent(params.serverId)}/install-mod`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    },
  );
  return (await res.json()) as InstallModResult;
}

export async function deleteModFromDisk(params: {
  serverId: string;
  fileName: string;
  category: 'mod' | 'plugin' | 'datapack';
}): Promise<{ ok: boolean; deleted: boolean }> {
  try {
    const res = await fetch(
      `/api/hub/servers/${encodeURIComponent(params.serverId)}/delete-mod`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName: params.fileName, category: params.category }),
      },
    );
    if (!res.ok) return { ok: false, deleted: false };
    return (await res.json()) as { ok: boolean; deleted: boolean };
  } catch {
    return { ok: false, deleted: false };
  }
}
