import { auditRawDataset, parseNumericValue, quantile } from './csv';
import type {
  CleanedHousingRow,
  CleaningConfig,
  CleaningResult,
  CleaningStepDetail,
  EncodedRowPreview,
  RawHousingRow,
} from './types';

export const DEFAULT_CLEANING_CONFIG: CleaningConfig = {
  handleMissing: 'impute',
  removeDuplicates: true,
  correctDataTypes: true,
  removeOutliers: true,
  selectedFeatures: {
    Area: true,
    Bedrooms: true,
    Bathrooms: true,
    Location: true,
    Age: true,
    Parking: true,
  },
};

function normalizeLocation(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return trimmed
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

function normalizeParking(raw: string): 'Yes' | 'No' | '' {
  const lower = raw.trim().toLowerCase();
  if (lower === 'yes' || lower === 'y' || lower === '1' || lower === 'true' || lower === 'available') {
    return 'Yes';
  }
  if (lower === 'no' || lower === 'n' || lower === '0' || lower === 'false' || lower === 'none') {
    return 'No';
  }
  return '';
}

function getMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return quantile(sorted, 0.5);
}

function getMode(values: string[], fallback: string): string {
  if (values.length === 0) return fallback;
  const counts = new Map<string, number>();
  values.forEach((v) => counts.set(v, (counts.get(v) ?? 0) + 1));
  let best = fallback;
  let bestCount = -1;
  counts.forEach((count, key) => {
    if (count > bestCount) {
      bestCount = count;
      best = key;
    }
  });
  return best;
}

function detectIqrOutlierMask(values: number[]): boolean[] {
  if (values.length < 4) return values.map(() => false);
  const sorted = [...values].sort((a, b) => a - b);
  const q1 = quantile(sorted, 0.25);
  const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;
  if (iqr === 0) return values.map(() => false);
  const lower = q1 - 1.5 * iqr;
  const upper = q3 + 1.5 * iqr;
  return values.map((v) => v < lower || v > upper);
}

export function runDataCleaningPipeline(
  rawRows: RawHousingRow[],
  config: CleaningConfig
): CleaningResult {
  const rawAudit = auditRawDataset(rawRows);
  const rawPrices = rawRows
    .map((r) => parseNumericValue(r.Price))
    .filter((v): v is number => v !== null);
  const rawAvgPrice =
    rawPrices.length > 0 ? rawPrices.reduce((a, b) => a + b, 0) / rawPrices.length : 0;

  // Baseline outlier count on raw valid prices + areas
  const rawAreaVals = rawRows
    .map((r) => parseNumericValue(r.Area))
    .filter((v): v is number => v !== null);
  const rawPriceOutliers = detectIqrOutlierMask(rawPrices).filter(Boolean).length;
  const rawAreaOutliers = detectIqrOutlierMask(rawAreaVals).filter(Boolean).length;
  const initialOutliersDetected = Math.max(rawPriceOutliers, rawAreaOutliers);

  // Step 1: Data Type Correction & Normalization
  let formattedChanges = 0;
  type PartialParsedRow = {
    id: number;
    Area: number | null;
    Bedrooms: number | null;
    Bathrooms: number | null;
    Location: string;
    Age: number | null;
    Parking: 'Yes' | 'No' | '';
    Price: number | null;
  };

  let working: PartialParsedRow[] = rawRows.map((row) => {
    const cleanLoc = config.correctDataTypes ? normalizeLocation(row.Location) : row.Location.trim();
    const cleanPark = config.correctDataTypes
      ? normalizeParking(row.Parking)
      : row.Parking.trim() === 'Yes' || row.Parking.trim() === 'No'
        ? (row.Parking.trim() as 'Yes' | 'No')
        : normalizeParking(row.Parking);

    if (row.Location !== cleanLoc && row.Location.trim() !== '') formattedChanges += 1;
    if (row.Parking !== cleanPark && row.Parking.trim() !== '') formattedChanges += 1;

    return {
      id: row.id,
      Area: parseNumericValue(row.Area),
      Bedrooms: parseNumericValue(row.Bedrooms),
      Bathrooms: parseNumericValue(row.Bathrooms),
      Location: cleanLoc,
      Age: parseNumericValue(row.Age),
      Parking: cleanPark,
      Price: parseNumericValue(row.Price),
    };
  });

  // Step 2: Missing Value Handling
  const medArea = Math.round(
    getMedian(working.map((r) => r.Area).filter((v): v is number => v !== null))
  );
  const medBeds = Math.round(
    getMedian(working.map((r) => r.Bedrooms).filter((v): v is number => v !== null))
  );
  const medBaths = Math.round(
    getMedian(working.map((r) => r.Bathrooms).filter((v): v is number => v !== null))
  );
  const medAge = Math.round(
    getMedian(working.map((r) => r.Age).filter((v): v is number => v !== null))
  );
  const modeLocation = getMode(
    working.map((r) => r.Location).filter(Boolean),
    'Suburban'
  );
  const modeParking = getMode(
    working.map((r) => r.Parking).filter(Boolean),
    'Yes'
  ) as 'Yes' | 'No';

  let missingHandledCount = 0;
  let cleanedRows: CleanedHousingRow[] = [];

  if (config.handleMissing === 'drop') {
    for (const row of working) {
      const hasMissing =
        row.Area === null ||
        row.Bedrooms === null ||
        row.Bathrooms === null ||
        !row.Location ||
        row.Age === null ||
        !row.Parking ||
        row.Price === null;
      if (hasMissing) {
        missingHandledCount += 1;
      } else {
        cleanedRows.push({
          id: row.id,
          Area: row.Area!,
          Bedrooms: Math.round(row.Bedrooms!),
          Bathrooms: row.Bathrooms!,
          Location: row.Location,
          Age: row.Age!,
          Parking: row.Parking as 'Yes' | 'No',
          Price: row.Price!,
        });
      }
    }
  } else {
    for (const row of working) {
      // Never fabricate target price if missing — drop row if Price is null
      if (row.Price === null) {
        missingHandledCount += 1;
        continue;
      }
      let rowImputed = 0;
      const Area = row.Area ?? ((rowImputed += 1), medArea);
      const Bedrooms = row.Bedrooms ?? ((rowImputed += 1), medBeds);
      const Bathrooms = row.Bathrooms ?? ((rowImputed += 1), medBaths);
      const Location = row.Location || ((rowImputed += 1), modeLocation);
      const Age = row.Age ?? ((rowImputed += 1), medAge);
      const Parking = (row.Parking || ((rowImputed += 1), modeParking)) as 'Yes' | 'No';

      missingHandledCount += rowImputed;
      cleanedRows.push({
        id: row.id,
        Area,
        Bedrooms: Math.round(Bedrooms),
        Bathrooms,
        Location,
        Age,
        Parking,
        Price: row.Price,
      });
    }
  }

  // Step 3: Duplicate Removal
  let duplicatesRemoved = 0;
  if (config.removeDuplicates) {
    const seen = new Set<string>();
    const deduped: CleanedHousingRow[] = [];
    for (const row of cleanedRows) {
      const key = `${row.Area}|${row.Bedrooms}|${row.Bathrooms}|${row.Location}|${row.Age}|${row.Parking}|${row.Price}`;
      if (seen.has(key)) {
        duplicatesRemoved += 1;
      } else {
        seen.add(key);
        deduped.push(row);
      }
    }
    cleanedRows = deduped;
  }

  // Step 4: Outlier Detection & Removal (IQR 1.5x rule on Area and Price)
  const priceMask = detectIqrOutlierMask(cleanedRows.map((r) => r.Price));
  const areaMask = detectIqrOutlierMask(cleanedRows.map((r) => r.Area));
  const combinedOutlierMask = cleanedRows.map((_, i) => priceMask[i] || areaMask[i]);
  const outliersFoundBeforeFilter = combinedOutlierMask.filter(Boolean).length;

  let outliersRemoved = 0;
  if (config.removeOutliers) {
    cleanedRows = cleanedRows.filter((_, i) => {
      if (combinedOutlierMask[i]) {
        outliersRemoved += 1;
        return false;
      }
      return true;
    });
  }

  // Step 5 & 6: Feature Selection & Categorical Encoding
  const availableLocations = Array.from(new Set(cleanedRows.map((r) => r.Location))).sort();
  const dummyLocations = availableLocations.slice(1); // drop-first reference category

  const activeNumericCount = [
    config.selectedFeatures.Area,
    config.selectedFeatures.Bedrooms,
    config.selectedFeatures.Bathrooms,
    config.selectedFeatures.Age,
    config.selectedFeatures.Parking,
  ].filter(Boolean).length;

  const encodedFeatureCount =
    activeNumericCount + (config.selectedFeatures.Location ? dummyLocations.length : 0);

  const encodedPreview: EncodedRowPreview[] = cleanedRows.slice(0, 12).map((row) => {
    const locationDummies: Record<string, number> = {};
    dummyLocations.forEach((loc) => {
      locationDummies[`Location_${loc}`] = row.Location === loc ? 1 : 0;
    });
    return {
      id: row.id,
      Area: row.Area,
      Bedrooms: row.Bedrooms,
      Bathrooms: row.Bathrooms,
      Age: row.Age,
      Parking_Encoded: row.Parking === 'Yes' ? 1 : 0,
      Location: row.Location,
      locationDummies,
      Price: row.Price,
    };
  });

  const remainingDupes = (() => {
    const s = new Set<string>();
    let c = 0;
    cleanedRows.forEach((r) => {
      const k = `${r.Area}|${r.Bedrooms}|${r.Bathrooms}|${r.Location}|${r.Age}|${r.Parking}|${r.Price}`;
      if (s.has(k)) c += 1;
      else s.add(k);
    });
    return c;
  })();

  const afterAvgPrice =
    cleanedRows.length > 0
      ? cleanedRows.reduce((sum, r) => sum + r.Price, 0) / cleanedRows.length
      : 0;

  const selectedNames = Object.entries(config.selectedFeatures)
    .filter(([, enabled]) => enabled)
    .map(([name]) => name);

  const steps: CleaningStepDetail[] = [
    {
      id: 'data-types',
      title: '1. Data Type Correction & Normalization',
      enabled: config.correctDataTypes,
      affectedCount: formattedChanges,
      summary: config.correctDataTypes
        ? `Parsed numeric values and standardized ${formattedChanges} inconsistent text labels (casing/whitespace).`
        : 'Skipped text casing normalization; numeric parsing applied for modeling.',
    },
    {
      id: 'missing-values',
      title: '2. Missing Value Handling',
      enabled: true,
      affectedCount: missingHandledCount,
      summary:
        config.handleMissing === 'impute'
          ? `Imputed ${missingHandledCount} missing cell(s) using column median (numeric) and mode (categorical).`
          : `Dropped ${missingHandledCount} incomplete record(s) containing null or blank fields.`,
    },
    {
      id: 'duplicates',
      title: '3. Duplicate Record Removal',
      enabled: config.removeDuplicates,
      affectedCount: duplicatesRemoved,
      summary: config.removeDuplicates
        ? `Removed ${duplicatesRemoved} exact duplicate listing(s) to prevent train/test data leakage.`
        : `Retained ${remainingDupes} duplicate record(s) (deduplication disabled).`,
    },
    {
      id: 'outliers',
      title: '4. Outlier Detection (1.5 × IQR)',
      enabled: config.removeOutliers,
      affectedCount: outliersRemoved,
      summary: config.removeOutliers
        ? `Detected and filtered ${outliersRemoved} extreme Area/Price outlier(s) outside 1.5 × IQR bounds.`
        : `Detected ${outliersFoundBeforeFilter} outlier(s); retained in dataset (IQR filter disabled).`,
    },
    {
      id: 'feature-selection',
      title: '5. Feature Selection',
      enabled: true,
      affectedCount: selectedNames.length,
      summary: `Selected ${selectedNames.length} of 6 input predictors: ${selectedNames.join(', ')}.`,
    },
    {
      id: 'categorical-encoding',
      title: '6. Categorical Data Encoding',
      enabled: true,
      affectedCount: dummyLocations.length + (config.selectedFeatures.Parking ? 1 : 0),
      summary: `Encoded Parking as binary (0/1) and one-hot encoded ${availableLocations.length} Locations into ${dummyLocations.length} dummy variables (baseline: ${availableLocations[0] ?? 'N/A'}).`,
    },
  ];

  return {
    cleanedRows,
    encodedPreview,
    beforeStats: {
      rows: rawAudit.rowCount,
      missingCells: rawAudit.totalMissingCells,
      duplicates: rawAudit.duplicateRowCount,
      outliersDetected: initialOutliersDetected,
      avgPrice: rawAvgPrice,
    },
    afterStats: {
      rows: cleanedRows.length,
      missingCells: 0,
      duplicates: remainingDupes,
      outliersRemaining: config.removeOutliers ? 0 : outliersFoundBeforeFilter,
      avgPrice: afterAvgPrice,
      encodedFeatureCount,
    },
    steps,
    availableLocations,
  };
}
