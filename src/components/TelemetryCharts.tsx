import React, { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { TelemetryPoint } from '../types/server';
import { formatExactRuDate } from '../utils/serverLogic';

interface SparkChartProps {
  title: string;
  valueLabel: string;
  subtitle?: string;
  data: number[];
  points?: TelemetryPoint[];
  maxVal: number;
  unit?: string;
  strokeColor: string;
  secondaryData?: number[];
  secondaryColor?: string;
  secondaryLabel?: string;
  compact?: boolean;
  showPercentAxis?: boolean;
  formatValue?: (val: number) => string;
  formatPill?: (val: number, secVal: number | null) => string;
  /** Controlled index shared across all charts in TelemetryGrid */
  activeIdx?: number | null;
  isPinned?: boolean;
  onHoverChange?: (idx: number | null) => void;
  onTogglePin?: (idx: number) => void;
}

function formatShortTime(point?: TelemetryPoint): string {
  if (!point) return '';
  if (point.timestampMs) {
    const d = new Date(point.timestampMs);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }
  return point.time?.slice(0, 5) ?? '';
}

function formatHeaderDate(point?: TelemetryPoint): string {
  if (!point) return '';
  if (point.timestampMs) return formatExactRuDate(point.timestampMs);
  return point.time ?? '';
}

export function MetricAreaChart({
  title,
  valueLabel,
  subtitle,
  data,
  points,
  maxVal,
  unit = '',
  strokeColor,
  secondaryData,
  secondaryColor,
  secondaryLabel,
  compact = false,
  showPercentAxis = false,
  formatValue,
  formatPill,
  activeIdx: controlledIdx,
  isPinned = false,
  onHoverChange,
  onTogglePin,
}: SparkChartProps) {
  const [localHoverIdx, setLocalHoverIdx] = useState<number | null>(null);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);
  const [isDirectlyHovered, setIsDirectlyHovered] = useState(false);

  const effectiveIdx = controlledIdx !== undefined ? controlledIdx : localHoverIdx;

  const width = 360;
  const height = compact ? 68 : 132;
  const padLeft = showPercentAxis ? 38 : compact ? 6 : 38;
  const padRight = 8;
  const padTop = 8;
  const padBottom = compact ? 6 : 20;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;
  const safeMax = Math.max(1, maxVal);

  const buildPaths = (values: number[]) => {
    if (values.length === 0) return { line: '', area: '', coords: [] as { x: number; y: number; v: number }[] };
    const stepX = values.length > 1 ? chartW / (values.length - 1) : 0;
    const coords = values.map((v, idx) => {
      const x = padLeft + idx * stepX;
      const clamped = Math.max(0, Math.min(safeMax, v));
      const y = padTop + chartH - (clamped / safeMax) * chartH;
      return { x, y, v };
    });
    const line = `M ${coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' L ')}`;
    const area = `${line} L ${(padLeft + (values.length - 1) * stepX).toFixed(1)},${padTop + chartH} L ${padLeft},${padTop + chartH} Z`;
    return { line, area, coords };
  };

  const primary = buildPaths(data);
  const secondary = secondaryData ? buildPaths(secondaryData) : null;
  const gradId = `grad-${title.replace(/[^a-zA-Z0-9]/g, '')}-${compact ? 'c' : 'f'}`;

  const yTicks = [1, 0.5, 0];
  const formatTick = (ratio: number) => {
    if (showPercentAxis) return `${Math.round(ratio * 100)}%`;
    const val = safeMax * ratio;
    if (val >= 1024 && unit === 'МБ') return `${(val / 1024).toFixed(ratio === 0 ? 0 : 1)}ГБ`;
    return `${Math.round(val)}`;
  };

  const firstTime = points?.[0]?.timestampMs
    ? formatExactRuDate(points[0].timestampMs)
    : points?.[0]?.time ?? '';
  const lastTime = points?.[points.length - 1]?.timestampMs
    ? formatExactRuDate(points[points.length - 1].timestampMs!)
    : points?.[points.length - 1]?.time ?? '';

  const safeIdx =
    effectiveIdx !== null && effectiveIdx >= 0 && effectiveIdx < data.length
      ? effectiveIdx
      : null;

  const activeCoord = safeIdx !== null ? primary.coords[safeIdx] : null;
  const activePoint = safeIdx !== null ? points?.[safeIdx] : undefined;
  const activeSecVal = safeIdx !== null && secondaryData ? secondaryData[safeIdx] : null;

  const displayedPrimaryLabel =
    activeCoord && formatValue ? formatValue(activeCoord.v) : valueLabel;
  const displayedSecondaryLabel =
    activeSecVal !== null && secondaryColor ? `↑ ${Math.round(activeSecVal)} ${unit}` : secondaryLabel;
  const headerTimestamp = activePoint ? formatHeaderDate(activePoint) : '';

  const getIndexFromEvent = (e: React.MouseEvent<SVGSVGElement>) => {
    if (data.length === 0) return 0;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const clampedX = Math.max(padLeft, Math.min(width - padRight, relX));
    const idx = data.length > 1
      ? Math.round(((clampedX - padLeft) / chartW) * (data.length - 1))
      : 0;
    return Math.max(0, Math.min(data.length - 1, idx));
  };

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (data.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const idx = getIndexFromEvent(e);
    setCursorPos({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
    setIsDirectlyHovered(true);
    if (onHoverChange) {
      onHoverChange(idx);
    } else {
      setLocalHoverIdx(idx);
    }
  };

  const handleMouseLeave = () => {
    setIsDirectlyHovered(false);
    setCursorPos(null);
    if (onHoverChange) {
      onHoverChange(null);
    } else {
      setLocalHoverIdx(null);
    }
  };

  const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (data.length === 0 || !onTogglePin) return;
    const idx = getIndexFromEvent(e);
    onTogglePin(idx);
  };

  const pillText =
    activeCoord && activePoint
      ? formatPill
        ? `${formatShortTime(activePoint)} · ${formatPill(activeCoord.v, activeSecVal)}`
        : `${formatShortTime(activePoint)} · ${Math.round(activeCoord.v)}${unit}`
      : '';

  return (
    <div
      className={`bg-[#1b1e23] border rounded-xl flex flex-col gap-1.5 relative transition-colors ${
        isPinned ? 'border-[#38bdf8]/55' : 'border-[#2c3039]'
      } ${compact ? 'p-3' : 'p-3.5'}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-medium text-slate-200 truncate">{title}</div>
          {subtitle && (
            <div className="text-[11px] text-slate-500 truncate">{subtitle}</div>
          )}
        </div>
        <div className="flex items-baseline gap-2.5 shrink-0">
          {headerTimestamp && (
            <span
              className="text-[11px] font-mono tabular-nums text-slate-400 whitespace-nowrap"
              data-testid="chart-header-timestamp"
            >
              {headerTimestamp}
            </span>
          )}
          <div className="text-right">
            <div
              className="font-semibold font-mono tabular-nums leading-tight"
              style={{ color: strokeColor }}
            >
              {displayedPrimaryLabel}
            </div>
            {displayedSecondaryLabel && (
              <div
                className="text-[11px] font-mono tabular-nums leading-tight mt-0.5"
                style={{ color: secondaryColor }}
              >
                {displayedSecondaryLabel}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full overflow-visible cursor-crosshair select-none"
          style={{ height: compact ? 68 : 132 }}
          aria-label={`График ${title}`}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          onClick={handleClick}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Reference horizontal lines & left Y-axis labels */}
          {yTicks.map((ratio) => {
            const y = padTop + chartH - ratio * chartH;
            return (
              <g key={ratio}>
                <line
                  x1={padLeft}
                  x2={width - padRight}
                  y1={y}
                  y2={y}
                  stroke={ratio === 0 || ratio === 1 ? '#363b47' : '#262a33'}
                  strokeDasharray={ratio === 0 || ratio === 1 ? undefined : '3 3'}
                  strokeWidth="1"
                />
                {!compact && (
                  <text
                    x={padLeft - 5}
                    y={y + 3.5}
                    textAnchor="end"
                    fill="#94a3b8"
                    fontSize="9.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {formatTick(ratio)}
                  </text>
                )}
              </g>
            );
          })}

          {primary.area && <path d={primary.area} fill={`url(#${gradId})`} />}
          {primary.line && (
            <path
              d={primary.line}
              fill="none"
              stroke={strokeColor}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {secondary?.line && secondaryColor && (
            <path
              d={secondary.line}
              fill="none"
              stroke={secondaryColor}
              strokeWidth="1.75"
              strokeDasharray="4 3"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {/* Start & current timestamps on X-axis */}
          {!compact && firstTime && (
            <text
              x={padLeft}
              y={height - 4}
              textAnchor="start"
              fill="#64748b"
              fontSize="8.5"
              fontFamily="JetBrains Mono, monospace"
            >
              {firstTime}
            </text>
          )}
          {!compact && lastTime && (
            <text
              x={width - padRight}
              y={height - 4}
              textAnchor="end"
              fill="#64748b"
              fontSize="8.5"
              fontFamily="JetBrains Mono, monospace"
            >
              {lastTime}
            </text>
          )}
        </svg>

        {/* Tiny compact pill following right BELOW the cursor so it never blocks the line */}
        {isDirectlyHovered && cursorPos && pillText && (
          <div
            className="pointer-events-none absolute z-20 px-2 py-0.5 rounded-md bg-[#0f1318]/95 border border-[#3a4250] shadow-lg text-[11px] font-mono font-medium tabular-nums whitespace-nowrap text-slate-100"
            style={{
              left: Math.max(4, cursorPos.x),
              top: cursorPos.y + 16,
              transform: 'translateX(-50%)',
            }}
          >
            <span style={{ color: strokeColor }}>●</span> {pillText}
          </div>
        )}
      </div>
    </div>
  );
}

interface TelemetryGridProps {
  telemetry: TelemetryPoint[];
  maxRamMb: number;
  showCpu: boolean;
  showGpu: boolean;
  showRam: boolean;
  showTraffic: boolean;
  accentColor: string;
  compact?: boolean;
}

export function TelemetryGrid({
  telemetry,
  maxRamMb,
  showCpu,
  showGpu,
  showRam,
  showTraffic,
  accentColor,
  compact = false,
}: TelemetryGridProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [pinnedIdx, setPinnedIdx] = useState<number | null>(null);

  const validPinnedIdx =
    pinnedIdx !== null && pinnedIdx >= 0 && pinnedIdx < telemetry.length
      ? pinnedIdx
      : null;

  const activeIdx = hoverIdx !== null ? hoverIdx : validPinnedIdx;
  const isPinned = validPinnedIdx !== null;

  const latest = telemetry[telemetry.length - 1] ?? {
    time: '--:--:--',
    cpu: 0,
    gpu: 0,
    ramMb: 0,
    rxKbps: 0,
    txKbps: 0,
    tps: 0,
  };

  const trafficMax = Math.max(
    200,
    ...telemetry.map((t) => Math.max(t.rxKbps, t.txKbps) * 1.25),
  );

  const handleTogglePin = (idx: number) => {
    setPinnedIdx((prev) => (prev === idx ? null : idx));
  };

  const pinnedPoint = validPinnedIdx !== null ? telemetry[validPinnedIdx] : undefined;

  return (
    <div className="space-y-2.5">
      {isPinned && (
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#18222f] border border-[#38bdf8]/40 text-xs">
          <span className="text-slate-200 font-mono tabular-nums truncate">
            Закреплено: {formatHeaderDate(pinnedPoint)}
          </span>
          <button
            type="button"
            onClick={() => {
              setPinnedIdx(null);
              setHoverIdx(null);
            }}
            data-testid="telemetry-reset-pin"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#253244] hover:bg-[#314158] text-white font-semibold cursor-pointer shrink-0 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Сбросить</span>
          </button>
        </div>
      )}

      <div
        className={
          compact
            ? 'grid grid-cols-1 gap-2'
            : 'grid grid-cols-1 md:grid-cols-2 gap-3.5'
        }
      >
        {showCpu && (
          <MetricAreaChart
            title="Процессор (CPU)"
            subtitle={compact ? undefined : `TPS: ${latest.tps.toFixed(1)} · Потоки ядра`}
            valueLabel={`${latest.cpu}%`}
            data={telemetry.map((t) => t.cpu)}
            points={telemetry}
            maxVal={100}
            unit="%"
            showPercentAxis
            strokeColor={accentColor}
            compact={compact}
            activeIdx={activeIdx}
            isPinned={isPinned}
            onHoverChange={setHoverIdx}
            onTogglePin={handleTogglePin}
            formatValue={(v) => `${Math.round(v)}%`}
            formatPill={(v) => `${Math.round(v)}%`}
          />
        )}

        {showGpu && (
          <MetricAreaChart
            title="Видеокарта (GPU)"
            subtitle={compact ? undefined : 'Аппаратное ускорение / чанки'}
            valueLabel={`${latest.gpu}%`}
            data={telemetry.map((t) => t.gpu)}
            points={telemetry}
            maxVal={100}
            unit="%"
            showPercentAxis
            strokeColor="#0ea5e9"
            compact={compact}
            activeIdx={activeIdx}
            isPinned={isPinned}
            onHoverChange={setHoverIdx}
            onTogglePin={handleTogglePin}
            formatValue={(v) => `${Math.round(v)}%`}
            formatPill={(v) => `${Math.round(v)}%`}
          />
        )}

        {showRam && (
          <MetricAreaChart
            title="Память (RAM)"
            subtitle={compact ? undefined : `Лимит: ${(maxRamMb / 1024).toFixed(1)} ГБ`}
            valueLabel={`${(latest.ramMb / 1024).toFixed(2)} / ${(maxRamMb / 1024).toFixed(1)} ГБ`}
            data={telemetry.map((t) => t.ramMb)}
            points={telemetry}
            maxVal={maxRamMb}
            unit="МБ"
            strokeColor="#f59e0b"
            compact={compact}
            activeIdx={activeIdx}
            isPinned={isPinned}
            onHoverChange={setHoverIdx}
            onTogglePin={handleTogglePin}
            formatValue={(v) => `${(v / 1024).toFixed(2)} / ${(maxRamMb / 1024).toFixed(1)} ГБ`}
            formatPill={(v) => `${(v / 1024).toFixed(2)} ГБ`}
          />
        )}

        {showTraffic && (
          <MetricAreaChart
            title={compact ? 'Трафик (RX / TX)' : 'Сетевой трафик (RX / TX)'}
            subtitle={compact ? undefined : 'Входящий / Исходящий поток'}
            valueLabel={`↓ ${latest.rxKbps} КБ/с`}
            secondaryLabel={`↑ ${latest.txKbps} КБ/с`}
            data={telemetry.map((t) => t.rxKbps)}
            secondaryData={telemetry.map((t) => t.txKbps)}
            points={telemetry}
            maxVal={trafficMax}
            unit="КБ/с"
            strokeColor="#2dd4bf"
            secondaryColor="#34d399"
            compact={compact}
            activeIdx={activeIdx}
            isPinned={isPinned}
            onHoverChange={setHoverIdx}
            onTogglePin={handleTogglePin}
            formatValue={(v) => `↓ ${Math.round(v)} КБ/с`}
            formatPill={(v, sec) =>
              sec !== null ? `↓${Math.round(v)} ↑${Math.round(sec)} КБ/с` : `${Math.round(v)} КБ/с`
            }
          />
        )}
      </div>
    </div>
  );
}
