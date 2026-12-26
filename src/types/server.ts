export type ServerCore = 'Fabric' | 'Vanilla' | 'Paper' | 'Forge' | 'NeoForge' | 'Quilt';

export type ServerStatus = 'stopped' | 'starting' | 'running' | 'restarting';

export type ServerTab =
  | 'content'
  | 'files'
  | 'worlds'
  | 'monitoring'
  | 'logs'
  | 'access'
  | 'properties'
  | 'manage';

export type MainView =
  | 'home'
  | 'server'
  | 'discover'
  | 'project'
  | 'author'
  | 'monitoring_all'
  | 'settings';

export type AccentTheme = 'emerald' | 'sky' | 'amber' | 'violet';

export type HubThemeMode = 'dark' | 'light' | 'oled' | 'system';

export type HubSettingsTab =
  | 'appearance'
  | 'features'
  | 'behavior'
  | 'language'
  | 'profile'
  | 'social'
  | 'privacy'
  | 'isolation'
  | 'java'
  | 'window'
  | 'hooks'
  | 'sync'
  | 'resources'
  | 'troubleshooting';

export type SurfaceContrast = 'obsidian' | 'slate' | 'midnight';

export type ProjectSourcePlatform = 'modrinth' | 'curseforge';

export type CatalogSourceFilter = 'all' | 'modrinth' | 'curseforge';

export type ModEnvironment =
  | 'client_only'
  | 'server_only'
  | 'client_and_server'
  | 'singleplayer_only';

export interface ModItem {
  id: string;
  name: string;
  author: string;
  version: string;
  fileName: string;
  category: 'mod' | 'datapack' | 'plugin';
  enabled: boolean;
  sizeKb: number;
  iconBg: string;
  iconSymbol: string;
  iconUrl?: string;
  description?: string;
  environment?: ModEnvironment;
  openSource?: boolean;
  thirdParty?: boolean;
  frozen?: boolean;
  sourcePlatform?: ProjectSourcePlatform;
  externalUrl?: string;
  projectSlug?: string;
  isDependency?: boolean;
}

export interface ServerFileItem {
  id: string;
  name: string;
  path: string;
  type: 'file' | 'folder';
  sizeLabel: string;
  createdAt?: string;
  modifiedAt: string;
  content?: string;
}

export interface WorldItem {
  id: string;
  name: string;
  dimension: 'Overworld' | 'Nether' | 'End' | string;
  seed: string;
  sizeMb: number;
  lastSaved: string;
  sourceMod?: string;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  level: 'INFO' | 'WARN' | 'ERROR';
  source: string;
  message: string;
}

export interface TelemetryPoint {
  time: string;
  timestampMs?: number;
  cpu: number; // %
  gpu: number; // %
  ramMb: number; // MB
  rxKbps: number; // incoming KB/s
  txKbps: number; // outgoing KB/s
  tps: number; // 0-20
}

export interface DeathLocation {
  x: number;
  y: number;
  z: number;
  dimension: string;
  at: string;
}

export interface InventoryItem {
  id: string;
  item: string;
  count: number;
}

export interface LaunchHistoryEntry {
  id: string;
  startedAt: number;
  stoppedAt: number;
  durationSeconds: number;
  peakCpu: number;
  peakRamMb: number;
  logs: LogEntry[];
}

export interface PlayerEntry {
  name: string;
  pingMs: number;
  role: 'admin' | 'player';
  joinedAt: string;
  health?: number;
  dead?: boolean;
  gamemode?: 'survival' | 'creative' | 'adventure' | 'spectator';
  lastDeathPos?: DeathLocation | null;
  inventory?: InventoryItem[];
}

export interface ServerIconPreset {
  id: string;
  label: string;
  bg: string;
  fg: string;
  emoji: string;
}

export interface ServerInstance {
  id: string;
  name: string;
  description: string;
  core: ServerCore;
  mcVersion: string;
  loaderVersion: string;
  status: ServerStatus;
  iconId: string;
  customIconUrl?: string;
  port: number;
  ramMb: number;
  maxPlayers: number;
  gamemode: 'survival' | 'creative' | 'adventure' | 'spectator';
  difficulty: 'peaceful' | 'easy' | 'normal' | 'hard';
  hardcore?: boolean;
  pvp?: boolean;
  viewDistance?: number;
  simulationDistance?: number;
  spawnMonsters?: boolean;
  enableCommandBlock?: boolean;
  levelType?: string;
  generateStructures?: boolean;
  onlineMode: boolean;
  whitelistEnabled?: boolean;
  whitelist?: string[];
  bannedPlayers?: string[];
  eulaAccepted?: boolean;
  coreJarDownloaded?: boolean;
  coreJarPath?: string;
  pendingRestartReasons?: string[];
  playitAddress?: string;
  connectionMethod?: 'lan' | 'wifi' | 'radmin' | 'playit';
  monitorIntervalMs?: number;
  cpuAlertPct?: number;
  ramAlertPct?: number;
  groupName?: string;
  hiddenFromHome?: boolean;
  accessScope?: 'local' | 'shared';
  ownerName?: string;
  lastPingMs?: number;
  launchHistory?: LaunchHistoryEntry[];
  motd: string;
  jvmFlags: string;
  autoRestart: boolean;
  updateChannel?: 'release' | 'beta' | 'alpha';
  javaPath?: string;
  envVars?: string;
  preLaunchCmd?: string;
  wrapperCmd?: string;
  postExitCmd?: string;
  nogui?: boolean;
  consoleWidth?: number;
  consoleHeight?: number;
  overrideGlobalSettings?: boolean;
  syncOverrides?: {
    serverProps: boolean;
    playersList: boolean;
    resourcePacks: boolean;
    commandHistory: boolean;
    savedTools: boolean;
  };
  uptimeSeconds: number;
  totalPlaySeconds: number;
  lastRunAt: number | null;
  createdAt: number;
  folderPath: string;
  players: PlayerEntry[];
  mods: ModItem[];
  files: ServerFileItem[];
  worlds: WorldItem[];
  logs: LogEntry[];
  telemetry: TelemetryPoint[];
}

export interface DownloadTask {
  id: string;
  title: string;
  subtitle: string;
  kind: 'new_server' | 'ready_server' | 'mod' | 'core_update';
  iconId: string;
  status: 'downloading' | 'completed' | 'failed';
  progress: number; // 0..100
  speedMbps?: number;
  createdAt: number;
  serverId?: string;
}

export interface HubWidgetsConfig {
  showRightPanel: boolean;
  showCpuChart: boolean;
  showGpuChart: boolean;
  showRamChart: boolean;
  showTrafficChart: boolean;
  showQuickConsole: boolean;
  showPlayersList: boolean;
  compactModTable: boolean;
  showServerDescription: boolean;
  showUptimeStats: boolean;
}

export interface HubSettings {
  theme: 'dark' | 'darker' | 'light' | 'oled' | 'system';
  surfaceContrast: SurfaceContrast;
  accent: AccentTheme;
  accentColorHex: string;
  uiDensity: 'comfortable' | 'compact';
  animationsEnabled: boolean;
  hostUsername: string;
  hostAvatarUrl?: string;
  hostBio?: string;
  defaultInstallDir: string;
  syncTheme?: boolean;
  advancedEffects?: boolean;
  systemWindowFrame?: boolean;
  syncFeatures?: boolean;
  featureWorldsTab?: boolean;
  featureFilesTab?: boolean;
  featureMonitoringTab?: boolean;
  sidebarAllMonitoring?: boolean;
  sidebarProfileButton?: boolean;
  sidebarMaxServers?: number;
  sidebarVisibleCount?: number;
  customGroups?: string[];
  homeShowRecent?: boolean;
  syncBehavior?: boolean;
  minimizeOnLaunch?: boolean;
  restoreFocusOnExit?: boolean;
  compactLibrary?: boolean;
  showPlaytime?: boolean;
  confirmThirdPartyPacks?: boolean;
  onlyDangerousWarnings?: boolean;
  friendRequestsPolicy?: 'all' | 'friends_of_friends' | 'nobody';
  coopInvitesPolicy?: 'all' | 'friends' | 'nobody';
  serverInvitesPolicy?: 'all' | 'friends' | 'nobody';
  privacyDiscordRpc?: boolean;
  privacyTelemetry?: boolean;
  installId?: string;
  sandboxEnabled?: boolean;
  sandboxNet?: boolean;
  sandboxDownloads?: boolean;
  sandboxDocuments?: boolean;
  sandboxExtraDirs?: string[];
  defaultRamMb?: number;
  defaultJavaPath?: string;
  consoleFullscreen?: boolean;
  consoleWindowWidth?: number;
  consoleWindowHeight?: number;
  preLaunchCmd?: string;
  wrapperCmd?: string;
  postExitCmd?: string;
  syncGameSettings?: boolean;
  syncServerList?: boolean;
  syncResourcePacks?: boolean;
  syncCommandHistory?: boolean;
  syncSavedTools?: boolean;
  cacheLimitGb?: number;
  maxConcurrentDownloads?: number;
  maxConcurrentWrites?: number;
  alwaysShowDebugInfo?: boolean;
  widgets: HubWidgetsConfig;
}

export interface CreateServerInput {
  name: string;
  description: string;
  core: ServerCore;
  mcVersion: string;
  loaderVersion: string;
  ramMb: number;
  port: number;
  maxPlayers: number;
  iconId: string;
  customIconUrl?: string;
  autoStart: boolean;
  hardcore?: boolean;
  gamemode?: 'survival' | 'creative' | 'adventure' | 'spectator';
  difficulty?: 'peaceful' | 'easy' | 'normal' | 'hard';
  pvp?: boolean;
  onlineMode?: boolean;
  viewDistance?: number;
  spawnMonsters?: boolean;
  enableCommandBlock?: boolean;
}

export interface AppErrorToast {
  id: string;
  title: string;
  message: string;
  createdAt: number;
}

export type CatalogTab =
  | 'serverpacks'
  | 'mods'
  | 'resourcepacks'
  | 'datapacks'
  | 'shaders'
  | 'plugins';

export type CatalogEnvironment = 'Клиент' | 'Сервер' | 'Клиент и сервер';

export type CatalogExclusionFlag =
  | 'ai_content'
  | 'ai_features'
  | 'ads'
  | 'flashing_lights'
  | 'system_access'
  | 'telemetry'
  | 'paid'
  | 'archived';

export interface CatalogGalleryImage {
  url: string;
  title?: string;
  description?: string;
}

export interface CatalogProject {
  id: string;
  source?: ProjectSourcePlatform;
  sources?: ProjectSourcePlatform[];
  slug?: string;
  tab: CatalogTab;
  name: string;
  author: string;
  authorId?: string;
  organizationId?: string;
  organizationName?: string;
  description: string;
  iconBg: string;
  iconEmoji: string;
  iconId: string;
  iconUrl?: string;
  environment: CatalogEnvironment;
  categories: string[];
  loaders: ServerCore[];
  gameVersions: string[];
  downloadsCount: number;
  downloadsLabel: string;
  likesCount: number;
  updatedDaysAgo: number;
  publishedDaysAgo?: number;
  updatedAtLabel: string;
  publishedAtLabel?: string;
  version: string;
  fileName: string;
  downloadUrl?: string;
  sizeKb: number;
  externalUrl?: string;
  discordUrl?: string;
  donateUrl?: string;
  licenseId?: string;
  bodyMarkdown?: string;
  gallery?: CatalogGalleryImage[];
  includedContent?: string[];
  features?: string[];
  resolutions?: string[];
  shaderLoaders?: string[];
  requirements?: string[];
  openSource?: boolean;
  dependencies?: string[];
  flags?: CatalogExclusionFlag[];
  // Used when tab === 'serverpacks'
  defaultCore?: ServerCore;
  defaultMcVersion?: string;
  defaultLoaderVersion?: string;
  defaultRamMb?: number;
  defaultMaxPlayers?: number;
  modCategory?: ModItem['category'];
}

export interface CatalogTeamMember {
  id: string;
  username: string;
  role: string;
  avatarUrl?: string;
}

export interface CatalogProjectVersion {
  id: string;
  versionNumber: string;
  name: string;
  versionType: 'release' | 'beta' | 'alpha';
  gameVersions: string[];
  loaders: string[];
  publishedAt: string;
  publishedLabel: string;
  downloads: number;
  downloadsLabel: string;
  changelog?: string;
  fileName: string;
  downloadUrl?: string;
  sizeKb: number;
  externalUrl?: string;
}

export interface CatalogProjectDetails {
  project: CatalogProject;
  body: string;
  license: string;
  publishedLabel: string;
  updatedLabel: string;
  discordUrl?: string;
  donateUrl?: string;
  sourceUrl?: string;
  members: CatalogTeamMember[];
  versions: CatalogProjectVersion[];
  gallery: CatalogGalleryImage[];
}

export interface CatalogAuthorProfile {
  id: string;
  slug: string;
  name: string;
  isOrganization: boolean;
  bio: string;
  avatarUrl?: string;
  totalDownloadsLabel: string;
  externalUrl?: string;
  source: ProjectSourcePlatform;
  members: CatalogTeamMember[];
  projects: CatalogProject[];
}

export type CatalogSortBy =
  | 'relevance'
  | 'downloads'
  | 'likes'
  | 'newest'
  | 'updated'
  | 'name';

export interface CatalogFilterState {
  tab: CatalogTab;
  source?: CatalogSourceFilter;
  query: string;
  sortBy: CatalogSortBy;
  hideInstalled: boolean;
  gameVersions: string[];
  loaders: ServerCore[];
  shaderLoaders?: string[];
  categories: string[];
  environments: ('Клиент' | 'Сервер')[];
  includedQuery: string;
  features?: string[];
  resolutions?: string[];
  requirements?: string[];
  openSourceOnly?: boolean;
  dependencyQuery?: string;
  exclusions: CatalogExclusionFlag[];
}
