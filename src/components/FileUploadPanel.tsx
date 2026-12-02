import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import type { DatasetValidationSummary, ParsedWorkbook } from '../types/retail';

interface FileUploadPanelProps {
  weeklyWorkbook: ParsedWorkbook | null;
  storeWorkbook: ParsedWorkbook | null;
  validation: DatasetValidationSummary | null;
  isDemoMode: boolean;
  uploadError: string | null;
  isParsing: boolean;
  onUploadWeekly: (file: File) => void;
  onUploadStore: (file: File) => void;
  onChangeWeeklySheet: (sheetName: string) => void;
  onChangeStoreSheet: (sheetName: string) => void;
  onClearFiles: () => void;
  onOpenMapping: () => void;
  onDownloadTemplates: () => void;
  onLoadSampleFiles: () => void;
  compact?: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

interface DropZoneCardProps {
  title: string;
  expectedFileName: string;
  description: string;
  requiredCols: string[];
  optionalCols: string[];
  workbook: ParsedWorkbook | null;
  onFileSelect: (file: File) => void;
  onSheetChange: (sheet: string) => void;
}

function DropZoneCard({
  title,
  expectedFileName,
  description,
  requiredCols,
  optionalCols,
  workbook,
  onFileSelect,
  onSheetChange,
}: DropZoneCardProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const activeSheet = workbook
    ? workbook.sheets.find((s) => s.name === workbook.selectedSheet) ?? workbook.sheets[0]
    : null;

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileSelect(file);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`rounded-xl border transition-colors bg-white p-6 flex flex-col justify-between gap-5 ${
        isDragging
          ? 'border-blue-600 bg-blue-50/40'
          : workbook
            ? 'border-slate-200'
            : 'border-dashed border-slate-300 hover:border-slate-400'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFileSelect(f);
          e.target.value = '';
        }}
      />

      <div className="space-y-3">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500">{expectedFileName}</p>
            <h3 className="text-base font-semibold text-slate-900 mt-0.5">{title}</h3>
          </div>
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 border ${
              workbook
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-slate-50 border-slate-200 text-slate-600'
            }`}
          >
            {workbook ? <CheckCircle2 className="w-5 h-5" /> : <FileSpreadsheet className="w-5 h-5" />}
          </div>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">{description}</p>

        {workbook && activeSheet ? (
          <div className="pt-3 border-t border-slate-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900 truncate">{workbook.fileName}</p>
                <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                  {formatBytes(workbook.fileSize)} · {activeSheet.rows.length.toLocaleString()} rows ·{' '}
                  {activeSheet.headers.length} columns
                </p>
              </div>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Replace File
              </button>
            </div>

            {workbook.sheets.length > 1 && (
              <div className="flex items-center gap-2">
                <label className="text-xs font-medium text-slate-600 whitespace-nowrap">
                  Worksheet:
                </label>
                <select
                  value={workbook.selectedSheet}
                  onChange={(e) => onSheetChange(e.target.value)}
                  className="text-xs bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                >
                  {workbook.sheets.map((s) => (
                    <option key={s.name} value={s.name}>
                      {s.name} ({s.rows.length} rows)
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        ) : (
          <div className="pt-3 border-t border-slate-100 space-y-2 text-xs text-slate-500">
            <div>
              <span className="font-medium text-slate-700">Required: </span>
              <span>{requiredCols.join(' · ')}</span>
            </div>
            <div>
              <span className="font-medium text-slate-700">Analytics Fields: </span>
              <span>{optionalCols.join(' · ')}</span>
            </div>
          </div>
        )}
      </div>

      {!workbook && (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-full py-2.5 px-4 text-sm font-medium text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
        >
          <Upload className="w-4 h-4 text-slate-600" />
          <span>Choose {expectedFileName}</span>
        </button>
      )}
    </div>
  );
}

export function FileUploadPanel({
  weeklyWorkbook,
  storeWorkbook,
  validation,
  isDemoMode,
  uploadError,
  isParsing,
  onUploadWeekly,
  onUploadStore,
  onChangeWeeklySheet,
  onChangeStoreSheet,
  onClearFiles,
  onOpenMapping,
  onDownloadTemplates,
  onLoadSampleFiles,
  compact = false,
}: FileUploadPanelProps) {
  const weeklyRef = useRef<HTMLInputElement | null>(null);
  const storeRef = useRef<HTMLInputElement | null>(null);

  if (compact && weeklyWorkbook && storeWorkbook) {
    const errorCount = validation?.issues.filter((i) => i.severity === 'error').length ?? 0;
    const warningCount = validation?.issues.filter((i) => i.severity === 'warning').length ?? 0;

    return (
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-4">
        <input
          ref={weeklyRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onUploadWeekly(f);
            e.target.value = '';
          }}
        />
        <input
          ref={storeRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onUploadStore(f);
            e.target.value = '';
          }}
        />

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-blue-600 shrink-0" />
            <span className="font-medium text-slate-900">{weeklyWorkbook.fileName}</span>
            <span className="text-slate-400">·</span>
            <span className="tabular-nums">
              {validation?.weeklySalesRowsValid.toLocaleString() ?? 0} valid rows
            </span>
            <button
              type="button"
              onClick={() => weeklyRef.current?.click()}
              className="text-blue-700 hover:underline font-medium ml-1 whitespace-nowrap cursor-pointer"
            >
              Replace
            </button>
          </div>

          <span className="text-slate-300 hidden sm:inline">|</span>

          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-blue-600 shrink-0" />
            <span className="font-medium text-slate-900">{storeWorkbook.fileName}</span>
            <span className="text-slate-400">·</span>
            <span className="tabular-nums">
              {validation?.storeMasterRowsValid.toLocaleString() ?? 0} stores
            </span>
            <button
              type="button"
              onClick={() => storeRef.current?.click()}
              className="text-blue-700 hover:underline font-medium ml-1 whitespace-nowrap cursor-pointer"
            >
              Replace
            </button>
          </div>

          {isDemoMode && (
            <>
              <span className="text-slate-300 hidden sm:inline">|</span>
              <span className="text-amber-700 font-medium">
                Sample Workbook Loaded (Upload your Excel files to replace)
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {validation && (errorCount > 0 || warningCount > 0) && (
            <button
              type="button"
              onClick={onOpenMapping}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                errorCount > 0
                  ? 'bg-red-50 border-red-200 text-red-700 hover:bg-red-100'
                  : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>
                {errorCount > 0
                  ? `${errorCount} Mapping Issue${errorCount > 1 ? 's' : ''}`
                  : `${warningCount} Validation Note${warningCount > 1 ? 's' : ''}`}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenMapping}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Columns & Validation</span>
          </button>

          <button
            type="button"
            onClick={onClearFiles}
            className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
            title="Clear uploaded datasets"
          >
            <X className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <section className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-medium text-blue-700">Client-Side Excel Processing</p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
              Upload your weekly sales and store master workbooks
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              All parsing, column validation, store joining, and analytics run directly inside your
              browser. No files leave your device.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onDownloadTemplates}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Templates (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={onLoadSampleFiles}
              disabled={isParsing}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              Load Sample Excel Files
            </button>
          </div>
        </div>

        {uploadError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
            <span>{uploadError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          <DropZoneCard
            title="Weekly Retail Sales"
            expectedFileName="retail_weekly_sales.xlsx"
            description="Upload weekly store-level and category-level sales, targets, transactions, returns, discounts, and inventory stockout metrics."
            requiredCols={['store_id', 'week / date', 'net_sales']}
            optionalCols={[
              'category',
              'target_sales',
              'transactions',
              'returns',
              'discounts',
              'stockout_rate / stockout_risk',
            ]}
            workbook={weeklyWorkbook}
            onFileSelect={onUploadWeekly}
            onSheetChange={onChangeWeeklySheet}
          />

          <DropZoneCard
            title="Store Master Reference"
            expectedFileName="store_master.xlsx"
            description="Upload store directory metadata to enrich weekly sales with Store Name, Region, City, and Store Format dimensions."
            requiredCols={['store_id']}
            optionalCols={['store_name', 'region', 'city', 'store_format']}
            workbook={storeWorkbook}
            onFileSelect={onUploadStore}
            onSheetChange={onChangeStoreSheet}
          />
        </div>
      </div>
    </section>
  );
}
