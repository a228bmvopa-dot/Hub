import React, { useState } from 'react';
import { Download, Smartphone, Share2, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../utils/usePWAInstall';

interface PWAInstallButtonProps {
  accentColor?: string;
  compact?: boolean;
  showGuideFallback?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  accentColor = '#1bd96a',
  compact = false,
  showGuideFallback = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`flex items-center justify-center gap-2 rounded-xl font-semibold text-[#111417] transition hover:brightness-110 cursor-pointer ${
          compact ? 'min-h-[44px] px-3 text-xs' : 'min-h-[44px] w-full px-4 py-2.5 text-sm'
        }`}
        style={{ backgroundColor: accentColor }}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Установить приложение</span>
      </button>
    );
  }

  if (isIOS || showGuideFallback) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={`flex items-center justify-center gap-2 rounded-xl border border-[#323642] bg-[#22252d] text-slate-200 hover:bg-[#2b2f39] transition cursor-pointer ${
            compact
              ? 'min-h-[44px] px-3 text-xs font-medium'
              : 'min-h-[44px] w-full px-4 py-2.5 text-sm font-medium'
          }`}
        >
          <Smartphone className="w-4 h-4 shrink-0 text-slate-400" />
          <span>{isIOS ? 'Установить на iPhone / iPad' : 'Установить на телефон'}</span>
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4"
            onClick={() => setShowGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl border border-[#2f333d] bg-[#1b1d22] p-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Smartphone className="w-4 h-4" style={{ color: accentColor }} />
                  Установка на телефон
                </h3>
                <button
                  type="button"
                  aria-label="Закрыть инструкцию установки"
                  onClick={() => setShowGuide(false)}
                  className="h-9 w-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-[#262932] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-sm text-slate-300 leading-relaxed">
                <div className="rounded-xl bg-[#14161a] border border-[#2a2d36] p-3">
                  <p className="font-semibold text-white mb-1 flex items-center gap-1.5">
                    <Share2 className="w-3.5 h-3.5 text-sky-400" />
                    iPhone / iPad (Safari)
                  </p>
                  <p className="text-xs text-slate-400">
                    1. Нажмите кнопку <strong className="text-slate-200">Поделиться</strong> на панели Safari.
                    <br />
                    2. Прокрутите вниз и выберите{' '}
                    <strong className="text-slate-200">На экран «Домой»</strong>.
                  </p>
                </div>

                <div className="rounded-xl bg-[#14161a] border border-[#2a2d36] p-3">
                  <p className="font-semibold text-white mb-1">Android (Chrome / Edge)</p>
                  <p className="text-xs text-slate-400">
                    Откройте меню браузера <strong className="text-slate-200">⋮</strong> и выберите{' '}
                    <strong className="text-slate-200">Добавить на главный экран</strong> или{' '}
                    <strong className="text-slate-200">Установить приложение</strong>.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-4 w-full min-h-[44px] rounded-xl bg-[#272b35] text-sm font-semibold text-white hover:bg-[#313643] cursor-pointer"
              >
                Понятно
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-[76px] md:bottom-4 left-3 right-3 sm:left-4 sm:right-auto z-50 flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-[#111417] shadow-xl"
    >
      <span className="h-2 w-2 rounded-full bg-[#111417] animate-pulse shrink-0" />
      <span>Офлайн-режим — используются кешированные данные</span>
    </div>
  );
};
