import type { ServerInstance } from '../types/server';
import { requiredJavaMajorForMcVersion } from './serverLogic';

export interface ClientDiagEntry {
  at: string;
  level: 'INFO' | 'WARN' | 'ERROR';
  area: string;
  message: string;
}

const MAX_ENTRIES = 200;
const clientEntries: ClientDiagEntry[] = [];
let installed = false;

function formatArg(arg: unknown): string {
  if (arg instanceof Error) {
    return `${arg.name}: ${arg.message}${arg.stack ? `\n${arg.stack}` : ''}`;
  }
  if (typeof arg === 'string') return arg;
  try {
    return JSON.stringify(arg);
  } catch {
    return String(arg);
  }
}

export function recordClientDiagnostic(
  level: ClientDiagEntry['level'],
  area: string,
  message: string,
) {
  clientEntries.push({
    at: new Date().toISOString(),
    level,
    area,
    message: message.slice(0, 1500),
  });
  if (clientEntries.length > MAX_ENTRIES) {
    clientEntries.splice(0, clientEntries.length - MAX_ENTRIES);
  }
}

export function getClientDiagnostics(): ClientDiagEntry[] {
  return [...clientEntries];
}

export function installClientDiagnosticsCapture() {
  if (installed || typeof window === 'undefined') return;
  installed = true;

  recordClientDiagnostic('INFO', 'App', `Started on ${window.location.href}`);

  window.addEventListener('error', (event) => {
    recordClientDiagnostic(
      'ERROR',
      'WindowError',
      `${event.message} (${event.filename}:${event.lineno}:${event.colno})`,
    );
  });

  window.addEventListener('unhandledrejection', (event) => {
    recordClientDiagnostic(
      'ERROR',
      'UnhandledRejection',
      formatArg(event.reason),
    );
  });

  const origError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    recordClientDiagnostic('ERROR', 'console.error', args.map(formatArg).join(' '));
    origError(...args);
  };

  const origWarn = console.warn.bind(console);
  console.warn = (...args: unknown[]) => {
    recordClientDiagnostic('WARN', 'console.warn', args.map(formatArg).join(' '));
    origWarn(...args);
  };
}

interface BackendDiagnosticsResponse {
  generatedAt?: string;
  version?: string;
  platform?: string;
  arch?: string;
  nodeVersion?: string;
  javaStatus?: {
    found?: boolean;
    path?: string | null;
    versionString?: string | null;
    majorVersion?: number | null;
    source?: string;
    installedManagedVersions?: number[];
  };
  backendLogs?: { at: string; level: string; area: string; message: string }[];
  diskServerFiles?: Record<string, string[]>;
}

export async function buildFullDiagnosticsReport(
  servers: ServerInstance[],
): Promise<string> {
  let backend: BackendDiagnosticsResponse | null = null;
  let backendError = '';
  try {
    const res = await fetch('/api/app/diagnostics', { cache: 'no-store' });
    if (res.ok) {
      backend = (await res.json()) as BackendDiagnosticsResponse;
    } else {
      backendError = `HTTP ${res.status}`;
    }
  } catch (err) {
    backendError = String(err);
  }

  const lines: string[] = [];
  lines.push('=== ServerForge Hub Diagnostics Report ===');
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push(`App Version: ${backend?.version ?? 'unknown'}`);
  lines.push(`URL: ${typeof window !== 'undefined' ? window.location.href : 'n/a'}`);
  lines.push(`Browser: ${typeof navigator !== 'undefined' ? navigator.userAgent : 'n/a'}`);
  if (backend) {
    lines.push(`Host OS: ${backend.platform} (${backend.arch}), Node ${backend.nodeVersion}`);
    const j = backend.javaStatus;
    lines.push(
      `Java: found=${j?.found} major=${j?.majorVersion ?? 'none'} source=${j?.source ?? 'none'} path=${j?.path ?? 'none'} managed=[${(j?.installedManagedVersions ?? []).join(', ')}]`,
    );
  } else {
    lines.push(`Backend diagnostics unavailable: ${backendError}`);
  }

  lines.push('');
  lines.push(`--- Servers (${servers.length}) ---`);
  for (const srv of servers) {
    const reqJava = requiredJavaMajorForMcVersion(srv.mcVersion);
    lines.push(
      `[${srv.id}] "${srv.name}" | ${srv.core} ${srv.mcVersion} (${srv.loaderVersion}) | status=${srv.status} | port=${srv.port} | ram=${srv.ramMb}MB | eula=${Boolean(srv.eulaAccepted)} | jarDownloaded=${Boolean(srv.coreJarDownloaded)} | requiredJava=${reqJava} | mods=${srv.mods.length}`,
    );
    const props = srv.files.find((f) => f.name === 'server.properties')?.content;
    if (props) {
      lines.push('  server.properties:');
      for (const pLine of props.split(/\r?\n/).slice(0, 45)) {
        if (pLine.trim()) lines.push(`    ${pLine}`);
      }
    }
    const diskFiles = backend?.diskServerFiles?.[srv.id];
    if (diskFiles) {
      lines.push(`  diskFiles: ${diskFiles.join(', ') || '(empty)'}`);
    }
    lines.push(`  recentLogs (${srv.logs.length}):`);
    for (const entry of srv.logs.slice(-60)) {
      lines.push(`    [${entry.timestamp}] [${entry.source}/${entry.level}] ${entry.message}`);
    }
    lines.push('');
  }

  if (backend?.backendLogs && backend.backendLogs.length > 0) {
    lines.push(`--- Backend Events (${backend.backendLogs.length}) ---`);
    for (const entry of backend.backendLogs.slice(-120)) {
      lines.push(`[${entry.at}] [${entry.area}/${entry.level}] ${entry.message}`);
    }
    lines.push('');
  }

  const browserLogs = getClientDiagnostics();
  lines.push(`--- Browser Events / Errors (${browserLogs.length}) ---`);
  for (const entry of browserLogs.slice(-120)) {
    lines.push(`[${entry.at}] [${entry.area}/${entry.level}] ${entry.message}`);
  }

  return lines.join('\n');
}

export function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}
