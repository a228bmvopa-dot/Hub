import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  RefreshCw,
  Smartphone,
  Wifi,
  X,
} from 'lucide-react';
import { fetchHubNetworkInfo, type HubNetworkInfo } from '../utils/hubSync';
import { PWAInstallButton } from './PWAInstallBanner';

interface MobileConnectModalProps {
  open: boolean;
  accentColor: string;
  connectedClients: number;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const MobileConnectModal: React.FC<MobileConnectModalProps> = ({
  open,
  accentColor,
  connectedClients,
  onClose,
  onToast,
}) => {
  const [networkInfo, setNetworkInfo] = useState<HubNetworkInfo | null>(null);
  const [selectedUrl, setSelectedUrl] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.origin : '',
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadInfo = async () => {
    setLoading(true);
    try {
      const info = await fetchHubNetworkInfo();
      setNetworkInfo(info);
      const primary =
        (typeof window !== 'undefined' ? window.location.origin : '') ||
        info.appUrl ||
        info.origin;
      setSelectedUrl(primary);
    } catch {
      if (typeof window !== 'undefined') {
        setSelectedUrl(window.location.origin);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    void loadInfo();
  }, [open]);

  useEffect(() => {
    if (!open || !selectedUrl) return;
    let cancelled = false;
    void QRCode.toDataURL(selectedUrl, {
      width: 240,
      margin: 2,
      color: {
        dark: '#0f1115',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [open, selectedUrl]);

  if (!open) return null;

  const candidateUrls = Array.from(
    new Set(
      [
        typeof window !== 'undefined' ? window.location.origin : '',
        networkInfo?.appUrl ?? '',
        ...(networkInfo?.lanUrls ?? []),
      ].filter(Boolean),
    ),
  );

  const handleCopy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      onToast('Ссылка скопирована — откройте её на телефоне');
      window.setTimeout(() => setCopiedUrl(null), 2000);
    } catch {
      onToast('Скопируйте ссылку вручную');
    }
  };

  const liveCount = Math.max(1, connectedClients || networkInfo?.connectedClients || 1);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Управление с телефона"
        className="w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-[#2f333d] bg-[#1b1d22] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-[#2b2e37]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${accentColor}20`, color: accentColor }}
            >
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-white truncate">
                Управление с телефона
              </h2>
              <p className="text-xs text-slate-400">
                Мгновенная синхронизация ПК и смартфона
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Закрыть окно подключения с телефона"
            onClick={onClose}
            className="h-10 w-10 rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-[#262932] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Connected status strip */}
          <div className="flex items-center justify-between gap-3 rounded-xl bg-[#14161a] border border-[#2a2d36] px-3.5 py-2.5">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <span
                className="h-2.5 w-2.5 rounded-full animate-pulse shrink-0"
                style={{ backgroundColor: accentColor }}
              />
              <span>Синхронизация активна в реальном времени</span>
            </div>
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#222630] px-2.5 py-1 text-[11px] font-semibold text-slate-200 shrink-0">
              <Wifi className="w-3.5 h-3.5" style={{ color: accentColor }} />
              Устройств: {liveCount}
            </span>
          </div>

          {/* QR + steps */}
          <div className="flex flex-col sm:flex-row items-center gap-4 rounded-xl bg-[#14161a] border border-[#2a2d36] p-4">
            <div className="w-44 h-44 sm:w-40 sm:h-40 rounded-xl bg-white p-2 flex items-center justify-center shrink-0 shadow-inner">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="QR-код для открытия ServerForge на телефоне"
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="text-xs text-slate-500 text-center">
                  Генерация QR...
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0 space-y-2.5 text-xs text-slate-300">
              <div className="text-sm font-bold text-white">
                Откройте камеру на телефоне
              </div>
              <p className="text-slate-400 leading-relaxed">
                1. Наведите камеру на QR-код и перейдите по ссылке.
                <br />
                2. Нажмите <strong className="text-slate-200">«Установить приложение»</strong>, чтобы вынести иконку на экран смартфона.
                <br />
                3. Запускайте, останавливайте серверы и пишите команды в консоль прямо с телефона — изменения сразу появятся и на ПК.
              </p>
            </div>
          </div>

          {/* Candidate URLs */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300">
                Адреса для подключения
              </span>
              <button
                type="button"
                onClick={() => void loadInfo()}
                className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Обновить
              </button>
            </div>

            <div className="space-y-2">
              {candidateUrls.map((url, idx) => {
                const isSelected = selectedUrl === url;
                const isLan = /^https?:\/\/(192\.168\.|10\.|172\.)/.test(url);
                return (
                  <div
                    key={url}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 transition ${
                      isSelected
                        ? 'border-emerald-500/60 bg-emerald-500/10'
                        : 'border-[#2d313b] bg-[#14161a]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedUrl(url)}
                      className="flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <div className="text-[11px] font-semibold text-slate-400">
                        {isLan
                          ? 'Локальная Wi-Fi сеть'
                          : idx === 0
                            ? 'Основная ссылка (работает везде)'
                            : 'Адрес сервера'}
                      </div>
                      <div className="text-xs font-mono text-white truncate">
                        {url}
                      </div>
                    </button>

                    <button
                      type="button"
                      aria-label={`Копировать адрес ${url}`}
                      onClick={() => void handleCopy(url)}
                      className="min-h-[38px] px-3 rounded-lg bg-[#252933] hover:bg-[#303542] text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      {copiedUrl === url ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Скопировано</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Копировать</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <PWAInstallButton accentColor={accentColor} showGuideFallback />
        </div>
      </div>
    </div>
  );
};
