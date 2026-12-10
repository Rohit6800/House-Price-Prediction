import { useMemo } from 'react';
import type { ChartConfiguration } from 'chart.js';
import { ArrowRight, Upload } from 'lucide-react';
import { ChartCanvas, getChartTheme } from './ChartCanvas';
import { CorrelationHeatmap } from './CorrelationHeatmap';
import { formatCurrency, formatNumber } from '../ml/csv';
import type {
  CleanedHousingRow,
  CorrelationMatrix,
  DatasetSourceType,
  TrainedModel,
} from '../ml/types';
import type { NavPageId } from './Layout';

interface DashboardViewProps {
  cleanedRows: CleanedHousingRow[];
  rawRowCount: number;
  model: TrainedModel;
  correlation: CorrelationMatrix;
  datasetSource: DatasetSourceType;
  datasetName: string;
  isDark: boolean;
  onNavigate: (page: NavPageId) => void;
}

export function DashboardView({
  cleanedRows,
  rawRowCount,
  model,
  correlation,
  datasetSource,
  datasetName,
  isDark,
  onNavigate,
}: DashboardViewProps) {
  const theme = useMemo(() => getChartTheme(isDark), [isDark]);

  // 1. Price Distribution Histogram
  const priceHistogramConfig = useMemo<ChartConfiguration>(() => {
    const prices = cleanedRows.map((r) => r.Price);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const binCount = 8;
    const step = Math.max(1, (max - min) / binCount);
    const counts = Array(binCount).fill(0);
    const labels: string[] = [];

    for (let i = 0; i < binCount; i += 1) {
      const start = min + i * step;
      const end = start + step;
      labels.push(`$${Math.round(start / 1000)}k–$${Math.round(end / 1000)}k`);
    }

    prices.forEach((p) => {
      const idx = Math.min(binCount - 1, Math.floor((p - min) / step));
      counts[idx] += 1;
    });

    return {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Properties',
            data: counts,
            backgroundColor: theme.primaryBar,
            borderRadius: 4,
            maxBarThickness: 42,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: theme.tooltipBg,
            titleColor: theme.tooltipText,
            bodyColor: theme.tooltipText,
            borderColor: theme.tooltipBorder,
            borderWidth: 1,
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: theme.mutedColor, font: { size: 11 } },
          },
          y: {
            beginAtZero: true,
            grid: { color: theme.gridColor },
            ticks: { color: theme.mutedColor, precision: 0 },
          },
        },
      },
    };
  }, [cleanedRows, theme]);

  // 2. Area vs Price Scatter Plot
  const areaVsPriceConfig = useMemo<ChartConfiguration>(() => {
    const points = cleanedRows.map((r) => ({ x: r.Area, y: r.Price }));
    // Simple 1D OLS line for visual trend overlay
    const n = points.length;
    const meanX = points.reduce((s, p) => s + p.x, 0) / n;
    const meanY = points.reduce((s, p) => s + p.y, 0) / n;
    let num = 0;
    let den = 0;
    points.forEach((p) => {
      num += (p.x - meanX) * (p.y - meanY);
      den += (p.x - meanX) ** 2;
    });
    const slope = den > 0 ? num / den : 0;
    const intercept = meanY - slope * meanX;
    const minX = Math.min(...points.map((p) => p.x));
    const maxX = Math.max(...points.map((p) => p.x));

    return {
      type: 'scatter',
      data: {
        datasets: [
          {
            label: 'Listed Properties',
            data: points,
            backgroundColor: isDark ? 'rgba(56, 189, 248, 0.7)' : 'rgba(29, 78, 216, 0.65)',
            pointRadius: 4.5,
            pointHoverRadius: 6,
            pointStyle: 'circle',
          },
          {
            type: 'line',
            label: 'Linear Trend',
            data: [
              { x: minX, y: intercept + slope * minX },
              { x: maxX, y: intercept + slope * maxX },
            ],
            borderColor: theme.trendLine,
            borderWidth: 2,
            borderDash: [5, 4],
            pointRadius: 0,
            pointStyle: 'line',
            fill: false,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            labels: {
              color: theme.textColor,
              usePointStyle: true,
              boxWidth: 14,
              padding: 18,
            },
          },
          tooltip: {
            backgroundColor: theme.tooltipBg,
            titleColor: theme.tooltipText,
            bodyColor: theme.tooltipText,
            callbacks: {
              label: (ctx) => {
                const raw = ctx.raw as { x: number; y: number };
                return `${formatNumber(raw.x)} sq ft · ${formatCurrency(raw.y)}`;
              },
            },
          },
        },
        scales: {
          x: {
            title: { display: true, text: 'Area (sq ft)', color: theme.mutedColor },
            grid: { color: theme.gridColor },
            ticks: { color: theme.mutedColor },
          },
          y: {
            title: { display: true, text: 'Price (USD)', color: theme.mutedColor },
            grid: { color: theme.gridColor },
            ticks: {
              color: theme.mutedColor,
              callback: (v) => `$${Math.round(Number(v) / 1000)}k`,
            },
          },
        },
      },
    };
  }, [cleanedRows, isDark, theme]);

  // 3. Bedrooms vs Average Price
  const bedroomsVsPriceConfig = useMemo<ChartConfiguration>(() => {
    const map = new Map<number, number[]>();
    cleanedRows.forEach((r) => {
      const list = map.get(r.Bedrooms) ?? [];
      list.push(r.Price);
      map.set(r.Bedrooms, list);
    });
    const sortedBeds = Array.from(map.keys()).sort((a, b) => a - b);
    const averages = sortedBeds.map((b) => {
      const vals = map.get(b)!;
      return vals.reduce((s, v) => s + v, 0) / vals.length;
    });

    return {
      type: 'bar',
      data: {
        labels: sortedBeds.map((b) => `${b} Bed`),
        datasets: [
          {
            label: 'Average Price',
            data: averages,
            backgroundColor: theme.secondaryBar,
            borderRadius: 4,
            maxBarThickness: 48,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: theme.tooltipBg,
            callbacks: {
              label: (ctx) => `Avg: ${formatCurrency(Number(ctx.raw))}`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: theme.mutedColor },
          },
          y: {
            beginAtZero: true,
            grid: { color: theme.gridColor },
            ticks: {
              color: theme.mutedColor,
              callback: (v) => `$${Math.round(Number(v) / 1000)}k`,
            },
          },
        },
      },
    };
  }, [cleanedRows, theme]);

  const testPct = Math.round((1 - model.trainRatio) * 100);

  // 4. Actual vs Predicted Test Set Scatter
  const actualVsPredictedConfig = useMemo<ChartConfiguration>(() => {
    const pts = model.testPredictions.map((p) => ({ x: p.actual, y: p.predicted }));
    const allVals = pts.flatMap((p) => [p.x, p.y]);
    const minV = Math.min(...allVals);
    const maxV = Math.max(...allVals);

    return {
      type: 'scatter',
      data: {
        datasets: [
          {
            label: `Test Set Predictions (${testPct}%)`,
            data: pts,
            backgroundColor: isDark ? '#38bdf8' : '#0284c7',
            pointRadius: 5,
            pointHoverRadius: 7,
            pointStyle: 'circle',
          },
          {
            type: 'line',
            label: 'Ideal Fit (y = x)',
            data: [
              { x: minV, y: minV },
              { x: maxV, y: maxV },
            ],
            borderColor: isDark ? '#94a3b8' : '#0b1d3a',
            borderWidth: 2,
            borderDash: [6, 4],
            pointRadius: 0,
            pointStyle: 'line',
            fill: false,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            labels: {
              color: theme.textColor,
              usePointStyle: true,
              boxWidth: 14,
              padding: 18,
            },
          },
          tooltip: {
            backgroundColor: theme.tooltipBg,
            callbacks: {
              label: (ctx) => {
                const raw = ctx.raw as { x: number; y: number };
                return `Actual: ${formatCurrency(raw.x)} · Predicted: ${formatCurrency(raw.y)}`;
              },
            },
          },
        },
        scales: {
          x: {
            title: { display: true, text: 'Actual Price (USD)', color: theme.mutedColor },
            grid: { color: theme.gridColor },
            ticks: {
              color: theme.mutedColor,
              callback: (v) => `$${Math.round(Number(v) / 1000)}k`,
            },
          },
          y: {
            title: { display: true, text: 'Predicted Price (USD)', color: theme.mutedColor },
            grid: { color: theme.gridColor },
            ticks: {
              color: theme.mutedColor,
              callback: (v) => `$${Math.round(Number(v) / 1000)}k`,
            },
          },
        },
      },
    };
  }, [model.testPredictions, testPct, isDark, theme]);

  const kpis = [
    {
      label: 'Total Properties',
      value: formatNumber(cleanedRows.length),
      detail: `${rawRowCount} raw · ${cleanedRows.length} cleaned`,
    },
    {
      label: 'Average House Price',
      value: formatCurrency(model.priceStats.mean),
      detail: `Median ${formatCurrency(model.priceStats.median)}`,
    },
    {
      label: 'Minimum House Price',
      value: formatCurrency(model.priceStats.min),
      detail: 'Lowest cleaned listing',
    },
    {
      label: 'Maximum House Price',
      value: formatCurrency(model.priceStats.max),
      detail: 'Highest cleaned listing',
    },
    {
      label: 'Model Accuracy (R²)',
      value: `${(model.metrics.r2Score * 100).toFixed(2)}%`,
      detail: `RMSE ${formatCurrency(model.metrics.rmse)} · ${testPct}% test`,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header & Dataset Provenance Notice */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-[#1E3252]">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-medium text-blue-700 dark:text-sky-400">
            {datasetSource === 'sample'
              ? 'Sample Demonstration Dataset · Synthetic Real-Estate Records'
              : `Uploaded Real-World Dataset · ${datasetName}`}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            House Price Prediction Dashboard
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Multiple Linear Regression trained on {model.trainCount} properties and evaluated on{' '}
            {model.testCount} held-out test records. Inspect price distributions, feature
            correlations, and live model accuracy below.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('dataset')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-300 dark:border-[#28446E] bg-white dark:bg-[#101E36] text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#172A46] transition-colors whitespace-nowrap"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            Upload Custom CSV
          </button>
          <button
            type="button"
            onClick={() => onNavigate('prediction')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 transition-colors whitespace-nowrap"
          >
            Estimate a Property
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* 5 Primary KPI Metrics */}
      <section aria-label="Key housing and model metrics">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
          {kpis.map((kpi, idx) => (
            <div
              key={kpi.label}
              className={`bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-2 ${
                idx === kpis.length - 1 ? 'col-span-2 lg:col-span-1' : ''
              }`}
            >
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {kpi.label}
              </div>
              <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white tracking-tight">
                {kpi.value}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {kpi.detail}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Primary Charts Grid: Price Distribution & Area vs Price */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              House Price Distribution
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Frequency of cleaned property valuations across price brackets
            </p>
          </div>
          <ChartCanvas
            config={priceHistogramConfig}
            ariaLabel="House price distribution histogram"
            testId="chart-price-distribution"
          />
        </div>

        <div className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Area vs House Price
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Square footage plotted against sale price with linear regression trend
            </p>
          </div>
          <ChartCanvas
            config={areaVsPriceConfig}
            ariaLabel="Scatter plot of property area versus house price"
            testId="chart-area-vs-price"
          />
        </div>
      </section>

      {/* Secondary Charts Grid: Bedrooms vs Price & Actual vs Predicted */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Bedrooms vs Average Price
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Mean property valuation grouped by number of bedrooms
            </p>
          </div>
          <ChartCanvas
            config={bedroomsVsPriceConfig}
            ariaLabel="Bar chart of average house price by bedrooms"
            testId="chart-bedrooms-vs-price"
          />
        </div>

        <div className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Actual vs Predicted Prices
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Held-out {testPct}% test split compared against the ideal y = x line
              </p>
            </div>
            <div className="text-xs font-mono tabular-nums text-blue-700 dark:text-sky-400 shrink-0">
              R² = {model.metrics.r2Score.toFixed(4)}
            </div>
          </div>
          <ChartCanvas
            config={actualVsPredictedConfig}
            ariaLabel="Scatter plot comparing actual prices to predicted prices"
            testId="chart-actual-vs-predicted"
          />
        </div>
      </section>

      {/* Correlation Heatmap */}
      <section className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Feature Correlation Heatmap
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Pairwise Pearson correlation coefficients (r) across numeric and encoded predictors
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('visualization')}
            className="text-xs font-medium text-blue-700 dark:text-sky-400 hover:underline whitespace-nowrap self-start sm:self-auto"
          >
            Open all 7 charts →
          </button>
        </div>
        <CorrelationHeatmap correlation={correlation} isDark={isDark} />
      </section>
    </div>
  );
}
