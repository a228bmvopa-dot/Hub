import type {
  CatalogFilterState,
  CatalogProject,
  CreateServerInput,
  LogEntry,
  ModEnvironment,
  ModItem,
  PlayerEntry,
  ServerInstance,
  TelemetryPoint,
  WorldItem,
} from '../types/server';

export const MINECRAFT_VERSIONS = [
  '1.21.11',
  '1.21.4',
  '1.21.1',
  '1.20.6',
  '1.20.4',
  '1.20.1',
  '1.19.4',
  '1.18.2',
  '1.16.5',
] as const;

export const FABRIC_LOADER_VERSIONS = [
  '0.16.10',
  '0.16.9',
  '0.16.7',
  '0.15.11',
  '0.14.25',
] as const;

export const CORE_LOADERS: Record<string, string[]> = {
  Fabric: [...FABRIC_LOADER_VERSIONS],
  Paper: ['build-196', 'build-142', 'build-88'],
  Forge: ['54.1.0', '52.0.16', '47.3.12'],
  NeoForge: ['21.4.84-beta', '21.1.92', '20.4.237'],
  Quilt: ['0.27.1', '0.26.4'],
  Vanilla: ['official'],
};

const SAMPLE_PLAYER_NAMES = [
  'Winalery',
  'jagjagkak',
  'shaJohnd0w',
  'dratuteda2009',
  'KobyzevDev',
  'VortexCraft',
];

export function slugifyServerId(name: string, existingIds: Set<string>): string {
  const base =
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-zа-я0-9]+/gi, '-')
      .replace(/^-+|-+$/g, '') || 'server';
  let candidate = base;
  let counter = 2;
  while (existingIds.has(candidate)) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  return candidate;
}

export function validateServerForm(input: Partial<CreateServerInput>): Record<string, string> {
  const errors: Record<string, string> = {};
  const trimmedName = (input.name ?? '').trim();
  if (!trimmedName) {
    errors.name = 'Введите название сервера';
  } else if (trimmedName.length > 40) {
    errors.name = 'Название должно быть не длиннее 40 символов';
  }

  const port = Number(input.port ?? 25565);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    errors.port = 'Порт должен быть от 1024 до 65535';
  }

  const ramMb = Number(input.ramMb ?? 4096);
  if (!Number.isFinite(ramMb) || ramMb < 1024 || ramMb > 65536) {
    errors.ramMb = 'Выделите от 1024 до 65536 МБ ОЗУ';
  }

  const maxPlayers = Number(input.maxPlayers ?? 20);
  if (!Number.isInteger(maxPlayers) || maxPlayers < 1 || maxPlayers > 500) {
    errors.maxPlayers = 'Максимум игроков: от 1 до 500';
  }

  return errors;
}

export function formatTimeStamp(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function compareMinecraftVersionsDesc(a: string, b: string): number {
  const pa = a.split('-')[0].split('.').map((n) => Number.parseInt(n, 10) || 0);
  const pb = b.split('-')[0].split('.').map((n) => Number.parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da !== db) return db - da;
  }
  return b.localeCompare(a);
}

export function parseMcVersionParts(mcVersion?: string): { major: number; minor: number; patch: number } {
  const m = String(mcVersion ?? '1.21.4').trim().match(/^(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!m) return { major: 1, minor: 21, patch: 4 };
  return {
    major: Number(m[1]) || 1,
    minor: Number(m[2]) || 0,
    patch: Number(m[3]) || 0,
  };
}

export function isLegacyMcVersion(mcVersion?: string): boolean {
  const { major, minor } = parseMcVersionParts(mcVersion);
  return major === 1 && minor < 13;
}

export function buildJvmLaunchArgs(opts: {
  ramMb: number;
  mcVersion?: string;
  nogui?: boolean;
  jvmFlags?: string;
}): string[] {
  const ramMb = Math.max(512, Math.round(Number(opts.ramMb) || 2048));
  const legacy = isLegacyMcVersion(opts.mcVersion);
  const xmsMb = legacy
    ? Math.min(1024, Math.max(256, ramMb))
    : Math.min(ramMb, Math.max(1024, Math.floor(ramMb / 2)));
  const useNogui = opts.nogui !== false;

  const rawCustomTokens = (opts.jvmFlags ?? '')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);

  // Drop duplicate -Xms/-Xmx from custom flags so the configured server RAM stays authoritative.
  const customFlags = rawCustomTokens.filter(
    (tok) => !/^-Xm[sx]\d+[kKmMgG]?$/i.test(tok) && tok !== '-Djava.awt.headless=true',
  );
  const hasCustomGc = customFlags.some((tok) => /^-XX:\+Use.+GC$/i.test(tok));

  const gcFlags = hasCustomGc
    ? []
    : legacy
      ? ['-XX:+UseG1GC', '-XX:MaxGCPauseMillis=200', '-XX:+DisableExplicitGC']
      : [
          '-XX:+UseG1GC',
          '-XX:+ParallelRefProcEnabled',
          '-XX:MaxGCPauseMillis=200',
          '-XX:+UnlockExperimentalVMOptions',
          '-XX:+DisableExplicitGC',
          '-XX:G1NewSizePercent=30',
          '-XX:G1MaxNewSizePercent=40',
          '-XX:G1HeapRegionSize=8M',
          '-XX:G1ReservePercent=20',
          '-XX:InitiatingHeapOccupancyPercent=15',
        ];

  const args: string[] = [
    `-Xms${xmsMb}M`,
    `-Xmx${ramMb}M`,
    ...(useNogui ? ['-Djava.awt.headless=true'] : []),
    ...gcFlags,
    ...customFlags,
    '-jar',
    'server.jar',
    ...(useNogui ? ['nogui'] : []),
  ];
  return args;
}

export function isJavaMajorCompatible(actualMajor: number | null | undefined, requiredMajor: number): boolean {
  if (!actualMajor || actualMajor <= 0) return false;
  if (requiredMajor <= 8) return actualMajor === 8;
  if (requiredMajor === 17) return actualMajor >= 17 && actualMajor <= 21;
  return actualMajor >= requiredMajor;
}

export function isCoreSupportedForMcVersion(
  core: string,
  mcVersion: string,
): { supported: boolean; reason?: string } {
  const { major, minor, patch } = parseMcVersionParts(mcVersion);
  if (core === 'Vanilla') return { supported: true };
  if (core === 'Fabric' || core === 'Quilt') {
    if (major === 1 && minor < 14) {
      return {
        supported: false,
        reason: `${core} поддерживает Minecraft 1.14 и новее. Для ${mcVersion} выберите Vanilla (или Forge).`,
      };
    }
    return { supported: true };
  }
  if (core === 'Paper') {
    if (major === 1 && (minor < 8 || (minor === 8 && patch < 8))) {
      return {
        supported: false,
        reason: `Paper поддерживает Minecraft 1.8.8+. Для ${mcVersion} выберите Vanilla.`,
      };
    }
    return { supported: true };
  }
  if (core === 'NeoForge') {
    if (major === 1 && (minor < 20 || (minor === 20 && patch < 2))) {
      return {
        supported: false,
        reason: `NeoForge поддерживает Minecraft 1.20.2+. Для ${mcVersion} выберите Vanilla или Forge.`,
      };
    }
    return { supported: true };
  }
  return { supported: true };
}

export function buildStandardServerProperties(opts: {
  mcVersion?: string;
  port: number;
  motd: string;
  maxPlayers: number;
  gamemode?: 'survival' | 'creative' | 'adventure' | 'spectator';
  difficulty?: 'peaceful' | 'easy' | 'normal' | 'hard';
  hardcore?: boolean;
  pvp?: boolean;
  onlineMode?: boolean;
  whitelistEnabled?: boolean;
  viewDistance?: number;
  simulationDistance?: number;
  spawnMonsters?: boolean;
  enableCommandBlock?: boolean;
  levelName?: string;
  levelSeed?: string;
  levelType?: string;
  generateStructures?: boolean;
}): string {
  const { major, minor, patch } = parseMcVersionParts(opts.mcVersion);
  const gmStr = opts.gamemode ?? 'survival';
  const diffStr = opts.difficulty ?? 'normal';

  // Minecraft < 1.13 (including 1.2.5) crashes with NumberFormatException on string gamemode/difficulty
  // and expects level-type=DEFAULT without modern 1.19+/1.21+ properties.
  if (major === 1 && minor < 13) {
    const gmNumMap: Record<string, number> = { survival: 0, creative: 1, adventure: 2, spectator: 3 };
    const diffNumMap: Record<string, number> = { peaceful: 0, easy: 1, normal: 2, hard: 3 };
    const maxGm = minor <= 2 ? 1 : minor <= 7 ? 2 : 3;
    const gmNum = Math.min(maxGm, gmNumMap[gmStr] ?? 0);
    const diffNum = diffNumMap[diffStr] ?? 2;
    const rawLevelType = (opts.levelType ?? 'DEFAULT').replace(/^minecraft\\?:/i, '');
    const levelType = /^normal$/i.test(rawLevelType) ? 'DEFAULT' : rawLevelType.toUpperCase() || 'DEFAULT';

    return [
      '#Minecraft server properties',
      `#${new Date().toUTCString()}`,
      `allow-nether=true`,
      `level-name=${opts.levelName ?? 'world'}`,
      `enable-query=false`,
      `allow-flight=false`,
      `server-port=${opts.port}`,
      `level-type=${levelType}`,
      `enable-rcon=false`,
      `level-seed=${opts.levelSeed ?? ''}`,
      `server-ip=`,
      `max-build-height=256`,
      `spawn-npcs=true`,
      `white-list=${opts.whitelistEnabled ?? false}`,
      `spawn-animals=true`,
      `hardcore=${opts.hardcore ?? false}`,
      `online-mode=${opts.onlineMode ?? false}`,
      `pvp=${opts.pvp ?? true}`,
      `difficulty=${diffNum}`,
      `gamemode=${gmNum}`,
      `max-players=${opts.maxPlayers}`,
      `spawn-monsters=${opts.spawnMonsters ?? true}`,
      `generate-structures=${opts.generateStructures ?? true}`,
      `view-distance=${Math.min(15, Math.max(3, opts.viewDistance ?? 10))}`,
      ...(minor >= 4 ? [`enable-command-block=${opts.enableCommandBlock ?? false}`] : []),
      `motd=${opts.motd}`,
    ].join('\n');
  }

  const levelType =
    major === 1 && minor < 19
      ? (opts.levelType ?? 'default').replace(/^minecraft\\?:/i, '') === 'normal'
        ? 'default'
        : (opts.levelType ?? 'default').replace(/^minecraft\\?:/i, '')
      : opts.levelType ?? 'minecraft\\:normal';

  const isAtLeast1205 = major > 1 || minor > 20 || (minor === 20 && patch >= 5);
  const isAtLeast1210 = major > 1 || minor >= 21;
  const isAtLeast1212 = major > 1 || minor > 21 || (minor === 21 && patch >= 2);
  const lines = [
    '#Minecraft server properties',
    `#${new Date().toUTCString()}`,
    ...(isAtLeast1205 ? ['accepts-transfers=false'] : []),
    'allow-flight=false',
    'allow-nether=true',
    'broadcast-console-to-ops=true',
    'broadcast-rcon-to-ops=true',
    ...(isAtLeast1210 ? ['bug-report-link='] : []),
    `difficulty=${diffStr}`,
    `enable-command-block=${opts.enableCommandBlock ?? false}`,
    'enable-jmx-monitoring=false',
    'enable-query=false',
    'enable-rcon=false',
    'enable-status=true',
    ...(major > 1 || minor >= 19 ? [`enforce-secure-profile=${opts.onlineMode ?? false}`] : []),
    `enforce-whitelist=${opts.whitelistEnabled ?? false}`,
    'entity-broadcast-range-percentage=100',
    'force-gamemode=false',
    'function-permission-level=2',
    `gamemode=${gmStr}`,
    `generate-structures=${opts.generateStructures ?? true}`,
    'generator-settings={}',
    `hardcore=${opts.hardcore ?? false}`,
    'hide-online-players=false',
    'initial-disabled-packs=',
    'initial-enabled-packs=vanilla',
    `level-name=${opts.levelName ?? 'world'}`,
    `level-seed=${opts.levelSeed ?? ''}`,
    `level-type=${levelType}`,
    ...(major > 1 || minor >= 20 ? ['log-ips=true'] : []),
    'max-chained-neighbor-updates=1000000',
    `max-players=${opts.maxPlayers}`,
    'max-tick-time=60000',
    'max-world-size=29999984',
    `motd=${opts.motd}`,
    'network-compression-threshold=256',
    `online-mode=${opts.onlineMode ?? false}`,
    'op-permission-level=4',
    ...(isAtLeast1212 ? ['pause-when-empty-seconds=60'] : []),
    'player-idle-timeout=0',
    'prevent-proxy-connections=false',
    `pvp=${opts.pvp ?? true}`,
    `query.port=${opts.port}`,
    'rate-limit=0',
    'rcon.password=',
    'rcon.port=25575',
    ...(isAtLeast1205 ? ['region-file-compression=deflate'] : []),
    'require-resource-pack=false',
    'resource-pack=',
    'resource-pack-id=',
    'resource-pack-prompt=',
    'resource-pack-sha1=',
    'server-ip=',
    `server-port=${opts.port}`,
    `simulation-distance=${opts.simulationDistance ?? 10}`,
    'spawn-animals=true',
    `spawn-monsters=${opts.spawnMonsters ?? true}`,
    'spawn-npcs=true',
    'spawn-protection=16',
    'sync-chunk-writes=true',
    'text-filtering-config=',
    'use-native-transport=true',
    `view-distance=${opts.viewDistance ?? 10}`,
    `white-list=${opts.whitelistEnabled ?? false}`,
  ];
  return lines.join('\n');
}

export function syncServerPropertiesFile(server: ServerInstance): ServerInstance {
  const mainWorld = server.worlds[0];
  const content = buildStandardServerProperties({
    mcVersion: server.mcVersion,
    port: server.port,
    motd: server.motd || server.name,
    maxPlayers: server.maxPlayers,
    gamemode: server.gamemode,
    difficulty: server.difficulty,
    hardcore: server.hardcore,
    pvp: server.pvp,
    onlineMode: server.onlineMode,
    whitelistEnabled: server.whitelistEnabled,
    viewDistance: server.viewDistance,
    simulationDistance: server.simulationDistance,
    spawnMonsters: server.spawnMonsters,
    enableCommandBlock: server.enableCommandBlock,
    levelName: mainWorld?.name || 'world',
    levelSeed: mainWorld?.seed || '',
    levelType: server.levelType || (isLegacyMcVersion(server.mcVersion) ? 'DEFAULT' : 'minecraft\\:normal'),
    generateStructures: server.generateStructures ?? true,
  });
  const eulaContent = `eula=${server.eulaAccepted ? 'true' : 'false'}`;
  const files = server.files.map((f) => {
    if (f.path === '/server.properties' || f.name === 'server.properties') {
      return {
        ...f,
        content,
        sizeLabel: `${(content.length / 1024).toFixed(1)} KB`,
        modifiedAt: 'Только что',
      };
    }
    if (f.path === '/eula.txt' || f.name === 'eula.txt') {
      return {
        ...f,
        content: eulaContent,
        modifiedAt: 'Только что',
      };
    }
    return f;
  });
  return { ...server, files };
}

export function createInitialTelemetry(ramMb: number, running: boolean): TelemetryPoint[] {
  const now = Date.now();
  const points: TelemetryPoint[] = [];
  for (let i = 19; i >= 0; i -= 1) {
    const t = new Date(now - i * 2000);
    points.push({
      time: formatTimeStamp(t),
      timestampMs: t.getTime(),
      cpu: running ? Math.round(14 + Math.sin(i * 0.6) * 6) : 0,
      gpu: running ? Math.round(10 + Math.cos(i * 0.5) * 4) : 0,
      ramMb: running ? Math.round(ramMb * 0.42) : 0,
      rxKbps: running ? Math.round(48 + Math.sin(i * 0.8) * 18) : 0,
      txKbps: running ? Math.round(86 + Math.cos(i * 0.7) * 28) : 0,
      tps: running ? 20.0 : 0,
    });
  }
  return points;
}

export function createServerInstance(
  input: CreateServerInput,
  existingIds: Set<string>,
  now = Date.now(),
): ServerInstance {
  const id = slugifyServerId(input.name, existingIds);
  const ts = formatTimeStamp(new Date(now));
  const coreLabel =
    input.core === 'Vanilla'
      ? `Vanilla ${input.mcVersion}`
      : `${input.core} ${input.mcVersion} (${input.loaderVersion})`;

  const defaultMods: ModItem[] =
    input.core === 'Fabric' || input.core === 'Quilt'
      ? [
          {
            id: `${id}-fabric-api`,
            name: 'Fabric API',
            author: 'modmuss50',
            version: `0.115.0+${input.mcVersion}`,
            fileName: `fabric-api-0.115.0+${input.mcVersion}.jar`,
            category: 'mod',
            enabled: true,
            sizeKb: 2140,
            iconBg: '#2b3328',
            iconSymbol: 'scroll',
            description: 'Базовый API для работы модов на Fabric.',
          },
        ]
      : [];

  const gamemode = input.gamemode ?? 'survival';
  const difficulty = input.difficulty ?? 'normal';
  const hardcore = Boolean(input.hardcore);
  const pvp = input.pvp ?? true;
  const onlineMode = input.onlineMode ?? false;
  const viewDistance = input.viewDistance ?? 10;
  const spawnMonsters = input.spawnMonsters ?? true;
  const enableCommandBlock = input.enableCommandBlock ?? false;
  const motd = `Сервер ${input.name.trim()} • ${input.core} ${input.mcVersion}`;
  const propertiesContent = buildStandardServerProperties({
    mcVersion: input.mcVersion,
    port: input.port,
    motd,
    maxPlayers: input.maxPlayers,
    gamemode,
    difficulty,
    hardcore,
    pvp,
    onlineMode,
    whitelistEnabled: false,
    viewDistance,
    simulationDistance: 10,
    spawnMonsters,
    enableCommandBlock,
    levelName: 'world',
    levelSeed: '',
    levelType: isLegacyMcVersion(input.mcVersion) ? 'DEFAULT' : 'minecraft\\:normal',
    generateStructures: true,
  });

  return {
    id,
    name: input.name.trim(),
    description:
      input.description.trim() ||
      `Локальный сервер ${coreLabel} на порту ${input.port}`,
    core: input.core,
    mcVersion: input.mcVersion,
    loaderVersion: input.loaderVersion,
    status: 'stopped',
    iconId: input.iconId || 'frog',
    customIconUrl: input.customIconUrl,
    port: input.port,
    ramMb: input.ramMb,
    maxPlayers: input.maxPlayers,
    gamemode,
    difficulty,
    hardcore,
    pvp,
    viewDistance,
    simulationDistance: 10,
    spawnMonsters,
    enableCommandBlock,
    levelType: isLegacyMcVersion(input.mcVersion) ? 'DEFAULT' : 'minecraft\\:normal',
    generateStructures: true,
    onlineMode,
    whitelistEnabled: false,
    whitelist: [],
    eulaAccepted: false,
    coreJarDownloaded: false,
    connectionMethod: 'wifi',
    monitorIntervalMs: 1500,
    cpuAlertPct: 85,
    ramAlertPct: 85,
    launchHistory: [],
    motd,
    jvmFlags: `-Xms1024M -Xmx${input.ramMb}M`,
    autoRestart: false,
    uptimeSeconds: 0,
    totalPlaySeconds: 0,
    lastRunAt: null,
    createdAt: now,
    folderPath: `C:\\ServerForge\\servers\\${id}`,
    players: [],
    mods: defaultMods,
    files: [
      {
        id: `${id}-prop`,
        name: 'server.properties',
        path: '/server.properties',
        type: 'file',
        sizeLabel: `${(propertiesContent.length / 1024).toFixed(1)} KB`,
        modifiedAt: 'Только что',
        content: propertiesContent,
      },
      {
        id: `${id}-eula`,
        name: 'eula.txt',
        path: '/eula.txt',
        type: 'file',
        sizeLabel: '10 B',
        modifiedAt: 'Только что',
        content: 'eula=false',
      },
      ...(input.core === 'Vanilla'
        ? []
        : [
            {
              id: `${id}-mods-dir`,
              name: 'mods',
              path: '/mods',
              type: 'folder' as const,
              sizeLabel: `${defaultMods.length} файла`,
              modifiedAt: 'Только что',
            },
          ]),
      {
        id: `${id}-world-dir`,
        name: 'world',
        path: '/world',
        type: 'folder',
        sizeLabel: '0 MB',
        modifiedAt: 'Ещё не создан',
      },
    ],
    worlds: [
      {
        id: `${id}-world-main`,
        name: 'world',
        dimension: 'Overworld',
        seed: '',
        sizeMb: 0,
        lastSaved: 'Ещё не создан',
      },
    ],
    logs: [
      {
        id: `${id}-log-1`,
        timestamp: ts,
        level: 'INFO',
        source: 'ServerForge',
        message: `Инициализирован локальный сервер "${input.name.trim()}" (${coreLabel})`,
      },
      ...(input.autoStart
        ? [
            {
              id: `${id}-log-2`,
              timestamp: ts,
              level: 'INFO' as const,
              source: 'ServerMain',
              message: `Запуск ядра ${coreLabel} на 0.0.0.0:${input.port} (${input.ramMb} МБ ОЗУ)...`,
            },
            {
              id: `${id}-log-3`,
              timestamp: ts,
              level: 'INFO' as const,
              source: 'ServerMain',
              message: `Готово! Сервер запущен за 2.41с. Для списка команд введите "help".`,
            },
          ]
        : []),
    ],
    telemetry: createInitialTelemetry(input.ramMb, input.autoStart),
  };
}

export function duplicateServerInstance(
  source: ServerInstance,
  existingIds: Set<string>,
  now = Date.now(),
  existingNames?: Set<string>,
): ServerInstance {
  const baseName = source.name.replace(/\s*\(\d+\)\s*$/, '').trim() || source.name;
  let num = 1;
  let copyName = `${baseName} (${num})`;
  while (
    existingIds.has(slugifyServerId(copyName, new Set())) ||
    existingNames?.has(copyName.toLowerCase())
  ) {
    num += 1;
    copyName = `${baseName} (${num})`;
  }
  const id = slugifyServerId(copyName, existingIds);
  return {
    ...source,
    id,
    name: copyName,
    status: 'stopped',
    port: source.port + 1 <= 65535 ? source.port + 1 : 25566,
    uptimeSeconds: 0,
    lastRunAt: null,
    createdAt: now,
    folderPath: `C:\\ServerForge\\servers\\${id}`,
    players: [],
    mods: source.mods.map((m) => ({ ...m, id: `${id}-${m.id}` })),
    files: source.files.map((f) => ({ ...f, id: `${id}-${f.id}` })),
    worlds: source.worlds.map((w) => ({ ...w, id: `${id}-${w.id}` })),
    logs: [
      {
        id: `${id}-cloned`,
        timestamp: formatTimeStamp(new Date(now)),
        level: 'INFO',
        source: 'ServerForge',
        message: `Создана точная копия сервера "${source.name}"`,
      },
    ],
    telemetry: createInitialTelemetry(source.ramMb, false),
  };
}

export function pluralizeRuBuilds(count: number): string {
  const n = Math.abs(count) % 100;
  const n1 = n % 10;
  if (n > 10 && n < 20) return `${count} сборкам`;
  if (n1 === 1) return `${count} сборке`;
  return `${count} сборкам`;
}

export function formatExactRuDate(timestampMs: number): string {
  const d = new Date(timestampMs);
  const datePart = d.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const timePart = d.toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${datePart} в ${timePart}`;
}

export interface ExtraModFilters {
  environments?: ModEnvironment[];
  openSourceOnly?: boolean;
  thirdPartyOnly?: boolean;
}

export function filterMods(
  mods: ModItem[],
  query: string,
  category: 'all' | 'mod' | 'datapack' | 'plugin',
  extraFilters?: ExtraModFilters,
): ModItem[] {
  const q = query.trim().toLowerCase();
  const envs = extraFilters?.environments ?? [];
  const openSourceOnly = Boolean(extraFilters?.openSourceOnly);
  const thirdPartyOnly = Boolean(extraFilters?.thirdPartyOnly);

  return mods.filter((item) => {
    const matchesCat = category === 'all' || item.category === category;
    const matchesQuery =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.author.toLowerCase().includes(q) ||
      item.fileName.toLowerCase().includes(q);
    const itemEnv: ModEnvironment = item.environment ?? 'client_and_server';
    const matchesEnv = envs.length === 0 || envs.includes(itemEnv);
    const matchesOpenSource = !openSourceOnly || item.openSource !== false;
    const matchesThirdParty = !thirdPartyOnly || Boolean(item.thirdParty);
    return (
      matchesCat &&
      matchesQuery &&
      matchesEnv &&
      matchesOpenSource &&
      matchesThirdParty
    );
  });
}

export function filterLogEntries(
  logs: LogEntry[],
  selectedLevels: Set<'INFO' | 'WARN' | 'ERROR'>,
  search: string,
): LogEntry[] {
  const q = search.trim().toLowerCase();
  return logs.filter((entry) => {
    const matchesLevel =
      selectedLevels.size === 0 || selectedLevels.has(entry.level);
    const matchesQuery =
      !q ||
      entry.message.toLowerCase().includes(q) ||
      entry.source.toLowerCase().includes(q);
    return matchesLevel && matchesQuery;
  });
}

export interface WorldDimensionEntry {
  id: string;
  name: string;
  label: string;
  dimensionType: 'Overworld' | 'Nether' | 'End' | 'Mod';
  seed: string;
  sizeMb: number;
  lastSaved: string;
  sourceMod?: string;
}

const MOD_DIMENSION_CATALOG: Record<
  string,
  { name: string; label: string; sizeMb: number }
> = {
  undeadnights: {
    name: 'undead_realm',
    label: 'Сумеречное измерение орд (UndeadNights)',
    sizeMb: 42.6,
  },
  terralith: {
    name: 'terralith:overworld_skylands',
    label: 'Небесные острова (Terralith)',
    sizeMb: 68.4,
  },
  incendium: {
    name: 'incendium:sanctum',
    label: 'Запретный Ад (Incendium)',
    sizeMb: 54.1,
  },
  aether: {
    name: 'aether:the_aether',
    label: 'Эфир / Рай (The Aether)',
    sizeMb: 87.3,
  },
  twilight: {
    name: 'twilightforest:twilight_forest',
    label: 'Сумеречный лес (Twilight Forest)',
    sizeMb: 112.0,
  },
  deeper: {
    name: 'deeperdarker:otherside',
    label: 'Обратная сторона (Deeper & Darker)',
    sizeMb: 63.5,
  },
};

export function getWorldDimensions(
  worlds: WorldItem[],
  mods: ModItem[],
): WorldDimensionEntry[] {
  const mainWorld = worlds[0];
  const baseSeed = mainWorld?.seed ?? '';
  const baseSaved = mainWorld?.lastSaved ?? 'Ещё не создан';
  const mainExists = (mainWorld?.sizeMb ?? 0) > 0;

  const result: WorldDimensionEntry[] = [
    {
      id: mainWorld?.id ?? 'dim-overworld',
      name: mainWorld?.name ?? 'world',
      label: 'Верхний мир (Overworld)',
      dimensionType: 'Overworld',
      seed: baseSeed,
      sizeMb: mainWorld?.sizeMb ?? 0,
      lastSaved: baseSaved,
    },
  ];

  const netherWorld = worlds.find((w) => w.dimension === 'Nether');
  result.push({
    id: netherWorld?.id ?? 'dim-nether',
    name: netherWorld?.name ?? `${mainWorld?.name ?? 'world'}_nether`,
    label: 'Ад (Nether)',
    dimensionType: 'Nether',
    seed: netherWorld?.seed ?? baseSeed,
    sizeMb: netherWorld?.sizeMb ?? (mainExists ? 0 : 0),
    lastSaved: netherWorld?.lastSaved ?? baseSaved,
  });

  const endWorld = worlds.find((w) => w.dimension === 'End');
  result.push({
    id: endWorld?.id ?? 'dim-end',
    name: endWorld?.name ?? `${mainWorld?.name ?? 'world'}_the_end`,
    label: 'Энд (The End)',
    dimensionType: 'End',
    seed: endWorld?.seed ?? baseSeed,
    sizeMb: endWorld?.sizeMb ?? 0,
    lastSaved: endWorld?.lastSaved ?? baseSaved,
  });

  // Explicit custom mod worlds
  for (const w of worlds) {
    if (w.dimension !== 'Overworld' && w.dimension !== 'Nether' && w.dimension !== 'End') {
      result.push({
        id: w.id,
        name: w.name,
        label: w.sourceMod ? `${w.dimension} (${w.sourceMod})` : w.dimension,
        dimensionType: 'Mod',
        seed: w.seed,
        sizeMb: w.sizeMb,
        lastSaved: w.lastSaved,
        sourceMod: w.sourceMod,
      });
    }
  }

  // Auto-discovered dimensions from installed enabled mods
  const addedKeys = new Set(result.map((r) => r.name.toLowerCase()));
  for (const mod of mods) {
    if (!mod.enabled) continue;
    const modLower = `${mod.name} ${mod.fileName}`.toLowerCase();
    for (const [needle, dimInfo] of Object.entries(MOD_DIMENSION_CATALOG)) {
      if (modLower.includes(needle) && !addedKeys.has(dimInfo.name.toLowerCase())) {
        addedKeys.add(dimInfo.name.toLowerCase());
        result.push({
          id: `mod-dim-${mod.id}`,
          name: dimInfo.name,
          label: dimInfo.label,
          dimensionType: 'Mod',
          seed: baseSeed,
          sizeMb: dimInfo.sizeMb,
          lastSaved: baseSaved,
          sourceMod: mod.name,
        });
      }
    }
    if (
      (modLower.includes('dimension') || modLower.includes('world') || modLower.includes('biome')) &&
      !addedKeys.has(`mod_${mod.id}`)
    ) {
      addedKeys.add(`mod_${mod.id}`);
      result.push({
        id: `mod-dim-${mod.id}`,
        name: `${mod.name.toLowerCase().replace(/[^a-z0-9]+/gi, '_')}:dimension`,
        label: `Измерение мода ${mod.name}`,
        dimensionType: 'Mod',
        seed: baseSeed,
        sizeMb: 29.5,
        lastSaved: baseSaved,
        sourceMod: mod.name,
      });
    }
  }

  return result;
}

export function formatActiveServerSummary(servers: ServerInstance[]): {
  hasActive: boolean;
  activeServers: ServerInstance[];
  primaryLabel: string;
} {
  const activeServers = servers.filter(
    (s) => s.status === 'running' || s.status === 'starting' || s.status === 'restarting',
  );
  if (activeServers.length === 0) {
    return {
      hasActive: false,
      activeServers: [],
      primaryLabel: 'Нет активных серверов',
    };
  }
  const primary = activeServers[0];
  const playersText = `${primary.players.length}/${primary.maxPlayers} игр.`;
  const extraCount = activeServers.length > 1 ? ` (+${activeServers.length - 1})` : '';
  return {
    hasActive: true,
    activeServers,
    primaryLabel: `${primary.name} · ${primary.core} ${primary.mcVersion} · ${playersText}${extraCount}`,
  };
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds} сек`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins} мин`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hrs} ч ${remMins} м` : `${hrs} ч`;
}

export function formatRelativeTime(timestamp: number | null, now = Date.now()): string {
  if (!timestamp) return 'Никогда';
  const diffSec = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (diffSec < 60) return 'Только что';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} мин назад`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} ч назад`;
  const days = Math.floor(hrs / 24);
  return `${days} дн назад`;
}

export function generateTelemetryTick(
  server: ServerInstance,
  tickSeed: number,
): TelemetryPoint {
  const nowMs = Date.now();
  const time = formatTimeStamp(new Date(nowMs));
  if (server.status === 'stopped') {
    return {
      time,
      timestampMs: nowMs,
      cpu: 0,
      gpu: 0,
      ramMb: 0,
      rxKbps: 0,
      txKbps: 0,
      tps: 0,
    };
  }

  const playerLoad = server.players.length * 4.5;
  const modLoad = Math.min(18, server.mods.filter((m) => m.enabled).length * 1.8);
  const wave = Math.sin(tickSeed * 0.55) * 6 + Math.cos(tickSeed * 0.25) * 3;
  const cpu = Math.min(96, Math.max(8, Math.round(14 + playerLoad + modLoad + wave)));
  const gpu = Math.min(88, Math.max(5, Math.round(9 + playerLoad * 0.8 + Math.cos(tickSeed * 0.4) * 5)));
  const ramRatio = Math.min(0.92, 0.36 + server.players.length * 0.06 + modLoad * 0.012 + Math.sin(tickSeed * 0.2) * 0.03);
  const ramMb = Math.round(server.ramMb * ramRatio);
  const rxKbps = Math.max(12, Math.round(32 + server.players.length * 26 + Math.sin(tickSeed * 0.7) * 14));
  const txKbps = Math.max(24, Math.round(58 + server.players.length * 48 + Math.cos(tickSeed * 0.6) * 24));
  const tps = Number(Math.min(20, Math.max(17.8, 20 - Math.max(0, cpu - 75) * 0.06)).toFixed(1));

  return { time, timestampMs: nowMs, cpu, gpu, ramMb, rxKbps, txKbps, tps };
}

export function requiredJavaMajorForMcVersion(mcVersion: string): number {
  const clean = mcVersion.trim();
  const match = clean.match(/^(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!match) return 21;
  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3] ?? 0);
  if (major >= 26) return 21;
  if (major === 1 && minor >= 21) return 21;
  if (major === 1 && minor === 20 && patch >= 5) return 21;
  if (major === 1 && minor >= 18) return 17;
  if (major === 1 && minor === 17) return 17;
  return 8;
}

export interface ModCompatibilityResult {
  ok: boolean;
  warning?: string;
  recommendedAction: 'restart' | 'reload' | 'none';
}

export function checkModCompatibility(
  server: Pick<ServerInstance, 'core' | 'mcVersion' | 'status'>,
  category: 'mod' | 'plugin' | 'datapack',
  loaders?: string[],
  gameVersions?: string[],
): ModCompatibilityResult {
  const recommendedAction: ModCompatibilityResult['recommendedAction'] =
    server.status !== 'running'
      ? 'none'
      : category === 'datapack'
        ? 'reload'
        : 'restart';

  if (category === 'plugin' && server.core !== 'Paper') {
    return {
      ok: false,
      warning: `Плагины предназначены для Paper/Purpur/Spigot (сейчас используется ${server.core}).`,
      recommendedAction,
    };
  }

  if (category === 'mod' && server.core === 'Vanilla') {
    return {
      ok: false,
      warning: 'Ядро Vanilla не поддерживает моды. Для модов создайте сервер на Fabric, NeoForge, Forge или Quilt.',
      recommendedAction,
    };
  }

  if (category === 'mod' && server.core === 'Paper') {
    return {
      ok: false,
      warning: 'Ядро Paper поддерживает плагины, но не моды.',
      recommendedAction,
    };
  }

  if (category === 'mod' && loaders && loaders.length > 0) {
    const normalized = loaders.map((l) => l.toLowerCase());
    if (!normalized.includes(server.core.toLowerCase())) {
      return {
        ok: false,
        warning: `Мод собран под ${loaders.join('/')}, а сервер работает на ${server.core}.`,
        recommendedAction,
      };
    }
  }

  if (gameVersions && gameVersions.length > 0 && !gameVersions.includes(server.mcVersion)) {
    return {
      ok: false,
      warning: `В метаданных проекта нет точного совпадения для Minecraft ${server.mcVersion}.`,
      recommendedAction,
    };
  }

  return { ok: true, recommendedAction };
}

export function executeConsoleCommand(
  server: ServerInstance,
  rawCommand: string,
): {
  logsToAdd: LogEntry[];
  nextStatus?: ServerInstance['status'];
  nextPlayers?: PlayerEntry[];
  nextBannedPlayers?: string[];
  nextWhitelist?: string[];
  nextWhitelistEnabled?: boolean;
  clearLogs?: boolean;
} {
  const cmd = rawCommand.trim();
  const ts = formatTimeStamp();
  const baseId = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  if (!cmd) {
    return { logsToAdd: [] };
  }

  const inputEntry: LogEntry = {
    id: `${baseId}-in`,
    timestamp: ts,
    level: 'INFO',
    source: 'Console',
    message: `> ${cmd}`,
  };

  if (cmd === 'clear') {
    return { logsToAdd: [], clearLogs: true };
  }

  if (server.status === 'stopped') {
    return {
      logsToAdd: [
        inputEntry,
        {
          id: `${baseId}-err`,
          timestamp: ts,
          level: 'WARN',
          source: 'ServerForge',
          message: 'Сервер остановлен. Нажмите "Запустить" для выполнения команд ядра.',
        },
      ],
    };
  }

  const lower = cmd.toLowerCase();
  if (lower === 'help') {
    return {
      logsToAdd: [
        inputEntry,
        {
          id: `${baseId}-out`,
          timestamp: ts,
          level: 'INFO',
          source: 'ServerMain',
          message: 'Доступные команды: list, tps, say <текст>, save-all, op <ник>, deop <ник>, heal <ник>, feed <ник>, spawn <ник>, time set day|night, weather clear|rain, whitelist on|off|add|remove, join <ник>, kick <ник>, ban <ник>, pardon <ник>, restart, stop, clear',
        },
      ],
    };
  }

  if (lower === 'list') {
    const names = server.players.map((p) => p.name).join(', ') || 'нет игроков';
    return {
      logsToAdd: [
        inputEntry,
        {
          id: `${baseId}-out`,
          timestamp: ts,
          level: 'INFO',
          source: 'ServerMain',
          message: `Онлайн ${server.players.length}/${server.maxPlayers} игроков: ${names}`,
        },
      ],
    };
  }

  if (lower === 'tps') {
    const latest = server.telemetry[server.telemetry.length - 1];
    const tps = latest?.tps ?? 20.0;
    return {
      logsToAdd: [
        inputEntry,
        {
          id: `${baseId}-out`,
          timestamp: ts,
          level: 'INFO',
          source: 'spark',
          message: `TPS за 5с / 1м / 5м: ${tps}, ${tps}, 20.0 | CPU: ${latest?.cpu ?? 18}% | RAM: ${latest?.ramMb ?? 1024}/${server.ramMb} МБ`,
        },
      ],
    };
  }

  if (lower === 'save-all') {
    return {
      logsToAdd: [
        inputEntry,
        {
          id: `${baseId}-out`,
          timestamp: ts,
          level: 'INFO',
          source: 'ServerMain',
          message: 'Мир успешно сохранён на диск (chunks flushed).',
        },
      ],
    };
  }

  if (lower.startsWith('say ')) {
    const msg = cmd.slice(4).trim();
    return {
      logsToAdd: [
        inputEntry,
        {
          id: `${baseId}-out`,
          timestamp: ts,
          level: 'INFO',
          source: 'Chat',
          message: `[Server] ${msg || '...'}`,
        },
      ],
    };
  }

  if (lower.startsWith('op ')) {
    const player = cmd.slice(3).trim() || 'Player';
    const nextPlayers = server.players.map((p) =>
      p.name.toLowerCase() === player.toLowerCase() ? { ...p, role: 'admin' as const } : p,
    );
    return {
      logsToAdd: [
        inputEntry,
        {
          id: `${baseId}-out`,
          timestamp: ts,
          level: 'INFO',
          source: 'ServerMain',
          message: `Игроку ${player} выданы права оператора сервера.`,
        },
      ],
      nextPlayers,
    };
  }

  if (lower.startsWith('deop ')) {
    const player = cmd.slice(5).trim() || 'Player';
    const nextPlayers = server.players.map((p) =>
      p.name.toLowerCase() === player.toLowerCase() ? { ...p, role: 'player' as const } : p,
    );
    return {
      logsToAdd: [
        inputEntry,
        {
          id: `${baseId}-out`,
          timestamp: ts,
          level: 'INFO',
          source: 'ServerMain',
          message: `У игрока ${player} сняты права оператора сервера.`,
        },
      ],
      nextPlayers,
    };
  }

  if (lower.startsWith('kill ')) {
    const target = cmd.slice(5).trim();
    const existing = server.players.find((p) => p.name.toLowerCase() === target.toLowerCase());
    if (!existing) {
      return {
        logsToAdd: [
          inputEntry,
          {
            id: `${baseId}-out`,
            timestamp: ts,
            level: 'WARN',
            source: 'ServerMain',
            message: `Игрок "${target}" не найден в сети.`,
          },
        ],
      };
    }
    const deathPos = {
      dimension: 'overworld',
      x: Math.round(120 + (target.length * 37) % 400),
      y: 68,
      z: Math.round(-80 + (target.length * 53) % 300),
      at: ts,
    };
    const nextPlayers = server.players.map((p) =>
      p.name.toLowerCase() === target.toLowerCase()
        ? { ...p, health: 0, dead: true, lastDeathPos: deathPos }
        : p,
    );
    return {
      logsToAdd: [
        inputEntry,
        {
          id: `${baseId}-out`,
          timestamp: ts,
          level: 'INFO',
          source: 'ServerMain',
          message: `Игрок ${existing.name} убит. Место смерти сохранено: ${deathPos.dimension} (${deathPos.x}, ${deathPos.y}, ${deathPos.z}).`,
        },
      ],
      nextPlayers,
    };
  }

  if (lower.startsWith('resurrect ')) {
    const target = cmd.slice(10).trim();
    const existing = server.players.find((p) => p.name.toLowerCase() === target.toLowerCase());
    if (!existing) {
      return {
        logsToAdd: [
          inputEntry,
          {
            id: `${baseId}-out`,
            timestamp: ts,
            level: 'WARN',
            source: 'ServerMain',
            message: `Игрок "${target}" не найден в сети.`,
          },
        ],
      };
    }
    const nextPlayers = server.players.map((p) =>
      p.name.toLowerCase() === target.toLowerCase()
        ? { ...p, health: 20, dead: false, gamemode: 'survival' as const }
        : p,
    );
    return {
      logsToAdd: [
        inputEntry,
        {
          id: `${baseId}-out`,
          timestamp: ts,
          level: 'INFO',
          source: 'ServerMain',
          message: `Игрок ${existing.name} воскрешён: режим выживания, здоровье 20/20, телепортация на спавн.`,
        },
      ],
      nextPlayers,
    };
  }

  if (lower.startsWith('tpdeath ')) {
    const target = cmd.slice(8).trim();
    const existing = server.players.find((p) => p.name.toLowerCase() === target.toLowerCase());
    if (!existing || !existing.lastDeathPos) {
      return {
        logsToAdd: [
          inputEntry,
          {
            id: `${baseId}-out`,
            timestamp: ts,
            level: 'WARN',
            source: 'ServerMain',
            message: existing
              ? `Для игрока ${existing.name} ещё нет сохранённого места смерти.`
              : `Игрок "${target}" не найден в сети.`,
          },
        ],
      };
    }
    const d = existing.lastDeathPos;
    return {
      logsToAdd: [
        inputEntry,
        {
          id: `${baseId}-out`,
          timestamp: ts,
          level: 'INFO',
          source: 'ServerMain',
          message: `Телепортация ${existing.name} на последнее место смерти: ${d.dimension} (${d.x}, ${d.y}, ${d.z}).`,
        },
      ],
    };
  }

  if (lower.startsWith('give ')) {
    const parts = cmd.split(/\s+/);
    const target = parts[1] ?? '';
    const itemId = parts[2] ?? 'minecraft:diamond';
    const count = Math.max(1, Number(parts[3] ?? 1) || 1);
    const existing = server.players.find((p) => p.name.toLowerCase() === target.toLowerCase());
    if (!existing) {
      return {
        logsToAdd: [
          inputEntry,
          {
            id: `${baseId}-out`,
            timestamp: ts,
            level: 'WARN',
            source: 'ServerMain',
            message: `Игрок "${target}" не найден в сети.`,
          },
        ],
      };
    }
    const nextPlayers = server.players.map((p) => {
      if (p.name.toLowerCase() !== target.toLowerCase()) return p;
      const inv = [...(p.inventory ?? [])];
      const foundIdx = inv.findIndex((i) => i.item.toLowerCase() === itemId.toLowerCase());
      if (foundIdx >= 0) {
        inv[foundIdx] = { ...inv[foundIdx], count: inv[foundIdx].count + count };
      } else {
        inv.push({ id: `inv-${Date.now()}-${inv.length}`, item: itemId, count });
      }
      return { ...p, inventory: inv };
    });
    return {
      logsToAdd: [
        inputEntry,
        {
          id: `${baseId}-out`,
          timestamp: ts,
          level: 'INFO',
          source: 'ServerMain',
          message: `Выдано [${itemId}] x${count} игроку ${existing.name}.`,
        },
      ],
      nextPlayers,
    };
  }

  if (lower.startsWith('clear ')) {
    const target = cmd.slice(6).trim();
    const existing = server.players.find((p) => p.name.toLowerCase() === target.toLowerCase());
    if (!existing) {
      return {
        logsToAdd: [
          inputEntry,
          {
            id: `${baseId}-out`,
            timestamp: ts,
            level: 'WARN',
            source: 'ServerMain',
            message: `Игрок "${target}" не найден в сети.`,
          },
        ],
      };
    }
    const nextPlayers = server.players.map((p) =>
      p.name.toLowerCase() === target.toLowerCase() ? { ...p, inventory: [] } : p,
    );
    return {
      logsToAdd: [
        inputEntry,
        {
          id: `${baseId}-out`,
          timestamp: ts,
          level: 'INFO',
          source: 'ServerMain',
          message: `Инвентарь игрока ${existing.name} полностью очищен.`,
        },
      ],
      nextPlayers,
    };
  }

  if (lower.startsWith('gamemode ')) {
    const parts = cmd.split(/\s+/);
    const mode = (parts[1] ?? 'survival').toLowerCase() as PlayerEntry['gamemode'];
    const target = parts[2] ?? '';
    const validModes = ['survival', 'creative', 'adventure', 'spectator'];
    if (!validModes.includes(mode || '')) {
      return {
        logsToAdd: [
          inputEntry,
          {
            id: `${baseId}-out`,
            timestamp: ts,
            level: 'WARN',
            source: 'ServerMain',
            message: `Неизвестный режим "${mode}". Доступно: survival, creative, adventure, spectator.`,
          },
        ],
      };
    }
    const nextPlayers = server.players.map((p) =>
      p.name.toLowerCase() === target.toLowerCase() ? { ...p, gamemode: mode } : p,
    );
    return {
      logsToAdd: [
        inputEntry,
        {
          id: `${baseId}-out`,
          timestamp: ts,
          level: 'INFO',
          source: 'ServerMain',
          message: `Режим игры ${target} изменён на ${mode}.`,
        },
      ],
      nextPlayers,
    };
  }

  if (lower.startsWith('heal ')) {
    const target = cmd.slice(5).trim();
    const existing = server.players.find((p) => p.name.toLowerCase() === target.toLowerCase());
    if (!existing) {
      return {
        logsToAdd: [
          inputEntry,
          { id: `${baseId}-out`, timestamp: ts, level: 'WARN', source: 'ServerMain', message: `Игрок "${target}" не найден в сети.` },
        ],
      };
    }
    const nextPlayers = server.players.map((p) =>
      p.name.toLowerCase() === target.toLowerCase() ? { ...p, health: 20, dead: false } : p,
    );
    return {
      logsToAdd: [
        inputEntry,
        { id: `${baseId}-out`, timestamp: ts, level: 'INFO', source: 'ServerMain', message: `Игрок ${existing.name} полностью исцелён (20/20 HP).` },
      ],
      nextPlayers,
    };
  }

  if (lower.startsWith('feed ')) {
    const target = cmd.slice(5).trim();
    const existing = server.players.find((p) => p.name.toLowerCase() === target.toLowerCase());
    if (!existing) {
      return {
        logsToAdd: [
          inputEntry,
          { id: `${baseId}-out`, timestamp: ts, level: 'WARN', source: 'ServerMain', message: `Игрок "${target}" не найден в сети.` },
        ],
      };
    }
    return {
      logsToAdd: [
        inputEntry,
        { id: `${baseId}-out`, timestamp: ts, level: 'INFO', source: 'ServerMain', message: `Игрок ${existing.name} полностью накормлен.` },
      ],
    };
  }

  if (lower.startsWith('spawn ')) {
    const target = cmd.slice(6).trim();
    const existing = server.players.find((p) => p.name.toLowerCase() === target.toLowerCase());
    if (!existing) {
      return {
        logsToAdd: [
          inputEntry,
          { id: `${baseId}-out`, timestamp: ts, level: 'WARN', source: 'ServerMain', message: `Игрок "${target}" не найден в сети.` },
        ],
      };
    }
    return {
      logsToAdd: [
        inputEntry,
        { id: `${baseId}-out`, timestamp: ts, level: 'INFO', source: 'ServerMain', message: `Игрок ${existing.name} телепортирован на спавн мира.` },
      ],
    };
  }

  if (lower.startsWith('time set ')) {
    const value = cmd.slice(9).trim() || 'day';
    return {
      logsToAdd: [
        inputEntry,
        { id: `${baseId}-out`, timestamp: ts, level: 'INFO', source: 'ServerMain', message: `Установлено время мира: ${value}.` },
      ],
    };
  }

  if (lower.startsWith('weather ')) {
    const value = cmd.slice(8).trim() || 'clear';
    return {
      logsToAdd: [
        inputEntry,
        { id: `${baseId}-out`, timestamp: ts, level: 'INFO', source: 'ServerMain', message: `Установлена погода: ${value}.` },
      ],
    };
  }

  if (lower.startsWith('whitelist ')) {
    const parts = cmd.split(/\s+/);
    const sub = (parts[1] ?? '').toLowerCase();
    const nick = (parts[2] ?? '').trim();
    const currentWl = server.whitelist ?? [];
    if (sub === 'on') {
      return {
        logsToAdd: [inputEntry, { id: `${baseId}-out`, timestamp: ts, level: 'INFO', source: 'Whitelist', message: 'Белый список включён.' }],
        nextWhitelistEnabled: true,
      };
    }
    if (sub === 'off') {
      return {
        logsToAdd: [inputEntry, { id: `${baseId}-out`, timestamp: ts, level: 'INFO', source: 'Whitelist', message: 'Белый список отключён.' }],
        nextWhitelistEnabled: false,
      };
    }
    if (sub === 'add' && nick) {
      const nextWhitelist = currentWl.some((n) => n.toLowerCase() === nick.toLowerCase())
        ? currentWl
        : [...currentWl, nick];
      return {
        logsToAdd: [inputEntry, { id: `${baseId}-out`, timestamp: ts, level: 'INFO', source: 'Whitelist', message: `Игрок ${nick} добавлен в белый список.` }],
        nextWhitelist,
      };
    }
    if (sub === 'remove' && nick) {
      const nextWhitelist = currentWl.filter((n) => n.toLowerCase() !== nick.toLowerCase());
      return {
        logsToAdd: [inputEntry, { id: `${baseId}-out`, timestamp: ts, level: 'INFO', source: 'Whitelist', message: `Игрок ${nick} удалён из белого списка.` }],
        nextWhitelist,
      };
    }
  }

  if (lower.startsWith('ban ')) {
    const target = cmd.slice(4).trim();
    if (!target) return { logsToAdd: [inputEntry] };
    const nextPlayers = server.players.filter(
      (p) => p.name.toLowerCase() !== target.toLowerCase(),
    );
    const currentBanned = server.bannedPlayers ?? [];
    const nextBannedPlayers = currentBanned.some((b) => b.toLowerCase() === target.toLowerCase())
      ? currentBanned
      : [...currentBanned, target];
    return {
      logsToAdd: [
        inputEntry,
        {
          id: `${baseId}-out`,
          timestamp: ts,
          level: 'INFO',
          source: 'ServerMain',
          message: `Игрок ${target} заблокирован (ban) и отключён от сервера.`,
        },
      ],
      nextPlayers,
      nextBannedPlayers,
    };
  }

  if (lower.startsWith('pardon ') || lower.startsWith('unban ')) {
    const target = cmd.replace(/^(pardon|unban)\s+/i, '').trim();
    const currentBanned = server.bannedPlayers ?? [];
    const nextBannedPlayers = currentBanned.filter(
      (b) => b.toLowerCase() !== target.toLowerCase(),
    );
    return {
      logsToAdd: [
        inputEntry,
        {
          id: `${baseId}-out`,
          timestamp: ts,
          level: 'INFO',
          source: 'ServerMain',
          message: `Игрок ${target} разблокирован (pardon).`,
        },
      ],
      nextBannedPlayers,
    };
  }

  if (lower.startsWith('join')) {
    const requested = cmd.slice(4).trim();
    const candidate =
      requested ||
      SAMPLE_PLAYER_NAMES.find(
        (n) => !server.players.some((p) => p.name.toLowerCase() === n.toLowerCase()),
      ) ||
      `Player_${server.players.length + 1}`;
    if (
      (server.bannedPlayers ?? []).some(
        (banned) => banned.toLowerCase() === candidate.toLowerCase(),
      )
    ) {
      return {
        logsToAdd: [
          inputEntry,
          {
            id: `${baseId}-ban-deny`,
            timestamp: ts,
            level: 'WARN',
            source: 'BanList',
            message: `Игроку ${candidate} отказано во входе: находится в списке заблокированных (ban).`,
          },
        ],
      };
    }
    if (
      server.whitelistEnabled &&
      !(server.whitelist ?? []).some(
        (allowed) => allowed.toLowerCase() === candidate.toLowerCase(),
      )
    ) {
      return {
        logsToAdd: [
          inputEntry,
          {
            id: `${baseId}-wl-deny`,
            timestamp: ts,
            level: 'WARN',
            source: 'Whitelist',
            message: `Игроку ${candidate} отказано во входе: отсутствует в белом списке (whitelist).`,
          },
        ],
      };
    }
    const already = server.players.some((p) => p.name.toLowerCase() === candidate.toLowerCase());
    if (already) {
      return {
        logsToAdd: [
          inputEntry,
          {
            id: `${baseId}-warn`,
            timestamp: ts,
            level: 'WARN',
            source: 'Netty',
            message: `Игрок ${candidate} уже находится на сервере.`,
          },
        ],
      };
    }
    const nextPlayers: PlayerEntry[] = [
      ...server.players,
      {
        name: candidate,
        pingMs: 12 + (server.players.length * 7) % 38,
        role: 'player',
        joinedAt: ts,
        health: 20,
        dead: false,
        gamemode: server.gamemode,
        inventory: [],
      },
    ];
    return {
      logsToAdd: [
        inputEntry,
        {
          id: `${baseId}-out`,
          timestamp: ts,
          level: 'INFO',
          source: 'ServerMain',
          message: `${candidate}[/127.0.0.1:${52100 + nextPlayers.length}] зашёл на сервер`,
        },
      ],
      nextPlayers,
    };
  }

  if (lower.startsWith('kick ')) {
    const target = cmd.slice(5).trim();
    const nextPlayers = server.players.filter(
      (p) => p.name.toLowerCase() !== target.toLowerCase(),
    );
    const removed = nextPlayers.length < server.players.length;
    return {
      logsToAdd: [
        inputEntry,
        {
          id: `${baseId}-out`,
          timestamp: ts,
          level: removed ? 'INFO' : 'WARN',
          source: 'ServerMain',
          message: removed
            ? `Игрок ${target} отключён от сервера.`
            : `Игрок "${target}" не найден в сети.`,
        },
      ],
      nextPlayers,
    };
  }

  if (lower === 'stop') {
    return {
      logsToAdd: [
        inputEntry,
        {
          id: `${baseId}-out`,
          timestamp: ts,
          level: 'INFO',
          source: 'ServerMain',
          message: 'Остановка сервера и сохранение всех миров...',
        },
      ],
      nextStatus: 'stopped',
      nextPlayers: [],
    };
  }

  if (lower === 'restart') {
    return {
      logsToAdd: [
        inputEntry,
        {
          id: `${baseId}-out`,
          timestamp: ts,
          level: 'INFO',
          source: 'ServerForge',
          message: 'Быстрый перезапуск сервера инициирован...',
        },
      ],
      nextStatus: 'restarting',
    };
  }

  return {
    logsToAdd: [
      inputEntry,
      {
        id: `${baseId}-out`,
        timestamp: ts,
        level: 'INFO',
        source: 'ServerMain',
        message: `Команда "${cmd}" выполнена.`,
      },
    ],
  };
}

export function isCatalogProjectInstalled(
  project: CatalogProject,
  servers: ServerInstance[],
  targetServer: ServerInstance | null,
): boolean {
  if (project.tab === 'serverpacks') {
    return servers.some(
      (s) => s.name.trim().toLowerCase() === project.name.trim().toLowerCase(),
    );
  }
  if (!targetServer) return false;
  return targetServer.mods.some(
    (m) => m.name.trim().toLowerCase() === project.name.trim().toLowerCase(),
  );
}

export function filterAndSortCatalogProjects(
  projects: CatalogProject[],
  filters: CatalogFilterState,
  servers: ServerInstance[],
  targetServer: ServerInstance | null,
  options?: { isRemoteSearch?: boolean },
): CatalogProject[] {
  const isRemoteSearch = Boolean(options?.isRemoteSearch);
  const q = filters.query.trim().toLowerCase();
  const incQ = filters.includedQuery.trim().toLowerCase();
  const depQ = (filters.dependencyQuery ?? '').trim().toLowerCase();

  const filtered = projects.filter((p) => {
    if (p.tab !== filters.tab) return false;

    const itemSource = p.source ?? 'modrinth';
    const itemSources = p.sources && p.sources.length > 0 ? p.sources : [itemSource];
    if (filters.source && filters.source !== 'all' && !itemSources.includes(filters.source)) {
      return false;
    }

    if (
      filters.hideInstalled &&
      isCatalogProjectInstalled(p, servers, targetServer)
    ) {
      return false;
    }

    // Remote Modrinth/CurseForge APIs already match query/versions/loaders/categories server-side
    // (including slugs, bodies, and English category names). Never discard valid live hits here.
    if (!isRemoteSearch) {
      if (q) {
        const haystack = `${p.name} ${p.author} ${p.description} ${p.categories.join(' ')}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      if (filters.gameVersions.length > 0) {
        const hasVersion = filters.gameVersions.some((v) =>
          p.gameVersions.includes(v),
        );
        if (!hasVersion) return false;
      }

      if (filters.loaders.length > 0) {
        const hasLoader = filters.loaders.some((l) => p.loaders.includes(l));
        if (!hasLoader) return false;
      }

      if (
        filters.categories.length > 0 &&
        !filters.categories.includes('Всё подряд')
      ) {
        const hasCat = filters.categories.some((c) => p.categories.includes(c));
        if (!hasCat) return false;
      }
    }

    if (filters.environments.length > 0) {
      const matchesEnv = filters.environments.some((env) => {
        if (env === 'Клиент') {
          return p.environment === 'Клиент' || p.environment === 'Клиент и сервер';
        }
        return p.environment === 'Сервер' || p.environment === 'Клиент и сервер';
      });
      if (!matchesEnv) return false;
    }

    if (incQ) {
      const includedText = (p.includedContent ?? []).join(' ').toLowerCase();
      if (!includedText.includes(incQ) && !p.name.toLowerCase().includes(incQ)) {
        return false;
      }
    }

    if (filters.features && filters.features.length > 0) {
      const hasFeature = filters.features.some((f) =>
        (p.features ?? []).includes(f),
      );
      if (!hasFeature) return false;
    }

    if (filters.resolutions && filters.resolutions.length > 0) {
      const hasRes = filters.resolutions.some((r) =>
        (p.resolutions ?? []).includes(r),
      );
      if (!hasRes) return false;
    }

    if (filters.shaderLoaders && filters.shaderLoaders.length > 0) {
      const hasShaderLoader = filters.shaderLoaders.some((sl) =>
        (p.shaderLoaders ?? []).includes(sl),
      );
      if (!hasShaderLoader) return false;
    }

    if (filters.requirements && filters.requirements.length > 0) {
      const hasReq = filters.requirements.some((req) =>
        (p.requirements ?? []).includes(req),
      );
      if (!hasReq) return false;
    }

    if (filters.openSourceOnly && !p.openSource) {
      return false;
    }

    if (depQ) {
      const depText = (p.dependencies ?? []).join(' ').toLowerCase();
      if (!depText.includes(depQ) && !p.name.toLowerCase().includes(depQ)) {
        return false;
      }
    }

    if (filters.exclusions.length > 0 && p.flags && p.flags.length > 0) {
      const excluded = filters.exclusions.some((flag) => p.flags?.includes(flag));
      if (excluded) return false;
    }

    return true;
  });

  if (isRemoteSearch && filters.sortBy === 'relevance') {
    return filtered;
  }

  return [...filtered].sort((a, b) => {
    if (filters.sortBy === 'likes') return b.likesCount - a.likesCount;
    if (filters.sortBy === 'newest') {
      return (a.publishedDaysAgo ?? a.updatedDaysAgo) - (b.publishedDaysAgo ?? b.updatedDaysAgo);
    }
    if (filters.sortBy === 'updated') return a.updatedDaysAgo - b.updatedDaysAgo;
    if (filters.sortBy === 'name') return a.name.localeCompare(b.name, 'ru');
    // 'relevance' and 'downloads'
    return b.downloadsCount - a.downloadsCount;
  });
}

export function createServerFromCatalogProject(
  project: CatalogProject,
  existingIds: Set<string>,
  port: number,
  now = Date.now(),
): ServerInstance {
  const core = project.defaultCore ?? project.loaders[0] ?? 'Fabric';
  const mcVersion = project.defaultMcVersion ?? project.gameVersions[0] ?? '1.21.11';
  const loaderVersion =
    project.defaultLoaderVersion ?? CORE_LOADERS[core]?.[0] ?? '0.16.10';

  const base = createServerInstance(
    {
      name: project.name,
      description: project.description,
      core,
      mcVersion,
      loaderVersion,
      ramMb: project.defaultRamMb ?? 4096,
      port,
      maxPlayers: project.defaultMaxPlayers ?? 20,
      iconId: project.iconId || 'cube',
      autoStart: false,
    },
    existingIds,
    now,
  );

  const extraMods: ModItem[] = (project.includedContent ?? []).map((itemName, idx) => ({
    id: `${base.id}-pack-mod-${idx}`,
    name: itemName,
    author: project.author,
    version: project.version,
    fileName: `${itemName.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.jar`,
    category: core === 'Paper' ? 'plugin' : 'mod',
    enabled: true,
    sizeKb: 480 + idx * 140,
    iconBg: project.iconBg,
    iconSymbol: 'box',
    description: `Входит в состав готового сервера "${project.name}".`,
  }));

  const mergedMods = [...base.mods];
  for (const mod of extraMods) {
    if (!mergedMods.some((m) => m.name.toLowerCase() === mod.name.toLowerCase())) {
      mergedMods.push(mod);
    }
  }

  return {
    ...base,
    mods: mergedMods,
  };
}

