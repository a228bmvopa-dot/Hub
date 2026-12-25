import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Loader2,
  MonitorDown,
  Pause,
  Play,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { APP_VERSION } from '../utils/appVersion';
import {
  computeBlobSha256Hex,
  deleteCachedDownload,
  getCachedDownload,
  incrementCachedSaveCount,
  isCachedDownloadFresh,
  saveCachedDownload,
  type CachedDownloadMeta,
} from '../utils/chunkedDownloadCache';
import { PWAInstallButton } from './PWAInstallBanner';

interface DownloadTargetInfo {
  available: boolean;
  filename: string;
  sizeBytes: number;
  mtimeMs?: number;
  sha256?: string;
  url: string;
  buildCmd: string;
}

interface AppDownloadsResponse {
  version: string;
  win: DownloadTargetInfo;
  android: DownloadTargetInfo;
}

interface DownloadAppModalProps {
  open: boolean;
  accentColor: string;
  onClose: () => void;
  onToast: (message: string) => void;
}

interface ActiveDownloadState {
  target: 'win' | 'android';
  receivedBytes: number;
  totalBytes: number;
  speedMbps: number;
  status: 'downloading' | 'paused' | 'verifying' | 'error' | 'done';
  error?: string;
  verifiedSha256?: boolean;
}

interface CachedEntryState {
  meta: CachedDownloadMeta;
  objectUrl: string;
}

const CHUNK_SIZE = 4 * 1024 * 1024; // 4 MB chunks — safely under Cloud Run / proxy 32 MB limits
const CONCURRENCY = 2;
const MAX_CHUNK_RETRIES = 5;

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

export function DownloadAppModal({
  open,
  accentColor,
  onClose,
  onToast,
}: DownloadAppModalProps) {
  const [data, setData] = useState<AppDownloadsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [dlState, setDlState] = useState<ActiveDownloadState | null>(null);
  const [cachedEntries, setCachedEntries] = useState<Partial<Record<'win' | 'android', CachedEntryState>>>({});

  const abortRef = useRef<AbortController | null>(null);
  const pausedRef = useRef<boolean>(false);
  const resumeResolversRef = useRef<(() => void)[]>([]);

  const releasePauseWaiters = () => {
    const waiters = resumeResolversRef.current.splice(0, resumeResolversRef.current.length);
    for (const resolve of waiters) resolve();
  };

  useEffect(() => {
    if (!open) {
      pausedRef.current = false;
      releasePauseWaiters();
      abortRef.current?.abort();
      abortRef.current = null;
      return;
    }

    let cancelled = false;
    setLoading(true);
    fetch('/api/app/downloads', { cache: 'no-store' })
      .then((res) => (res.ok ? (res.json() as Promise<AppDownloadsResponse>) : null))
      .then(async (json) => {
        if (cancelled) return;
        setData(json);
        if (!json) return;

        // Validate IndexedDB cache against latest server metadata; auto-purge stale builds.
        const nextCached: Partial<Record<'win' | 'android', CachedEntryState>> = {};
        for (const target of ['win', 'android'] as const) {
          const remote = json[target];
          const cached = await getCachedDownload(target);
          if (!cached) continue;
          if (
            remote.available &&
            isCachedDownloadFresh(cached.meta, {
              filename: remote.filename,
              sizeBytes: remote.sizeBytes,
              sha256: remote.sha256,
              version: json.version,
            })
          ) {
            nextCached[target] = { meta: cached.meta, objectUrl: cached.objectUrl };
          } else {
            await deleteCachedDownload(target);
          }
        }
        if (!cancelled) setCachedEntries(nextCached);
      })
      .catch(() => {
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open) return null;

  const waitWhilePaused = async (signal: AbortSignal) => {
    while (pausedRef.current && !signal.aborted) {
      await new Promise<void>((resolve) => {
        resumeResolversRef.current.push(resolve);
      });
    }
  };

  const togglePause = () => {
    if (!dlState || (dlState.status !== 'downloading' && dlState.status !== 'paused')) return;
    if (pausedRef.current) {
      pausedRef.current = false;
      setDlState((prev) => (prev ? { ...prev, status: 'downloading' } : null));
      releasePauseWaiters();
    } else {
      pausedRef.current = true;
      setDlState((prev) => (prev ? { ...prev, status: 'paused', speedMbps: 0 } : null));
    }
  };

  const cancelDownload = () => {
    pausedRef.current = false;
    releasePauseWaiters();
    abortRef.current?.abort();
    abortRef.current = null;
    setDlState(null);
  };

  const copyCommand = (id: string, cmd: string) => {
    navigator.clipboard
      ?.writeText(cmd)
      .then(() => {
        setCopiedId(id);
        onToast('Команда скопирована');
        window.setTimeout(() => setCopiedId(null), 1800);
      })
      .catch(() => {
        onToast('Не удалось скопировать команду');
      });
  };

  const startChunkedDownload = async (id: 'win' | 'android', info: DownloadTargetInfo) => {
    if (dlState?.status === 'downloading' || dlState?.status === 'paused' || dlState?.status === 'verifying') {
      return;
    }
    abortRef.current?.abort();
    pausedRef.current = false;
    releasePauseWaiters();

    const controller = new AbortController();
    abortRef.current = controller;

    const totalExpected = info.sizeBytes;
    const chunkCount = Math.ceil(totalExpected / CHUNK_SIZE);
    const chunkBuffers = new Array<Uint8Array<ArrayBuffer>>(chunkCount);
    let nextChunkIndex = 0;
    let receivedBytes = 0;
    let firstError: Error | null = null;
    const startedAt = Date.now();

    setDlState({
      target: id,
      receivedBytes: 0,
      totalBytes: totalExpected,
      speedMbps: 0,
      status: 'downloading',
    });

    const downloadOneChunk = async (idx: number) => {
      const start = idx * CHUNK_SIZE;
      const end = Math.min(totalExpected - 1, start + CHUNK_SIZE - 1);
      const expectedLen = end - start + 1;
      let lastErr: unknown = null;

      for (let attempt = 1; attempt <= MAX_CHUNK_RETRIES; attempt += 1) {
        await waitWhilePaused(controller.signal);
        if (controller.signal.aborted || firstError) return;

        try {
          const url = `/api/app/download/${id}/chunk?start=${start}&end=${end}`;
          const res = await fetch(url, {
            method: 'GET',
            credentials: 'include',
            cache: 'no-store',
            signal: controller.signal,
          });
          if (!res.ok) {
            throw new Error(`HTTP ${res.status} на фрагменте ${start}-${end}`);
          }
          const ct = (res.headers.get('content-type') || '').toLowerCase();
          if (ct.includes('text/html') || ct.includes('application/json')) {
            throw new Error(`Сервер/прокси вернул ${ct} вместо бинарного файла`);
          }
          const buf = await res.arrayBuffer();
          if (buf.byteLength !== expectedLen) {
            throw new Error(`Неполный фрагмент: ${buf.byteLength} / ${expectedLen} байт`);
          }
          const bytes = new Uint8Array(buf);
          if (idx === 0) {
            if (id === 'win' && (bytes[0] !== 0x4d || bytes[1] !== 0x5a)) {
              throw new Error('Заголовок файла повреждён (ожидался Windows PE/MZ). Загрузка отменена.');
            }
            if (id === 'android' && (bytes[0] !== 0x50 || bytes[1] !== 0x4b)) {
              throw new Error('Заголовок APK повреждён (ожидался PK/ZIP). Загрузка отменена.');
            }
          }
          chunkBuffers[idx] = bytes;
          receivedBytes += bytes.byteLength;
          const elapsedSec = Math.max(0.1, (Date.now() - startedAt) / 1000);
          setDlState({
            target: id,
            receivedBytes,
            totalBytes: totalExpected,
            speedMbps: receivedBytes / (1024 * 1024) / elapsedSec,
            status: pausedRef.current ? 'paused' : 'downloading',
          });
          return;
        } catch (err) {
          if (controller.signal.aborted) return;
          lastErr = err;
          if (attempt < MAX_CHUNK_RETRIES) {
            await new Promise((r) => window.setTimeout(r, 350 * attempt));
          }
        }
      }

      firstError = lastErr instanceof Error ? lastErr : new Error('Не удалось скачать фрагмент файла');
      controller.abort();
    };

    try {
      const workers = Array.from({ length: Math.min(CONCURRENCY, chunkCount) }, async () => {
        while (true) {
          if (controller.signal.aborted || firstError) return;
          const idx = nextChunkIndex;
          nextChunkIndex += 1;
          if (idx >= chunkCount) return;
          await downloadOneChunk(idx);
        }
      });

      await Promise.all(workers);

      if (firstError) throw firstError;
      if (controller.signal.aborted) {
        setDlState(null);
        return;
      }

      const blob = new Blob(chunkBuffers, { type: 'application/octet-stream' });
      if (blob.size !== totalExpected) {
        throw new Error(`Размер файла не совпал: ${blob.size} / ${totalExpected} байт`);
      }

      setDlState({
        target: id,
        receivedBytes: totalExpected,
        totalBytes: totalExpected,
        speedMbps: 0,
        status: 'verifying',
      });

      let verifiedSha = false;
      const computedSha = await computeBlobSha256Hex(blob);
      if (info.sha256 && computedSha) {
        if (computedSha.toLowerCase() !== info.sha256.toLowerCase()) {
          throw new Error('Контрольная сумма SHA-256 не совпала. Повторите загрузку.');
        }
        verifiedSha = true;
      }

      const meta: CachedDownloadMeta = {
        target: id,
        filename: info.filename,
        sizeBytes: totalExpected,
        sha256: computedSha ?? info.sha256,
        version: data?.version ?? APP_VERSION,
        cachedAt: Date.now(),
        saveCount: 1,
      };
      const objectUrl = await saveCachedDownload(id, blob, meta);
      setCachedEntries((prev) => ({ ...prev, [id]: { meta, objectUrl } }));

      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = info.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();

      setDlState({
        target: id,
        receivedBytes: totalExpected,
        totalBytes: totalExpected,
        speedMbps: 0,
        status: 'done',
        verifiedSha256: verifiedSha,
      });
      onToast(
        `${info.filename} (${formatFileSize(totalExpected)}) полностью скачан${verifiedSha ? ' и проверен по SHA-256' : ''}!`,
      );
    } catch (err) {
      if (controller.signal.aborted && !firstError) {
        setDlState(null);
        return;
      }
      const msg = err instanceof Error ? err.message : String(err);
      setDlState({
        target: id,
        receivedBytes,
        totalBytes: totalExpected,
        speedMbps: 0,
        status: 'error',
        error: msg,
      });
    } finally {
      pausedRef.current = false;
      releasePauseWaiters();
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
    }
  };

  const handleClearCached = async (id: 'win' | 'android') => {
    await deleteCachedDownload(id);
    setCachedEntries((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    if (dlState?.target === id) setDlState(null);
    onToast('Кэш установщика очищен');
  };

  const renderCard = (
    id: 'win' | 'android',
    title: string,
    subtitle: string,
    info: DownloadTargetInfo | undefined,
    icon: typeof MonitorDown,
  ) => {
    const Icon = icon;
    const isCopied = copiedId === id;
    const activeForCard = dlState?.target === id ? dlState : null;
    const cached = cachedEntries[id];
    const pct =
      activeForCard && activeForCard.totalBytes > 0
        ? Math.min(100, Math.round((activeForCard.receivedBytes / activeForCard.totalBytes) * 100))
        : 0;

    return (
      <div className="p-4 rounded-xl bg-[#15171c] border border-[#2b2f3a] space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--hub-accent-soft)', color: accentColor }}
            >
              <Icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-white">{title}</div>
              <div className="text-xs text-slate-400 truncate">
                {info?.filename ?? subtitle}
                {info?.available && info.sizeBytes > 0
                  ? ` · ${formatFileSize(info.sizeBytes)}`
                  : ''}
              </div>
              {info?.sha256 && (
                <div className="text-[10px] font-mono text-slate-500 truncate mt-0.5">
                  SHA-256: {info.sha256.slice(0, 16)}…
                </div>
              )}
            </div>
          </div>
          {info?.available && (
            <span
              className="px-2 py-0.5 rounded-md text-[11px] font-semibold shrink-0"
              style={{ backgroundColor: 'var(--hub-accent-soft)', color: accentColor }}
            >
              {cached ? 'В кэше' : 'Готово'}
            </span>
          )}
        </div>

        {info?.available ? (
          <div className="space-y-2.5">
            {activeForCard?.status === 'downloading' ||
            activeForCard?.status === 'paused' ||
            activeForCard?.status === 'verifying' ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] text-slate-300 font-mono">
                  <span>
                    {formatFileSize(activeForCard.receivedBytes)} / {formatFileSize(activeForCard.totalBytes)} ({pct}%)
                  </span>
                  <span>
                    {activeForCard.status === 'verifying'
                      ? 'Проверка SHA-256…'
                      : activeForCard.status === 'paused'
                        ? 'Пауза'
                        : `${activeForCard.speedMbps.toFixed(1)} МБ/с`}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#242833] overflow-hidden">
                  <div
                    className="h-full transition-all duration-150"
                    style={{ width: `${pct}%`, backgroundColor: accentColor }}
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400">
                    2 потока × 4 МБ с проверкой целостности
                  </span>
                  <div className="flex items-center gap-1.5">
                    {activeForCard.status !== 'verifying' && (
                      <button
                        type="button"
                        onClick={togglePause}
                        className="h-7 px-2.5 rounded-lg bg-[#272b35] hover:bg-[#323744] text-[11px] font-semibold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                      >
                        {activeForCard.status === 'paused' ? (
                          <>
                            <Play className="w-3 h-3" />
                            <span>Продолжить</span>
                          </>
                        ) : (
                          <>
                            <Pause className="w-3 h-3" />
                            <span>Пауза</span>
                          </>
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={cancelDownload}
                      className="h-7 px-2.5 rounded-lg bg-[#272b35] hover:bg-[#323744] text-[11px] font-semibold text-slate-200 cursor-pointer"
                    >
                      Отмена
                    </button>
                  </div>
                </div>
              </div>
            ) : cached ? (
              <div className="flex items-center gap-2">
                <a
                  href={cached.objectUrl}
                  download={cached.meta.filename}
                  data-testid={`download-${id}-btn`}
                  onClick={() => {
                    void incrementCachedSaveCount(id);
                    onToast(`Сохранение ${cached.meta.filename} из кэша браузера`);
                  }}
                  className="flex-1 h-10 rounded-xl text-xs font-bold text-[#14171a] flex items-center justify-center gap-2 transition-opacity hover:opacity-90 cursor-pointer"
                  style={{ backgroundColor: accentColor }}
                >
                  <Download className="w-4 h-4" />
                  <span>Сохранить {id === 'win' ? 'EXE' : 'APK'} ({formatFileSize(cached.meta.sizeBytes)})</span>
                </a>
                <button
                  type="button"
                  onClick={() => void handleClearCached(id)}
                  title="Очистить кэш и скачать заново"
                  aria-label={`Очистить кэш ${title}`}
                  className="h-10 w-10 rounded-xl bg-[#272b35] hover:bg-[#323744] text-slate-300 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void startChunkedDownload(id, info)}
                disabled={dlState?.status === 'downloading' || dlState?.status === 'paused' || dlState?.status === 'verifying'}
                data-testid={`download-${id}-btn`}
                className="w-full h-10 rounded-xl text-xs font-bold text-[#14171a] flex items-center justify-center gap-2 transition-opacity hover:opacity-90 cursor-pointer disabled:opacity-50"
                style={{ backgroundColor: accentColor }}
              >
                <Download className="w-4 h-4" />
                <span>Скачать {id === 'win' ? 'EXE' : 'APK'} ({formatFileSize(info.sizeBytes)})</span>
              </button>
            )}

            {activeForCard?.status === 'done' && (
              <div className="px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[11px] text-emerald-300 flex items-center gap-2">
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Скачано полностью: {activeForCard.totalBytes.toLocaleString('ru-RU')} байт
                  {activeForCard.verifiedSha256 ? ' (SHA-256 проверен).' : ' (заголовок проверен).'}
                </span>
              </div>
            )}

            {activeForCard?.status === 'error' && (
              <div className="px-3 py-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-300 flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{activeForCard.error}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-slate-400 leading-relaxed">
              Файл ещё не собран на этом сервере. Для сборки выполните команду на компьютере:
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 min-w-0 px-2.5 py-2 rounded-lg bg-[#0f1115] border border-[#262a34] text-[11px] font-mono text-slate-200 truncate">
                {info?.buildCmd ?? (id === 'win' ? 'npm run dist:win' : 'npm run build:apk')}
              </code>
              <button
                type="button"
                onClick={() =>
                  copyCommand(
                    id,
                    info?.buildCmd ?? (id === 'win' ? 'npm run dist:win' : 'npm run build:apk'),
                  )
                }
                aria-label={`Скопировать команду сборки ${title}`}
                className="h-8 px-2.5 rounded-lg bg-[#252933] hover:bg-[#303542] text-slate-200 flex items-center gap-1 text-xs font-medium shrink-0 cursor-pointer"
              >
                {isCopied ? <Check className="w-3.5 h-3.5" style={{ color: accentColor }} /> : <Copy className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{isCopied ? 'Скопировано' : 'Копия'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Скачать ServerForge Hub"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#1a1c21] border border-[#2f333e] rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#282c35] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <MonitorDown className="w-5 h-5 shrink-0" style={{ color: accentColor }} />
            <div>
              <h2 className="text-base font-bold text-white leading-tight">
                Скачать ServerForge Hub
              </h2>
              <p className="text-[11px] text-slate-400">
                Версия {data?.version ?? APP_VERSION} · доступно только в веб-версии
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно скачивания"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#2a2e38] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          {loading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" style={{ color: accentColor }} />
              <span>Проверяем доступные сборки...</span>
            </div>
          ) : (
            <>
              {renderCard(
                'win',
                'Windows (Установщик .exe)',
                `ServerForge-Setup-${APP_VERSION}.exe`,
                data?.win,
                MonitorDown,
              )}
              {renderCard(
                'android',
                'Android (.apk)',
                `ServerForge-v${APP_VERSION}-debug.apk`,
                data?.android,
                Smartphone,
              )}
              <PWAInstallButton accentColor={accentColor} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
