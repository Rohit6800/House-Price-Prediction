import { useState, type ReactNode } from 'react';
import {
  BarChart3,
  Building2,
  Calculator,
  Cpu,
  Database,
  Info,
  LayoutDashboard,
  Menu,
  Moon,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import type { DatasetSourceType } from '../ml/types';

export type NavPageId =
  | 'dashboard'
  | 'prediction'
  | 'dataset'
  | 'cleaning'
  | 'model'
  | 'visualization'
  | 'about';

interface NavItem {
  id: NavPageId;
  label: string;
  icon: typeof LayoutDashboard;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Home Dashboard', icon: LayoutDashboard },
  { id: 'prediction', label: 'Price Prediction', icon: Calculator },
  { id: 'dataset', label: 'Dataset Explorer', icon: Database },
  { id: 'cleaning', label: 'Data Cleaning', icon: Sparkles },
  { id: 'model', label: 'ML Model', icon: Cpu },
  { id: 'visualization', label: 'Visualizations', icon: BarChart3 },
  { id: 'about', label: 'About Project', icon: Info },
];

interface LayoutProps {
  activePage: NavPageId;
  onNavigate: (page: NavPageId) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  datasetSource: DatasetSourceType;
  datasetName: string;
  cleanedRowCount: number;
  r2Score: number;
  children: ReactNode;
}

export function Layout({
  activePage,
  onNavigate,
  isDark,
  onToggleTheme,
  datasetSource,
  datasetName,
  cleanedRowCount,
  r2Score,
  children,
}: LayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const currentNav = NAV_ITEMS.find((item) => item.id === activePage) ?? NAV_ITEMS[0];

  const handleSelectPage = (page: NavPageId) => {
    onNavigate(page);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0B1D3A] text-slate-100 border-r border-[#173056]">
      <div className="px-6 py-5 border-b border-[#173056] flex items-center justify-between">
        <button
          type="button"
          onClick={() => handleSelectPage('dashboard')}
          className="flex items-center gap-3 text-left focus-visible:outline-sky-400"
        >
          <div className="w-9 h-9 rounded-lg bg-[#1D4ED8] flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5 text-white" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="font-display font-bold text-sm tracking-tight text-white whitespace-nowrap">
              HousePrice ML
            </div>
            <div className="text-[11px] text-sky-300/90 whitespace-nowrap">
              Linear Regression Studio
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === activePage;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectPage(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 whitespace-nowrap ${
                isActive
                  ? 'bg-[#17345E] text-white'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${isActive ? 'text-sky-400' : 'text-slate-400'}`}
                aria-hidden="true"
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#173056] space-y-3 text-xs">
        <div className="space-y-1">
          <div className="text-slate-400">Active Dataset</div>
          <div className="text-slate-100 font-medium truncate" title={datasetName}>
            {datasetSource === 'sample' ? 'Sample Demo CSV' : datasetName}
          </div>
          <div className="text-sky-300/90 font-mono tabular-nums">
            {cleanedRowCount} rows · R² {(r2Score * 100).toFixed(1)}%
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-[#13294B] hover:bg-[#1B3A69] text-slate-100 transition-colors"
        >
          <span className="whitespace-nowrap">{isDark ? 'Dark Theme' : 'Light Theme'}</span>
          {isDark ? (
            <Sun className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />
          ) : (
            <Moon className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 dark:bg-[#091324] dark:text-slate-100 transition-colors duration-200">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[82vw] h-full z-10">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-[#0D1A30]/95 backdrop-blur-sm border-b border-slate-200 dark:border-[#1E3252] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-500 dark:text-slate-400 whitespace-nowrap">
                House Price Prediction
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-600" aria-hidden="true">
                /
              </span>
              <span className="font-display font-semibold text-slate-900 dark:text-white truncate">
                {currentNav.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="p-2 rounded-lg border border-slate-200 dark:border-[#1E3252] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#172A46] transition-colors"
            >
              {isDark ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            {activePage !== 'prediction' ? (
              <button
                type="button"
                onClick={() => onNavigate('prediction')}
                className="px-4 py-2 text-xs sm:text-sm font-medium rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 transition-colors whitespace-nowrap shrink-0"
              >
                Predict Price
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('dataset')}
                className="px-4 py-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-[#28446E] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#172A46] transition-colors whitespace-nowrap shrink-0"
              >
                Explore Dataset
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1400px] w-full mx-auto">
          {children}
        </main>

        <footer className="border-t border-slate-200 dark:border-[#1E3252] px-4 sm:px-6 lg:px-8 py-4 text-xs text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <span>House Price Prediction Using Machine Learning · Multiple Linear Regression</span>
          <span>
            {datasetSource === 'sample'
              ? 'Demonstration mode using sample CSV dataset'
              : `Custom dataset loaded: ${datasetName}`}
          </span>
        </footer>
      </div>
    </div>
  );
}
