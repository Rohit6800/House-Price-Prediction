import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Download, RotateCcw, Search, Upload } from 'lucide-react';
import { formatCurrency, formatNumber } from '../ml/csv';
import { SAMPLE_HOUSING_CSV } from '../ml/sampleDataset';
import type {
  CleanedHousingRow,
  DatasetAudit,
  DatasetSourceType,
  RawHousingRow,
} from '../ml/types';

interface DatasetViewProps {
  rawRows: RawHousingRow[];
  cleanedRows: CleanedHousingRow[];
  audit: DatasetAudit;
  datasetSource: DatasetSourceType;
  datasetName: string;
  uploadError: string | null;
  onUploadCsv: (fileName: string, csvText: string) => void;
  onResetSample: () => void;
}

const PAGE_SIZE = 12;

export function DatasetView({
  rawRows,
  cleanedRows,
  audit,
  datasetSource,
  datasetName,
  uploadError,
  onUploadCsv,
  onResetSample,
}: DatasetViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [viewMode, setViewMode] = useState<'raw' | 'cleaned'>('raw');
  const [searchQuery, setSearchQuery] = useState('');
  const [locationFilter, setLocationFilter] = useState('All');
  const [parkingFilter, setParkingFilter] = useState('All');
  const [page, setPage] = useState(1);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      onUploadCsv(file.name, text);
      setPage(1);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDownloadSample = () => {
    const blob = new Blob([SAMPLE_HOUSING_CSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'house_data.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const activeRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (viewMode === 'raw') {
      return rawRows.filter((row) => {
        if (
          locationFilter !== 'All' &&
          row.Location.trim().toLowerCase() !== locationFilter.toLowerCase()
        ) {
          return false;
        }
        if (
          parkingFilter !== 'All' &&
          row.Parking.trim().toLowerCase() !== parkingFilter.toLowerCase()
        ) {
          return false;
        }
        if (!q) return true;
        return [
          row.id,
          row.Area,
          row.Bedrooms,
          row.Bathrooms,
          row.Location,
          row.Age,
          row.Parking,
          row.Price,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      });
    }

    return cleanedRows.filter((row) => {
      if (locationFilter !== 'All' && row.Location !== locationFilter) return false;
      if (parkingFilter !== 'All' && row.Parking !== parkingFilter) return false;
      if (!q) return true;
      return [
        row.id,
        row.Area,
        row.Bedrooms,
        row.Bathrooms,
        row.Location,
        row.Age,
        row.Parking,
        row.Price,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [viewMode, rawRows, cleanedRows, searchQuery, locationFilter, parkingFilter]);

  const totalPages = Math.max(1, Math.ceil(activeRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = activeRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const duplicateIndexSet = useMemo(
    () => new Set(audit.duplicateRowIndices),
    [audit.duplicateRowIndices]
  );

  return (
    <div className="space-y-8">
      {/* Header + CSV Upload / Sample Download */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-[#1E3252]">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-medium text-blue-700 dark:text-sky-400">
            {datasetSource === 'sample'
              ? 'Sample Demonstration Dataset · Synthetic CSV for Project Demo'
              : `Custom Real-World CSV · ${datasetName}`}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Dataset Explorer
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Inspect raw housing records, audit missing values and duplicates, review descriptive
            statistics, or upload your own CSV housing dataset to retrain the model automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            className="sr-only"
            id="csv-upload-input"
            aria-label="Upload custom housing CSV file"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 transition-colors whitespace-nowrap"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            Upload CSV
          </button>
          <button
            type="button"
            onClick={handleDownloadSample}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-[#28446E] bg-white dark:bg-[#101E36] text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#172A46] transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Download Sample CSV
          </button>
          {datasetSource === 'uploaded' && (
            <button
              type="button"
              onClick={() => {
                onResetSample();
                setPage(1);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-[#28446E] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#172A46] whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Restore Sample
            </button>
          )}
        </div>
      </section>

      {uploadError && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200"
        >
          <strong className="font-semibold">CSV Upload Error:</strong> {uploadError}
        </div>
      )}

      {/* 4 Audit Metrics */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Raw Rows</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
            {formatNumber(audit.rowCount)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {cleanedRows.length} rows after cleaning
          </div>
        </div>

        <div className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Columns</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
            {audit.columnCount}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            6 input features · 1 target
          </div>
        </div>

        <div className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Missing Values
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400 mt-1">
            {audit.totalMissingCells}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Detected in raw CSV
          </div>
        </div>

        <div className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Duplicate Records
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400 mt-1">
            {audit.duplicateRowCount}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Exact matching listings
          </div>
        </div>
      </section>

      {/* Interactive Dataset Table */}
      <section className="bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#091324] rounded-lg self-start">
            <button
              type="button"
              onClick={() => {
                setViewMode('raw');
                setPage(1);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'raw'
                  ? 'bg-white dark:bg-[#17345E] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Raw Dataset ({rawRows.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('cleaned');
                setPage(1);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'cleaned'
                  ? 'bg-white dark:bg-[#17345E] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Cleaned Dataset ({cleanedRows.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:flex-initial">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search records..."
                aria-label="Search dataset records"
                className="w-full sm:w-52 pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-[#28446E] bg-white dark:bg-[#091324] text-slate-900 dark:text-white"
              />
            </div>

            <select
              value={locationFilter}
              onChange={(e) => {
                setLocationFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by location"
              className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-[#28446E] bg-white dark:bg-[#091324] text-slate-900 dark:text-white"
            >
              <option value="All">All Locations</option>
              {audit.locations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>

            <select
              value={parkingFilter}
              onChange={(e) => {
                setParkingFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by parking"
              className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-[#28446E] bg-white dark:bg-[#091324] text-slate-900 dark:text-white"
            >
              <option value="All">Parking: All</option>
              <option value="Yes">Parking: Yes</option>
              <option value="No">Parking: No</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1E3252] text-xs text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-3 font-medium">Row</th>
                <th className="py-2.5 px-3 font-medium text-right">Area (sq ft)</th>
                <th className="py-2.5 px-3 font-medium text-right">Bedrooms</th>
                <th className="py-2.5 px-3 font-medium text-right">Bathrooms</th>
                <th className="py-2.5 px-3 font-medium">Location</th>
                <th className="py-2.5 px-3 font-medium text-right">Age (yrs)</th>
                <th className="py-2.5 px-3 font-medium">Parking</th>
                <th className="py-2.5 pl-3 font-medium text-right">Price</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1A2D4A]">
              {paginatedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-8 text-center text-sm text-slate-500 dark:text-slate-400"
                  >
                    No housing records match your current search or filter criteria.
                  </td>
                </tr>
              ) : (
                paginatedRows.map((row, idx) => {
                  const rawIndex = viewMode === 'raw' ? row.id - 1 : -1;
                  const isDupe = viewMode === 'raw' && duplicateIndexSet.has(rawIndex);
                  const renderCell = (val: string | number, isMoney = false) => {
                    const str = String(val ?? '').trim();
                    if (!str) {
                      return (
                        <span className="text-amber-700 dark:text-amber-400 font-medium">
                          Missing
                        </span>
                      );
                    }
                    if (isMoney) {
                      const num = Number(str.replace(/[$,]/g, ''));
                      return Number.isFinite(num) ? formatCurrency(num) : str;
                    }
                    return str;
                  };

                  return (
                    <tr
                      key={`${viewMode}-${row.id}-${idx}`}
                      className="hover:bg-slate-50 dark:hover:bg-[#142642]/60 transition-colors"
                    >
                      <td className="py-2.5 pr-3 font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        #{row.id}
                        {isDupe && (
                          <span className="ml-2 text-rose-600 dark:text-rose-400 font-sans font-medium">
                            Duplicate
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {renderCell(row.Area)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {renderCell(row.Bedrooms)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {renderCell(row.Bathrooms)}
                      </td>
                      <td className="py-2.5 px-3">{renderCell(row.Location)}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {renderCell(row.Age)}
                      </td>
                      <td className="py-2.5 px-3">{renderCell(row.Parking)}</td>
                      <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                        {renderCell(row.Price, true)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-[#1E3252] text-xs text-slate-600 dark:text-slate-400">
          <span className="font-mono tabular-nums">
            Showing {activeRows.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
            {Math.min(safePage * PAGE_SIZE, activeRows.length)} of {activeRows.length} records
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-[#28446E] disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-[#172A46]"
            >
              Previous
            </button>
            <span className="font-mono tabular-nums">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-[#28446E] disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-[#172A46]"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {/* Missing Values & Statistical Summary */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Missing Value Audit
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Null or blank counts per column in the raw dataset
            </p>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-[#1A2D4A] text-sm">
            {audit.columns.map((col) => {
              const count = audit.missingByColumn[col] ?? 0;
              return (
                <div key={col} className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-700 dark:text-slate-300">{col}</span>
                  <span
                    className={`font-mono tabular-nums text-xs font-medium ${
                      count > 0
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {count} missing
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-8 bg-white dark:bg-[#101E36] border border-slate-200 dark:border-[#1E3252] rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Statistical Summary
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Descriptive statistics across numeric features (equivalent to pandas DataFrame.describe)
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#1E3252] text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-medium">Column</th>
                  <th className="py-2 px-2 font-medium text-right">Count</th>
                  <th className="py-2 px-2 font-medium text-right">Mean</th>
                  <th className="py-2 px-2 font-medium text-right">Std Dev</th>
                  <th className="py-2 px-2 font-medium text-right">Min</th>
                  <th className="py-2 px-2 font-medium text-right">25%</th>
                  <th className="py-2 px-2 font-medium text-right">Median</th>
                  <th className="py-2 px-2 font-medium text-right">75%</th>
                  <th className="py-2 pl-2 font-medium text-right">Max</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1A2D4A] font-mono tabular-nums">
                {audit.numericSummaries.map((s) => {
                  const fmt = (val: number) =>
                    s.column === 'Price' ? formatCurrency(val) : formatNumber(val, 1);
                  return (
                    <tr key={s.column}>
                      <td className="py-2.5 pr-3 font-sans font-medium text-slate-900 dark:text-white">
                        {s.column}
                      </td>
                      <td className="py-2.5 px-2 text-right">{s.count}</td>
                      <td className="py-2.5 px-2 text-right">{fmt(s.mean)}</td>
                      <td className="py-2.5 px-2 text-right">{fmt(s.std)}</td>
                      <td className="py-2.5 px-2 text-right">{fmt(s.min)}</td>
                      <td className="py-2.5 px-2 text-right">{fmt(s.q25)}</td>
                      <td className="py-2.5 px-2 text-right">{fmt(s.median)}</td>
                      <td className="py-2.5 px-2 text-right">{fmt(s.q75)}</td>
                      <td className="py-2.5 pl-2 text-right">{fmt(s.max)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
