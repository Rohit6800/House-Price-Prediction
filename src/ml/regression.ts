import { quantile } from './csv';
import type {
  ActualPredictedPoint,
  CleanedHousingRow,
  CleaningConfig,
  CorrelationMatrix,
  FeatureContribution,
  ModelCoefficient,
  PredictionInput,
  PredictionResult,
  TrainedModel,
  ValidationErrors,
} from './types';

/** Deterministic PRNG (Mulberry32) so 80/20 splits are reproducible across runs. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function deterministicShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  const rand = mulberry32(seed);
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Solves linear system A * x = b using Gauss-Jordan elimination with partial pivoting.
 */
function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col += 1) {
    // Partial pivoting for numerical stability
    let pivotRow = col;
    let maxAbs = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r += 1) {
      const val = Math.abs(M[r][col]);
      if (val > maxAbs) {
        maxAbs = val;
        pivotRow = r;
      }
    }

    if (maxAbs < 1e-12) {
      continue;
    }

    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }

    const pivot = M[col][col];
    for (let c = col; c <= n; c += 1) {
      M[col][c] /= pivot;
    }

    for (let r = 0; r < n; r += 1) {
      if (r === col) continue;
      const factor = M[r][col];
      if (factor === 0) continue;
      for (let c = col; c <= n; c += 1) {
        M[r][c] -= factor * M[col][c];
      }
    }
  }

  return M.map((row) => (Number.isFinite(row[n]) ? row[n] : 0));
}

function buildFeatureVector(
  row: {
    Area: number;
    Bedrooms: number;
    Bathrooms: number;
    Location: string;
    Age: number;
    Parking: 'Yes' | 'No';
  },
  selected: CleaningConfig['selectedFeatures'],
  dummyLocations: string[]
): number[] {
  const vec: number[] = [1]; // Intercept term
  if (selected.Area) vec.push(row.Area);
  if (selected.Bedrooms) vec.push(row.Bedrooms);
  if (selected.Bathrooms) vec.push(row.Bathrooms);
  if (selected.Age) vec.push(row.Age);
  if (selected.Parking) vec.push(row.Parking === 'Yes' ? 1 : 0);
  if (selected.Location) {
    dummyLocations.forEach((loc) => {
      vec.push(row.Location === loc ? 1 : 0);
    });
  }
  return vec;
}

function getFeatureSchema(
  selected: CleaningConfig['selectedFeatures'],
  dummyLocations: string[]
): { key: string; label: string }[] {
  const schema: { key: string; label: string }[] = [];
  if (selected.Area) schema.push({ key: 'Area', label: 'Area (sq ft)' });
  if (selected.Bedrooms) schema.push({ key: 'Bedrooms', label: 'Bedrooms' });
  if (selected.Bathrooms) schema.push({ key: 'Bathrooms', label: 'Bathrooms' });
  if (selected.Age) schema.push({ key: 'Age', label: 'House Age (yrs)' });
  if (selected.Parking) schema.push({ key: 'Parking', label: 'Parking Available' });
  if (selected.Location) {
    dummyLocations.forEach((loc) => {
      schema.push({ key: `Location_${loc}`, label: `Location: ${loc}` });
    });
  }
  return schema;
}

function computeR2(actuals: number[], preds: number[]): number {
  if (actuals.length === 0) return 0;
  const mean = actuals.reduce((a, b) => a + b, 0) / actuals.length;
  let ssRes = 0;
  let ssTot = 0;
  for (let i = 0; i < actuals.length; i += 1) {
    ssRes += (actuals[i] - preds[i]) ** 2;
    ssTot += (actuals[i] - mean) ** 2;
  }
  if (ssTot === 0) return 0;
  return 1 - ssRes / ssTot;
}

export function trainMultipleLinearRegression(
  rows: CleanedHousingRow[],
  selectedFeatures: CleaningConfig['selectedFeatures'],
  trainRatio = 0.8,
  randomSeed = 42
): TrainedModel {
  if (rows.length < 5) {
    throw new Error('At least 5 cleaned housing records are required to train the model.');
  }

  const locations = Array.from(new Set(rows.map((r) => r.Location))).sort();
  const referenceLocation = locations[0] ?? 'Rural';
  const dummyLocations = locations.slice(1);

  const schema = getFeatureSchema(selectedFeatures, dummyLocations);
  if (schema.length === 0) {
    throw new Error('At least one input feature must be selected to train the regression model.');
  }

  // Deterministic 80/20 split (or custom ratio)
  const shuffled = deterministicShuffle(rows, randomSeed);
  const splitIndex = Math.max(
    schema.length + 2,
    Math.min(shuffled.length - 2, Math.round(shuffled.length * trainRatio))
  );
  const trainRows = shuffled.slice(0, splitIndex);
  const testRows = shuffled.slice(splitIndex);

  const XTrain = trainRows.map((row) => buildFeatureVector(row, selectedFeatures, dummyLocations));
  const yTrain = trainRows.map((row) => row.Price);

  const p = XTrain[0].length;
  // Compute normal equation: (X^T X + lambda * I_reg) * beta = X^T y
  const XtX: number[][] = Array.from({ length: p }, () => Array(p).fill(0));
  const Xty: number[] = Array(p).fill(0);

  for (let i = 0; i < XTrain.length; i += 1) {
    const xi = XTrain[i];
    const yi = yTrain[i];
    for (let j = 0; j < p; j += 1) {
      Xty[j] += xi[j] * yi;
      for (let k = j; k < p; k += 1) {
        XtX[j][k] += xi[j] * xi[k];
      }
    }
  }
  for (let j = 0; j < p; j += 1) {
    for (let k = 0; k < j; k += 1) {
      XtX[j][k] = XtX[k][j];
    }
    // Minimal numerical regularization on non-intercept diagonal only
    if (j > 0) {
      XtX[j][j] += 1e-6;
    }
  }

  const beta = solveLinearSystem(XtX, Xty);
  const intercept = beta[0];
  const weights = beta.slice(1);

  // Training predictions
  const trainPreds = XTrain.map((xi) => xi.reduce((acc, v, idx) => acc + v * beta[idx], 0));
  const trainR2Score = computeR2(yTrain, trainPreds);

  // Test set evaluation
  const XTest = testRows.map((row) => buildFeatureVector(row, selectedFeatures, dummyLocations));
  const yTest = testRows.map((row) => row.Price);
  const testPreds = XTest.map((xi) => xi.reduce((acc, v, idx) => acc + v * beta[idx], 0));

  const r2Score = computeR2(yTest, testPreds);
  let sumSqErr = 0;
  let sumAbsErr = 0;
  const testPredictions: ActualPredictedPoint[] = testRows.map((row, idx) => {
    const pred = testPreds[idx];
    const err = row.Price - pred;
    sumSqErr += err ** 2;
    sumAbsErr += Math.abs(err);
    return {
      id: row.id,
      actual: row.Price,
      predicted: pred,
      residual: err,
      location: row.Location,
      area: row.Area,
    };
  });

  const mse = testRows.length > 0 ? sumSqErr / testRows.length : 0;
  const rmse = Math.sqrt(mse);
  const mae = testRows.length > 0 ? sumAbsErr / testRows.length : 0;

  // Feature means & stds for standardized importance
  const featureMeans: Record<string, number> = {};
  const featureStds: Record<string, number> = {};
  const yMean = yTrain.reduce((a, b) => a + b, 0) / yTrain.length;
  const yStd = Math.sqrt(
    yTrain.reduce((acc, v) => acc + (v - yMean) ** 2, 0) / Math.max(1, yTrain.length - 1)
  );

  const coefficients: ModelCoefficient[] = schema.map((item, idx) => {
    const colVals = XTrain.map((row) => row[idx + 1]);
    const mean = colVals.reduce((a, b) => a + b, 0) / colVals.length;
    const std = Math.sqrt(
      colVals.reduce((acc, v) => acc + (v - mean) ** 2, 0) / Math.max(1, colVals.length - 1)
    );
    featureMeans[item.key] = mean;
    featureStds[item.key] = std;
    const standardizedImportance = yStd > 0 ? (weights[idx] * std) / yStd : 0;
    return {
      feature: item.key,
      label: item.label,
      coefficient: weights[idx],
      standardizedImportance,
    };
  });

  const allPrices = rows.map((r) => r.Price).sort((a, b) => a - b);
  const priceStats = {
    min: allPrices[0],
    max: allPrices[allPrices.length - 1],
    mean: allPrices.reduce((a, b) => a + b, 0) / allPrices.length,
    median: quantile(allPrices, 0.5),
  };

  return {
    trainedAt: new Date().toISOString(),
    algorithm: 'Multiple Linear Regression (OLS)',
    trainRatio,
    randomSeed,
    totalSamples: rows.length,
    trainCount: trainRows.length,
    testCount: testRows.length,
    intercept,
    featureNames: schema.map((s) => s.key),
    referenceLocation,
    locations,
    coefficients,
    selectedFeatures: { ...selectedFeatures },
    metrics: {
      r2Score,
      trainR2Score,
      mse,
      rmse,
      mae,
    },
    testPredictions,
    featureMeans,
    featureStds,
    priceStats,
  };
}

export function validatePredictionInput(
  input: PredictionInput,
  validLocations: string[]
): ValidationErrors {
  const errors: ValidationErrors = {};

  const area = Number(input.area);
  if (input.area.trim() === '' || !Number.isFinite(area)) {
    errors.area = 'Enter property area in square feet.';
  } else if (area < 250 || area > 20000) {
    errors.area = 'Area must be between 250 and 20,000 sq ft.';
  }

  const bedrooms = Number(input.bedrooms);
  if (input.bedrooms.trim() === '' || !Number.isFinite(bedrooms) || !Number.isInteger(bedrooms)) {
    errors.bedrooms = 'Enter a whole number of bedrooms.';
  } else if (bedrooms < 1 || bedrooms > 12) {
    errors.bedrooms = 'Bedrooms must be between 1 and 12.';
  }

  const bathrooms = Number(input.bathrooms);
  if (input.bathrooms.trim() === '' || !Number.isFinite(bathrooms)) {
    errors.bathrooms = 'Enter the number of bathrooms.';
  } else if (bathrooms < 1 || bathrooms > 10) {
    errors.bathrooms = 'Bathrooms must be between 1 and 10.';
  }

  const age = Number(input.age);
  if (input.age.trim() === '' || !Number.isFinite(age)) {
    errors.age = 'Enter the house age in years.';
  } else if (age < 0 || age > 150) {
    errors.age = 'House age must be between 0 and 150 years.';
  }

  if (!input.location || (validLocations.length > 0 && !validLocations.includes(input.location))) {
    errors.location = 'Select a valid property location from the dataset.';
  }

  if (input.parking !== 'Yes' && input.parking !== 'No') {
    errors.parking = 'Select parking availability.';
  }

  return errors;
}

export function predictHousePrice(model: TrainedModel, input: PredictionInput): PredictionResult {
  const area = Number(input.area);
  const bedrooms = Number(input.bedrooms);
  const bathrooms = Number(input.bathrooms);
  const age = Number(input.age);
  const location = input.location;
  const parking = input.parking;

  let total = model.intercept;
  const contributions: FeatureContribution[] = [
    {
      label: `Base Intercept (Ref: ${model.referenceLocation})`,
      value: 'Baseline',
      impact: model.intercept,
    },
  ];

  model.coefficients.forEach((coef) => {
    let x = 0;
    let displayValue = '';
    if (coef.feature === 'Area') {
      x = area;
      displayValue = `${area.toLocaleString()} sq ft`;
    } else if (coef.feature === 'Bedrooms') {
      x = bedrooms;
      displayValue = `${bedrooms} bed`;
    } else if (coef.feature === 'Bathrooms') {
      x = bathrooms;
      displayValue = `${bathrooms} bath`;
    } else if (coef.feature === 'Age') {
      x = age;
      displayValue = `${age} yrs`;
    } else if (coef.feature === 'Parking') {
      x = parking === 'Yes' ? 1 : 0;
      displayValue = parking;
    } else if (coef.feature.startsWith('Location_')) {
      const locName = coef.feature.replace('Location_', '');
      x = location === locName ? 1 : 0;
      displayValue = x === 1 ? locName : '—';
    }

    const impact = coef.coefficient * x;
    total += impact;

    if (!coef.feature.startsWith('Location_') || x === 1) {
      contributions.push({
        label: coef.label,
        value: displayValue,
        impact,
      });
    }
  });

  const predictedPrice = Math.max(25000, total);
  const margin = Math.max(model.metrics.rmse * 1.96, predictedPrice * 0.03);
  const lowerBound = Math.max(20000, predictedPrice - margin);
  const upperBound = predictedPrice + margin;
  const pricePerSqFt = area > 0 ? predictedPrice / area : 0;
  const comparedToAveragePct =
    model.priceStats.mean > 0
      ? ((predictedPrice - model.priceStats.mean) / model.priceStats.mean) * 100
      : 0;

  return {
    predictedPrice,
    lowerBound,
    upperBound,
    pricePerSqFt,
    comparedToAveragePct,
    contributions,
    input: {
      area,
      bedrooms,
      bathrooms,
      location,
      age,
      parking,
    },
  };
}

export function computePearsonCorrelation(x: number[], y: number[]): number {
  const n = Math.min(x.length, y.length);
  if (n < 2) return 0;
  const meanX = x.reduce((a, b) => a + b, 0) / n;
  const meanY = y.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = x[i] - meanX;
    const dy = y[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const den = Math.sqrt(denX * denY);
  return den === 0 ? 0 : num / den;
}

export function computeCorrelationMatrix(rows: CleanedHousingRow[]): CorrelationMatrix {
  const labels = ['Area', 'Bedrooms', 'Bathrooms', 'Age', 'Parking', 'Price'];
  const vectors: number[][] = [
    rows.map((r) => r.Area),
    rows.map((r) => r.Bedrooms),
    rows.map((r) => r.Bathrooms),
    rows.map((r) => r.Age),
    rows.map((r) => (r.Parking === 'Yes' ? 1 : 0)),
    rows.map((r) => r.Price),
  ];

  const matrix = vectors.map((vecA, i) =>
    vectors.map((vecB, j) => (i === j ? 1 : computePearsonCorrelation(vecA, vecB)))
  );

  return { labels, matrix };
}
