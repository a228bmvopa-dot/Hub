import 'dotenv/config';
import express from 'express';
import { spawn, execFile, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import AdmZip from 'adm-zip';
import { APP_CHANGELOG, APP_RELEASE_DATE, APP_VERSION } from './src/utils/appVersion.ts';
import type {
  CatalogAuthorProfile,
  CatalogProject,
  CatalogProjectDetails,
  CatalogProjectVersion,
  CatalogTab,
  CatalogTeamMember,
  LogEntry,
  ServerCore,
} from './src/types/server.ts';
import {
  createInitialServers,
  DEFAULT_HUB_SETTINGS,
  INITIAL_DOWNLOAD_HISTORY,
} from './src/data/seedData.ts';
import {
  applyServerPowerAction,
  completeServerRestart,
  type HubSyncState,
  type ServerPowerAction,
} from './src/utils/hubSync.ts';
import {
  buildJvmLaunchArgs,
  compareMinecraftVersionsDesc,
  CORE_LOADERS,
  executeConsoleCommand,
  formatTimeStamp,
  isJavaMajorCompatible,
  MINECRAFT_VERSIONS,
  requiredJavaMajorForMcVersion,
  syncServerPropertiesFile,
} from './src/utils/serverLogic.ts';
import {
  formatCompactRu,
  formatRelativeDaysRu,
  mapCategoriesToRu,
  mapLoaders,
  mapModrinthEnvironment,
  mapShaderLoaders,
  modrinthHitToCatalogProject,
  modrinthTypeToTab,
  RU_TO_MODRINTH_CATEGORY,
  tabToModrinthType,
  type RawModrinthHit,
} from './src/utils/catalogAdapters.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const USER_AGENT = 'ServerForgeHub/1.1 (local-server-hub)';
const LEGACY_HUB_STATE_FILE = path.resolve(__dirname, '.serverforge-hub-state.json');
const DATA_DIR = process.env.SERVERFORGE_DATA_DIR
  ? path.resolve(process.env.SERVERFORGE_DATA_DIR)
  : path.join(os.homedir(), '.serverforge-hub');
const HUB_STATE_FILE = path.join(DATA_DIR, 'hub-state.json');
const CORES_CACHE_DIR = path.join(DATA_DIR, 'cache', 'cores');
const SERVERS_DIR = path.join(DATA_DIR, 'servers');
const RUNTIMES_DIR = path.join(DATA_DIR, 'runtimes');
const CF_KEYLESS_BASE = 'https://api.curse.tools/v1/cf';

function ensureDir(dirPath: string) {
  try {
    fs.mkdirSync(dirPath, { recursive: true });
  } catch {
    // ignore in read-only environments
  }
}

const LOGS_DIR = path.join(DATA_DIR, 'logs');
const DIAGNOSTICS_LOG_FILE = path.join(LOGS_DIR, 'app-diagnostics.log');
ensureDir(DATA_DIR);
ensureDir(CORES_CACHE_DIR);
ensureDir(SERVERS_DIR);
ensureDir(RUNTIMES_DIR);
ensureDir(LOGS_DIR);

type DiagnosticEntry = { at: string; level: 'INFO' | 'WARN' | 'ERROR'; area: string; message: string };
const appDiagnosticsLog: DiagnosticEntry[] = [];

function loadPersistedDiagnostics() {
  try {
    if (!fs.existsSync(DIAGNOSTICS_LOG_FILE)) return;
    const raw = fs.readFileSync(DIAGNOSTICS_LOG_FILE, 'utf8');
    const lines = raw.split(/\r?\n/).filter(Boolean).slice(-300);
    for (const line of lines) {
      const m = line.match(/^\[([^\]]+)\]\s+\[([A-Z]+)\/([^\]]+)\]\s*(.*)$/);
      if (m) {
        const lvl = m[2] === 'ERROR' || m[2] === 'WARN' ? m[2] : 'INFO';
        appDiagnosticsLog.push({ at: m[1], level: lvl, area: m[3], message: m[4] });
      }
    }
  } catch {
    // ignore read failure
  }
}

function appendDiagnosticToDisk(entry: DiagnosticEntry) {
  try {
    ensureDir(LOGS_DIR);
    try {
      const st = fs.statSync(DIAGNOSTICS_LOG_FILE);
      if (st.size > 512 * 1024) {
        const rotated = DIAGNOSTICS_LOG_FILE + '.prev';
        try {
          if (fs.existsSync(rotated)) fs.unlinkSync(rotated);
        } catch {
          // ignore
        }
        fs.renameSync(DIAGNOSTICS_LOG_FILE, rotated);
      }
    } catch {
      // file does not exist yet
    }
    const line = `[${entry.at}] [${entry.level}/${entry.area}] ${entry.message.replace(/\r?\n/g, ' | ')}\n`;
    fs.appendFileSync(DIAGNOSTICS_LOG_FILE, line, 'utf8');
  } catch {
    // ignore write failure in read-only env
  }
}

loadPersistedDiagnostics();

function recordDiagnostic(level: 'INFO' | 'WARN' | 'ERROR', area: string, message: string) {
  const entry: DiagnosticEntry = {
    at: new Date().toISOString(),
    level,
    area,
    message: String(message).slice(0, 1200),
  };
  appDiagnosticsLog.push(entry);
  if (appDiagnosticsLog.length > 500) {
    appDiagnosticsLog.splice(0, appDiagnosticsLog.length - 500);
  }
  appendDiagnosticToDisk(entry);
}

process.on('uncaughtException', (err) => {
  recordDiagnostic('ERROR', 'UncaughtException', err?.stack || String(err));
});
process.on('unhandledRejection', (reason) => {
  const msg = reason instanceof Error ? reason.stack || reason.message : String(reason);
  recordDiagnostic('ERROR', 'UnhandledRejection', msg);
});

recordDiagnostic('INFO', 'Server', `Backend started (node ${process.version}, ${process.platform}/${process.arch})`);

const CLASS_FILE_TO_JAVA: Record<number, number> = {
  52: 8,
  55: 11,
  61: 17,
  65: 21,
  69: 25,
};

function classVersionToJavaMajor(classVer: number): number {
  const major = Math.floor(classVer);
  if (CLASS_FILE_TO_JAVA[major]) return CLASS_FILE_TO_JAVA[major];
  if (major >= 45) return major - 44;
  return 21;
}

function getServerDir(serverId: string): string {
  const safe = serverId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const dir = path.join(SERVERS_DIR, safe);
  ensureDir(dir);
  return dir;
}

function resolveSafeServerPath(serverId: string, relPath: string): { root: string; full: string; normalized: string } {
  const root = path.resolve(getServerDir(serverId));
  const cleaned = String(relPath || '/')
    .replace(/\\/g, '/')
    .replace(/^\/+/, '');
  const full = path.resolve(root, cleaned);
  if (full !== root && !full.startsWith(root + path.sep)) {
    throw new Error('Path escapes server root');
  }
  const normalized = full === root ? '/' : '/' + path.relative(root, full).replace(/\\/g, '/');
  return { root, full, normalized };
}

function formatBytesLabel(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function parseJavaMajor(output: string): { versionString: string | null; majorVersion: number | null } {
  const match = output.match(/version\s+"([^"]+)"/i);
  const versionString = match ? match[1] : null;
  if (!versionString) return { versionString: null, majorVersion: null };
  if (versionString.startsWith('1.')) {
    const second = Number(versionString.split('.')[1]);
    return { versionString, majorVersion: Number.isFinite(second) ? second : null };
  }
  const first = Number(versionString.split(/[._-]/)[0]);
  return { versionString, majorVersion: Number.isFinite(first) ? first : null };
}

function probeJavaBinary(binPath: string): Promise<{ found: boolean; versionString: string | null; majorVersion: number | null }> {
  return new Promise((resolve) => {
    execFile(binPath, ['-version'], { timeout: 4000 }, (err, stdout, stderr) => {
      if (err) {
        resolve({ found: false, versionString: null, majorVersion: null });
        return;
      }
      const parsed = parseJavaMajor(`${stdout}\n${stderr}`);
      resolve({ found: Boolean(parsed.majorVersion), ...parsed });
    });
  });
}

function findManagedJavaBinaries(): { major: number; bin: string }[] {
  const results: { major: number; bin: string }[] = [];
  const exeName = process.platform === 'win32' ? 'java.exe' : 'java';
  try {
    const entries = fs.readdirSync(RUNTIMES_DIR, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const m = entry.name.match(/^java-(\d+)$/);
      if (!m) continue;
      const major = Number(m[1]);
      const baseDir = path.join(RUNTIMES_DIR, entry.name);
      const candidates = [
        path.join(baseDir, 'bin', exeName),
        ...fs.readdirSync(baseDir).map((sub) => path.join(baseDir, sub, 'bin', exeName)),
        ...fs.readdirSync(baseDir).map((sub) => path.join(baseDir, sub, 'Contents', 'Home', 'bin', exeName)),
      ];
      const found = candidates.find((c) => fs.existsSync(c));
      if (found) results.push({ major, bin: found });
    }
  } catch {
    // ignore
  }
  return results.sort((a, b) => b.major - a.major);
}

async function resolveBestJava(requiredMajor?: number): Promise<{
  found: boolean;
  path: string | null;
  versionString: string | null;
  majorVersion: number | null;
  source: 'system' | 'managed' | 'none';
  installedManagedVersions: number[];
}> {
  const managed = findManagedJavaBinaries();
  const installedManagedVersions = managed.map((m) => m.major);
  if (requiredMajor) {
    const compatManaged = managed.find((m) => isJavaMajorCompatible(m.major, requiredMajor));
    if (compatManaged) {
      const probed = await probeJavaBinary(compatManaged.bin);
      if (probed.found && isJavaMajorCompatible(probed.majorVersion, requiredMajor)) {
        return {
          found: true,
          path: compatManaged.bin,
          versionString: probed.versionString,
          majorVersion: probed.majorVersion,
          source: 'managed',
          installedManagedVersions,
        };
      }
    }
  }

  const sysProbe = await probeJavaBinary('java');
  if (sysProbe.found && (!requiredMajor || isJavaMajorCompatible(sysProbe.majorVersion, requiredMajor))) {
    return {
      found: true,
      path: 'java',
      versionString: sysProbe.versionString,
      majorVersion: sysProbe.majorVersion,
      source: 'system',
      installedManagedVersions,
    };
  }

  if (managed.length > 0) {
    const top = managed[0];
    const probed = await probeJavaBinary(top.bin);
    if (probed.found) {
      return {
        found: true,
        path: top.bin,
        versionString: probed.versionString,
        majorVersion: probed.majorVersion,
        source: 'managed',
        installedManagedVersions,
      };
    }
  }

  if (sysProbe.found) {
    return {
      found: true,
      path: 'java',
      versionString: sysProbe.versionString,
      majorVersion: sysProbe.majorVersion,
      source: 'system',
      installedManagedVersions,
    };
  }

  return {
    found: false,
    path: null,
    versionString: null,
    majorVersion: null,
    source: 'none',
    installedManagedVersions,
  };
}

const inFlightDownloads = new Map<string, Promise<number>>();

async function downloadFileToPath(url: string, destPath: string): Promise<number> {
  const resolvedDest = path.resolve(destPath);
  const existing = inFlightDownloads.get(resolvedDest);
  if (existing) {
    return existing;
  }

  const task = (async () => {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      redirect: 'follow',
    });
    if (!res.ok || !res.body) {
      throw new Error(`Ошибка скачивания (HTTP ${res.status})`);
    }
    ensureDir(path.dirname(resolvedDest));
    const tempPath = `${resolvedDest}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.part`;
    try {
      const writer = fs.createWriteStream(tempPath);
      await pipeline(Readable.fromWeb(res.body as never), writer);
      const tmpStat = fs.statSync(tempPath);
      if (tmpStat.size <= 0) {
        throw new Error('Сервер вернул пустой файл (0 байт)');
      }
      fs.renameSync(tempPath, resolvedDest);
      return tmpStat.size;
    } catch (err) {
      try {
        if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
      } catch {
        // ignore cleanup error
      }
      throw err;
    }
  })();

  inFlightDownloads.set(resolvedDest, task);
  try {
    return await task;
  } finally {
    if (inFlightDownloads.get(resolvedDest) === task) {
      inFlightDownloads.delete(resolvedDest);
    }
  }
}

async function resolveMojangVanillaServerUrl(mcVersion: string): Promise<string> {
  const manifest = await fetchJsonWithTimeout<{
    versions: { id: string; url: string }[];
  }>('https://launchermeta.mojang.com/mc/game/version_manifest_v2.json', {}, 10000);
  const match = manifest.versions.find((v) => v.id === mcVersion);
  if (!match) throw new Error(`Версия Vanilla ${mcVersion} не найдена в манифесте Mojang`);
  const meta = await fetchJsonWithTimeout<{
    downloads?: { server?: { url: string } };
  }>(match.url, {}, 10000);
  const url = meta.downloads?.server?.url ?? '';
  if (!url) throw new Error(`Для версии ${mcVersion} нет официального server.jar`);
  return url;
}

async function ensureFabricVanillaJar(mcVersion: string, serverDir: string): Promise<{ path: string; sizeBytes: number }> {
  const cachedVanilla = path.join(
    CORES_CACHE_DIR,
    `vanilla-${mcVersion}-official.jar`.replace(/[^a-zA-Z0-9._-]/g, '_'),
  );
  const targetVanilla = path.join(serverDir, 'vanilla-server.jar');
  let sizeBytes = 0;

  if (fs.existsSync(cachedVanilla) && fs.statSync(cachedVanilla).size > 1_000_000) {
    sizeBytes = fs.statSync(cachedVanilla).size;
  } else {
    const vanillaUrl = await resolveMojangVanillaServerUrl(mcVersion);
    sizeBytes = await downloadFileToPath(vanillaUrl, cachedVanilla);
  }

  ensureDir(serverDir);
  if (!fs.existsSync(targetVanilla) || fs.statSync(targetVanilla).size !== sizeBytes) {
    fs.copyFileSync(cachedVanilla, targetVanilla);
  }
  const propsPath = path.join(serverDir, 'fabric-server-launcher.properties');
  fs.writeFileSync(propsPath, 'serverJar=vanilla-server.jar\n', 'utf8');
  return { path: targetVanilla, sizeBytes };
}

function runExecFile(cmd: string, args: string[], timeoutMs = 120000): Promise<void> {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout: timeoutMs }, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

const CF_CLASS_BY_TAB: Record<CatalogTab, number> = {
  mods: 6,
  serverpacks: 4471,
  resourcepacks: 12,
  shaders: 6552,
  datapacks: 6945,
  plugins: 5,
};

const CF_LOADER_IDS: Record<number, ServerCore> = {
  1: 'Forge',
  4: 'Fabric',
  5: 'Quilt',
  6: 'NeoForge',
};

async function fetchJsonWithTimeout<T>(
  url: string,
  headers: Record<string, string> = {},
  timeoutMs = 7000,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
        ...headers,
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

function buildModrinthFacets(
  tab: CatalogTab,
  versions: string[],
  loaders: string[],
  categories: string[],
): string {
  const facets: string[][] = [[`project_type:${tabToModrinthType(tab)}`]];
  if (versions.length > 0) {
    facets.push(versions.map((v) => `versions:${v}`));
  }
  if (loaders.length > 0) {
    facets.push(
      loaders.map((l) => {
        const lower = l.toLowerCase();
        if (lower === 'ванильный шейдер') return 'categories:vanilla';
        return `categories:${lower}`;
      }),
    );
  }
  if (categories.length > 0) {
    const mapped = categories
      .filter((c) => c !== 'Всё подряд')
      .map((c) => RU_TO_MODRINTH_CATEGORY[c] || c.toLowerCase());
    if (mapped.length > 0) {
      facets.push(mapped.map((slug) => `categories:${slug}`));
    }
  }
  return JSON.stringify(facets);
}

interface RawModrinthProject {
  id: string;
  slug: string;
  project_type: string;
  title: string;
  description: string;
  body?: string;
  categories?: string[];
  additional_categories?: string[];
  versions?: string[];
  game_versions?: string[];
  loaders?: string[];
  downloads: number;
  followers: number;
  icon_url?: string;
  published?: string;
  updated?: string;
  license?: { id?: string; name?: string };
  client_side?: string;
  server_side?: string;
  discord_url?: string;
  source_url?: string;
  donation_urls?: { url: string }[];
  gallery?: { url: string; title?: string; description?: string }[];
  organization?: string;
  color?: number;
}

interface RawModrinthMember {
  role: string;
  user: {
    id: string;
    username: string;
    avatar_url?: string;
  };
}

interface RawModrinthVersion {
  id: string;
  name: string;
  version_number: string;
  version_type: 'release' | 'beta' | 'alpha';
  game_versions: string[];
  loaders: string[];
  date_published: string;
  downloads: number;
  changelog?: string;
  files?: {
    url: string;
    filename: string;
    size: number;
    primary?: boolean;
  }[];
  dependencies?: {
    version_id?: string | null;
    project_id?: string | null;
    file_name?: string | null;
    dependency_type: 'required' | 'optional' | 'incompatible' | 'embedded';
  }[];
}

interface RawModrinthOrg {
  id: string;
  slug: string;
  name: string;
  description?: string;
  icon_url?: string;
  members?: RawModrinthMember[];
  projects?: string[];
}

interface RawCurseForgeMod {
  id: number;
  name: string;
  slug: string;
  summary: string;
  downloadCount: number;
  thumbsUpCount?: number;
  dateModified?: string;
  dateReleased?: string;
  links?: { websiteUrl?: string; sourceUrl?: string };
  logo?: { thumbnailUrl?: string; url?: string };
  authors?: { id: number; name: string; url?: string }[];
  categories?: { id: number; name: string }[];
  latestFilesIndexes?: {
    gameVersion: string;
    fileId: number;
    filename: string;
    modLoader?: number;
  }[];
  latestFiles?: {
    id: number;
    displayName: string;
    fileName: string;
    fileLength: number;
    downloadUrl?: string;
    fileDate: string;
    releaseType: number;
    gameVersions: string[];
    downloadCount?: number;
  }[];
  screenshots?: { url: string; title?: string; description?: string }[];
}

function mapCurseForgeMod(mod: RawCurseForgeMod, tab: CatalogTab): CatalogProject {
  const authorName = mod.authors?.[0]?.name || 'CurseForge Author';
  const latestFile = mod.latestFiles?.[0];
  const gameVersions = Array.from(
    new Set(
      (mod.latestFilesIndexes ?? [])
        .map((f) => f.gameVersion)
        .filter((v) => /^\d+\.\d+/.test(v)),
    ),
  ).slice(0, 8);
  const loaders = Array.from(
    new Set(
      (mod.latestFilesIndexes ?? [])
        .map((f) => (f.modLoader ? CF_LOADER_IDS[f.modLoader] : undefined))
        .filter((l): l is ServerCore => Boolean(l)),
    ),
  );
  const updated = formatRelativeDaysRu(mod.dateModified);
  const published = formatRelativeDaysRu(mod.dateReleased);

  return {
    id: `cf-${mod.id}`,
    source: 'curseforge',
    slug: mod.slug || String(mod.id),
    tab,
    name: mod.name,
    author: authorName,
    authorId: String(mod.authors?.[0]?.id ?? authorName),
    description: mod.summary || '',
    iconBg: '#2e251e',
    iconEmoji: '🔥',
    iconId: 'orange:anvil',
    iconUrl: mod.logo?.thumbnailUrl || mod.logo?.url || undefined,
    environment: tab === 'resourcepacks' || tab === 'shaders' ? 'Клиент' : 'Клиент и сервер',
    categories: mapCategoriesToRu((mod.categories ?? []).slice(0, 4).map((c) => c.name.toLowerCase())),
    loaders: loaders.length > 0 ? loaders : ['Forge'],
    gameVersions: gameVersions.length > 0 ? gameVersions : ['1.21.1', '1.20.1'],
    downloadsCount: mod.downloadCount ?? 0,
    downloadsLabel: formatCompactRu(mod.downloadCount ?? 0),
    likesCount: mod.thumbsUpCount ?? Math.round((mod.downloadCount ?? 0) / 800),
    updatedDaysAgo: updated.daysAgo,
    publishedDaysAgo: published.daysAgo,
    updatedAtLabel: updated.label,
    publishedAtLabel: published.label,
    version: latestFile?.displayName || '1.0.0',
    fileName: latestFile?.fileName || `${mod.slug}.jar`,
    downloadUrl: latestFile?.downloadUrl || undefined,
    sizeKb: Math.max(64, Math.round((latestFile?.fileLength ?? 524288) / 1024)),
    externalUrl: mod.links?.websiteUrl,
    gallery: (mod.screenshots ?? []).map((s) => ({
      url: s.url,
      title: s.title,
      description: s.description,
    })),
    defaultCore: loaders[0] ?? 'Forge',
    defaultMcVersion: gameVersions[0] ?? '1.20.1',
    defaultLoaderVersion: '47.3.12',
    defaultRamMb: 4096,
    defaultMaxPlayers: 20,
    modCategory: tab === 'plugins' ? 'plugin' : tab === 'datapacks' || tab === 'resourcepacks' || tab === 'shaders' ? 'datapack' : 'mod',
  };
}

function createDefaultHubState(): HubSyncState {
  return {
    servers: createInitialServers(),
    downloads: INITIAL_DOWNLOAD_HISTORY,
    settings: DEFAULT_HUB_SETTINGS,
    updatedAt: Date.now(),
  };
}

function loadPersistedHubState(): HubSyncState {
  for (const candidate of [HUB_STATE_FILE, LEGACY_HUB_STATE_FILE]) {
    try {
      if (fs.existsSync(candidate)) {
        const raw = fs.readFileSync(candidate, 'utf8');
        const parsed = JSON.parse(raw) as Partial<HubSyncState>;
        if (Array.isArray(parsed.servers) && parsed.settings) {
          return {
            servers: parsed.servers.map((srv) => ({
              ...srv,
              // Never claim a server is running on fresh backend boot — no local Java process exists yet.
              status: 'stopped' as const,
              uptimeSeconds: 0,
              players: [],
              logs: Array.isArray(srv.logs)
                ? srv.logs.filter((entry) => entry.source !== 'Monitor')
                : [],
              telemetry: Array.isArray(srv.telemetry)
                ? srv.telemetry.map((pt) => ({ ...pt, cpu: 0, gpu: 0, ramMb: 0, rxKbps: 0, txKbps: 0, tps: 0 }))
                : [],
            })),
            downloads: Array.isArray(parsed.downloads)
              ? parsed.downloads
              : INITIAL_DOWNLOAD_HISTORY,
            settings: {
              ...DEFAULT_HUB_SETTINGS,
              ...parsed.settings,
              widgets: {
                ...DEFAULT_HUB_SETTINGS.widgets,
                ...(parsed.settings.widgets ?? {}),
              },
            },
            updatedAt:
              typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
            lastSourceClientId: parsed.lastSourceClientId,
          };
        }
      }
    } catch {
      // ignore corrupt local cache and recreate defaults
    }
  }
  return createDefaultHubState();
}

function savePersistedHubState(state: HubSyncState) {
  try {
    ensureDir(path.dirname(HUB_STATE_FILE));
    fs.writeFileSync(HUB_STATE_FILE, JSON.stringify(state), 'utf8');
  } catch {
    // ignore write issues in read-only environments
  }
}

function getNetworkAddresses(port: number): { lanUrls: string[]; radminIps: string[] } {
  const urls: string[] = [];
  const radminIps: string[] = [];
  try {
    const nets = os.networkInterfaces();
    for (const [ifaceName, ifaceList] of Object.entries(nets)) {
      const lowerName = ifaceName.toLowerCase();
      for (const net of ifaceList ?? []) {
        if (
          net.family === 'IPv4' &&
          !net.internal &&
          !net.address.startsWith('169.254.')
        ) {
          if (net.address.startsWith('26.') || lowerName.includes('radmin')) {
            radminIps.push(net.address);
          } else {
            urls.push(`http://${net.address}:${port}`);
          }
        }
      }
    }
  } catch {
    // ignore
  }
  return {
    lanUrls: Array.from(new Set(urls)),
    radminIps: Array.from(new Set(radminIps)),
  };
}

function checkCommandExists(cmd: string): Promise<boolean> {
  return new Promise((resolve) => {
    const checker = process.platform === 'win32' ? 'where' : 'which';
    execFile(checker, [cmd], { timeout: 2500 }, (err) => {
      resolve(!err);
    });
  });
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  let hubState: HubSyncState = loadPersistedHubState();
  // Deduplicate SSE sockets by clientId to avoid phantom "2 devices" counts on reconnect/tabs
  const sseClients = new Map<string, Set<express.Response>>();
  const runningProcesses = new Map<string, ChildProcess>();
  const catalogCache = new Map<string, { expiresAt: number; staleUntil: number; payload: unknown }>();
  const loaderVersionsCache = new Map<string, { expiresAt: number; versions: string[]; live: boolean }>();
  let mojangVersionsCache: { expiresAt: number; versions: string[]; live: boolean } | null = null;
  let lastCpuTimes = os.cpus().map((c) => ({ ...c.times }));

  const sampleHostCpuPct = (): number => {
    const current = os.cpus().map((c) => ({ ...c.times }));
    let idleDiff = 0;
    let totalDiff = 0;
    for (let i = 0; i < current.length; i++) {
      const prev = lastCpuTimes[i] ?? current[i];
      const cur = current[i];
      const idle = cur.idle - prev.idle;
      const total =
        (cur.user - prev.user) +
        (cur.nice - prev.nice) +
        (cur.sys - prev.sys) +
        (cur.irq - prev.irq) +
        idle;
      if (total > 0) {
        idleDiff += Math.max(0, idle);
        totalDiff += total;
      }
    }
    lastCpuTimes = current;
    if (totalDiff <= 0) {
      const load = os.loadavg()[0] ?? 0;
      return Math.min(100, Math.max(0, Math.round((load / Math.max(1, current.length)) * 100)));
    }
    return Math.min(100, Math.max(0, Math.round(((totalDiff - idleDiff) / totalDiff) * 100)));
  };

  const checkTcpPortListening = (port: number): Promise<boolean> =>
    new Promise((resolve) => {
      const socket = new net.Socket();
      let settled = false;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        resolve(ok);
      };
      socket.setTimeout(500);
      socket.once('connect', () => finish(true));
      socket.once('timeout', () => finish(false));
      socket.once('error', () => finish(false));
      socket.connect(port, '127.0.0.1');
    });

  const getConnectedClientCount = () => Math.max(sseClients.size, 0);

  const broadcastSse = (eventName: 'state' | 'clients' | 'javaError', payload: unknown) => {
    const line = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const [cid, responses] of sseClients.entries()) {
      for (const client of responses) {
        try {
          client.write(line);
        } catch {
          responses.delete(client);
        }
      }
      if (responses.size === 0) {
        sseClients.delete(cid);
      }
    }
  };

  const pendingLogEntries = new Map<string, LogEntry[]>();
  let logFlushTimer: NodeJS.Timeout | null = null;
  let lastLogDiskSaveAt = 0;

  const flushPendingLogs = (forceDisk = false) => {
    if (logFlushTimer) {
      clearTimeout(logFlushTimer);
      logFlushTimer = null;
    }
    if (pendingLogEntries.size > 0) {
      const now = Date.now();
      const nextServers = hubState.servers.map((srv) => {
        const queued = pendingLogEntries.get(srv.id);
        if (!queued || queued.length === 0) return srv;
        return { ...srv, logs: [...srv.logs, ...queued].slice(-250) };
      });
      pendingLogEntries.clear();
      hubState = {
        ...hubState,
        servers: nextServers,
        updatedAt: now,
        lastSourceClientId: 'java-process',
      };
      broadcastSse('state', { state: hubState, connectedClients: getConnectedClientCount() });
    }
    const nowMs = Date.now();
    if (forceDisk || nowMs - lastLogDiskSaveAt >= 2000) {
      savePersistedHubState(hubState);
      lastLogDiskSaveAt = nowMs;
    }
  };

  const reconcileServerStatuses = (serversList: HubSyncState['servers']) => {
    let changed = false;
    const reconciled = serversList.map((srv) => {
      const hasLiveProc = runningProcesses.has(srv.id);
      if (!hasLiveProc && (srv.status === 'running' || srv.status === 'restarting')) {
        changed = true;
        return {
          ...srv,
          status: 'stopped' as const,
          uptimeSeconds: 0,
          players: [],
          telemetry: Array.isArray(srv.telemetry)
            ? srv.telemetry.map((pt) => ({ ...pt, cpu: 0, gpu: 0, ramMb: 0, rxKbps: 0, txKbps: 0, tps: 0 }))
            : [],
        };
      }
      return srv;
    });
    return { servers: reconciled, changed };
  };

  setInterval(() => {
    const { servers: reconciled, changed } = reconcileServerStatuses(hubState.servers);
    if (changed) {
      hubState = {
        ...hubState,
        servers: reconciled,
        updatedAt: Date.now(),
        lastSourceClientId: 'status-reconciler',
      };
      savePersistedHubState(hubState);
      broadcastSse('state', { state: hubState, connectedClients: getConnectedClientCount() });
      recordDiagnostic('INFO', 'StatusSync', 'Reset stale running server status with no active Java process');
    }
  }, 5000).unref();

  const commitHubState = (nextState: HubSyncState) => {
    const { servers: reconciledServers } = reconcileServerStatuses(nextState.servers);
    if (pendingLogEntries.size > 0) {
      const mergedServers = reconciledServers.map((srv) => {
        const queued = pendingLogEntries.get(srv.id);
        if (!queued || queued.length === 0) return srv;
        return { ...srv, logs: [...srv.logs, ...queued].slice(-250) };
      });
      pendingLogEntries.clear();
      hubState = { ...nextState, servers: mergedServers };
    } else {
      hubState = { ...nextState, servers: reconciledServers };
    }
    savePersistedHubState(hubState);
    lastLogDiskSaveAt = Date.now();
    broadcastSse('state', { state: hubState, connectedClients: getConnectedClientCount() });
  };

  const appendServerLog = (serverId: string, level: LogEntry['level'], source: string, message: string) => {
    const now = Date.now();
    const entry: LogEntry = {
      id: `proc-${now}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: formatTimeStamp(new Date(now)),
      level,
      source,
      message,
    };
    const queue = pendingLogEntries.get(serverId) ?? [];
    queue.push(entry);
    if (queue.length > 250) {
      queue.splice(0, queue.length - 250);
    }
    pendingLogEntries.set(serverId, queue);
    if (!logFlushTimer) {
      logFlushTimer = setTimeout(() => flushPendingLogs(false), 200);
    }
  };

  const stopRealServerProcess = (serverId: string) => {
    flushPendingLogs(true);
    const proc = runningProcesses.get(serverId);
    if (!proc) return false;
    try {
      proc.stdin?.write('stop\n');
    } catch {
      // ignore
    }
    setTimeout(() => {
      if (runningProcesses.get(serverId) === proc) {
        try {
          proc.kill('SIGTERM');
        } catch {
          // ignore
        }
        runningProcesses.delete(serverId);
      }
    }, 3500);
    return true;
  };

  const syncServerFilesToDisk = (serverId: string): string[] => {
    const srv = hubState.servers.find((s) => s.id === serverId);
    if (!srv) return [];
    const dir = getServerDir(serverId);
    const written: string[] = [];
    try {
      const propFile = srv.files.find((f) => f.name === 'server.properties');
      if (propFile && typeof propFile.content === 'string') {
        fs.writeFileSync(path.join(dir, 'server.properties'), propFile.content, 'utf8');
        written.push('server.properties');
      }
      const eulaContent = srv.eulaAccepted ? 'eula=true\n' : 'eula=false\n';
      fs.writeFileSync(path.join(dir, 'eula.txt'), eulaContent, 'utf8');
      written.push('eula.txt');

      const makeOfflineUuid = (name: string) => {
        const hex = Buffer.from(`OfflinePlayer:${name}`, 'utf8').toString('hex').padEnd(32, '0').slice(0, 32);
        return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
      };
      const whitelistEntries = (srv.whitelist ?? []).map((name) => ({
        uuid: makeOfflineUuid(name),
        name,
      }));
      fs.writeFileSync(path.join(dir, 'whitelist.json'), JSON.stringify(whitelistEntries, null, 2), 'utf8');
      written.push('whitelist.json');

      const opsEntries = srv.players
        .filter((p) => p.role === 'admin')
        .map((p) => ({ uuid: makeOfflineUuid(p.name), name: p.name, level: 4, bypassesPlayerLimit: true }));
      fs.writeFileSync(path.join(dir, 'ops.json'), JSON.stringify(opsEntries, null, 2), 'utf8');
      written.push('ops.json');

      const bannedEntries = (srv.bannedPlayers ?? []).map((name) => ({
        uuid: makeOfflineUuid(name),
        name,
        created: new Date().toISOString(),
        source: 'ServerForge Hub',
        expires: 'forever',
        reason: 'Banned by an operator.',
      }));
      fs.writeFileSync(path.join(dir, 'banned-players.json'), JSON.stringify(bannedEntries, null, 2), 'utf8');
      written.push('banned-players.json');
    } catch {
      // ignore
    }
    return written;
  };

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      modrinthEnabled: true,
      curseforgeCatalogEnabled: true,
      connectedClients: getConnectedClientCount(),
      dataDir: DATA_DIR,
    });
  });

  app.get('/api/minecraft/versions', async (_req, res) => {
    if (mojangVersionsCache && mojangVersionsCache.expiresAt > Date.now()) {
      res.json({ versions: mojangVersionsCache.versions, live: mojangVersionsCache.live });
      return;
    }
    try {
      const manifest = await fetchJsonWithTimeout<{
        versions: { id: string; type: string; url: string }[];
      }>('https://launchermeta.mojang.com/mc/game/version_manifest_v2.json', {}, 8000);
      // Official Mojang server.jar entries exist from release 1.2.5 onwards (no Alpha/Beta)
      const releases = (manifest.versions ?? [])
        .filter((v) => v.type === 'release' && /^\d+\.\d+/.test(v.id))
        .map((v) => v.id)
        .filter((id) => compareMinecraftVersionsDesc(id, '1.2.5') <= 0)
        .sort(compareMinecraftVersionsDesc);
      const unique = Array.from(new Set(releases));
      if (unique.length > 0) {
        mojangVersionsCache = {
          expiresAt: Date.now() + 6 * 3600 * 1000,
          versions: unique,
          live: true,
        };
        res.json({ versions: unique, live: true });
        return;
      }
    } catch {
      // fallback below
    }
    res.json({ versions: MINECRAFT_VERSIONS, live: false });
  });

  app.get('/api/minecraft/loaders', async (req, res) => {
    const core = String(req.query.core ?? 'Fabric').trim() as ServerCore;
    const mcVersion = String(req.query.mcVersion ?? '1.21.4').trim();
    const cacheKey = `${core}:${mcVersion}`;
    const cached = loaderVersionsCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({ versions: cached.versions, live: cached.live });
      return;
    }

    const fallback = CORE_LOADERS[core] ?? ['official'];
    try {
      let versions: string[] = [];
      if (core === 'Vanilla') {
        versions = ['official'];
      } else if (core === 'Fabric') {
        const data = await fetchJsonWithTimeout<{ loader: { version: string; stable: boolean } }[]>(
          `https://meta.fabricmc.net/v2/versions/loader/${encodeURIComponent(mcVersion)}`,
          {},
          5000,
        );
        versions = Array.from(new Set((data ?? []).map((item) => item.loader?.version).filter(Boolean))).slice(0, 20);
      } else if (core === 'Quilt') {
        const data = await fetchJsonWithTimeout<{ loader: { version: string } }[]>(
          `https://meta.quiltmc.org/v3/versions/loader/${encodeURIComponent(mcVersion)}`,
          {},
          5000,
        );
        versions = Array.from(new Set((data ?? []).map((item) => item.loader?.version).filter(Boolean))).slice(0, 20);
      } else if (core === 'Paper') {
        const data = await fetchJsonWithTimeout<{ id: number; channel?: string }[]>(
          `https://fill.papermc.io/v3/projects/paper/versions/${encodeURIComponent(mcVersion)}/builds`,
          {},
          5000,
        );
        versions = (data ?? [])
          .sort((a, b) => (b.id ?? 0) - (a.id ?? 0))
          .slice(0, 20)
          .map((b) => `#${b.id}${b.channel && b.channel !== 'STABLE' ? ` (${b.channel})` : ''}`);
      } else if (core === 'NeoForge') {
        const xmlRes = await fetch('https://maven.neoforged.net/releases/net/neoforged/neoforge/maven-metadata.xml', {
          headers: { 'User-Agent': USER_AGENT },
        });
        if (xmlRes.ok) {
          const xml = await xmlRes.text();
          const m = mcVersion.match(/^1\.(\d+)(?:\.(\d+))?/);
          const prefix = m ? `${m[1]}.${m[2] ?? '0'}.` : '';
          const allVers = Array.from(xml.matchAll(/<version>([^<]+)<\/version>/g)).map((x) => x[1]);
          versions = (prefix ? allVers.filter((v) => v.startsWith(prefix)) : allVers).reverse().slice(0, 20);
        }
      }

      if (versions.length > 0) {
        loaderVersionsCache.set(cacheKey, { expiresAt: Date.now() + 30 * 60_000, versions, live: true });
        res.json({ versions, live: true });
        return;
      }
    } catch {
      // fallback below
    }
    res.json({ versions: fallback, live: false });
  });

  app.get('/api/hub/resources', async (_req, res) => {
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = Math.max(0, totalMem - freeMem);
    let diskFreeGb = 0;
    let diskTotalGb = 0;
    try {
      const statfs = fs.statfsSync(DATA_DIR);
      diskFreeGb = Number(((statfs.bavail * statfs.bsize) / (1024 ** 3)).toFixed(1));
      diskTotalGb = Number(((statfs.blocks * statfs.bsize) / (1024 ** 3)).toFixed(1));
    } catch {
      // ignore on unsupported fs
    }
    res.json({
      cpuPct: sampleHostCpuPct(),
      cpuCores: os.cpus().length,
      ramUsedMb: Math.round(usedMem / (1024 * 1024)),
      ramTotalMb: Math.round(totalMem / (1024 * 1024)),
      ramPct: totalMem > 0 ? Math.round((usedMem / totalMem) * 100) : 0,
      diskFreeGb,
      diskTotalGb,
      platform: os.platform(),
      arch: os.arch(),
      hostname: os.hostname(),
      uptimeSec: Math.round(os.uptime()),
      activeJavaProcesses: runningProcesses.size,
      runningServerIds: Array.from(runningProcesses.keys()),
    });
  });

  app.get('/api/hub/servers/:id/port-status', async (req, res) => {
    const srv = hubState.servers.find((s) => s.id === req.params.id);
    if (!srv) {
      res.status(404).json({ error: 'Server not found' });
      return;
    }
    const listening = await checkTcpPortListening(srv.port);
    res.json({
      port: srv.port,
      listening,
      managedProcessRunning: runningProcesses.has(srv.id),
      checkedAt: Date.now(),
    });
  });

  app.post('/api/hub/servers/:id/sync-access', (req, res) => {
    const srv = hubState.servers.find((s) => s.id === req.params.id);
    if (!srv) {
      res.status(404).json({ ok: false, error: 'Сервер не найден' });
      return;
    }
    const writtenFiles = syncServerFilesToDisk(srv.id);
    const proc = runningProcesses.get(srv.id);
    let reloadedLive = false;
    if (proc?.stdin?.writable) {
      try {
        proc.stdin.write('whitelist reload\n');
        reloadedLive = true;
      } catch {
        // ignore
      }
    }
    res.json({ ok: true, writtenFiles, reloadedLive });
  });

  app.post('/api/hub/servers/:id/delete-mod', (req, res) => {
    const serverId = req.params.id;
    const rawFileName = String(req.body?.fileName ?? '').trim().replace(/[\\/]/g, '');
    const category = String(req.body?.category ?? 'mod');
    if (!rawFileName) {
      res.status(400).json({ ok: false, deleted: false });
      return;
    }
    const folders =
      category === 'plugin'
        ? ['plugins']
        : category === 'datapack'
          ? ['datapacks', 'world/datapacks']
          : ['mods'];
    let deleted = false;
    const root = getServerDir(serverId);
    for (const folder of folders) {
      const candidates = [
        path.join(root, folder, rawFileName),
        path.join(root, folder, `${rawFileName}.disabled`),
        path.join(root, folder, rawFileName.replace(/\.disabled$/i, '')),
      ];
      for (const candidate of candidates) {
        try {
          if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
            fs.unlinkSync(candidate);
            deleted = true;
            recordDiagnostic('INFO', 'Mods', `Deleted ${candidate}`);
          }
        } catch (err) {
          recordDiagnostic('WARN', 'Mods', `Failed deleting ${candidate}: ${String(err)}`);
        }
      }
    }
    res.json({ ok: true, deleted });
  });

  app.post('/api/hub/servers/:id/install-mod', async (req, res) => {
    const serverId = req.params.id;
    const category = String(req.body?.category ?? 'mod') as 'mod' | 'plugin' | 'datapack';
    const rawFileName = String(req.body?.fileName ?? '').trim().replace(/[\\/]/g, '');
    let downloadUrl = String(req.body?.downloadUrl ?? '').trim();
    const projectSource = (String(req.body?.projectSource ?? 'modrinth') === 'curseforge'
      ? 'curseforge'
      : 'modrinth') as 'modrinth' | 'curseforge';
    const projectId = String(req.body?.projectId ?? '').replace(/^(mr|cf)-/, '');
    const serverRecord = hubState.servers.find((s) => s.id === serverId);
    const mcVersion = String(req.body?.mcVersion ?? serverRecord?.mcVersion ?? '').trim();
    const loader = String(req.body?.loader ?? serverRecord?.core ?? '').trim().toLowerCase();
    const existingSlugs = new Set<string>(
      (Array.isArray(req.body?.existingModSlugs) ? req.body.existingModSlugs : [])
        .map((s: unknown) => String(s).toLowerCase())
        .concat((serverRecord?.mods ?? []).map((m) => (m.projectSlug ?? '').toLowerCase()))
        .filter(Boolean),
    );
    const existingFiles = new Set<string>(
      (Array.isArray(req.body?.existingFileNames) ? req.body.existingFileNames : [])
        .map((s: unknown) => String(s).toLowerCase())
        .concat((serverRecord?.mods ?? []).map((m) => m.fileName.toLowerCase()))
        .filter(Boolean),
    );

    if (!rawFileName) {
      res.status(400).json({ ok: false, error: 'Не указано имя файла' });
      return;
    }

    const folder = category === 'plugin' ? 'plugins' : category === 'datapack' ? 'datapacks' : 'mods';
    const folderDir = path.join(getServerDir(serverId), folder);
    ensureDir(folderDir);

    const installedDependencies: {
      id: string;
      name: string;
      slug?: string;
      author: string;
      version: string;
      fileName: string;
      sizeBytes: number;
      iconUrl?: string;
      sourcePlatform: 'modrinth' | 'curseforge';
    }[] = [];
    const skippedDependencies: string[] = [];
    const incompatibleWarnings: string[] = [];

    const pickModrinthVersion = async (pid: string): Promise<RawModrinthVersion | null> => {
      const mrLoader =
        category === 'datapack'
          ? 'datapack'
          : loader === 'paper'
            ? 'paper'
            : ['fabric', 'forge', 'neoforge', 'quilt'].includes(loader)
              ? loader
              : '';
      const params = new URLSearchParams();
      if (mrLoader) params.set('loaders', JSON.stringify([mrLoader]));
      if (mcVersion) params.set('game_versions', JSON.stringify([mcVersion]));
      const filteredUrl = `https://api.modrinth.com/v2/project/${encodeURIComponent(pid)}/version${params.toString() ? `?${params.toString()}` : ''}`;
      let versions = await fetchJsonWithTimeout<RawModrinthVersion[]>(filteredUrl, {}, 5000).catch(() => []);
      if (!versions || versions.length === 0) {
        versions = await fetchJsonWithTimeout<RawModrinthVersion[]>(
          `https://api.modrinth.com/v2/project/${encodeURIComponent(pid)}/version`,
          {},
          5000,
        ).catch(() => []);
      }
      if (!versions || versions.length === 0) return null;
      const byMc = mcVersion ? versions.filter((v) => v.game_versions?.includes(mcVersion)) : versions;
      const pool = byMc.length > 0 ? byMc : versions;
      return pool.find((v) => v.version_type === 'release') ?? pool[0] ?? null;
    };

    const resolveModrinthDeps = async (
      version: RawModrinthVersion,
      visited: Set<string>,
      depth: number,
    ) => {
      if (depth > 4 || installedDependencies.length >= 12) return;
      const deps = version.dependencies ?? [];
      for (const dep of deps) {
        if (dep.dependency_type === 'incompatible' && dep.project_id) {
          try {
            const info = await fetchJsonWithTimeout<{ title?: string; slug?: string }>(
              `https://api.modrinth.com/v2/project/${encodeURIComponent(dep.project_id)}`,
              {},
              3000,
            );
            const title = info.title || dep.project_id;
            const slug = (info.slug || '').toLowerCase();
            if (slug && existingSlugs.has(slug)) {
              incompatibleWarnings.push(`Конфликт с установленным модом "${title}"`);
            }
          } catch {
            // ignore
          }
          continue;
        }
        if (dep.dependency_type !== 'required' || !dep.project_id) continue;
        if (visited.has(dep.project_id) || installedDependencies.length >= 12) continue;
        visited.add(dep.project_id);

        try {
          const proj = await fetchJsonWithTimeout<{
            id: string;
            slug: string;
            title: string;
            icon_url?: string;
            team?: string;
          }>(`https://api.modrinth.com/v2/project/${encodeURIComponent(dep.project_id)}`, {}, 4000);

          const depSlug = (proj.slug || proj.id).toLowerCase();
          if (existingSlugs.has(depSlug)) {
            skippedDependencies.push(proj.title);
            continue;
          }

          let depVersion: RawModrinthVersion | null = null;
          if (dep.version_id) {
            depVersion = await fetchJsonWithTimeout<RawModrinthVersion>(
              `https://api.modrinth.com/v2/version/${encodeURIComponent(dep.version_id)}`,
              {},
              4000,
            ).catch(() => null);
          }
          if (!depVersion) {
            depVersion = await pickModrinthVersion(dep.project_id);
          }
          const primaryFile = depVersion?.files?.find((f) => f.primary) ?? depVersion?.files?.[0];
          if (!depVersion || !primaryFile?.url) continue;

          const safeDepFile = primaryFile.filename.replace(/[\\/]/g, '');
          const depDest = path.join(folderDir, safeDepFile);
          if (existingFiles.has(safeDepFile.toLowerCase()) || fs.existsSync(depDest)) {
            existingSlugs.add(depSlug);
            existingFiles.add(safeDepFile.toLowerCase());
            skippedDependencies.push(proj.title);
            continue;
          }

          const depSizeBytes = await downloadFileToPath(primaryFile.url, depDest);
          existingSlugs.add(depSlug);
          existingFiles.add(safeDepFile.toLowerCase());
          installedDependencies.push({
            id: `mr-${proj.id}`,
            name: proj.title,
            slug: proj.slug,
            author: 'Modrinth Library',
            version: depVersion.version_number || 'latest',
            fileName: safeDepFile,
            sizeBytes: depSizeBytes,
            iconUrl: proj.icon_url,
            sourcePlatform: 'modrinth',
          });

          await resolveModrinthDeps(depVersion, visited, depth + 1);
        } catch {
          // keep installing remaining deps
        }
      }
    };

    const resolveCurseForgeDeps = async (
      fileObj: {
        dependencies?: { modId: number; relationType: number }[];
      } | undefined,
      visited: Set<string>,
      depth: number,
    ) => {
      if (!fileObj?.dependencies || depth > 2 || installedDependencies.length >= 10) return;
      for (const dep of fileObj.dependencies) {
        if (!dep.modId) continue;
        const key = `cf-${dep.modId}`;
        if (dep.relationType === 5) {
          incompatibleWarnings.push(`Возможная несовместимость с CurseForge #${dep.modId}`);
          continue;
        }
        if (dep.relationType !== 3 || visited.has(key) || installedDependencies.length >= 10) continue;
        visited.add(key);

        try {
          const modRes = await fetchJsonWithTimeout<{ data?: RawCurseForgeMod }>(
            `${CF_KEYLESS_BASE}/mods/${dep.modId}`,
            {},
            3500,
          );
          const cfMod = modRes.data;
          if (!cfMod) continue;
          const depSlug = (cfMod.slug || key).toLowerCase();
          if (existingSlugs.has(depSlug)) {
            skippedDependencies.push(cfMod.name);
            continue;
          }

          const cfFiles = await fetchJsonWithTimeout<{
            data?: (NonNullable<RawCurseForgeMod['latestFiles']>[number] & {
              gameVersions?: string[];
              dependencies?: { modId: number; relationType: number }[];
            })[];
          }>(`${CF_KEYLESS_BASE}/mods/${dep.modId}/files?pageSize=10`, {}, 3500);
          const list = cfFiles.data ?? [];
          const picked =
            (mcVersion ? list.find((f) => f.gameVersions?.includes(mcVersion) && f.downloadUrl) : undefined) ??
            list.find((f) => f.downloadUrl) ??
            list[0];
          if (!picked?.downloadUrl) continue;

          const safeDepFile = picked.fileName.replace(/[\\/]/g, '');
          const depDest = path.join(folderDir, safeDepFile);
          if (existingFiles.has(safeDepFile.toLowerCase()) || fs.existsSync(depDest)) {
            existingSlugs.add(depSlug);
            existingFiles.add(safeDepFile.toLowerCase());
            skippedDependencies.push(cfMod.name);
            continue;
          }

          const depSizeBytes = await downloadFileToPath(picked.downloadUrl, depDest);
          existingSlugs.add(depSlug);
          existingFiles.add(safeDepFile.toLowerCase());
          installedDependencies.push({
            id: key,
            name: cfMod.name,
            slug: cfMod.slug,
            author: cfMod.authors?.[0]?.name || 'CurseForge Library',
            version: picked.displayName || 'latest',
            fileName: safeDepFile,
            sizeBytes: depSizeBytes,
            iconUrl: cfMod.logo?.thumbnailUrl || cfMod.logo?.url,
            sourcePlatform: 'curseforge',
          });

          await resolveCurseForgeDeps(picked, visited, depth + 1);
        } catch {
          // continue
        }
      }
    };

    try {
      let resolvedFileName = rawFileName;

      if (projectSource === 'modrinth' && projectId) {
        const pickedVersion = await pickModrinthVersion(projectId);
        if (pickedVersion) {
          const primary = pickedVersion.files?.find((f) => f.primary) ?? pickedVersion.files?.[0];
          if (!downloadUrl && primary?.url) {
            downloadUrl = primary.url;
            resolvedFileName = primary.filename.replace(/[\\/]/g, '');
          }
          const visited = new Set<string>([projectId]);
          await resolveModrinthDeps(pickedVersion, visited, 1);
        }
      } else if (projectSource === 'curseforge' && /^\d+$/.test(projectId)) {
        const filesRes = await fetchJsonWithTimeout<{
          data?: (NonNullable<RawCurseForgeMod['latestFiles']>[number] & {
            gameVersions?: string[];
            dependencies?: { modId: number; relationType: number }[];
          })[];
        }>(`${CF_KEYLESS_BASE}/mods/${encodeURIComponent(projectId)}/files?pageSize=10`, {}, 4500).catch(() => ({ data: [] }));
        const list = filesRes.data ?? [];
        const picked =
          (mcVersion ? list.find((f) => f.gameVersions?.includes(mcVersion) && f.downloadUrl) : undefined) ??
          list.find((f) => f.downloadUrl) ??
          list[0];
        if (!downloadUrl && picked?.downloadUrl) {
          downloadUrl = picked.downloadUrl;
          resolvedFileName = picked.fileName.replace(/[\\/]/g, '');
        }
        await resolveCurseForgeDeps(picked, new Set([`cf-${projectId}`]), 1);
      }

      const destPath = path.join(folderDir, resolvedFileName);
      let sizeBytes = 0;
      let skipped = false;
      if (!downloadUrl || !/^https?:\/\//i.test(downloadUrl)) {
        skipped = true;
      } else {
        sizeBytes = await downloadFileToPath(downloadUrl, destPath);
      }

      // If installing a Modrinth .mrpack serverpack, safely extract overrides/ + server-overrides/ (including config/)
      // and download server-side files declared in modrinth.index.json.
      if (!skipped && /\.mrpack$/i.test(resolvedFileName) && fs.existsSync(destPath)) {
        try {
          const serverRoot = path.resolve(getServerDir(serverId));
          const zip = new AdmZip(destPath);
          const entries = zip.getEntries();
          let extractedOverrides = 0;
          for (const entry of entries) {
            if (entry.isDirectory) continue;
            const norm = entry.entryName.replace(/\\/g, '/');
            let rel = '';
            if (norm.startsWith('overrides/')) rel = norm.slice('overrides/'.length);
            else if (norm.startsWith('server-overrides/')) rel = norm.slice('server-overrides/'.length);
            if (!rel || rel.includes('..')) continue;
            const targetFull = path.resolve(serverRoot, rel);
            if (targetFull !== serverRoot && !targetFull.startsWith(serverRoot + path.sep)) continue;
            ensureDir(path.dirname(targetFull));
            fs.writeFileSync(targetFull, entry.getData());
            extractedOverrides += 1;
          }
          const idxEntry = entries.find((e) => e.entryName.replace(/\\/g, '/') === 'modrinth.index.json');
          let packFilesDownloaded = 0;
          if (idxEntry) {
            const idx = JSON.parse(idxEntry.getData().toString('utf8')) as {
              files?: { path?: string; env?: { server?: string }; downloads?: string[] }[];
            };
            for (const pf of (idx.files ?? []).slice(0, 120)) {
              if (!pf.path || pf.env?.server === 'unsupported') continue;
              const url = pf.downloads?.find((u) => /^https?:\/\//i.test(u));
              if (!url) continue;
              const rel = pf.path.replace(/\\/g, '/').replace(/^\/+/, '');
              if (!rel || rel.includes('..')) continue;
              const targetFull = path.resolve(serverRoot, rel);
              if (targetFull !== serverRoot && !targetFull.startsWith(serverRoot + path.sep)) continue;
              ensureDir(path.dirname(targetFull));
              if (!fs.existsSync(targetFull)) {
                await downloadFileToPath(url, targetFull).catch(() => 0);
                packFilesDownloaded += 1;
              }
            }
          }
          recordDiagnostic(
            'INFO',
            'Modpack',
            `Extracted ${resolvedFileName} for ${serverId}: ${extractedOverrides} override/config files, ${packFilesDownloaded} server files`,
          );
        } catch (mrErr) {
          recordDiagnostic('WARN', 'Modpack', `Failed to extract ${resolvedFileName}: ${String(mrErr)}`);
        }
      }

      const proc = runningProcesses.get(serverId);
      const isRunning = Boolean(proc);
      let autoReloaded = false;
      if (category === 'datapack' && proc?.stdin?.writable) {
        try {
          proc.stdin.write('reload\n');
          autoReloaded = true;
        } catch {
          // ignore
        }
      }

      const requiresRestart = isRunning && category !== 'datapack';

      res.json({
        ok: true,
        skipped,
        path: `/${folder}/${resolvedFileName}`,
        fileName: resolvedFileName,
        sizeBytes,
        installedDependencies,
        skippedDependencies,
        incompatibleWarnings,
        requiresRestart,
        autoReloaded,
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: String(err) });
    }
  });

  app.get('/api/java/status', async (req, res) => {
    const required = req.query.required ? Number(req.query.required) : undefined;
    const status = await resolveBestJava(Number.isFinite(required) ? required : undefined);
    res.json(status);
  });

  app.post('/api/java/install', async (req, res) => {
    const major = Math.max(8, Math.min(25, Number(req.body?.majorVersion ?? 21)));
    const osMap: Record<string, string> = {
      win32: 'windows',
      linux: 'linux',
      darwin: 'mac',
    };
    const archMap: Record<string, string> = {
      x64: 'x64',
      arm64: 'aarch64',
    };
    const osName = osMap[process.platform];
    const archName = archMap[process.arch] || 'x64';
    if (!osName) {
      res.status(400).json({ ok: false, error: `Неподдерживаемая ОС: ${process.platform}` });
      return;
    }

    const ext = process.platform === 'win32' ? 'zip' : 'tar.gz';
    const archivePath = path.join(RUNTIMES_DIR, `temurin-${major}.${ext}`);
    const targetDir = path.join(RUNTIMES_DIR, `java-${major}`);
    const downloadUrl = `https://api.adoptium.net/v3/binary/latest/${major}/ga/${osName}/${archName}/jdk/hotspot/normal/eclipse`;

    try {
      ensureDir(targetDir);
      await downloadFileToPath(downloadUrl, archivePath);
      if (process.platform === 'win32') {
        await runExecFile('powershell.exe', [
          '-NoProfile',
          '-Command',
          `Expand-Archive -Path '${archivePath.replace(/'/g, "''")}' -DestinationPath '${targetDir.replace(/'/g, "''")}' -Force`,
        ]);
      } else {
        await runExecFile('tar', ['-xzf', archivePath, '-C', targetDir]);
      }
      try {
        fs.unlinkSync(archivePath);
      } catch {
        // ignore
      }
      const status = await resolveBestJava(major);
      res.json({
        ok: true,
        javaPath: status.path,
        majorVersion: status.majorVersion ?? major,
        message: `Java ${major} (Temurin) успешно установлена и готова к запуску.`,
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: `Не удалось автоматически установить Java ${major}: ${String(err)}`,
      });
    }
  });

  app.post('/api/cores/download', async (req, res) => {
    const serverId = String(req.body?.serverId ?? '').trim();
    const core = String(req.body?.core ?? 'Vanilla').trim();
    const mcVersion = String(req.body?.mcVersion ?? '1.21.4').trim();
    const loaderVersion = String(req.body?.loaderVersion ?? '').trim();

    if (!serverId) {
      res.status(400).json({ ok: false, error: 'Не указан serverId' });
      return;
    }

    const cacheKey = `${core.toLowerCase()}-${mcVersion}-${loaderVersion || 'latest'}.jar`.replace(/[^a-zA-Z0-9._-]/g, '_');
    const cachedJar = path.join(CORES_CACHE_DIR, cacheKey);
    const serverDir = getServerDir(serverId);
    const destJar = path.join(serverDir, 'server.jar');

    try {
      if (fs.existsSync(cachedJar) && fs.statSync(cachedJar).size > 10000) {
        fs.copyFileSync(cachedJar, destJar);
        if (core === 'Fabric') {
          await ensureFabricVanillaJar(mcVersion, serverDir);
        }
        syncServerFilesToDisk(serverId);
        res.json({
          ok: true,
          path: destJar,
          sizeBytes: fs.statSync(destJar).size,
          cached: true,
        });
        return;
      }

      let downloadUrl = '';

      if (core === 'Vanilla') {
        const manifest = await fetchJsonWithTimeout<{
          versions: { id: string; url: string }[];
        }>('https://launchermeta.mojang.com/mc/game/version_manifest_v2.json', {}, 8000);
        const match = manifest.versions.find((v) => v.id === mcVersion);
        if (!match) throw new Error(`Версия Vanilla ${mcVersion} не найдена в манифесте Mojang`);
        const meta = await fetchJsonWithTimeout<{
          downloads?: { server?: { url: string } };
        }>(match.url, {}, 8000);
        downloadUrl = meta.downloads?.server?.url ?? '';
        if (!downloadUrl) throw new Error(`Для версии ${mcVersion} нет официального server.jar`);
      } else if (core === 'Fabric') {
        let lv = loaderVersion;
        if (!lv || lv === 'official') {
          const loaders = await fetchJsonWithTimeout<{ loader: { version: string; stable: boolean } }[]>(
            `https://meta.fabricmc.net/v2/versions/loader/${encodeURIComponent(mcVersion)}`,
          );
          lv = loaders.find((l) => l.loader.stable)?.loader.version ?? loaders[0]?.loader.version ?? '';
        }
        const installers = await fetchJsonWithTimeout<{ version: string; stable: boolean }[]>(
          'https://meta.fabricmc.net/v2/versions/installer',
        );
        const instVer = installers.find((i) => i.stable)?.version ?? installers[0]?.version ?? '1.0.1';
        if (!lv) throw new Error(`Нет доступного Fabric Loader для ${mcVersion}`);
        downloadUrl = `https://meta.fabricmc.net/v2/versions/loader/${encodeURIComponent(mcVersion)}/${encodeURIComponent(lv)}/${encodeURIComponent(instVer)}/server/jar`;
      } else if (core === 'Paper') {
        const cleanBuildNum = loaderVersion.replace(/[^0-9]/g, '');
        let resolvedUrl = '';
        try {
          const builds = await fetchJsonWithTimeout<
            { id: number; channel?: string; downloads?: { 'server:default'?: { url?: string } } }[]
          >(
            `https://fill.papermc.io/v3/projects/paper/versions/${encodeURIComponent(mcVersion)}/builds`,
            {},
            8000,
          );
          const list = Array.isArray(builds) ? builds : [];
          const picked =
            (cleanBuildNum ? list.find((b) => String(b.id) === cleanBuildNum) : undefined) ??
            list.find((b) => b.channel === 'STABLE') ??
            list[0];
          resolvedUrl = picked?.downloads?.['server:default']?.url ?? '';
        } catch {
          // fallback to Purpur below
        }
        if (!resolvedUrl) {
          const purpur = await fetchJsonWithTimeout<{ builds?: { latest?: string } }>(
            `https://api.purpurmc.org/v2/purpur/${encodeURIComponent(mcVersion)}`,
            {},
            6000,
          );
          const latestBuild = purpur.builds?.latest;
          if (!latestBuild) throw new Error(`Нет сборок Paper/Purpur для ${mcVersion}`);
          resolvedUrl = `https://api.purpurmc.org/v2/purpur/${encodeURIComponent(mcVersion)}/${latestBuild}/download`;
        }
        downloadUrl = resolvedUrl;
      } else if (core === 'Quilt') {
        const installers = await fetchJsonWithTimeout<{ version: string; url?: string }[]>(
          'https://meta.quiltmc.org/v3/versions/installer',
          {},
          6000,
        ).catch(() => []);
        if (installers[0]?.url) {
          downloadUrl = installers[0].url;
        } else {
          const manifest = await fetchJsonWithTimeout<{
            versions: { id: string; url: string }[];
          }>('https://launchermeta.mojang.com/mc/game/version_manifest_v2.json', {}, 8000);
          const match = manifest.versions.find((v) => v.id === mcVersion);
          if (!match) throw new Error(`Не найдена базовая версия для Quilt ${mcVersion}`);
          const meta = await fetchJsonWithTimeout<{ downloads?: { server?: { url: string } } }>(match.url);
          downloadUrl = meta.downloads?.server?.url ?? '';
        }
      } else if (core === 'Forge' || core === 'NeoForge') {
        if (core === 'NeoForge' && loaderVersion && /^\d+\.\d+\.\d+/.test(loaderVersion)) {
          downloadUrl = `https://maven.neoforged.net/releases/net/neoforged/neoforge/${encodeURIComponent(loaderVersion)}/neoforge-${encodeURIComponent(loaderVersion)}-installer.jar`;
        } else {
          const manifest = await fetchJsonWithTimeout<{
            versions: { id: string; url: string }[];
          }>('https://launchermeta.mojang.com/mc/game/version_manifest_v2.json', {}, 8000);
          const match = manifest.versions.find((v) => v.id === mcVersion);
          if (match) {
            const meta = await fetchJsonWithTimeout<{ downloads?: { server?: { url: string } } }>(match.url);
            downloadUrl = meta.downloads?.server?.url ?? '';
          }
          if (!downloadUrl) throw new Error(`Не удалось получить ядро ${core} ${mcVersion}`);
        }
      } else {
        throw new Error(`Неизвестное ядро: ${core}`);
      }

      const sizeBytes = await downloadFileToPath(downloadUrl, cachedJar);
      fs.copyFileSync(cachedJar, destJar);
      if (core === 'Fabric') {
        await ensureFabricVanillaJar(mcVersion, serverDir);
      }
      syncServerFilesToDisk(serverId);

      const now = Date.now();
      const nextServers = hubState.servers.map((srv) =>
        srv.id === serverId
          ? {
              ...srv,
              coreJarDownloaded: true,
              coreJarPath: destJar,
              logs: [
                ...srv.logs,
                {
                  id: `core-dl-${now}`,
                  timestamp: formatTimeStamp(new Date(now)),
                  level: 'INFO' as const,
                  source: 'ServerForge',
                  message: `Ядро ${core} ${mcVersion} загружено (${formatBytesLabel(sizeBytes)}) → ${destJar}`,
                },
              ].slice(-250),
            }
          : srv,
      );
      commitHubState({ ...hubState, servers: nextServers, updatedAt: now, lastSourceClientId: 'core-downloader' });

      res.json({ ok: true, path: destJar, sizeBytes, cached: false });
    } catch (err) {
      res.status(500).json({ ok: false, error: String(err) });
    }
  });

  app.get('/api/hub/servers/:id/files', (req, res) => {
    const serverId = req.params.id;
    const relPath = String(req.query.path ?? '/');
    try {
      const { full, normalized } = resolveSafeServerPath(serverId, relPath);
      if (!fs.existsSync(full)) {
        res.json({ path: normalized, entries: [], exists: false });
        return;
      }
      const stat = fs.statSync(full);
      if (!stat.isDirectory()) {
        res.json({ path: normalized, entries: [], exists: true });
        return;
      }
      const dirEntries = fs.readdirSync(full, { withFileTypes: true });
      const entries = dirEntries
        .map((d) => {
          const entryFull = path.join(full, d.name);
          const entryStat = fs.statSync(entryFull);
          const entryPath = normalized === '/' ? `/${d.name}` : `${normalized}/${d.name}`;
          return {
            name: d.name,
            path: entryPath,
            type: d.isDirectory() ? ('folder' as const) : ('file' as const),
            sizeBytes: d.isDirectory() ? 0 : entryStat.size,
            sizeLabel: d.isDirectory() ? 'Папка' : formatBytesLabel(entryStat.size),
            modifiedAt: entryStat.mtime.toLocaleString('ru-RU'),
          };
        })
        .sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name, 'ru') : a.type === 'folder' ? -1 : 1));
      res.json({ path: normalized, entries, exists: true });
    } catch (err) {
      res.status(400).json({ error: String(err) });
    }
  });

  app.post('/api/hub/servers/:id/files', (req, res) => {
    const serverId = req.params.id;
    const relPath = String(req.body?.path ?? '/');
    const fileName = String(req.body?.fileName ?? '').trim().replace(/[\\/]/g, '');
    const contentBase64 = String(req.body?.contentBase64 ?? '');
    if (!fileName) {
      res.status(400).json({ ok: false, error: 'Не указано имя файла' });
      return;
    }
    try {
      const targetRel = relPath === '/' ? `/${fileName}` : `${relPath.replace(/\/+$/, '')}/${fileName}`;
      const { full, normalized } = resolveSafeServerPath(serverId, targetRel);
      ensureDir(path.dirname(full));
      const buffer = Buffer.from(contentBase64, 'base64');
      fs.writeFileSync(full, buffer);
      res.json({ ok: true, path: normalized, sizeBytes: buffer.length });
    } catch (err) {
      res.status(400).json({ ok: false, error: String(err) });
    }
  });

  app.delete('/api/hub/servers/:id/files', (req, res) => {
    const serverId = req.params.id;
    const targetPath = String(req.query.path ?? '');
    if (!targetPath || targetPath === '/') {
      res.status(400).json({ ok: false, error: 'Нельзя удалить корень сервера' });
      return;
    }
    try {
      const { full } = resolveSafeServerPath(serverId, targetPath);
      if (fs.existsSync(full)) {
        fs.rmSync(full, { recursive: true, force: true });
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ ok: false, error: String(err) });
    }
  });

  app.post('/api/hub/playit/launch', async (req, res) => {
    const port = Number(req.body?.port ?? 25565);
    const hasPlayit = await checkCommandExists('playit');
    if (!hasPlayit) {
      res.json({
        ok: false,
        message: 'Агент playit.gg не найден в системе. Установите playit с официального сайта https://playit.gg/download и запустите его, затем вставьте выданный адрес ниже.',
      });
      return;
    }
    try {
      const child = spawn('playit', ['--stdout'], { detached: true, stdio: 'ignore' });
      child.unref();
      res.json({
        ok: true,
        message: `Запущен агент playit.gg для порта ${port}. Скопируйте адрес туннеля из окна playit.gg.`,
      });
    } catch (err) {
      res.json({ ok: false, message: `Не удалось запустить playit.gg: ${String(err)}` });
    }
  });

  app.get('/api/hub/state', (_req, res) => {
    const { servers: reconciled, changed } = reconcileServerStatuses(hubState.servers);
    if (changed) {
      hubState = {
        ...hubState,
        servers: reconciled,
        updatedAt: Date.now(),
        lastSourceClientId: 'status-reconciler',
      };
      savePersistedHubState(hubState);
    }
    res.json({
      state: hubState,
      connectedClients: getConnectedClientCount(),
    });
  });

  app.put('/api/hub/state', (req, res) => {
    const body = req.body as {
      state?: Partial<HubSyncState>;
      clientId?: string;
    };
    const incoming = body?.state;
    if (!incoming || !Array.isArray(incoming.servers) || !incoming.settings) {
      res.status(400).json({ error: 'Invalid hub state payload' });
      return;
    }

    const nextState: HubSyncState = {
      servers: incoming.servers,
      downloads: Array.isArray(incoming.downloads)
        ? incoming.downloads
        : hubState.downloads,
      settings: {
        ...DEFAULT_HUB_SETTINGS,
        ...incoming.settings,
        widgets: {
          ...DEFAULT_HUB_SETTINGS.widgets,
          ...(incoming.settings.widgets ?? {}),
        },
      },
      updatedAt: Math.max(Date.now(), Number(incoming.updatedAt || 0)),
      lastSourceClientId: body.clientId,
    };

    commitHubState(nextState);
    res.json({ ok: true, state: hubState, connectedClients: getConnectedClientCount() });
  });

  app.post('/api/hub/servers/:id/action', async (req, res) => {
    const serverId = req.params.id;
    const body = req.body as { action?: ServerPowerAction; clientId?: string };
    const action = body?.action;
    if (action !== 'start' && action !== 'stop' && action !== 'restart') {
      res.status(400).json({ error: { title: 'Ошибка', message: 'Неизвестное действие' } });
      return;
    }

    const target = hubState.servers.find((s) => s.id === serverId);
    if (!target) {
      res.status(404).json({ ok: false, error: { title: 'Не найден', message: 'Сервер отсутствует' } });
      return;
    }

    if (action === 'stop') {
      stopRealServerProcess(serverId);
    }

    const now = Date.now();
    const result = applyServerPowerAction(hubState.servers, serverId, action, now);
    if (!result.ok) {
      res.status(409).json({ ok: false, error: result.error });
      return;
    }

    commitHubState({
      ...hubState,
      servers: result.servers,
      updatedAt: now,
      lastSourceClientId: body.clientId,
    });

    const trySpawnRealServer = async (srvId: string) => {
      const srv = hubState.servers.find((s) => s.id === srvId);
      if (!srv) return;

      // Ensure version-appropriate server.properties (critical for legacy MC like 1.2.5 numeric gamemode/difficulty)
      const syncedSrv = syncServerPropertiesFile(srv);
      commitHubState({
        ...hubState,
        servers: hubState.servers.map((s) => (s.id === srvId ? syncedSrv : s)),
        updatedAt: Date.now(),
        lastSourceClientId: 'server-props-sync',
      });
      syncServerFilesToDisk(srvId);

      const serverDir = getServerDir(srvId);
      const jarPath = path.join(serverDir, 'server.jar');
      const requiredJava = requiredJavaMajorForMcVersion(srv.mcVersion);

      if (!fs.existsSync(jarPath)) {
        const msg = `Файл ядра server.jar ещё не найден в ${serverDir}. Дождитесь скачивания ядра ${srv.core} ${srv.mcVersion} или пересоздайте сервер.`;
        appendServerLog(srvId, 'WARN', 'ServerForge', msg);
        recordDiagnostic('WARN', 'ServerLaunch', `[${srvId}] ${msg}`);
        return;
      }

      if (!srv.eulaAccepted) {
        recordDiagnostic('INFO', 'ServerLaunch', `[${srvId}] EULA not accepted yet`);
        return;
      }

      const javaInfo = await resolveBestJava(requiredJava);
      if (!javaInfo.found || !javaInfo.path) {
        const errMsg = `Java Runtime не найдена в системе. Для Minecraft ${srv.mcVersion} требуется Java ${requiredJava}. Нажмите «Установить Java ${requiredJava}».`;
        appendServerLog(srvId, 'ERROR', 'JavaCheck', errMsg);
        recordDiagnostic('ERROR', 'JavaCheck', `[${srvId}] ${errMsg}`);
        broadcastSse('javaError', {
          serverId: srvId,
          errorText: errMsg,
          requiredJavaMajor: requiredJava,
          currentJavaMajor: null,
        });
        return;
      }

      if (!isJavaMajorCompatible(javaInfo.majorVersion, requiredJava)) {
        const errMsg = `Обнаружена Java ${javaInfo.majorVersion}, но для Minecraft ${srv.mcVersion} нужна совместимая Java ${requiredJava} (для версий 1.2.5–1.16.5 требуется строго Java 8).`;
        appendServerLog(srvId, 'ERROR', 'JavaCheck', errMsg);
        recordDiagnostic('ERROR', 'JavaCheck', `[${srvId}] ${errMsg}`);
        broadcastSse('javaError', {
          serverId: srvId,
          errorText: errMsg,
          requiredJavaMajor: requiredJava,
          currentJavaMajor: javaInfo.majorVersion,
        });
        return;
      }

      if (runningProcesses.has(srvId)) return;

      const baseArgs = buildJvmLaunchArgs({
        ramMb: srv.ramMb,
        mcVersion: srv.mcVersion,
        nogui: srv.nogui ?? true,
        jvmFlags: srv.jvmFlags,
      });
      const vanillaJarPath = path.join(serverDir, 'vanilla-server.jar');
      if (
        srv.core === 'Fabric' &&
        (!fs.existsSync(vanillaJarPath) || fs.statSync(vanillaJarPath).size <= 1_000_000)
      ) {
        try {
          appendServerLog(
            srvId,
            'INFO',
            'ServerForge',
            `Подготовка базового vanilla-server.jar для Fabric ${srv.mcVersion}...`,
          );
          const { sizeBytes } = await ensureFabricVanillaJar(srv.mcVersion, serverDir);
          appendServerLog(
            srvId,
            'INFO',
            'ServerForge',
            `Базовый vanilla-server.jar готов (${formatBytesLabel(sizeBytes)}).`,
          );
        } catch (err) {
          const msg = `Не удалось предзагрузить vanilla-server.jar для Fabric: ${String(err)}`;
          appendServerLog(srvId, 'WARN', 'ServerForge', msg);
          recordDiagnostic('WARN', 'ServerLaunch', `[${srvId}] ${msg}`);
        }
      }
      const jarFlagIdx = baseArgs.indexOf('-jar');
      const args =
        srv.core === 'Fabric' &&
        fs.existsSync(vanillaJarPath) &&
        fs.statSync(vanillaJarPath).size > 1_000_000 &&
        jarFlagIdx >= 0
          ? [
              ...baseArgs.slice(0, jarFlagIdx),
              `-Dfabric.gameJarPath=${vanillaJarPath}`,
              ...baseArgs.slice(jarFlagIdx),
            ]
          : baseArgs;
      recordDiagnostic(
        'INFO',
        'ServerLaunch',
        `[${srvId}] Spawning ${javaInfo.path} (Java ${javaInfo.majorVersion}) ${args.join(' ')} in ${serverDir}`,
      );
      const proc = spawn(javaInfo.path, args, {
        cwd: serverDir,
        windowsHide: true,
      });
      runningProcesses.set(srvId, proc);

      const handleLine = (chunk: Buffer, isErr: boolean) => {
        const text = chunk.toString('utf8');
        const classVerMatch = text.match(/class file version\s+(\d+(?:\.\d+)?)/i);
        const recogMatch = text.match(/recognizes class file versions up to\s+(\d+(?:\.\d+)?)/i);
        if (text.includes('UnsupportedClassVersionError') && classVerMatch) {
          const requiredMajor = classVersionToJavaMajor(Number(classVerMatch[1]));
          const currentMajor = recogMatch ? classVersionToJavaMajor(Number(recogMatch[1])) : javaInfo.majorVersion;
          broadcastSse('javaError', {
            serverId: srvId,
            errorText: text.trim().slice(0, 800),
            requiredJavaMajor: requiredMajor,
            currentJavaMajor: currentMajor,
          });
        }
        for (const line of text.split(/\r?\n/)) {
          const cleanLine = line.trim();
          if (!cleanLine) continue;
          const lvl: LogEntry['level'] =
            isErr || /ERROR|FATAL|Exception|SEVERE/i.test(cleanLine)
              ? 'ERROR'
              : /WARN/i.test(cleanLine)
                ? 'WARN'
                : 'INFO';
          appendServerLog(srvId, lvl, 'Server', cleanLine);

          // Parse real Minecraft player join / leave / disconnect events from stdout
          const joinMatch = cleanLine.match(/:\s+([A-Za-z0-9_]{2,20})\s+joined the game\b/i);
          const leaveMatch = cleanLine.match(/:\s+([A-Za-z0-9_]{2,20})\s+(?:left the game|lost connection)/i);
          const listMatch = cleanLine.match(/There are \d+ of a max of \d+ players online:\s*(.*)$/i);
          if (joinMatch) {
            const pName = joinMatch[1];
            const nowTs = formatTimeStamp(new Date());
            hubState = {
              ...hubState,
              servers: hubState.servers.map((s) => {
                if (s.id !== srvId) return s;
                if (s.players.some((p) => p.name.toLowerCase() === pName.toLowerCase())) return s;
                return {
                  ...s,
                  players: [
                    ...s.players,
                    {
                      name: pName,
                      pingMs: 12,
                      role: 'player' as const,
                      joinedAt: nowTs,
                      health: 20,
                      dead: false,
                      gamemode: s.gamemode,
                      inventory: [],
                    },
                  ],
                };
              }),
              updatedAt: Date.now(),
              lastSourceClientId: 'java-players',
            };
            broadcastSse('state', { state: hubState, connectedClients: getConnectedClientCount() });
          } else if (leaveMatch) {
            const pName = leaveMatch[1];
            hubState = {
              ...hubState,
              servers: hubState.servers.map((s) => {
                if (s.id !== srvId) return s;
                const filtered = s.players.filter((p) => p.name.toLowerCase() !== pName.toLowerCase());
                if (filtered.length === s.players.length) return s;
                return { ...s, players: filtered };
              }),
              updatedAt: Date.now(),
              lastSourceClientId: 'java-players',
            };
            broadcastSse('state', { state: hubState, connectedClients: getConnectedClientCount() });
          } else if (listMatch) {
            const rawNames = listMatch[1]
              .split(',')
              .map((n) => n.trim())
              .filter((n) => /^[A-Za-z0-9_]{2,20}$/.test(n));
            const nowTs = formatTimeStamp(new Date());
            hubState = {
              ...hubState,
              servers: hubState.servers.map((s) => {
                if (s.id !== srvId) return s;
                const existingMap = new Map(s.players.map((p) => [p.name.toLowerCase(), p]));
                const nextPlayers = rawNames.map(
                  (nm) =>
                    existingMap.get(nm.toLowerCase()) ?? {
                      name: nm,
                      pingMs: 12,
                      role: 'player' as const,
                      joinedAt: nowTs,
                      health: 20,
                      dead: false,
                      gamemode: s.gamemode,
                      inventory: [],
                    },
                );
                return { ...s, players: nextPlayers };
              }),
              updatedAt: Date.now(),
              lastSourceClientId: 'java-players',
            };
            broadcastSse('state', { state: hubState, connectedClients: getConnectedClientCount() });
          }
        }
      };

      proc.stdout?.on('data', (d: Buffer) => handleLine(d, false));
      proc.stderr?.on('data', (d: Buffer) => handleLine(d, true));
      proc.on('error', (err) => {
        runningProcesses.delete(srvId);
        appendServerLog(srvId, 'ERROR', 'Server', `Ошибка запуска процесса Java: ${String(err)}`);
        flushPendingLogs(true);
        recordDiagnostic('ERROR', 'ServerLaunch', `[${srvId}] spawn error: ${String(err)}`);
      });
      proc.on('exit', (code) => {
        runningProcesses.delete(srvId);
        const exitMsg = `Процесс Java завершился с кодом ${code ?? 0}`;
        appendServerLog(srvId, code === 0 ? 'INFO' : 'WARN', 'Server', exitMsg);
        flushPendingLogs(true);
        recordDiagnostic(code === 0 ? 'INFO' : 'WARN', 'ServerLaunch', `[${srvId}] ${exitMsg}`);
      });
    };

    if (action === 'start') {
      await trySpawnRealServer(serverId);
    }

    if (action === 'restart') {
      stopRealServerProcess(serverId);
      setTimeout(() => {
        const doneNow = Date.now();
        const completed = completeServerRestart(hubState.servers, serverId, doneNow);
        commitHubState({
          ...hubState,
          servers: completed,
          updatedAt: doneNow,
          lastSourceClientId: 'server-restart-complete',
        });
        void trySpawnRealServer(serverId);
      }, 850);
    }

    res.json({ ok: true, state: hubState, connectedClients: getConnectedClientCount() });
  });

  app.post('/api/hub/servers/:id/command', (req, res) => {
    const serverId = req.params.id;
    const body = req.body as { command?: string; clientId?: string };
    const rawCommand = String(body?.command ?? '').trim();
    if (!rawCommand) {
      res.status(400).json({ error: 'Empty command' });
      return;
    }

    const target = hubState.servers.find((s) => s.id === serverId);
    if (!target) {
      res.status(404).json({ error: 'Server not found' });
      return;
    }

    const proc = runningProcesses.get(serverId);
    if (proc?.stdin?.writable) {
      try {
        proc.stdin.write(`${rawCommand}\n`);
      } catch {
        // fallback handled below
      }
    }

    const result = executeConsoleCommand(target, rawCommand);
    const now = Date.now();
    const nextServers = hubState.servers.map((srv) => {
      if (srv.id !== serverId) return srv;
      if (result.clearLogs) {
        return { ...srv, logs: [] };
      }
      return {
        ...srv,
        status: result.nextStatus ?? srv.status,
        players: result.nextPlayers ?? srv.players,
        bannedPlayers: result.nextBannedPlayers ?? srv.bannedPlayers,
        whitelist: result.nextWhitelist ?? srv.whitelist,
        whitelistEnabled: result.nextWhitelistEnabled ?? srv.whitelistEnabled,
        logs: [...srv.logs, ...result.logsToAdd].slice(-250),
      };
    });

    commitHubState({
      ...hubState,
      servers: nextServers,
      updatedAt: now,
      lastSourceClientId: body.clientId,
    });
    if (result.nextBannedPlayers || result.nextWhitelist || result.nextWhitelistEnabled !== undefined || result.nextPlayers) {
      syncServerFilesToDisk(serverId);
    }

    if (result.nextStatus === 'restarting') {
      setTimeout(() => {
        const doneNow = Date.now();
        const restarted = applyServerPowerAction(hubState.servers, serverId, 'restart', doneNow);
        if (restarted.ok) {
          commitHubState({
            ...hubState,
            servers: completeServerRestart(restarted.servers, serverId, doneNow + 50),
            updatedAt: doneNow + 50,
            lastSourceClientId: 'server-restart-complete',
          });
        }
      }, 850);
    }

    res.json({ ok: true, state: hubState });
  });

  app.get('/api/hub/events', (req, res) => {
    const clientId = String(req.query.clientId || req.ip || 'anon').slice(0, 80);
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let bucket = sseClients.get(clientId);
    if (!bucket) {
      bucket = new Set<express.Response>();
      sseClients.set(clientId, bucket);
    }
    bucket.add(res);

    res.write(
      `event: state\ndata: ${JSON.stringify({ state: hubState, connectedClients: getConnectedClientCount() })}\n\n`,
    );
    broadcastSse('clients', { connectedClients: getConnectedClientCount() });

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
      }
    }, 20000);

    req.on('close', () => {
      clearInterval(keepAlive);
      const b = sseClients.get(clientId);
      if (b) {
        b.delete(res);
        if (b.size === 0) {
          sseClients.delete(clientId);
        }
      }
      broadcastSse('clients', { connectedClients: getConnectedClientCount() });
    });
  });

  app.get('/api/hub/network-info', async (req, res) => {
    const hostHeader = req.get('host') || `localhost:${PORT}`;
    const proto = req.get('x-forwarded-proto') || req.protocol || 'http';
    const { lanUrls, radminIps } = getNetworkAddresses(PORT);
    const playitAvailable = await checkCommandExists('playit');
    res.json({
      origin: `${proto}://${hostHeader}`,
      appUrl: process.env.APP_URL || `${proto}://${hostHeader}`,
      lanUrls,
      radminIps,
      playitAvailable,
      connectedClients: getConnectedClientCount(),
    });
  });

  const sha256Cache = new Map<string, { size: number; mtimeMs: number; sha256: string }>();

  const getFileSha256Hex = async (filePath: string): Promise<string | undefined> => {
    try {
      const stat = fs.statSync(filePath);
      const cached = sha256Cache.get(filePath);
      if (cached && cached.size === stat.size && cached.mtimeMs === stat.mtimeMs) {
        return cached.sha256;
      }
      const hash = crypto.createHash('sha256');
      await new Promise<void>((resolve, reject) => {
        const stream = fs.createReadStream(filePath);
        stream.on('data', (chunk) => hash.update(chunk));
        stream.on('end', () => resolve());
        stream.on('error', reject);
      });
      const digest = hash.digest('hex');
      sha256Cache.set(filePath, { size: stat.size, mtimeMs: stat.mtimeMs, sha256: digest });
      return digest;
    } catch {
      return undefined;
    }
  };

  const getAppDownloadInfo = () => {
    const version = APP_VERSION;

    const winFilename = `ServerForge-Setup-${version}.exe`;
    const winPath = path.resolve(__dirname, 'dist-electron', winFilename);
    const winExists = fs.existsSync(winPath);
    const winStat = winExists ? fs.statSync(winPath) : null;

    const apkCandidates = [
      `ServerForge-v${version}.apk`,
      `ServerForge-v${version}-debug.apk`,
    ];
    let apkFilename = `ServerForge-v${version}-debug.apk`;
    let apkPath = path.resolve(__dirname, 'dist-apk', apkFilename);
    let apkExists = false;
    for (const candidate of apkCandidates) {
      const candidatePath = path.resolve(__dirname, 'dist-apk', candidate);
      if (fs.existsSync(candidatePath)) {
        apkFilename = candidate;
        apkPath = candidatePath;
        apkExists = true;
        break;
      }
    }
    const apkStat = apkExists ? fs.statSync(apkPath) : null;

    return {
      version,
      win: {
        available: winExists,
        filename: winFilename,
        filePath: winPath,
        sizeBytes: winStat ? winStat.size : 0,
        mtimeMs: winStat ? winStat.mtimeMs : 0,
        url: '/api/app/download/win',
        buildCmd: 'npm install -D electron electron-builder && npm run dist:win',
      },
      android: {
        available: apkExists,
        filename: apkFilename,
        filePath: apkPath,
        sizeBytes: apkStat ? apkStat.size : 0,
        mtimeMs: apkStat ? apkStat.mtimeMs : 0,
        url: '/api/app/download/android',
        buildCmd: 'npm run build:apk',
      },
    };
  };

  app.get('/api/app/version', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      version: APP_VERSION,
      releaseDate: APP_RELEASE_DATE,
      changelog: APP_CHANGELOG,
    });
  });

  app.get('/api/app/diagnostics', async (_req, res) => {
    const info = getAppDownloadInfo();
    const javaStatus = await resolveBestJava();
    const diskServerFiles: Record<string, string[]> = {};
    for (const srv of hubState.servers) {
      try {
        const dir = getServerDir(srv.id);
        diskServerFiles[srv.id] = fs.existsSync(dir) ? fs.readdirSync(dir).slice(0, 40) : [];
      } catch {
        diskServerFiles[srv.id] = [];
      }
    }
    res.json({
      generatedAt: new Date().toISOString(),
      version: info.version,
      platform: process.platform,
      arch: process.arch,
      nodeVersion: process.version,
      javaStatus,
      backendLogs: appDiagnosticsLog.slice(-300),
      diagnosticsLogFile: DIAGNOSTICS_LOG_FILE,
      diskServerFiles,
    });
  });

  app.get('/api/app/downloads', async (_req, res) => {
    const info = getAppDownloadInfo();
    const [winSha256, apkSha256] = await Promise.all([
      info.win.available ? getFileSha256Hex(info.win.filePath) : Promise.resolve(undefined),
      info.android.available ? getFileSha256Hex(info.android.filePath) : Promise.resolve(undefined),
    ]);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      version: info.version,
      win: {
        available: info.win.available,
        filename: info.win.filename,
        sizeBytes: info.win.sizeBytes,
        mtimeMs: info.win.mtimeMs,
        sha256: winSha256,
        url: info.win.url,
        buildCmd: info.win.buildCmd,
      },
      android: {
        available: info.android.available,
        filename: info.android.filename,
        sizeBytes: info.android.sizeBytes,
        mtimeMs: info.android.mtimeMs,
        sha256: apkSha256,
        url: info.android.url,
        buildCmd: info.android.buildCmd,
      },
    });
  });

  app.get('/api/app/download/:target', (req, res) => {
    const target = String(req.params.target);
    const info = getAppDownloadInfo();
    const item = target === 'win' ? info.win : target === 'android' ? info.android : null;
    if (!item || !item.available) {
      res.status(404).json({ error: 'Сборка пока не готова на этом сервере.' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Total-Size', String(item.sizeBytes));
    res.download(item.filePath, item.filename);
  });

  app.get('/api/app/download/:target/chunk', (req, res) => {
    const target = String(req.params.target);
    const info = getAppDownloadInfo();
    const item = target === 'win' ? info.win : target === 'android' ? info.android : null;
    if (!item || !item.available) {
      res.status(404).json({ error: 'Сборка пока не готова на этом сервере.' });
      return;
    }
    const totalSize = item.sizeBytes;
    const maxChunkBytes = 8 * 1024 * 1024;
    const start = Math.max(0, Math.floor(Number(req.query.start ?? 0)));
    const requestedEnd = Math.floor(Number(req.query.end ?? Math.min(totalSize - 1, start + 4 * 1024 * 1024 - 1)));
    if (!Number.isFinite(start) || !Number.isFinite(requestedEnd) || start >= totalSize || requestedEnd < start) {
      res.status(416).json({ error: 'Некорректный диапазон байтов' });
      return;
    }
    const end = Math.min(totalSize - 1, requestedEnd, start + maxChunkBytes - 1);
    const length = end - start + 1;

    res.status(200);
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Length', String(length));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store, no-transform');
    res.setHeader('X-Total-Size', String(totalSize));
    res.setHeader('X-Chunk-Start', String(start));
    res.setHeader('X-Chunk-End', String(end));
    res.setHeader('X-File-Name', item.filename);

    const stream = fs.createReadStream(item.filePath, { start, end });
    stream.on('error', (err) => {
      if (!res.headersSent) {
        res.status(500).json({ error: String(err) });
      } else {
        res.destroy(err);
      }
    });
    stream.pipe(res);
  });

  app.get('/api/catalog/search', async (req, res) => {
    const query = String(req.query.q ?? '').trim();
    const tab = (String(req.query.tab ?? 'mods') as CatalogTab) || 'mods';
    const source = String(req.query.source ?? 'all');
    const sort = String(req.query.sort ?? 'relevance');
    const limit = Math.min(50, Math.max(10, Number(req.query.limit ?? 20)));
    const offset = Math.max(0, Number(req.query.offset ?? 0));
    const versions = String(req.query.versions ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const loaders = String(req.query.loaders ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const categories = String(req.query.categories ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const cacheKey = JSON.stringify({ query, tab, source, sort, limit, offset, versions, loaders, categories });
    const nowMs = Date.now();
    const cached = catalogCache.get(cacheKey);
    if (cached && cached.expiresAt > nowMs) {
      res.json(cached.payload);
      return;
    }

    const executeCatalogSearch = async () => {
      const mrIndexMap: Record<string, string> = {
        relevance: 'relevance',
        downloads: 'downloads',
        likes: 'follows',
        newest: 'newest',
        updated: 'updated',
      };
      const mrIndex = mrIndexMap[sort] || 'relevance';

      const fetchModrinth = async () => {
        if (source !== 'all' && source !== 'modrinth') {
          return { hits: [] as CatalogProject[], total: 0, live: false };
        }
        try {
          const facets = buildModrinthFacets(tab, versions, loaders, categories);
          const params = new URLSearchParams({
            limit: String(limit),
            offset: String(offset),
            index: mrIndex,
            facets,
          });
          if (query) params.set('query', query);
          const data = await fetchJsonWithTimeout<{
            hits: RawModrinthHit[];
            total_hits: number;
          }>(`https://api.modrinth.com/v2/search?${params.toString()}`, {}, 5000);
          return {
            hits: (data.hits ?? []).map((h) => modrinthHitToCatalogProject(h, tab)),
            total: data.total_hits ?? (data.hits?.length ?? 0),
            live: true,
          };
        } catch {
          return { hits: [] as CatalogProject[], total: 0, live: false };
        }
      };

      const fetchCurseForge = async () => {
        if (source !== 'all' && source !== 'curseforge') {
          return { hits: [] as CatalogProject[], total: 0, live: false };
        }
        try {
          const classId = CF_CLASS_BY_TAB[tab] ?? 6;
          const cfSortMap: Record<string, number> = {
            relevance: 1,
            downloads: 6,
            likes: 2,
            newest: 11,
            updated: 3,
          };
          const cfLoaderByName: Record<string, number> = {
            forge: 1,
            fabric: 4,
            quilt: 5,
            neoforge: 6,
          };
          const params = new URLSearchParams({
            gameId: '432',
            classId: String(classId),
            pageSize: String(Math.min(50, limit)),
            index: String(offset),
            sortField: String(cfSortMap[sort] ?? 1),
            sortOrder: 'desc',
          });
          if (query) params.set('searchFilter', query);
          if (versions[0]) params.set('gameVersion', versions[0]);
          const matchedLoaderId = loaders
            .map((l) => cfLoaderByName[l.toLowerCase()])
            .find((id): id is number => Boolean(id));
          if (matchedLoaderId) params.set('modLoaderType', String(matchedLoaderId));
          const cfRes = await fetchJsonWithTimeout<{
            data: RawCurseForgeMod[];
            pagination?: { totalCount?: number };
          }>(
            `${CF_KEYLESS_BASE}/mods/search?${params.toString()}`,
            {},
            3500,
          );
          const hits = (cfRes.data ?? []).map((m) => mapCurseForgeMod(m, tab));
          return {
            hits,
            total: cfRes.pagination?.totalCount ?? hits.length,
            live: true,
          };
        } catch {
          return { hits: [] as CatalogProject[], total: 0, live: false };
        }
      };

      const [mrResult, cfResult] = await Promise.all([fetchModrinth(), fetchCurseForge()]);
      const totalHits = Math.max(mrResult.total, cfResult.total);
      const payload = {
        modrinthHits: mrResult.hits,
        curseforgeHits: cfResult.hits,
        totalModrinth: mrResult.total,
        totalCurseforge: cfResult.total,
        totalHits,
        liveModrinth: mrResult.live,
        liveCurseforge: cfResult.live,
      };

      if (mrResult.live || cfResult.live) {
        if (catalogCache.size > 160) {
          const firstKey = catalogCache.keys().next().value;
          if (firstKey) catalogCache.delete(firstKey);
        }
        const t = Date.now();
        catalogCache.set(cacheKey, {
          expiresAt: t + 300_000,
          staleUntil: t + 900_000,
          payload,
        });
      }
      return payload;
    };

    // Stale-while-revalidate: serve immediately and refresh in background
    if (cached && cached.staleUntil > nowMs) {
      res.json(cached.payload);
      void executeCatalogSearch().catch(() => {});
      return;
    }

    const payload = await executeCatalogSearch();
    res.json(payload);
  });

  app.get('/api/catalog/project/:source/:id', async (req, res) => {
    const source = req.params.source;
    const rawId = req.params.id.replace(/^(mr|cf)-/, '');

    if (source === 'modrinth') {
      try {
        const [proj, members, versions] = await Promise.all([
          fetchJsonWithTimeout<RawModrinthProject>(
            `https://api.modrinth.com/v2/project/${encodeURIComponent(rawId)}`,
          ),
          fetchJsonWithTimeout<RawModrinthMember[]>(
            `https://api.modrinth.com/v2/project/${encodeURIComponent(rawId)}/members`,
          ).catch(() => [] as RawModrinthMember[]),
          fetchJsonWithTimeout<RawModrinthVersion[]>(
            `https://api.modrinth.com/v2/project/${encodeURIComponent(rawId)}/version`,
          ).catch(() => [] as RawModrinthVersion[]),
        ]);

        const tab = modrinthTypeToTab(proj.project_type);
        const rawCats = [
          ...(proj.categories ?? []),
          ...(proj.additional_categories ?? []),
        ];
        const loaders = mapLoaders(rawCats);
        const shaderLoaders = tab === 'shaders' ? mapShaderLoaders(rawCats) : undefined;
        const updated = formatRelativeDaysRu(proj.updated);
        const published = formatRelativeDaysRu(proj.published);
        const latestVer = versions[0];
        const primaryFile =
          latestVer?.files?.find((f) => f.primary) ?? latestVer?.files?.[0];
        const ownerMember = members[0]?.user;

        const catalogProj: CatalogProject = {
          id: `mr-${proj.id}`,
          source: 'modrinth',
          slug: proj.slug,
          tab,
          name: proj.title,
          author: ownerMember?.username || 'Modrinth Creator',
          authorId: proj.organization || ownerMember?.username,
          organizationId: proj.organization,
          description: proj.description,
          iconBg:
            typeof proj.color === 'number'
              ? `#${proj.color.toString(16).padStart(6, '0')}`
              : '#262932',
          iconEmoji: '🧩',
          iconId: 'emerald:cube',
          iconUrl: proj.icon_url || undefined,
          environment: mapModrinthEnvironment(proj.client_side, proj.server_side),
          categories: mapCategoriesToRu(rawCats),
          loaders: loaders.length > 0 ? loaders : ['Fabric'],
          shaderLoaders,
          gameVersions: (proj.game_versions ?? []).slice(-16).reverse(),
          downloadsCount: proj.downloads,
          downloadsLabel: formatCompactRu(proj.downloads),
          likesCount: proj.followers,
          updatedDaysAgo: updated.daysAgo,
          publishedDaysAgo: published.daysAgo,
          updatedAtLabel: updated.label,
          publishedAtLabel: published.label,
          version: latestVer?.version_number || 'latest',
          fileName: primaryFile?.filename || `${proj.slug}.jar`,
          downloadUrl: primaryFile?.url,
          sizeKb: Math.max(32, Math.round((primaryFile?.size ?? 512000) / 1024)),
          externalUrl: `https://modrinth.com/${proj.project_type}/${proj.slug}`,
          discordUrl: proj.discord_url || undefined,
          donateUrl: proj.donation_urls?.[0]?.url || undefined,
          licenseId: proj.license?.id || proj.license?.name || 'MIT',
          openSource: Boolean(
            proj.license?.id && proj.license.id !== 'LicenseRef-All-Rights-Reserved',
          ),
          defaultCore: loaders[0] ?? 'Fabric',
          defaultMcVersion: (proj.game_versions ?? []).slice(-1)[0] ?? '1.21.11',
          defaultLoaderVersion: '0.16.10',
          defaultRamMb: 4096,
          defaultMaxPlayers: 20,
          modCategory:
            tab === 'plugins'
              ? 'plugin'
              : tab === 'datapacks' || tab === 'resourcepacks' || tab === 'shaders'
                ? 'datapack'
                : 'mod',
        };

        const mappedMembers: CatalogTeamMember[] = members.map((m) => ({
          id: m.user.id,
          username: m.user.username,
          role: m.role || 'Member',
          avatarUrl: m.user.avatar_url,
        }));

        const mappedVersions: CatalogProjectVersion[] = versions.slice(0, 60).map((v) => {
          const pFile = v.files?.find((f) => f.primary) ?? v.files?.[0];
          const rel = formatRelativeDaysRu(v.date_published);
          return {
            id: v.id,
            versionNumber: v.version_number,
            name: v.name,
            versionType: v.version_type,
            gameVersions: v.game_versions ?? [],
            loaders: v.loaders ?? [],
            publishedAt: v.date_published,
            publishedLabel: rel.label,
            downloads: v.downloads ?? 0,
            downloadsLabel: formatCompactRu(v.downloads ?? 0),
            changelog: v.changelog,
            fileName: pFile?.filename || `${proj.slug}-${v.version_number}.jar`,
            downloadUrl: pFile?.url,
            sizeKb: Math.max(16, Math.round((pFile?.size ?? 512000) / 1024)),
            externalUrl: `https://modrinth.com/${proj.project_type}/${proj.slug}/version/${v.id}`,
          };
        });

        const details: CatalogProjectDetails = {
          project: catalogProj,
          body: proj.body || proj.description,
          license: proj.license?.id || proj.license?.name || 'MIT',
          publishedLabel: published.label,
          updatedLabel: updated.label,
          discordUrl: proj.discord_url || undefined,
          donateUrl: proj.donation_urls?.[0]?.url || undefined,
          sourceUrl: proj.source_url || catalogProj.externalUrl,
          members: mappedMembers,
          versions: mappedVersions,
          gallery: (proj.gallery ?? []).map((g) => ({
            url: g.url,
            title: g.title,
            description: g.description,
          })),
        };

        res.json(details);
        return;
      } catch (err) {
        res.status(404).json({ error: String(err) });
        return;
      }
    }

    if (source === 'curseforge') {
      try {
        const [modRes, descRes, filesRes] = await Promise.all([
          fetchJsonWithTimeout<{ data: RawCurseForgeMod }>(
            `${CF_KEYLESS_BASE}/mods/${encodeURIComponent(rawId)}`,
            {},
            3500,
          ),
          fetchJsonWithTimeout<{ data: string }>(
            `${CF_KEYLESS_BASE}/mods/${encodeURIComponent(rawId)}/description`,
            {},
            3500,
          ).catch(() => ({ data: '' })),
          fetchJsonWithTimeout<{ data: RawCurseForgeMod['latestFiles'] }>(
            `${CF_KEYLESS_BASE}/mods/${encodeURIComponent(rawId)}/files?pageSize=30`,
            {},
            3500,
          ).catch(() => ({ data: [] })),
        ]);
        const project = mapCurseForgeMod(modRes.data, 'mods');
        const files = filesRes.data ?? [];
        const versions: CatalogProjectVersion[] = files.map((f) => ({
          id: String(f.id),
          versionNumber: f.displayName,
          name: f.displayName,
          versionType: f.releaseType === 1 ? 'release' : f.releaseType === 2 ? 'beta' : 'alpha',
          gameVersions: f.gameVersions.filter((g) => /^\d+\.\d+/.test(g)),
          loaders: f.gameVersions.filter((g) => !/^\d+\.\d+/.test(g)),
          publishedAt: f.fileDate,
          publishedLabel: formatRelativeDaysRu(f.fileDate).label,
          downloads: f.downloadCount ?? 0,
          downloadsLabel: formatCompactRu(f.downloadCount ?? 0),
          fileName: f.fileName,
          downloadUrl: f.downloadUrl,
          sizeKb: Math.max(32, Math.round(f.fileLength / 1024)),
          externalUrl: project.externalUrl,
        }));
        const details: CatalogProjectDetails = {
          project,
          body: descRes.data || project.description,
          license: 'CurseForge License',
          publishedLabel: project.publishedAtLabel || '1 год назад',
          updatedLabel: project.updatedAtLabel,
          sourceUrl: project.externalUrl,
          members: [
            {
              id: project.authorId || project.author,
              username: project.author,
              role: 'Author',
              avatarUrl: project.iconUrl,
            },
          ],
          versions,
          gallery: project.gallery ?? [],
        };
        res.json(details);
        return;
      } catch (err) {
        res.status(404).json({ error: String(err) });
        return;
      }
    }

    res.status(404).json({ error: 'Not found' });
  });

  app.get('/api/catalog/author/:id', async (req, res) => {
    const idOrName = decodeURIComponent(req.params.id).trim();
    const slugGuess = idOrName.toLowerCase().replace(/[^a-z0-9-]+/g, '-');

    // 1. Try Modrinth organization endpoint first
    try {
      const org = await fetchJsonWithTimeout<RawModrinthOrg>(
        `https://api.modrinth.com/v3/organization/${encodeURIComponent(idOrName)}`,
      ).catch(() =>
        fetchJsonWithTimeout<RawModrinthOrg>(
          `https://api.modrinth.com/v3/organization/${encodeURIComponent(slugGuess)}`,
        ),
      );
      let projects: CatalogProject[] = [];
      if (org.projects && org.projects.length > 0) {
        const idsParam = JSON.stringify(org.projects.slice(0, 24));
        const rawProjects = await fetchJsonWithTimeout<RawModrinthProject[]>(
          `https://api.modrinth.com/v2/projects?ids=${encodeURIComponent(idsParam)}`,
        ).catch(() => [] as RawModrinthProject[]);
        projects = rawProjects.map((p) =>
          modrinthHitToCatalogProject({
            project_id: p.id,
            project_type: p.project_type,
            slug: p.slug,
            author: org.name,
            organization: org.name,
            organization_id: org.id,
            title: p.title,
            description: p.description,
            categories: p.categories,
            display_categories: p.categories,
            versions: p.game_versions ?? p.versions,
            downloads: p.downloads,
            follows: p.followers,
            icon_url: p.icon_url,
            date_created: p.published,
            date_modified: p.updated,
            license: p.license?.id,
            client_side: p.client_side,
            server_side: p.server_side,
            color: p.color,
          }),
        );
      }
      const totalDl = projects.reduce((s, p) => s + p.downloadsCount, 0);
      const profile: CatalogAuthorProfile = {
        id: org.id,
        slug: org.slug,
        name: org.name,
        isOrganization: true,
        bio: org.description || `Организация ${org.name}`,
        avatarUrl: org.icon_url,
        totalDownloadsLabel: formatCompactRu(totalDl),
        externalUrl: `https://modrinth.com/organization/${org.slug}`,
        source: 'modrinth',
        members: (org.members ?? []).map((m) => ({
          id: m.user.id,
          username: m.user.username,
          role: m.role || 'Member',
          avatarUrl: m.user.avatar_url,
        })),
        projects,
      };
      res.json(profile);
      return;
    } catch {
      // fall through to user lookup
    }

    // 2. Try Modrinth user endpoint
    try {
      const [user, rawProjects] = await Promise.all([
        fetchJsonWithTimeout<{
          id: string;
          username: string;
          name?: string;
          avatar_url?: string;
          bio?: string;
          role?: string;
        }>(`https://api.modrinth.com/v2/user/${encodeURIComponent(idOrName)}`),
        fetchJsonWithTimeout<RawModrinthProject[]>(
          `https://api.modrinth.com/v2/user/${encodeURIComponent(idOrName)}/projects`,
        ).catch(() => [] as RawModrinthProject[]),
      ]);
      const projects = rawProjects.map((p) =>
        modrinthHitToCatalogProject({
          project_id: p.id,
          project_type: p.project_type,
          slug: p.slug,
          author: user.username,
          author_id: user.id,
          title: p.title,
          description: p.description,
          categories: p.categories,
          display_categories: p.categories,
          versions: p.game_versions ?? p.versions,
          downloads: p.downloads,
          follows: p.followers,
          icon_url: p.icon_url,
          date_created: p.published,
          date_modified: p.updated,
          license: p.license?.id,
          client_side: p.client_side,
          server_side: p.server_side,
          color: p.color,
        }),
      );
      const totalDl = projects.reduce((s, p) => s + p.downloadsCount, 0);
      const profile: CatalogAuthorProfile = {
        id: user.id,
        slug: user.username,
        name: user.name || user.username,
        isOrganization: false,
        bio: user.bio || `Проекты автора ${user.username} на Modrinth`,
        avatarUrl: user.avatar_url,
        totalDownloadsLabel: formatCompactRu(totalDl),
        externalUrl: `https://modrinth.com/user/${user.username}`,
        source: 'modrinth',
        members: [
          {
            id: user.id,
            username: user.username,
            role: 'Owner',
            avatarUrl: user.avatar_url,
          },
        ],
        projects,
      };
      res.json(profile);
      return;
    } catch {
      res.status(404).json({ error: 'Author not found' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const patched = result.code
          .replace(
            'await wsTransport.connect(handlers);',
            'return;',
          )
          .replace(
            'await wsTransport.disconnect();',
            'return;',
          )
          .replace(
            'wsTransport.send(data);',
            'return;',
          )
          .replace(
            'ws.send(JSON.stringify(data));',
            'ws?.send(JSON.stringify(data));',
          )
          .replace(
            /new WebSocket\(`\$\{socketProtocol\}:\/\/\$\{socketHost\}\?token=\$\{wsToken\}`,\s*"vite-hmr"\)/g,
            'null',
          );
        res.setHeader('Cache-Control', 'no-store');
        res.type('application/javascript').send(patched);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = process.env.SERVERFORGE_DIST_DIR || path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.use((err: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const message = err instanceof Error ? err.stack || err.message : String(err);
    recordDiagnostic('ERROR', 'Express', `${req.method} ${req.originalUrl}: ${message}`);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Внутренняя ошибка сервера' });
    }
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ServerForge Hub listening on http://0.0.0.0:${PORT}`);
    // Pre-warm catalog caches & Mojang versions in background for instant first load
    setTimeout(() => {
      const base = `http://127.0.0.1:${PORT}`;
      const tabs: CatalogTab[] = ['mods', 'serverpacks', 'plugins', 'datapacks', 'resourcepacks', 'shaders'];
      void fetch(`${base}/api/minecraft/versions`).catch(() => {});
      for (const t of tabs) {
        void fetch(`${base}/api/catalog/search?q=&tab=${t}&source=all&sort=relevance&limit=20&offset=0`).catch(() => {});
      }
    }, 600);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
