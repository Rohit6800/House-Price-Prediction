import { useState } from 'react';
import type { CorrelationMatrix } from '../ml/types';

interface CorrelationHeatmapProps {
  correlation: CorrelationMatrix;
  isDark: boolean;
}

function getCellStyle(value: number, isDark: boolean): { bg: string; text: string } {
  if (value >= 0.75) {
    return isDark
      ? { bg: 'bg-sky-500/80', text: 'text-slate-950 font-semibold' }
      : { bg: 'bg-[#0B2545]', text: 'text-white font-semibold' };
  }
  if (value >= 0.45) {
    return isDark
      ? { bg: 'bg-sky-600/55', text: 'text-white font-medium' }
      : { bg: 'bg-blue-700', text: 'text-white font-medium' };
  }
  if (value >= 0.15) {
    return isDark
      ? { bg: 'bg-sky-900/60', text: 'text-sky-100' }
      : { bg: 'bg-blue-200', text: 'text-slate-900' };
  }
  if (value > -0.15) {
    return isDark
      ? { bg: 'bg-slate-800/80', text: 'text-slate-300' }
      : { bg: 'bg-slate-100', text: 'text-slate-700' };
  }
  if (value > -0.45) {
    return isDark
      ? { bg: 'bg-amber-900/45', text: 'text-amber-200' }
      : { bg: 'bg-amber-100', text: 'text-amber-950' };
  }
  return isDark
    ? { bg: 'bg-rose-900/60', text: 'text-rose-100 font-medium' }
    : { bg: 'bg-rose-200', text: 'text-rose-950 font-medium' };
}

function interpretCorrelation(r: number): string {
  const abs = Math.abs(r);
  const dir = r >= 0 ? 'positive' : 'negative';
  if (abs >= 0.85) return `Very strong ${dir} linear relationship`;
  if (abs >= 0.6) return `Strong ${dir} linear relationship`;
  if (abs >= 0.35) return `Moderate ${dir} linear relationship`;
  if (abs >= 0.15) return `Weak ${dir} linear relationship`;
  return 'Negligible linear correlation';
}

export function CorrelationHeatmap({ correlation, isDark }: CorrelationHeatmapProps) {
  const [hovered, setHovered] = useState<{ row: string; col: string; value: number } | null>(null);

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs" aria-label="Feature correlation heatmap">
          <thead>
            <tr>
              <th className="p-2 text-left font-medium text-slate-500 dark:text-slate-400">
                Feature
              </th>
              {correlation.labels.map((label) => (
                <th
                  key={label}
                  className="p-2 text-center font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap"
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {correlation.labels.map((rowLabel, rowIdx) => (
              <tr key={rowLabel}>
                <th
                  scope="row"
                  className="p-2 text-left font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
                >
                  {rowLabel}
                </th>
                {correlation.matrix[rowIdx].map((val, colIdx) => {
                  const colLabel = correlation.labels[colIdx];
                  const style = getCellStyle(val, isDark);
                  return (
                    <td key={colLabel} className="p-1">
                      <button
                        type="button"
                        onMouseEnter={() => setHovered({ row: rowLabel, col: colLabel, value: val })}
                        onFocus={() => setHovered({ row: rowLabel, col: colLabel, value: val })}
                        onMouseLeave={() => setHovered(null)}
                        aria-label={`Correlation between ${rowLabel} and ${colLabel}: ${val.toFixed(2)}`}
                        className={`w-full min-w-[54px] py-2.5 px-1.5 rounded text-center font-mono tabular-nums transition-transform duration-150 hover:scale-[1.03] ${style.bg} ${style.text}`}
                      >
                        {val.toFixed(2)}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
        <div>
          {hovered ? (
            <span>
              <strong className="font-semibold text-slate-900 dark:text-slate-100">
                {hovered.row} vs {hovered.col}:
              </strong>{' '}
              <span className="font-mono tabular-nums">r = {hovered.value.toFixed(3)}</span> ·{' '}
              {interpretCorrelation(hovered.value)}
            </span>
          ) : (
            <span>Hover or focus any cell to inspect exact Pearson correlation strength.</span>
          )}
        </div>
        <div className="flex items-center gap-3 shrink-0 font-mono text-[11px]">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-rose-200 dark:bg-rose-900/60 inline-block" />
            -1.0
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-slate-100 dark:bg-slate-800 inline-block border border-slate-300 dark:border-slate-700" />
            0.0
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-[#0B2545] dark:bg-sky-500/80 inline-block" />
            +1.0
          </span>
        </div>
      </div>
    </div>
  );
}
