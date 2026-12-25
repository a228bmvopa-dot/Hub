import { useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import type { AppErrorToast } from '../types/server';

interface ErrorToastStackProps {
  errors: AppErrorToast[];
  onDismiss: (id: string) => void;
}

export function ErrorToastStack({ errors, onDismiss }: ErrorToastStackProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (errors.length === 0) return null;

  return (
    <div
      aria-live="assertive"
      className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2.5 w-[min(420px,calc(100vw-2rem))]"
    >
      {errors.map((err) => {
        const isCopied = copiedId === err.id;
        return (
          <div
            key={err.id}
            role="alert"
            className="relative flex items-center justify-between gap-3 bg-[#22252b] border border-[#323642] rounded-2xl shadow-2xl overflow-hidden pl-4 pr-3 py-3.5"
          >
            {/* Left vertical red accent bar matching Photos 1 & 2 */}
            <span
              aria-hidden="true"
              className="absolute left-0 top-0 bottom-0 w-1.5 bg-[#ff4f64]"
            />

            <div className="flex items-start gap-3 min-w-0 flex-1 pl-1">
              <span
                aria-hidden="true"
                className="w-6 h-6 rounded-full border-2 border-[#ff4f64] text-[#ff4f64] flex items-center justify-center shrink-0 mt-0.5"
              >
                <X className="w-3.5 h-3.5 stroke-[2.5]" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-white leading-tight">
                  {err.title}
                </div>
                <div className="text-xs text-slate-300 mt-1 leading-snug break-words">
                  {err.message}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard
                    ?.writeText(`${err.title}: ${err.message}`)
                    .catch(() => {});
                  setCopiedId(err.id);
                  window.setTimeout(() => {
                    setCopiedId((cur) => (cur === err.id ? null : cur));
                  }, 1500);
                }}
                aria-label="Скопировать текст ошибки"
                title="Скопировать текст ошибки"
                className="w-8 h-8 rounded-full bg-[#2a2e37] hover:bg-[#353a45] border border-[#393f4d] text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                {isCopied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => onDismiss(err.id)}
                aria-label="Закрыть ошибку"
                title="Закрыть"
                className="w-8 h-8 rounded-full bg-[#2a2e37] hover:bg-[#353a45] border border-[#393f4d] text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
