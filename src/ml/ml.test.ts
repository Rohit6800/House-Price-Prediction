import test from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE_HOUSING_CSV } from './sampleDataset';
import { auditRawDataset, formatPredictionsAsCsv, parseHousingCsv } from './csv';
import { DEFAULT_CLEANING_CONFIG, runDataCleaningPipeline } from './cleaning';
import {
  computeCorrelationMatrix,
  predictHousePrice,
  trainMultipleLinearRegression,
  validatePredictionInput,
} from './regression';
import type { CleanedHousingRow } from './types';

test('parses sample housing CSV and detects missing values and duplicates', () => {
  const { rows, error } = parseHousingCsv(SAMPLE_HOUSING_CSV);
  assert.equal(error, undefined);
  assert.equal(rows.length, 126);

  const audit = auditRawDataset(rows);
  assert.equal(audit.rowCount, 126);
  assert.equal(audit.columnCount, 7);
  assert.equal(audit.totalMissingCells, 3);
  assert.equal(audit.duplicateRowCount, 3);
  assert.ok(audit.locations.includes('Downtown'));
  assert.ok(audit.locations.includes('Waterfront'));
});

test('rejects invalid CSV files with helpful errors', () => {
  const empty = parseHousingCsv('');
  assert.ok(empty.error);

  const badHeaders = parseHousingCsv('Foo,Bar\n1,2\n3,4');
  assert.ok(badHeaders.error?.includes('Missing required columns'));
});

test('data cleaning pipeline imputes missing cells, deduplicates, normalizes casing, and removes outliers', () => {
  const { rows } = parseHousingCsv(SAMPLE_HOUSING_CSV);
  const cleaned = runDataCleaningPipeline(rows, DEFAULT_CLEANING_CONFIG);

  assert.equal(cleaned.beforeStats.missingCells, 3);
  assert.equal(cleaned.beforeStats.duplicates, 3);
  assert.equal(cleaned.afterStats.missingCells, 0);
  assert.equal(cleaned.afterStats.duplicates, 0);
  assert.equal(cleaned.afterStats.outliersRemaining, 0);
  assert.ok(cleaned.cleanedRows.length < cleaned.beforeStats.rows);
  assert.ok(cleaned.cleanedRows.every((r) => r.Parking === 'Yes' || r.Parking === 'No'));
  assert.ok(cleaned.cleanedRows.every((r) => r.Location === r.Location.trim()));
});

test('OLS Multiple Linear Regression recovers exact linear equation on synthetic data', () => {
  // True formula: Price = 50000 + 200*Area + 15000*Bedrooms + 10000*Bathrooms - 1500*Age + 12000*(Parking==Yes) + 80000*(Location==Downtown)
  const synthetic: CleanedHousingRow[] = [];
  for (let i = 0; i < 40; i += 1) {
    const Area = 1000 + i * 55;
    const Bedrooms = 2 + (i % 4);
    const Bathrooms = 1 + (i % 3);
    const Age = (i * 3) % 30;
    const Parking: 'Yes' | 'No' = i % 2 === 0 ? 'Yes' : 'No';
    const Location = i % 3 === 0 ? 'Downtown' : 'Suburban';
    const Price =
      50000 +
      200 * Area +
      15000 * Bedrooms +
      10000 * Bathrooms -
      1500 * Age +
      (Parking === 'Yes' ? 12000 : 0) +
      (Location === 'Downtown' ? 80000 : 0);
    synthetic.push({ id: i + 1, Area, Bedrooms, Bathrooms, Location, Age, Parking, Price });
  }

  const model = trainMultipleLinearRegression(synthetic, DEFAULT_CLEANING_CONFIG.selectedFeatures, 0.8, 7);
  assert.ok(model.metrics.r2Score > 0.9999, `Expected R2 > 0.9999, got ${model.metrics.r2Score}`);
  assert.ok(model.metrics.rmse < 5, `Expected RMSE < 5, got ${model.metrics.rmse}`);

  const areaCoef = model.coefficients.find((c) => c.feature === 'Area');
  assert.ok(areaCoef && Math.abs(areaCoef.coefficient - 200) < 0.5);

  const pred = predictHousePrice(model, {
    area: '2000',
    bedrooms: '3',
    bathrooms: '2',
    location: 'Downtown',
    age: '10',
    parking: 'Yes',
  });
  const expected = 50000 + 200 * 2000 + 15000 * 3 + 10000 * 2 - 1500 * 10 + 12000 + 80000;
  assert.ok(Math.abs(pred.predictedPrice - expected) < 50);
});

test('trained model on sample housing dataset yields high R2 and sensible price ordering', () => {
  const { rows } = parseHousingCsv(SAMPLE_HOUSING_CSV);
  const cleaned = runDataCleaningPipeline(rows, DEFAULT_CLEANING_CONFIG);
  const model = trainMultipleLinearRegression(
    cleaned.cleanedRows,
    DEFAULT_CLEANING_CONFIG.selectedFeatures,
    0.8,
    42
  );

  assert.ok(model.metrics.r2Score > 0.92, `Expected R2 > 0.92, got ${model.metrics.r2Score}`);
  assert.ok(model.metrics.rmse > 0 && model.metrics.mse > 0);
  assert.equal(model.trainCount + model.testCount, cleaned.cleanedRows.length);

  const ruralSmall = predictHousePrice(model, {
    area: '1300',
    bedrooms: '2',
    bathrooms: '1',
    location: 'Rural',
    age: '25',
    parking: 'No',
  });
  const waterfrontLarge = predictHousePrice(model, {
    area: '2800',
    bedrooms: '4',
    bathrooms: '3',
    location: 'Waterfront',
    age: '4',
    parking: 'Yes',
  });
  assert.ok(waterfrontLarge.predictedPrice > ruralSmall.predictedPrice * 2);

  const corr = computeCorrelationMatrix(cleaned.cleanedRows);
  assert.equal(corr.labels.length, 6);
  // Area vs Price correlation (index 0 vs index 5)
  assert.ok(corr.matrix[0][5] > 0.8);
});

test('validates prediction inputs and exports history CSV properly', () => {
  const invalid = validatePredictionInput(
    { area: '', bedrooms: '0', bathrooms: '12', location: '', age: '-5', parking: 'Yes' },
    ['Downtown', 'Suburban']
  );
  assert.ok(invalid.area);
  assert.ok(invalid.bedrooms);
  assert.ok(invalid.bathrooms);
  assert.ok(invalid.location);
  assert.ok(invalid.age);

  const valid = validatePredictionInput(
    { area: '2200', bedrooms: '3', bathrooms: '2', location: 'Suburban', age: '8', parking: 'Yes' },
    ['Downtown', 'Suburban']
  );
  assert.equal(Object.keys(valid).length, 0);

  const csv = formatPredictionsAsCsv([
    {
      id: 'PRED-001',
      timestamp: '2026-12-10 10:00:00',
      area: 2200,
      bedrooms: 3,
      bathrooms: 2,
      location: 'Suburban',
      age: 8,
      parking: 'Yes',
      predictedPrice: 495000,
      modelR2: 0.9712,
      datasetSource: 'sample',
    },
  ]);
  assert.ok(csv.includes('PRED-001'));
  assert.ok(csv.includes('495000'));
});
