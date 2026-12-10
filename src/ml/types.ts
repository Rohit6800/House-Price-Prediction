export type DatasetSourceType = 'sample' | 'uploaded';

export interface RawHousingRow {
  id: number;
  Area: string;
  Bedrooms: string;
  Bathrooms: string;
  Location: string;
  Age: string;
  Parking: string;
  Price: string;
}

export interface CleanedHousingRow {
  id: number;
  Area: number;
  Bedrooms: number;
  Bathrooms: number;
  Location: string;
  Age: number;
  Parking: 'Yes' | 'No';
  Price: number;
}

export interface EncodedRowPreview {
  id: number;
  Area: number;
  Bedrooms: number;
  Bathrooms: number;
  Age: number;
  Parking_Encoded: number;
  Location: string;
  locationDummies: Record<string, number>;
  Price: number;
}

export interface ColumnSummary {
  column: string;
  count: number;
  missing: number;
  mean: number;
  std: number;
  min: number;
  q25: number;
  median: number;
  q75: number;
  max: number;
}

export interface DatasetAudit {
  rowCount: number;
  columnCount: number;
  columns: string[];
  missingByColumn: Record<string, number>;
  totalMissingCells: number;
  duplicateRowCount: number;
  duplicateRowIndices: number[];
  locations: string[];
  numericSummaries: ColumnSummary[];
}

export interface CleaningConfig {
  handleMissing: 'impute' | 'drop';
  removeDuplicates: boolean;
  correctDataTypes: boolean;
  removeOutliers: boolean;
  selectedFeatures: {
    Area: boolean;
    Bedrooms: boolean;
    Bathrooms: boolean;
    Location: boolean;
    Age: boolean;
    Parking: boolean;
  };
}

export interface CleaningStepDetail {
  id: string;
  title: string;
  enabled: boolean;
  affectedCount: number;
  summary: string;
}

export interface CleaningResult {
  cleanedRows: CleanedHousingRow[];
  encodedPreview: EncodedRowPreview[];
  beforeStats: {
    rows: number;
    missingCells: number;
    duplicates: number;
    outliersDetected: number;
    avgPrice: number;
  };
  afterStats: {
    rows: number;
    missingCells: number;
    duplicates: number;
    outliersRemaining: number;
    avgPrice: number;
    encodedFeatureCount: number;
  };
  steps: CleaningStepDetail[];
  availableLocations: string[];
}

export interface ModelCoefficient {
  feature: string;
  label: string;
  coefficient: number;
  standardizedImportance: number;
}

export interface ActualPredictedPoint {
  id: number;
  actual: number;
  predicted: number;
  residual: number;
  location: string;
  area: number;
}

export interface TrainedModel {
  trainedAt: string;
  algorithm: 'Multiple Linear Regression (OLS)';
  trainRatio: number;
  randomSeed: number;
  totalSamples: number;
  trainCount: number;
  testCount: number;
  intercept: number;
  featureNames: string[];
  referenceLocation: string;
  locations: string[];
  coefficients: ModelCoefficient[];
  selectedFeatures: CleaningConfig['selectedFeatures'];
  metrics: {
    r2Score: number;
    trainR2Score: number;
    mse: number;
    rmse: number;
    mae: number;
  };
  testPredictions: ActualPredictedPoint[];
  featureMeans: Record<string, number>;
  featureStds: Record<string, number>;
  priceStats: {
    min: number;
    max: number;
    mean: number;
    median: number;
  };
}

export interface PredictionInput {
  area: string;
  bedrooms: string;
  bathrooms: string;
  location: string;
  age: string;
  parking: 'Yes' | 'No';
}

export interface FeatureContribution {
  label: string;
  value: string;
  impact: number;
}

export interface PredictionResult {
  predictedPrice: number;
  lowerBound: number;
  upperBound: number;
  pricePerSqFt: number;
  comparedToAveragePct: number;
  contributions: FeatureContribution[];
  input: {
    area: number;
    bedrooms: number;
    bathrooms: number;
    location: string;
    age: number;
    parking: 'Yes' | 'No';
  };
}

export interface PredictionHistoryEntry {
  id: string;
  timestamp: string;
  area: number;
  bedrooms: number;
  bathrooms: number;
  location: string;
  age: number;
  parking: 'Yes' | 'No';
  predictedPrice: number;
  modelR2: number;
  datasetSource: DatasetSourceType;
}

export interface CorrelationMatrix {
  labels: string[];
  matrix: number[][];
}

export interface ValidationErrors {
  area?: string;
  bedrooms?: string;
  bathrooms?: string;
  location?: string;
  age?: string;
  parking?: string;
}
