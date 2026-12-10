import type { ColumnSummary, DatasetAudit, PredictionHistoryEntry, RawHousingRow } from './types';

export const REQUIRED_COLUMNS = [
  'Area',
  'Bedrooms',
  'Bathrooms',
  'Location',
  'Age',
  'Parking',
  'Price',
] as const;

const COLUMN_ALIASES: Record<string, (typeof REQUIRED_COLUMNS)[number]> = {
  area: 'Area',
  sqft: 'Area',
  sq_ft: 'Area',
  square_feet: 'Area',
  'area (sq ft)': 'Area',
  'area_sqft': 'Area',
  bedrooms: 'Bedrooms',
  beds: 'Bedrooms',
  bed: 'Bedrooms',
  bathrooms: 'Bathrooms',
  baths: 'Bathrooms',
  bath: 'Bathrooms',
  location: 'Location',
  neighborhood: 'Location',
  city: 'Location',
  zone: 'Location',
  age: 'Age',
  house_age: 'Age',
  'house age': 'Age',
  property_age: 'Age',
  parking: 'Parking',
  parking_availability: 'Parking',
  garage: 'Parking',
  price: 'Price',
  house_price: 'Price',
  sale_price: 'Price',
  target: 'Price',
};

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

export function parseNumericValue(raw: string): number | null {
  if (raw == null) return null;
  const cleaned = String(raw).trim().replace(/[$,%\s]/g, '').replace(/,/g, '');
  if (!cleaned || cleaned.toLowerCase() === 'nan' || cleaned.toLowerCase() === 'null' || cleaned.toLowerCase() === 'n/a') {
    return null;
  }
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function parseHousingCsv(csvText: string): {
  rows: RawHousingRow[];
  error?: string;
} {
  const normalized = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) {
    return { rows: [], error: 'The uploaded CSV file is empty.' };
  }

  const lines = normalized.split('\n').filter((line) => line.trim().length > 0);
  if (lines.length < 2) {
    return { rows: [], error: 'The CSV must contain a header row and at least one data row.' };
  }

  const rawHeaders = parseCsvLine(lines[0]).map((h) => h.trim());
  const headerMap = new Map<(typeof REQUIRED_COLUMNS)[number], number>();

  rawHeaders.forEach((header, index) => {
    const key = COLUMN_ALIASES[header.toLowerCase()];
    if (key && !headerMap.has(key)) {
      headerMap.set(key, index);
    }
  });

  const missingColumns = REQUIRED_COLUMNS.filter((col) => !headerMap.has(col));
  if (missingColumns.length > 0) {
    return {
      rows: [],
      error: `Missing required columns: ${missingColumns.join(', ')}. Expected headers: Area, Bedrooms, Bathrooms, Location, Age, Parking, Price.`,
    };
  }

  const rows: RawHousingRow[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cells = parseCsvLine(lines[i]);
    if (cells.every((cell) => cell.trim() === '')) continue;

    rows.push({
      id: i,
      Area: cells[headerMap.get('Area')!] ?? '',
      Bedrooms: cells[headerMap.get('Bedrooms')!] ?? '',
      Bathrooms: cells[headerMap.get('Bathrooms')!] ?? '',
      Location: cells[headerMap.get('Location')!] ?? '',
      Age: cells[headerMap.get('Age')!] ?? '',
      Parking: cells[headerMap.get('Parking')!] ?? '',
      Price: cells[headerMap.get('Price')!] ?? '',
    });
  }

  if (rows.length < 10) {
    return {
      rows: [],
      error: `Only ${rows.length} rows found. Please provide at least 10 housing records to train and evaluate the Multiple Linear Regression model.`,
    };
  }

  return { rows };
}

export function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

export function computeNumericSummary(column: string, values: (number | null)[]): ColumnSummary {
  const valid = values.filter((v): v is number => v !== null && Number.isFinite(v));
  const missing = values.length - valid.length;
  if (valid.length === 0) {
    return {
      column,
      count: 0,
      missing,
      mean: 0,
      std: 0,
      min: 0,
      q25: 0,
      median: 0,
      q75: 0,
      max: 0,
    };
  }

  const sorted = [...valid].sort((a, b) => a - b);
  const mean = valid.reduce((sum, v) => sum + v, 0) / valid.length;
  const variance =
    valid.length > 1
      ? valid.reduce((sum, v) => sum + (v - mean) ** 2, 0) / (valid.length - 1)
      : 0;

  return {
    column,
    count: valid.length,
    missing,
    mean,
    std: Math.sqrt(variance),
    min: sorted[0],
    q25: quantile(sorted, 0.25),
    median: quantile(sorted, 0.5),
    q75: quantile(sorted, 0.75),
    max: sorted[sorted.length - 1],
  };
}

export function auditRawDataset(rows: RawHousingRow[]): DatasetAudit {
  const columns = [...REQUIRED_COLUMNS];
  const missingByColumn: Record<string, number> = {};
  columns.forEach((c) => {
    missingByColumn[c] = 0;
  });

  const seen = new Set<string>();
  const duplicateRowIndices: number[] = [];
  const locationSet = new Set<string>();

  rows.forEach((row, index) => {
    columns.forEach((col) => {
      const val = String(row[col] ?? '').trim();
      if (!val || val.toLowerCase() === 'nan' || val.toLowerCase() === 'null' || val.toLowerCase() === 'n/a') {
        missingByColumn[col] += 1;
      }
    });

    const loc = row.Location.trim();
    if (loc) {
      locationSet.add(loc.charAt(0).toUpperCase() + loc.slice(1).toLowerCase());
    }

    const signature = columns
      .map((col) => String(row[col] ?? '').trim().toLowerCase())
      .join('|');
    if (seen.has(signature)) {
      duplicateRowIndices.push(index);
    } else {
      seen.add(signature);
    }
  });

  const totalMissingCells = Object.values(missingByColumn).reduce((a, b) => a + b, 0);

  const numericColumns: ('Area' | 'Bedrooms' | 'Bathrooms' | 'Age' | 'Price')[] = [
    'Area',
    'Bedrooms',
    'Bathrooms',
    'Age',
    'Price',
  ];

  const numericSummaries = numericColumns.map((col) =>
    computeNumericSummary(
      col,
      rows.map((row) => parseNumericValue(row[col]))
    )
  );

  return {
    rowCount: rows.length,
    columnCount: columns.length,
    columns,
    missingByColumn,
    totalMissingCells,
    duplicateRowCount: duplicateRowIndices.length,
    duplicateRowIndices,
    locations: Array.from(locationSet).sort(),
    numericSummaries,
  };
}

export function formatPredictionsAsCsv(entries: PredictionHistoryEntry[]): string {
  const header = [
    'Prediction_ID',
    'Timestamp',
    'Area_SqFt',
    'Bedrooms',
    'Bathrooms',
    'Location',
    'House_Age_Years',
    'Parking',
    'Predicted_Price_USD',
    'Model_R2_Score',
    'Dataset_Source',
  ].join(',');

  const lines = entries.map((e) =>
    [
      e.id,
      `"${e.timestamp}"`,
      e.area,
      e.bedrooms,
      e.bathrooms,
      `"${e.location}"`,
      e.age,
      e.parking,
      Math.round(e.predictedPrice),
      e.modelR2.toFixed(4),
      e.datasetSource,
    ].join(',')
  );

  return [header, ...lines].join('\n');
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatNumber(value: number, decimals = 0): string {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}
