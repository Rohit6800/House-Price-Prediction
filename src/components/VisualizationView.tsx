import { useMemo, useState } from 'react';
import type { ChartConfiguration } from 'chart.js';
import { ChartCanvas, getChartTheme } from './ChartCanvas';
import { CorrelationHeatmap } from './CorrelationHeatmap';
import { formatCurrency, formatNumber } from '../ml/csv';
import { computeCorrelationMatrix } from '../ml/regression';
import type { CleanedHousingRow, TrainedModel } from '../ml/types';

interface VisualizationViewProps {
  cleanedRows: CleanedHousingRow[];
  model: TrainedModel;
  isDark: boolean;
}

function linearTrendPoints(points: { x: number; y: number }[]) {
  if (points.length < 2) return [];
  const n = points.length;
  const mx = points.reduce((s, p) => s + p.x, 0) / n;
  const my = points.reduce((s, p) => s + p.y, 0) / n;
  let num = 0;
  let den = 0;
  points.forEach((p) => {
    num += (p.x - mx) * (p.y - my);
    den += (p.x - mx) ** 2;
  });
  const slope = den > 0 ? num / den : 0;
  const intercept = my - slope * mx;
  const minX = Math.min(...points.map((p) => p.x));
  const maxX = Math.max(...points.map((p) => p.x));
  return [
    { x: minX, y: intercept + slope * minX },
    { x: maxX, y: intercept + slope * maxX },
  ];
}

export function VisualizationView({ cleanedRows, model, isDark }: VisualizationViewProps) {
  const [selectedLocation, setSelectedLocation] = useState<string>('All');
  const theme = useMemo(() => getChartTheme(isDark), [isDark]);

  const filteredRows = useMemo(() => {
    if (selectedLocation === 'All') return cleanedRows;
    return cleanedRows.filter((r) => r.Location === selectedLocation);
  }, [cleanedRows, selectedLocation]);

  const correlation = useMemo(() => computeCorrelationMatrix(filteredRows), [filteredRows]);

  // 1. Area vs Price
  const areaChart = useMemo<ChartConfiguration>(() => {
    const pts = filteredRows.map((r) => ({ x: r.Area, y: r.Price }));
    return {
      type: 'scatter',
      data: {
        datasets: [
          {
            label: 'Properties',
            data: pts,
            backgroundColor: isDark ? 'rgba(56, 189, 248, 0.72)' : 'rgba(29, 78, 216, 0.68)',
            pointRadius: 4.5,
            pointStyle: 'circle',
          },
          {
            type: 'line',
            label: 'Trendline',
            data: linearTrendPoints(pts),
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
          legend: { labels: { color: theme.textColor, usePointStyle: true, boxWidth: 14, padding: 18 } },
          tooltip: {
            backgroundColor: theme.tooltipBg,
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
  }, [filteredRows, isDark, theme]);

  // 2. Bedrooms vs Price
  const bedroomsChart = useMemo<ChartConfiguration>(() => {
    const map = new Map<number, number[]>();
    filteredRows.forEach((r) => {
      const list = map.get(r.Bedrooms) ?? [];
      list.push(r.Price);
      map.set(r.Bedrooms, list);
    });
    const keys = Array.from(map.keys()).sort((a, b) => a - b);
    const avgs = keys.map((k) => map.get(k)!.reduce((a, b) => a + b, 0) / map.get(k)!.length);

    return {
      type: 'bar',
      data: {
        labels: keys.map((k) => `${k} Bedrooms`),
        datasets: [
          {
            label: 'Average Price',
            data: avgs,
            backgroundColor: theme.primaryBar,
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
            callbacks: { label: (ctx) => `Avg: ${formatCurrency(Number(ctx.raw))}` },
          },
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: theme.mutedColor } },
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
  }, [filteredRows, theme]);

  // 3. Bathrooms vs Price
  const bathroomsChart = useMemo<ChartConfiguration>(() => {
    const map = new Map<number, number[]>();
    filteredRows.forEach((r) => {
      const list = map.get(r.Bathrooms) ?? [];
      list.push(r.Price);
      map.set(r.Bathrooms, list);
    });
    const keys = Array.from(map.keys()).sort((a, b) => a - b);
    const avgs = keys.map((k) => map.get(k)!.reduce((a, b) => a + b, 0) / map.get(k)!.length);

    return {
      type: 'bar',
      data: {
        labels: keys.map((k) => `${k} Bath${k === 1 ? '' : 's'}`),
        datasets: [
          {
            label: 'Average Price',
            data: avgs,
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
            callbacks: { label: (ctx) => `Avg: ${formatCurrency(Number(ctx.raw))}` },
          },
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: theme.mutedColor } },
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
  }, [filteredRows, theme]);

  // 4. House Age vs Price
  const ageChart = useMemo<ChartConfiguration>(() => {
    const pts = filteredRows.map((r) => ({ x: r.Age, y: r.Price }));
    return {
      type: 'scatter',
      data: {
        datasets: [
          {
            label: 'Properties',
            data: pts,
            backgroundColor: isDark ? 'rgba(96, 165, 250, 0.72)' : 'rgba(11, 29, 58, 0.65)',
            pointRadius: 4.5,
            pointStyle: 'circle',
          },
          {
            type: 'line',
            label: 'Age Trend',
            data: linearTrendPoints(pts),
            borderColor: '#e11d48',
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
          legend: { labels: { color: theme.textColor, usePointStyle: true, boxWidth: 14, padding: 18 } },
          tooltip: {
            backgroundColor: theme.tooltipBg,
            callbacks: {
              label: (ctx) => {
                const raw = ctx.raw as { x: number; y: number };
                return `${raw.x} years old · ${formatCurrency(raw.y)}`;
              },
            },
          },
        },
        scales: {
          x: {
            title: { display: true, text: 'House Age (Years)', color: theme.mutedColor },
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
  }, [filteredRows, isDark, theme]);

  // 5. Price Distribution Histogram
  const distributionChart = useMemo<ChartConfiguration>(() => {
    const prices = filteredRows.map((r) => r.Price);
    const min = prices.length ? Math.min(...prices) : 0;
    const max = prices.length ? Math.max(...prices) : 1;
    const bins = 8;
    const step = Math.max(1, (max - min) / bins);
    const counts = Array(bins).fill(0);
    const labels: string[] = [];

    for (let i = 0; i < bins; i += 1) {
      const s = min + i * step;
      const e = s + step;
      labels.push(`$${Math.round(s / 1000)}k–$${Math.round(e / 1000)}k`);
    }
    prices.forEach((p) => {
      counts[Math.min(bins - 1, Math.floor((p - min) / step))] += 1;
    });

    return {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Count',
            data: counts,
            backgroundColor: theme.navyAccent,
            borderRadius: 4,
            maxBarThickness: 42,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { backgroundColor: theme.tooltipBg } },
        scales: {
          x: { grid: { display: false }, ticks: { color: theme.mutedColor, font: { size: 11 } } },
          y: {
            beginAtZero: true,
            grid: { color: theme.gridColor },
            ticks: { color: theme.mutedColor, precision: 0 },
          },
        },
      },
    };
  }, [filteredRows, theme]);

  // 7. Actual vs Predicted Price
  const actualPredictedChart = useMemo<ChartConfiguration>(() => {
    const testPts =
      selectedLocation === 'All'
        ? model.testPredictions
        : model.testPredictions.filter((p) => p.location === selectedLocation);

    const pts = testPts.map((p) => ({ x: p.actual, y: p.predicted }));
    const vals = pts.flatMap((p) => [p.x, p.y]);
    const minV = vals.length ? Math.min(...vals) : 0;
    const maxV = vals.length ? Math.max(...vals) : 1;

    return {
      type: 'scatter',
      data: {
        datasets: [
          {
            label: 'Test Records',
            data: pts,
            backgroundColor: isDark ? '#38bdf8' : '#0284c7',
            pointRadius: 5.5,
            pointStyle: 'circle',
          },
          {
            type: 'line',
            label: 'Perfect Prediction (y = x)',
            data: [
              { x: minV, y: minV },
              { x: maxV, y: maxV },
            ],
            borderColor: theme.trendLine,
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
          legend: { labels: { color: theme.textColor, usePointStyle: true, boxWidth: 14, padding: 18 } },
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
  }, [model.testPredictions, selectedLocation, isDark, theme]);

  return (
    <div className="space-y-8">
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-[#1E3252]">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-medium text-blue-700 dark:text-sky-400">
            Interactive Analytics · 7 Chart.js & Matrix Visualizations
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Data Visualization Gallery
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Explore relationships between property features and housing prices. Filter by location to
            inspect sub-market trends dynamically.
          </p>
        </div>

        {/* Location Filter Segmented Control */}
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] self-start lg:self-auto">
          {['All', ...model.locations].map((loc) => (
            <button
              key={loc}
              type="button"
              onClick={() => setSelectedLocation(loc)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                selectedLocation === loc
                  ? 'bg-white dark:bg-[#17345E] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {loc}
            </button>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              01. Area vs House Price
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Showing {filteredRows.length} properties ({selectedLocation})
            </p>
          </div>
          <ChartCanvas config={areaChart} ariaLabel="Area versus house price scatter plot" />
        </section>

        <section className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              02. Bedrooms vs House Price
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Mean property value grouped by bedroom count
            </p>
          </div>
          <ChartCanvas config={bedroomsChart} ariaLabel="Bedrooms versus average house price" />
        </section>

        <section className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              03. Bathrooms vs House Price
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Mean property value grouped by bathroom count
            </p>
          </div>
          <ChartCanvas config={bathroomsChart} ariaLabel="Bathrooms versus average house price" />
        </section>

        <section className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              04. House Age vs Price
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Depreciation trend as property age increases
            </p>
          </div>
          <ChartCanvas config={ageChart} ariaLabel="House age versus price scatter plot" />
        </section>

        <section className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              05. Price Distribution
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Histogram of cleaned property prices
            </p>
          </div>
          <ChartCanvas config={distributionChart} ariaLabel="Price distribution histogram" />
        </section>

        <section className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              06. Actual vs Predicted Price
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Model test accuracy (Overall R² = {model.metrics.r2Score.toFixed(4)})
            </p>
          </div>
          <ChartCanvas
            config={actualPredictedChart}
            ariaLabel="Actual versus predicted house price scatter plot"
          />
        </section>
      </div>

      <section className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            07. Feature Correlation Heatmap
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Pearson correlation matrix computed for {selectedLocation} listings ({filteredRows.length}{' '}
            rows)
          </p>
        </div>
        <CorrelationHeatmap correlation={correlation} isDark={isDark} />
      </section>
    </div>
  );
}
