import { CheckCircle2, RotateCcw } from 'lucide-react';
import { DEFAULT_CLEANING_CONFIG } from '../ml/cleaning';
import { formatCurrency } from '../ml/csv';
import type { CleaningConfig, CleaningResult } from '../ml/types';

interface CleaningViewProps {
  config: CleaningConfig;
  result: CleaningResult;
  onUpdateConfig: (next: CleaningConfig) => void;
}

const FEATURE_KEYS: (keyof CleaningConfig['selectedFeatures'])[] = [
  'Area',
  'Bedrooms',
  'Bathrooms',
  'Location',
  'Age',
  'Parking',
];

export function CleaningView({ config, result, onUpdateConfig }: CleaningViewProps) {
  const toggleFeature = (key: keyof CleaningConfig['selectedFeatures']) => {
    const activeCount = Object.values(config.selectedFeatures).filter(Boolean).length;
    if (config.selectedFeatures[key] && activeCount <= 1) {
      return; // Always retain at least one feature
    }
    onUpdateConfig({
      ...config,
      selectedFeatures: {
        ...config.selectedFeatures,
        [key]: !config.selectedFeatures[key],
      },
    });
  };

  const dummyKeys =
    result.encodedPreview.length > 0
      ? Object.keys(result.encodedPreview[0].locationDummies)
      : [];

  const comparisonRows = [
    {
      metric: 'Total Housing Records',
      before: String(result.beforeStats.rows),
      after: String(result.afterStats.rows),
      delta: `${result.afterStats.rows - result.beforeStats.rows} rows`,
    },
    {
      metric: 'Missing Cells',
      before: String(result.beforeStats.missingCells),
      after: String(result.afterStats.missingCells),
      delta:
        result.beforeStats.missingCells > 0
          ? `Resolved (${config.handleMissing === 'impute' ? 'imputed' : 'dropped'})`
          : 'None detected',
    },
    {
      metric: 'Duplicate Rows',
      before: String(result.beforeStats.duplicates),
      after: String(result.afterStats.duplicates),
      delta: config.removeDuplicates ? 'Deduplicated' : 'Retained',
    },
    {
      metric: 'Extreme Outliers (1.5 × IQR)',
      before: String(result.beforeStats.outliersDetected),
      after: String(result.afterStats.outliersRemaining),
      delta: config.removeOutliers ? 'Filtered' : 'Retained',
    },
    {
      metric: 'Average Property Price',
      before: formatCurrency(result.beforeStats.avgPrice),
      after: formatCurrency(result.afterStats.avgPrice),
      delta: 'Normalized distribution',
    },
    {
      metric: 'Encoded Model Input Features',
      before: '6 raw columns',
      after: `${result.afterStats.encodedFeatureCount} numeric columns`,
      delta: 'One-hot + binary encoded',
    },
  ];

  return (
    <div className="space-y-8">
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-[#1E3252]">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-medium text-blue-700 dark:text-sky-400">
            Preprocessing Pipeline · Live Model Synchronization
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Data Cleaning & Preprocessing
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Configure every data preparation stage below. Toggling any step immediately re-runs the
            cleaning pipeline and retrains the Multiple Linear Regression model.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onUpdateConfig(DEFAULT_CLEANING_CONFIG)}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-[#28446E] bg-white dark:bg-[#101E36] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#172A46] whitespace-nowrap self-start sm:self-auto"
        >
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
          Reset Defaults
        </button>
      </section>

      {/* Pipeline Controls + Before/After Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-5 bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Preprocessing Controls
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Adjust cleaning rules and active predictor features
            </p>
          </div>

          <div className="space-y-4 text-sm">
            {/* Missing Value Strategy */}
            <fieldset className="space-y-1.5">
              <legend className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Missing Value Strategy
              </legend>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#091324] border border-slate-200 dark:border-[#1E3252]">
                <button
                  type="button"
                  onClick={() => onUpdateConfig({ ...config, handleMissing: 'impute' })}
                  aria-pressed={config.handleMissing === 'impute'}
                  className={`py-2 px-2 text-xs font-medium rounded-md transition-colors ${
                    config.handleMissing === 'impute'
                      ? 'bg-white dark:bg-[#17345E] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Median / Mode Impute
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateConfig({ ...config, handleMissing: 'drop' })}
                  aria-pressed={config.handleMissing === 'drop'}
                  className={`py-2 px-2 text-xs font-medium rounded-md transition-colors ${
                    config.handleMissing === 'drop'
                      ? 'bg-white dark:bg-[#17345E] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Drop Incomplete Rows
                </button>
              </div>
            </fieldset>

            {/* Boolean Pipeline Switches */}
            <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-[#1A2D4A]">
              <label className="flex items-start justify-between gap-3 cursor-pointer py-1">
                <div>
                  <div className="font-medium text-slate-900 dark:text-white text-xs sm:text-sm">
                    Data Type Correction & Normalization
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Trim whitespace and normalize Location / Parking labels
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={config.correctDataTypes}
                  onChange={(e) =>
                    onUpdateConfig({ ...config, correctDataTypes: e.target.checked })
                  }
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600"
                />
              </label>

              <label className="flex items-start justify-between gap-3 cursor-pointer py-1">
                <div>
                  <div className="font-medium text-slate-900 dark:text-white text-xs sm:text-sm">
                    Remove Duplicate Records
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Eliminate identical rows to prevent train/test leakage
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={config.removeDuplicates}
                  onChange={(e) =>
                    onUpdateConfig({ ...config, removeDuplicates: e.target.checked })
                  }
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600"
                />
              </label>

              <label className="flex items-start justify-between gap-3 cursor-pointer py-1">
                <div>
                  <div className="font-medium text-slate-900 dark:text-white text-xs sm:text-sm">
                    Remove IQR Outliers (1.5 × IQR)
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Filter extreme Area and Price anomalies that skew linear fit
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={config.removeOutliers}
                  onChange={(e) =>
                    onUpdateConfig({ ...config, removeOutliers: e.target.checked })
                  }
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600"
                />
              </label>
            </div>

            {/* Feature Selection */}
            <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-[#1A2D4A]">
              <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Feature Selection (Input Predictors)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {FEATURE_KEYS.map((feat) => (
                  <label
                    key={feat}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                      config.selectedFeatures[feat]
                        ? 'border-blue-600/50 dark:border-sky-400/50 bg-blue-50/70 dark:bg-sky-950/40 text-blue-900 dark:text-sky-200'
                        : 'border-slate-200 dark:border-[#1E3252] text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={config.selectedFeatures[feat]}
                      onChange={() => toggleFeature(feat)}
                      className="h-3.5 w-3.5 rounded text-blue-600"
                    />
                    <span>{feat}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Right: Before vs After Statistics */}
        <section className="lg:col-span-7 bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Before vs After Cleaning Statistics
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Direct comparison of raw imported data against the cleaned modeling dataset
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#1E3252] text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Dataset Metric</th>
                  <th className="py-2.5 px-3 font-medium text-right">Before Cleaning</th>
                  <th className="py-2.5 px-3 font-medium text-right">After Cleaning</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1A2D4A]">
                {comparisonRows.map((row) => (
                  <tr key={row.metric}>
                    <td className="py-3 pr-4 font-medium text-slate-800 dark:text-slate-200">
                      {row.metric}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {row.before}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                      {row.after}
                    </td>
                    <td className="py-3 pl-3 text-right text-xs text-blue-700 dark:text-sky-400">
                      {row.delta}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* 6-Step Workflow Audit */}
      <section className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Cleaning Workflow Execution Log
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Transparent record of every transformation applied before training
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {result.steps.map((step) => (
            <div
              key={step.id}
              className="p-4 rounded-lg border border-slate-200 dark:border-[#1E3252] space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {step.title}
                </h3>
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    step.enabled
                      ? 'text-blue-700 dark:text-sky-400'
                      : 'text-slate-300 dark:text-slate-600'
                  }`}
                  aria-hidden="true"
                />
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {step.summary}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Categorical Encoding Preview */}
      <section className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Encoded Feature Matrix Preview (First 10 Cleaned Rows)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            One-Hot Encoding converts categorical Location values into binary 0/1 columns (baseline
            reference: {result.availableLocations[0] ?? 'N/A'})
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1E3252] text-slate-500 dark:text-slate-400 font-sans">
                <th className="py-2 pr-3 font-medium">Area</th>
                <th className="py-2 px-2 font-medium text-right">Beds</th>
                <th className="py-2 px-2 font-medium text-right">Baths</th>
                <th className="py-2 px-2 font-medium text-right">Age</th>
                <th className="py-2 px-2 font-medium text-right">Parking (0/1)</th>
                {dummyKeys.map((dk) => (
                  <th key={dk} className="py-2 px-2 font-medium text-right whitespace-nowrap">
                    {dk}
                  </th>
                ))}
                <th className="py-2 pl-3 font-medium text-right">Target Price</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1A2D4A]">
              {result.encodedPreview.slice(0, 10).map((row) => (
                <tr key={row.id}>
                  <td className="py-2 pr-3">{row.Area}</td>
                  <td className="py-2 px-2 text-right">{row.Bedrooms}</td>
                  <td className="py-2 px-2 text-right">{row.Bathrooms}</td>
                  <td className="py-2 px-2 text-right">{row.Age}</td>
                  <td className="py-2 px-2 text-right">{row.Parking_Encoded}</td>
                  {dummyKeys.map((dk) => (
                    <td
                      key={dk}
                      className={`py-2 px-2 text-right ${
                        row.locationDummies[dk] === 1
                          ? 'text-blue-700 dark:text-sky-400 font-semibold'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {row.locationDummies[dk]}
                    </td>
                  ))}
                  <td className="py-2 pl-3 text-right font-semibold text-slate-900 dark:text-white">
                    {formatCurrency(row.Price)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
