import { useMemo, useState, type FormEvent } from 'react';
import type { ChartConfiguration } from 'chart.js';
import { Calculator, Download, RotateCcw, Trash2 } from 'lucide-react';
import { ChartCanvas, getChartTheme } from './ChartCanvas';
import { formatCurrency, formatNumber, formatPredictionsAsCsv } from '../ml/csv';
import { predictHousePrice, validatePredictionInput } from '../ml/regression';
import type {
  CleanedHousingRow,
  DatasetSourceType,
  PredictionHistoryEntry,
  PredictionInput,
  PredictionResult,
  TrainedModel,
  ValidationErrors,
} from '../ml/types';

interface PredictionViewProps {
  model: TrainedModel;
  cleanedRows: CleanedHousingRow[];
  datasetSource: DatasetSourceType;
  history: PredictionHistoryEntry[];
  onAddHistory: (entry: PredictionHistoryEntry) => void;
  onClearHistory: () => void;
  isDark: boolean;
}

const DEFAULT_FORM = (defaultLocation: string): PredictionInput => ({
  area: '2200',
  bedrooms: '3',
  bathrooms: '2',
  location: defaultLocation,
  age: '8',
  parking: 'Yes',
});

export function PredictionView({
  model,
  cleanedRows,
  datasetSource,
  history,
  onAddHistory,
  onClearHistory,
  isDark,
}: PredictionViewProps) {
  const defaultLocation = model.locations.includes('Suburban')
    ? 'Suburban'
    : (model.locations[0] ?? 'Suburban');

  const [form, setForm] = useState<PredictionInput>(() => DEFAULT_FORM(defaultLocation));
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [formMessage, setFormMessage] = useState<string | null>(null);

  const theme = useMemo(() => getChartTheme(isDark), [isDark]);

  // Keep selected location valid if user uploads a dataset with different location names
  const activeLocation = model.locations.includes(form.location)
    ? form.location
    : (model.locations[0] ?? '');

  const handleFieldChange = (field: keyof PredictionInput, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    setFormMessage(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const candidate: PredictionInput = { ...form, location: activeLocation };
    const validationErrors = validatePredictionInput(candidate, model.locations);

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setFormMessage('Please fix the highlighted fields before predicting the house price.');
      return;
    }

    setErrors({});
    setFormMessage(null);

    const prediction = predictHousePrice(model, candidate);
    setResult(prediction);

    const newEntry: PredictionHistoryEntry = {
      id: `PRED-${String(history.length + 1).padStart(3, '0')}`,
      timestamp: new Date().toLocaleString(),
      area: prediction.input.area,
      bedrooms: prediction.input.bedrooms,
      bathrooms: prediction.input.bathrooms,
      location: prediction.input.location,
      age: prediction.input.age,
      parking: prediction.input.parking,
      predictedPrice: prediction.predictedPrice,
      modelR2: model.metrics.r2Score,
      datasetSource,
    };
    onAddHistory(newEntry);
  };

  const handleReset = () => {
    setForm(DEFAULT_FORM(defaultLocation));
    setErrors({});
    setResult(null);
    setFormMessage(null);
  };

  const applyPreset = (preset: PredictionInput) => {
    const loc = model.locations.includes(preset.location) ? preset.location : defaultLocation;
    setForm({ ...preset, location: loc });
    setErrors({});
    setFormMessage(null);
  };

  const handleExportCsv = () => {
    if (history.length === 0) return;
    const csv = formatPredictionsAsCsv(history);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'house_price_predictions.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const locationAverage = useMemo(() => {
    if (!result) return model.priceStats.mean;
    const matches = cleanedRows.filter((r) => r.Location === result.input.location);
    if (matches.length === 0) return model.priceStats.mean;
    return matches.reduce((s, r) => s + r.Price, 0) / matches.length;
  }, [cleanedRows, model.priceStats.mean, result]);

  const comparisonChartConfig = useMemo<ChartConfiguration | null>(() => {
    if (!result) return null;
    return {
      type: 'bar',
      data: {
        labels: [
          'Dataset Min',
          'Dataset Average',
          `${result.input.location} Avg`,
          'Predicted Price',
          'Dataset Max',
        ],
        datasets: [
          {
            label: 'Valuation (USD)',
            data: [
              model.priceStats.min,
              model.priceStats.mean,
              locationAverage,
              result.predictedPrice,
              model.priceStats.max,
            ],
            backgroundColor: [
              isDark ? '#334155' : '#cbd5e1',
              isDark ? '#475569' : '#94a3b8',
              isDark ? '#0284c7' : '#38bdf8',
              isDark ? '#38bdf8' : '#1d4ed8',
              isDark ? '#1e3a5f' : '#0b1d3a',
            ],
            borderRadius: 4,
            maxBarThickness: 32,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: theme.tooltipBg,
            callbacks: {
              label: (ctx) => formatCurrency(Number(ctx.raw)),
            },
          },
        },
        scales: {
          x: {
            grid: { color: theme.gridColor },
            ticks: {
              color: theme.mutedColor,
              callback: (v) => `$${Math.round(Number(v) / 1000)}k`,
            },
          },
          y: {
            grid: { display: false },
            ticks: { color: theme.textColor, font: { size: 12 } },
          },
        },
      },
    };
  }, [result, model.priceStats, locationAverage, isDark, theme]);

  return (
    <div className="space-y-8">
      <section className="space-y-2 pb-6 border-b border-slate-200 dark:border-[#1E3252]">
        <div className="text-xs font-medium text-blue-700 dark:text-sky-400">
          Multiple Linear Regression Inference · Test R² {(model.metrics.r2Score * 100).toFixed(2)}%
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          House Price Prediction
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
          Enter property specifications below to calculate an estimated market value directly from
          the trained Multiple Linear Regression coefficients.
        </p>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Input Form */}
        <section className="lg:col-span-5 bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 flex flex-col justify-between">
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Property Details
              </h2>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset Form
              </button>
            </div>

            {formMessage && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200"
              >
                {formMessage}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="input-area"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Area (Square Feet)
                </label>
                <input
                  id="input-area"
                  name="area"
                  type="number"
                  min={250}
                  max={20000}
                  step={10}
                  value={form.area}
                  onChange={(e) => handleFieldChange('area', e.target.value)}
                  placeholder="e.g. 2200"
                  aria-invalid={Boolean(errors.area)}
                  aria-describedby={errors.area ? 'error-area' : undefined}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#28446E] bg-white dark:bg-[#091324] text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:border-blue-600 dark:focus:border-sky-400"
                />
                {errors.area && (
                  <p id="error-area" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                    {errors.area}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="input-bedrooms"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Bedrooms
                  </label>
                  <input
                    id="input-bedrooms"
                    name="bedrooms"
                    type="number"
                    min={1}
                    max={12}
                    step={1}
                    value={form.bedrooms}
                    onChange={(e) => handleFieldChange('bedrooms', e.target.value)}
                    aria-invalid={Boolean(errors.bedrooms)}
                    aria-describedby={errors.bedrooms ? 'error-bedrooms' : undefined}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#28446E] bg-white dark:bg-[#091324] text-sm font-mono tabular-nums text-slate-900 dark:text-white"
                  />
                  {errors.bedrooms && (
                    <p id="error-bedrooms" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                      {errors.bedrooms}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="input-bathrooms"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Bathrooms
                  </label>
                  <input
                    id="input-bathrooms"
                    name="bathrooms"
                    type="number"
                    min={1}
                    max={10}
                    step={0.5}
                    value={form.bathrooms}
                    onChange={(e) => handleFieldChange('bathrooms', e.target.value)}
                    aria-invalid={Boolean(errors.bathrooms)}
                    aria-describedby={errors.bathrooms ? 'error-bathrooms' : undefined}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#28446E] bg-white dark:bg-[#091324] text-sm font-mono tabular-nums text-slate-900 dark:text-white"
                  />
                  {errors.bathrooms && (
                    <p
                      id="error-bathrooms"
                      className="mt-1 text-xs text-rose-600 dark:text-rose-400"
                    >
                      {errors.bathrooms}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="input-location"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Location
                  </label>
                  <select
                    id="input-location"
                    name="location"
                    value={activeLocation}
                    onChange={(e) => handleFieldChange('location', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#28446E] bg-white dark:bg-[#091324] text-sm text-slate-900 dark:text-white"
                  >
                    {model.locations.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                  {errors.location && (
                    <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                      {errors.location}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="input-age"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    House Age (Years)
                  </label>
                  <input
                    id="input-age"
                    name="age"
                    type="number"
                    min={0}
                    max={150}
                    step={1}
                    value={form.age}
                    onChange={(e) => handleFieldChange('age', e.target.value)}
                    aria-invalid={Boolean(errors.age)}
                    aria-describedby={errors.age ? 'error-age' : undefined}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#28446E] bg-white dark:bg-[#091324] text-sm font-mono tabular-nums text-slate-900 dark:text-white"
                  />
                  {errors.age && (
                    <p id="error-age" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                      {errors.age}
                    </p>
                  )}
                </div>
              </div>

              <fieldset>
                <legend className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Parking Availability
                </legend>
                <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-slate-100 dark:bg-[#091324] border border-slate-200 dark:border-[#1E3252]">
                  {(['Yes', 'No'] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => handleFieldChange('parking', option)}
                      aria-pressed={form.parking === option}
                      className={`py-2 text-sm font-medium rounded-md transition-colors ${
                        form.parking === option
                          ? 'bg-white dark:bg-[#17345E] text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {option === 'Yes' ? 'Yes (Parking)' : 'No Parking'}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>

            <div className="pt-2 flex items-center gap-3">
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 font-semibold text-sm transition-colors"
              >
                <Calculator className="w-4 h-4" aria-hidden="true" />
                Predict Price
              </button>
            </div>

            {/* Quick Demonstration Presets */}
            <div className="pt-4 border-t border-slate-200 dark:border-[#1E3252] space-y-2">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Quick demo presets:
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    applyPreset({
                      area: '1450',
                      bedrooms: '2',
                      bathrooms: '1',
                      location: 'Rural',
                      age: '22',
                      parking: 'No',
                    })
                  }
                  className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-[#28446E] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#172A46]"
                >
                  Starter Rural Home
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applyPreset({
                      area: '2350',
                      bedrooms: '4',
                      bathrooms: '3',
                      location: 'Downtown',
                      age: '6',
                      parking: 'Yes',
                    })
                  }
                  className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-[#28446E] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#172A46]"
                >
                  Downtown Residence
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applyPreset({
                      area: '3050',
                      bedrooms: '5',
                      bathrooms: '4',
                      location: 'Waterfront',
                      age: '3',
                      parking: 'Yes',
                    })
                  }
                  className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-[#28446E] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#172A46]"
                >
                  Waterfront Villa
                </button>
              </div>
            </div>
          </form>
        </section>

        {/* Right: Live Prediction Output */}
        <section className="lg:col-span-7 bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 flex flex-col justify-between">
          {!result ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12 px-4 space-y-4">
              <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-[#172A46] flex items-center justify-center text-blue-700 dark:text-sky-400">
                <Calculator className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-1.5 max-w-md">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Ready to Estimate Property Value
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Fill out the property specifications on the left and click{' '}
                  <strong className="font-semibold text-slate-900 dark:text-white">
                    Predict Price
                  </strong>
                  . The system evaluates your inputs with the trained Multiple Linear Regression
                  equation (R² = {(model.metrics.r2Score * 100).toFixed(2)}%, RMSE ={' '}
                  {formatCurrency(model.metrics.rmse)}).
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-6" data-testid="prediction-result-panel">
              {/* Dominant Valuation Result */}
              <div className="pb-5 border-b border-slate-200 dark:border-[#1E3252] space-y-2">
                <div className="text-xs font-medium text-blue-700 dark:text-sky-400">
                  Estimated House Price · Multiple Linear Regression Output
                </div>
                <div
                  className="text-4xl sm:text-5xl font-bold font-mono tabular-nums tracking-tight text-slate-900 dark:text-white"
                  data-testid="predicted-price-value"
                >
                  {formatCurrency(result.predictedPrice)}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                  <span>
                    95% Range: {formatCurrency(result.lowerBound)} –{' '}
                    {formatCurrency(result.upperBound)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formatCurrency(result.pricePerSqFt)} / sq ft</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {result.comparedToAveragePct >= 0 ? '+' : ''}
                    {result.comparedToAveragePct.toFixed(1)}% vs dataset avg
                  </span>
                </div>
              </div>

              {/* Entered Property Details Summary */}
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 text-xs">
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Area</div>
                  <div className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white mt-0.5">
                    {formatNumber(result.input.area)} sf
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Bedrooms</div>
                  <div className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white mt-0.5">
                    {result.input.bedrooms}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Bathrooms</div>
                  <div className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white mt-0.5">
                    {result.input.bathrooms}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Location</div>
                  <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                    {result.input.location}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Age</div>
                  <div className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white mt-0.5">
                    {result.input.age} yrs
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Parking</div>
                  <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                    {result.input.parking}
                  </div>
                </div>
              </div>

              {/* Price Comparison Chart */}
              {comparisonChartConfig && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Valuation Benchmark Comparison
                  </h3>
                  <ChartCanvas
                    config={comparisonChartConfig}
                    ariaLabel="Comparison of predicted house price against dataset benchmarks"
                    heightClass="h-48"
                    testId="chart-prediction-comparison"
                  />
                </div>
              )}

              {/* Feature Contribution Breakdown */}
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-[#1E3252]">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Linear Regression Feature Contributions (ŷ = β₀ + Σ βᵢxᵢ)
                </h3>
                <div className="divide-y divide-slate-100 dark:divide-[#1A2D4A] text-xs">
                  {result.contributions.map((c) => (
                    <div
                      key={c.label}
                      className="py-1.5 flex items-center justify-between gap-4"
                    >
                      <span className="text-slate-600 dark:text-slate-300">
                        {c.label}{' '}
                        <span className="text-slate-400 dark:text-slate-500">({c.value})</span>
                      </span>
                      <span
                        className={`font-mono tabular-nums font-medium ${
                          c.impact >= 0
                            ? 'text-blue-700 dark:text-sky-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {c.impact >= 0 ? '+' : ''}
                        {formatCurrency(c.impact)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Prediction History Table */}
      <section className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Prediction History
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {history.length} saved valuation{history.length === 1 ? '' : 's'} · Stored locally in
              your browser
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={history.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-[#28446E] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#172A46] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Download CSV
            </button>
            <button
              type="button"
              onClick={onClearHistory}
              disabled={history.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#1E3252] text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Clear
            </button>
          </div>
        </div>

        {history.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-[#1A2D4A]">
            No predictions recorded yet. Submit property details above to log your first estimate.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#1E3252] text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">ID</th>
                  <th className="py-2.5 px-3 font-medium">Location</th>
                  <th className="py-2.5 px-3 font-medium text-right">Area (sq ft)</th>
                  <th className="py-2.5 px-3 font-medium text-right">Beds / Baths</th>
                  <th className="py-2.5 px-3 font-medium text-right">Age</th>
                  <th className="py-2.5 px-3 font-medium">Parking</th>
                  <th className="py-2.5 px-3 font-medium text-right">Predicted Price</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1A2D4A]">
                {history.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50 dark:hover:bg-[#142642]/60 transition-colors"
                  >
                    <td className="py-2.5 pr-4 font-mono text-xs text-slate-500 dark:text-slate-400">
                      {item.id}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-white">
                      {item.location}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {formatNumber(item.area)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {item.bedrooms} / {item.bathrooms}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {item.age} yrs
                    </td>
                    <td className="py-2.5 px-3">{item.parking}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-blue-700 dark:text-sky-400">
                      {formatCurrency(item.predictedPrice)}
                    </td>
                    <td className="py-2.5 pl-3 text-right text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {item.timestamp}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
