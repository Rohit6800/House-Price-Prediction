import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { formatCurrency, formatNumber } from '../ml/csv';
import type { TrainedModel } from '../ml/types';

interface ModelViewProps {
  model: TrainedModel;
  trainRatio: number;
  randomSeed: number;
  onRetrain: (trainRatio: number, randomSeed: number) => void;
}

const ML_STEPS = [
  'Load raw housing CSV dataset and verify required feature columns.',
  'Preprocess records via missing-value handling, deduplication, IQR outlier filtering, and one-hot encoding.',
  'Separate selected independent predictors (X) from the target variable House Price (y).',
  'Partition cleaned records into Training (80%) and Testing (20%) subsets using a reproducible random seed.',
  'Fit Multiple Linear Regression weights β = (XᵀX)⁻¹Xᵀy via Ordinary Least Squares.',
  'Generate out-of-sample house price predictions on the held-out testing subset.',
  'Evaluate generalization error using R² Score, Mean Squared Error (MSE), and Root Mean Squared Error (RMSE).',
];

export function ModelView({ model, trainRatio, randomSeed, onRetrain }: ModelViewProps) {
  const [selectedRatio, setSelectedRatio] = useState(trainRatio);
  const [seedInput, setSeedInput] = useState(String(randomSeed));

  const handleRetrainClick = () => {
    const parsedSeed = Number.parseInt(seedInput, 10);
    const validSeed = Number.isFinite(parsedSeed) && parsedSeed >= 0 ? parsedSeed : 42;
    setSeedInput(String(validSeed));
    onRetrain(selectedRatio, validSeed);
  };

  const maxAbsImportance = Math.max(
    0.001,
    ...model.coefficients.map((c) => Math.abs(c.standardizedImportance))
  );

  return (
    <div className="space-y-8">
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-[#1E3252]">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-medium text-blue-700 dark:text-sky-400">
            Supervised Learning · Ordinary Least Squares (OLS)
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Multiple Linear Regression Model
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Inspect model evaluation metrics, learned feature coefficients, train/test split
            configuration, and out-of-sample prediction accuracy.
          </p>
        </div>

        {/* Train/Test Split Controls */}
        <div className="flex flex-wrap items-end gap-3 shrink-0">
          <div>
            <label
              htmlFor="split-ratio-select"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              Train / Test Split
            </label>
            <select
              id="split-ratio-select"
              value={selectedRatio}
              onChange={(e) => setSelectedRatio(Number(e.target.value))}
              className="px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-[#28446E] bg-white dark:bg-[#101E36] text-slate-900 dark:text-white"
            >
              <option value={0.8}>80% Train / 20% Test</option>
              <option value={0.75}>75% Train / 25% Test</option>
              <option value={0.85}>85% Train / 15% Test</option>
              <option value={0.7}>70% Train / 30% Test</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="seed-input"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              Random Seed
            </label>
            <input
              id="seed-input"
              type="number"
              min={0}
              max={9999}
              value={seedInput}
              onChange={(e) => setSeedInput(e.target.value)}
              className="w-24 px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 dark:border-[#28446E] bg-white dark:bg-[#101E36] text-slate-900 dark:text-white"
            />
          </div>

          <button
            type="button"
            onClick={handleRetrainClick}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Retrain Model
          </button>
        </div>
      </section>

      {/* Evaluation Metrics */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            R² Score (Test Set)
          </div>
          <div
            className="text-3xl font-bold font-mono tabular-nums text-blue-700 dark:text-sky-400"
            data-testid="model-r2-value"
          >
            {model.metrics.r2Score.toFixed(4)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Train R²: {model.metrics.trainR2Score.toFixed(4)}
          </div>
        </div>

        <div className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Root Mean Squared Error (RMSE)
          </div>
          <div className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(model.metrics.rmse)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            MAE: {formatCurrency(model.metrics.mae)}
          </div>
        </div>

        <div className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Mean Squared Error (MSE)
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {formatNumber(Math.round(model.metrics.mse))}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">Squared USD units</div>
        </div>

        <div className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Dataset Partition
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {model.trainCount} / {model.testCount}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {Math.round(model.trainRatio * 100)}% Train ·{' '}
            {Math.round((1 - model.trainRatio) * 100)}% Test · Seed {model.randomSeed}
          </div>
        </div>
      </section>

      {/* Coefficients + 7-Step ML Pipeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Learned Regression Coefficients (β Weights)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Base intercept β₀ ={' '}
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                {formatCurrency(model.intercept)}
              </span>{' '}
              (baseline location: {model.referenceLocation})
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#1E3252] text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-medium">Feature</th>
                  <th className="py-2 px-3 font-medium text-right">Coefficient (USD / unit)</th>
                  <th className="py-2 pl-3 font-medium">Relative Standardized Impact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1A2D4A]">
                {model.coefficients.map((coef) => {
                  const pct = Math.min(
                    100,
                    (Math.abs(coef.standardizedImportance) / maxAbsImportance) * 100
                  );
                  return (
                    <tr key={coef.feature}>
                      <td className="py-2.5 pr-3 font-medium text-slate-800 dark:text-slate-200">
                        {coef.label}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold ${
                          coef.coefficient >= 0
                            ? 'text-blue-700 dark:text-sky-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {coef.coefficient >= 0 ? '+' : ''}
                        {formatCurrency(coef.coefficient)}
                      </td>
                      <td className="py-2.5 pl-3 w-44">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-[#091324] overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                coef.coefficient >= 0
                                  ? 'bg-[#1D4ED8] dark:bg-sky-400'
                                  : 'bg-rose-500'
                              }`}
                              style={{ width: `${Math.max(4, pct)}%` }}
                            />
                          </div>
                          <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 w-10 text-right">
                            {coef.standardizedImportance.toFixed(2)}
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-5 bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              7-Step Machine Learning Workflow
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Executed end-to-end inside this application
            </p>
          </div>

          <ol className="space-y-3 text-xs sm:text-sm">
            {ML_STEPS.map((text, idx) => (
              <li key={text} className="flex items-start gap-3">
                <span className="font-mono tabular-nums text-xs font-semibold text-blue-700 dark:text-sky-400 mt-0.5 w-6 shrink-0">
                  0{idx + 1}.
                </span>
                <span className="text-slate-700 dark:text-slate-300 leading-relaxed">{text}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {/* Held-Out Test Set Predictions Table */}
      <section className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Test Set Evaluation Breakdown ({model.testCount} Held-Out Records)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Sample-by-sample comparison of true listing prices versus out-of-sample model
            predictions
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1E3252] text-xs text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-3 font-medium">Row</th>
                <th className="py-2 px-3 font-medium">Location</th>
                <th className="py-2 px-3 font-medium text-right">Area (sq ft)</th>
                <th className="py-2 px-3 font-medium text-right">Actual Price</th>
                <th className="py-2 px-3 font-medium text-right">Predicted Price</th>
                <th className="py-2 px-3 font-medium text-right">Residual Error</th>
                <th className="py-2 pl-3 font-medium text-right">Abs % Error</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1A2D4A] font-mono tabular-nums">
              {model.testPredictions.slice(0, 12).map((pt) => {
                const absPct = pt.actual > 0 ? (Math.abs(pt.residual) / pt.actual) * 100 : 0;
                return (
                  <tr key={pt.id}>
                    <td className="py-2.5 pr-3 text-slate-500 dark:text-slate-400">#{pt.id}</td>
                    <td className="py-2.5 px-3 font-sans font-medium text-slate-900 dark:text-white">
                      {pt.location}
                    </td>
                    <td className="py-2.5 px-3 text-right">{formatNumber(pt.area)}</td>
                    <td className="py-2.5 px-3 text-right">{formatCurrency(pt.actual)}</td>
                    <td className="py-2.5 px-3 text-right text-blue-700 dark:text-sky-400">
                      {formatCurrency(pt.predicted)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-300">
                      {pt.residual >= 0 ? '+' : ''}
                      {formatCurrency(pt.residual)}
                    </td>
                    <td className="py-2.5 pl-3 text-right text-slate-600 dark:text-slate-300">
                      {absPct.toFixed(1)}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
