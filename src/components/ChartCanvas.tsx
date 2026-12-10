import { useEffect, useRef } from 'react';
import {
  Chart,
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  ScatterController,
  Tooltip,
  Legend,
  Filler,
  type ChartConfiguration,
} from 'chart.js';

Chart.register(
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  ScatterController,
  Tooltip,
  Legend,
  Filler
);

interface ChartCanvasProps {
  config: ChartConfiguration;
  ariaLabel: string;
  heightClass?: string;
  testId?: string;
}

export function ChartCanvas({
  config,
  ariaLabel,
  heightClass = 'h-72',
  testId,
}: ChartCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }

    chartRef.current = new Chart(canvas, config);

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [config]);

  return (
    <div className={`relative w-full ${heightClass}`} data-testid={testId}>
      <canvas ref={canvasRef} role="img" aria-label={ariaLabel} />
    </div>
  );
}

export function getChartTheme(isDark: boolean) {
  return {
    textColor: isDark ? '#cbd5e1' : '#334155',
    mutedColor: isDark ? '#94a3b8' : '#64748b',
    gridColor: isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.08)',
    tooltipBg: isDark ? '#0f172a' : '#0b1d3a',
    tooltipText: '#f8fafc',
    tooltipBorder: isDark ? '#334155' : '#1e3a5f',
    primaryBar: isDark ? '#38bdf8' : '#1d4ed8',
    primaryBarSoft: isDark ? 'rgba(56, 189, 248, 0.25)' : 'rgba(29, 78, 216, 0.16)',
    secondaryBar: isDark ? '#60a5fa' : '#0ea5e9',
    navyAccent: isDark ? '#93c5fd' : '#0b1d3a',
    trendLine: isDark ? '#f8fafc' : '#0f172a',
  };
}
