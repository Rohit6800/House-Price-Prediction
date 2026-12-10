import { useEffect, useMemo, useState } from 'react';
import { Layout, type NavPageId } from './components/Layout';
import { DashboardView } from './components/DashboardView';
import { PredictionView } from './components/PredictionView';
import { DatasetView } from './components/DatasetView';
import { CleaningView } from './components/CleaningView';
import { ModelView } from './components/ModelView';
import { VisualizationView } from './components/VisualizationView';
import { AboutView } from './components/AboutView';
import { DEFAULT_CLEANING_CONFIG, runDataCleaningPipeline } from './ml/cleaning';
import { auditRawDataset, parseHousingCsv } from './ml/csv';
import { computeCorrelationMatrix, trainMultipleLinearRegression } from './ml/regression';
import { SAMPLE_DATASET_NAME, SAMPLE_HOUSING_CSV } from './ml/sampleDataset';
import type {
  CleaningConfig,
  DatasetSourceType,
  PredictionHistoryEntry,
  RawHousingRow,
} from './ml/types';

const HISTORY_STORAGE_KEY = 'house_price_ml_prediction_history_v1';
const THEME_STORAGE_KEY = 'house_price_ml_theme_v1';

function loadInitialSampleRows(): RawHousingRow[] {
  const parsed = parseHousingCsv(SAMPLE_HOUSING_CSV);
  return parsed.rows;
}

function loadSavedHistory(): PredictionHistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activePage, setActivePage] = useState<NavPageId>('dashboard');
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const [rawRows, setRawRows] = useState<RawHousingRow[]>(() => loadInitialSampleRows());
  const [datasetSource, setDatasetSource] = useState<DatasetSourceType>('sample');
  const [datasetName, setDatasetName] = useState<string>(SAMPLE_DATASET_NAME);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [cleaningConfig, setCleaningConfig] = useState<CleaningConfig>(DEFAULT_CLEANING_CONFIG);
  const [trainRatio, setTrainRatio] = useState<number>(0.8);
  const [randomSeed, setRandomSeed] = useState<number>(42);
  const [history, setHistory] = useState<PredictionHistoryEntry[]>(() => loadSavedHistory());

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  useEffect(() => {
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Ignore storage errors
    }
  }, [history]);

  const rawAudit = useMemo(() => auditRawDataset(rawRows), [rawRows]);

  const cleaningResult = useMemo(
    () => runDataCleaningPipeline(rawRows, cleaningConfig),
    [rawRows, cleaningConfig]
  );

  const trainedModel = useMemo(
    () =>
      trainMultipleLinearRegression(
        cleaningResult.cleanedRows,
        cleaningConfig.selectedFeatures,
        trainRatio,
        randomSeed
      ),
    [cleaningResult.cleanedRows, cleaningConfig.selectedFeatures, trainRatio, randomSeed]
  );

  const correlationMatrix = useMemo(
    () => computeCorrelationMatrix(cleaningResult.cleanedRows),
    [cleaningResult.cleanedRows]
  );

  const handleUploadCsv = (fileName: string, csvText: string) => {
    const parsed = parseHousingCsv(csvText);
    if (parsed.error) {
      setUploadError(parsed.error);
      return;
    }
    setUploadError(null);
    setRawRows(parsed.rows);
    setDatasetSource('uploaded');
    setDatasetName(fileName);
  };

  const handleResetSample = () => {
    setUploadError(null);
    setRawRows(loadInitialSampleRows());
    setDatasetSource('sample');
    setDatasetName(SAMPLE_DATASET_NAME);
  };

  const handleAddHistory = (entry: PredictionHistoryEntry) => {
    setHistory((prev) => [entry, ...prev]);
  };

  const handleClearHistory = () => {
    setHistory([]);
  };

  const handleRetrain = (nextRatio: number, nextSeed: number) => {
    setTrainRatio(nextRatio);
    setRandomSeed(nextSeed);
  };

  return (
    <Layout
      activePage={activePage}
      onNavigate={setActivePage}
      isDark={isDark}
      onToggleTheme={() => setIsDark((prev) => !prev)}
      datasetSource={datasetSource}
      datasetName={datasetName}
      cleanedRowCount={cleaningResult.cleanedRows.length}
      r2Score={trainedModel.metrics.r2Score}
    >
      {activePage === 'dashboard' && (
        <DashboardView
          cleanedRows={cleaningResult.cleanedRows}
          rawRowCount={rawRows.length}
          model={trainedModel}
          correlation={correlationMatrix}
          datasetSource={datasetSource}
          datasetName={datasetName}
          isDark={isDark}
          onNavigate={setActivePage}
        />
      )}

      {activePage === 'prediction' && (
        <PredictionView
          model={trainedModel}
          cleanedRows={cleaningResult.cleanedRows}
          datasetSource={datasetSource}
          history={history}
          onAddHistory={handleAddHistory}
          onClearHistory={handleClearHistory}
          isDark={isDark}
        />
      )}

      {activePage === 'dataset' && (
        <DatasetView
          rawRows={rawRows}
          cleanedRows={cleaningResult.cleanedRows}
          audit={rawAudit}
          datasetSource={datasetSource}
          datasetName={datasetName}
          uploadError={uploadError}
          onUploadCsv={handleUploadCsv}
          onResetSample={handleResetSample}
        />
      )}

      {activePage === 'cleaning' && (
        <CleaningView
          config={cleaningConfig}
          result={cleaningResult}
          onUpdateConfig={setCleaningConfig}
        />
      )}

      {activePage === 'model' && (
        <ModelView
          model={trainedModel}
          trainRatio={trainRatio}
          randomSeed={randomSeed}
          onRetrain={handleRetrain}
        />
      )}

      {activePage === 'visualization' && (
        <VisualizationView
          cleanedRows={cleaningResult.cleanedRows}
          model={trainedModel}
          isDark={isDark}
        />
      )}

      {activePage === 'about' && <AboutView />}
    </Layout>
  );
}
