import React, { useMemo, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Download, Info, Search, X } from 'lucide-react';
import type {
  DatasetValidationSummary,
  ParsedWorkbook,
  StoreMasterField,
  StoreMasterMapping,
  WeeklySalesField,
  WeeklySalesMapping,
} from '../types/retail';
import { exportExcludedRowsCSV } from '../utils/exportUtils';

interface ColumnMappingModalProps {
  isOpen: boolean;
  onClose: () => void;
  weeklyWorkbook: ParsedWorkbook;
  storeWorkbook: ParsedWorkbook;
  weeklyMapping: WeeklySalesMapping;
  storeMapping: StoreMasterMapping;
  validation: DatasetValidationSummary;
  onUpdateWeeklyMapping: (field: WeeklySalesField, column: string | null) => void;
  onUpdateStoreMapping: (field: StoreMasterField, column: string | null) => void;
  onChangeWeeklySheet: (sheetName: string) => void;
  onChangeStoreSheet: (sheetName: string) => void;
}

const WEEKLY_FIELD_LABELS: { field: WeeklySalesField; label: string; required?: boolean }[] = [
  { field: 'storeId', label: 'Store ID (Join Key)', required: true },
  { field: 'week', label: 'Week / Reporting Date', required: true },
  { field: 'netSales', label: 'Net Sales ($)', required: true },
  { field: 'grossSales', label: 'Gross Sales ($)' },
  { field: 'targetSales', label: 'Target Sales ($)' },
  { field: 'category', label: 'Product Category' },
  { field: 'transactions', label: 'Transaction Count' },
  { field: 'visitors', label: 'Visitors / Footfall' },
  { field: 'avgTransactionValue', label: 'Avg Transaction Value ($)' },
  { field: 'returns', label: 'Returns Amount ($)' },
  { field: 'returnRate', label: 'Return Rate (%)' },
  { field: 'discounts', label: 'Discounts Amount ($)' },
  { field: 'discountRate', label: 'Discount Rate (%)' },
  { field: 'stockoutRate', label: 'Stockout Rate (%)' },
  { field: 'stockoutsCount', label: 'Stockout Count / Events' },
  { field: 'daysOfSupply', label: 'Days of Supply' },
  { field: 'stockoutRisk', label: 'Stockout Risk Level' },
];

const STORE_FIELD_LABELS: { field: StoreMasterField; label: string; required?: boolean }[] = [
  { field: 'storeId', label: 'Store ID (Join Key)', required: true },
  { field: 'storeName', label: 'Store Name' },
  { field: 'region', label: 'Region' },
  { field: 'city', label: 'City' },
  { field: 'storeFormat', label: 'Store Format' },
  { field: 'weeklyTarget', label: 'Default Weekly Target ($)' },
];

export function ColumnMappingModal({
  isOpen,
  onClose,
  weeklyWorkbook,
  storeWorkbook,
  weeklyMapping,
  storeMapping,
  validation,
  onUpdateWeeklyMapping,
  onUpdateStoreMapping,
  onChangeWeeklySheet,
  onChangeStoreSheet,
}: ColumnMappingModalProps) {
  const [excludedFilter, setExcludedFilter] = useState<'all' | 'store_id' | 'week_date' | 'net_sales'>('all');
  const [excludedSearch, setExcludedSearch] = useState('');

  const filteredExcludedRows = useMemo(() => {
    const q = excludedSearch.trim().toLowerCase();
    return validation.excludedRows.filter((row) => {
      if (
        excludedFilter === 'store_id' &&
        row.categoryType !== 'store_id' &&
        row.categoryType !== 'both'
      ) {
        return false;
      }
      if (
        excludedFilter === 'week_date' &&
        row.categoryType !== 'week_date' &&
        row.categoryType !== 'both'
      ) {
        return false;
      }
      if (excludedFilter === 'net_sales' && row.categoryType !== 'net_sales') {
        return false;
      }
      if (q) {
        const hay = `${row.rowNumber} ${row.storeIdValue} ${row.weekValue} ${row.reason}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [validation.excludedRows, excludedFilter, excludedSearch]);

  if (!isOpen) return null;

  const weeklySheet =
    weeklyWorkbook.sheets.find((s) => s.name === weeklyWorkbook.selectedSheet) ??
    weeklyWorkbook.sheets[0];
  const storeSheet =
    storeWorkbook.sheets.find((s) => s.name === storeWorkbook.selectedSheet) ??
    storeWorkbook.sheets[0];

  const weeklyHeaders = weeklySheet?.headers ?? [];
  const storeHeaders = storeSheet?.headers ?? [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mapping-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 id="mapping-modal-title" className="text-lg font-semibold text-slate-900">
              Column Mapping & Data Validation
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {validation.weeklySalesRowsValid.toLocaleString()} valid rows ·{' '}
              {validation.matchedRecords.toLocaleString()} store-matched ·{' '}
              {validation.unmatchedRecords.toLocaleString()} unmatched
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            aria-label="Close validation modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {/* Validation Issues */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-slate-900">Validation Summary</h3>
            {validation.issues.length === 0 ? (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
                <span>All expected columns and store joins validated cleanly with zero warnings.</span>
              </div>
            ) : (
              <div className="space-y-2">
                {validation.issues.map((issue) => {
                  const style =
                    issue.severity === 'error'
                      ? 'border-red-200 bg-red-50 text-red-900'
                      : issue.severity === 'warning'
                        ? 'border-amber-200 bg-amber-50 text-amber-900'
                        : 'border-slate-200 bg-slate-50 text-slate-800';
                  const Icon =
                    issue.severity === 'error'
                      ? AlertCircle
                      : issue.severity === 'warning'
                        ? AlertTriangle
                        : Info;

                  return (
                    <div key={issue.id} className={`rounded-lg border px-4 py-3 text-xs ${style}`}>
                      <div className="flex items-start gap-2.5">
                        <Icon className="w-4 h-4 mt-0.5 shrink-0" />
                        <div className="space-y-0.5">
                          <p className="font-semibold">{issue.title}</p>
                          <p className="opacity-90 leading-relaxed">{issue.detail}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Week Coverage Audit */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Week Coverage Audit</h3>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {validation.weekCoverage.validNormalizedDistinctCount} distinct valid dashboard week
                  {validation.weekCoverage.validNormalizedDistinctCount === 1 ? '' : 's'} from{' '}
                  {validation.weekCoverage.rawNonBlankDistinctCount} distinct raw Week/Date value
                  {validation.weekCoverage.rawNonBlankDistinctCount === 1 ? '' : 's'} in{' '}
                  {weeklyWorkbook.fileName}
                </p>
              </div>
            </div>

            {validation.weekCoverage.missingOrExcludedWeeks.length === 0 &&
            validation.weekCoverage.mergedFormatWeeks.length === 0 ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-700 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
                <span>
                  Every non-blank raw Week/Date value parsed cleanly into a unique dashboard week.
                </span>
              </div>
            ) : (
              <div className="space-y-3">
                {validation.weekCoverage.missingOrExcludedWeeks.length > 0 && (
                  <div className="border border-amber-200 rounded-xl overflow-hidden">
                    <div className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 text-xs font-medium text-amber-900">
                      Raw Week/Date Values Missing from Dashboard (
                      {validation.weekCoverage.missingOrExcludedWeeks.length})
                    </div>
                    <div className="max-h-48 overflow-y-auto overflow-x-auto bg-white">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                          <tr>
                            <th className="py-2 px-4 font-medium">Original Date Value</th>
                            <th className="py-2 px-4 font-medium">Excel Row(s)</th>
                            <th className="py-2 px-4 font-medium">Store ID(s)</th>
                            <th className="py-2 px-4 font-medium">Why Excluded</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {validation.weekCoverage.missingOrExcludedWeeks.map((item) => {
                            const shownRows = item.rowNumbers.slice(0, 8).map((n) => `Row ${n}`).join(', ');
                            const moreRows =
                              item.rowNumbers.length > 8
                                ? ` (+${item.rowNumbers.length - 8} more)`
                                : '';
                            const shownStores = item.storeIds.slice(0, 5).join(', ');
                            const moreStores =
                              item.storeIds.length > 5
                                ? ` (+${item.storeIds.length - 5} more)`
                                : '';
                            return (
                              <tr key={item.rawWeekValue} className="hover:bg-slate-50/80">
                                <td className="py-2 px-4 font-mono font-medium text-red-700 whitespace-nowrap">
                                  {item.rawWeekValue}
                                </td>
                                <td className="py-2 px-4 font-mono text-slate-700 tabular-nums">
                                  {shownRows}
                                  {moreRows}
                                </td>
                                <td className="py-2 px-4 font-mono text-slate-700">
                                  {shownStores || '(Blank)'}
                                  {moreStores}
                                </td>
                                <td className="py-2 px-4 text-slate-700">{item.reason}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {validation.weekCoverage.mergedFormatWeeks.length > 0 && (
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-800">
                      Dashboard Weeks Combining Multiple Raw Date Formats (
                      {validation.weekCoverage.mergedFormatWeeks.length})
                    </div>
                    <div className="max-h-48 overflow-y-auto overflow-x-auto bg-white">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                          <tr>
                            <th className="py-2 px-4 font-medium w-36">Normalized Week</th>
                            <th className="py-2 px-4 font-medium">Original Raw Variants Found</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {validation.weekCoverage.mergedFormatWeeks.map((item) => (
                            <tr key={item.weekLabel} className="hover:bg-slate-50/80">
                              <td className="py-2 px-4 font-mono font-medium text-slate-900 whitespace-nowrap">
                                {item.weekLabel}
                              </td>
                              <td className="py-2 px-4 text-slate-700 space-y-1">
                                {item.rawVariants.map((v) => (
                                  <div key={v.rawValue} className="font-mono text-xs">
                                    <span className="text-slate-900 font-medium">"{v.rawValue}"</span>{' '}
                                    <span className="text-slate-500">
                                      ({v.rowCount} row{v.rowCount === 1 ? '' : 's'}, e.g. Row{' '}
                                      {v.sampleRowNumbers.slice(0, 4).join(', ')})
                                    </span>
                                  </div>
                                ))}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Excluded Rows Details */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Excluded Rows (Missing or Invalid Store ID / Week/Date / Net Sales)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {validation.excludedRows.length === 0
                    ? '0 rows excluded — all rows had valid Store ID, Week/Date, and Net Sales values.'
                    : `${validation.excludedRows.length.toLocaleString()} row(s) excluded from ${weeklyWorkbook.fileName}`}
                </p>
              </div>

              {validation.excludedRows.length > 0 && (
                <button
                  type="button"
                  onClick={() => exportExcludedRowsCSV(validation.excludedRows)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Excluded (.csv)</span>
                </button>
              )}
            </div>

            {validation.excludedRows.length > 0 && (
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1 p-0.5 bg-slate-200/70 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setExcludedFilter('all')}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        excludedFilter === 'all'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      All ({validation.excludedRows.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setExcludedFilter('store_id')}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        excludedFilter === 'store_id'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Store ID ({validation.missingStoreIdCells})
                    </button>
                    <button
                      type="button"
                      onClick={() => setExcludedFilter('week_date')}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        excludedFilter === 'week_date'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Week / Date ({validation.missingWeekCells})
                    </button>
                    {validation.missingNetSalesCells > 0 && (
                      <button
                        type="button"
                        onClick={() => setExcludedFilter('net_sales')}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          excludedFilter === 'net_sales'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Net Sales ({validation.missingNetSalesCells})
                      </button>
                    )}
                  </div>

                  {validation.excludedRows.length > 5 && (
                    <div className="relative w-full sm:w-56">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={excludedSearch}
                        onChange={(e) => setExcludedSearch(e.target.value)}
                        placeholder="Search row #, ID, date..."
                        className="w-full pl-8 pr-2.5 py-1 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                      />
                    </div>
                  )}
                </div>

                <div className="max-h-60 overflow-y-auto overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-white sticky top-0 border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="py-2 px-4 font-medium w-24">Row #</th>
                        <th className="py-2 px-4 font-medium w-36">Store ID</th>
                        <th className="py-2 px-4 font-medium w-44">Week / Date Value</th>
                        <th className="py-2 px-4 font-medium">Reason for Exclusion</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredExcludedRows.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-6 px-4 text-center text-slate-500">
                            No excluded rows match your current filter.
                          </td>
                        </tr>
                      ) : (
                        filteredExcludedRows.map((row) => (
                          <tr key={row.id} className="hover:bg-slate-50/80">
                            <td className="py-2 px-4 font-mono text-slate-700 tabular-nums whitespace-nowrap">
                              Row {row.rowNumber}
                            </td>
                            <td
                              className={`py-2 px-4 font-mono whitespace-nowrap ${
                                row.storeIdValue === '(Blank)'
                                  ? 'text-red-700 font-medium'
                                  : 'text-slate-800'
                              }`}
                            >
                              {row.storeIdValue}
                            </td>
                            <td
                              className={`py-2 px-4 font-mono whitespace-nowrap ${
                                row.categoryType === 'week_date' || row.categoryType === 'both'
                                  ? 'text-red-700 font-medium'
                                  : 'text-slate-800'
                              }`}
                            >
                              {row.weekValue}
                            </td>
                            <td className="py-2 px-4 text-slate-700">{row.reason}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Two-Column Mapping Controls */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Weekly Sales Mapping */}
            <div className="border border-slate-200 rounded-xl p-4 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">Weekly Retail Sales</h4>
                  <p className="text-xs text-slate-500 truncate max-w-[220px]">
                    {weeklyWorkbook.fileName}
                  </p>
                </div>
                {weeklyWorkbook.sheets.length > 1 && (
                  <select
                    value={weeklyWorkbook.selectedSheet}
                    onChange={(e) => onChangeWeeklySheet(e.target.value)}
                    className="text-xs border border-slate-200 rounded-md px-2 py-1 bg-slate-50 text-slate-800"
                  >
                    {weeklyWorkbook.sheets.map((s) => (
                      <option key={s.name} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="space-y-2.5">
                {WEEKLY_FIELD_LABELS.map(({ field, label, required }) => (
                  <div key={field} className="grid grid-cols-12 items-center gap-2">
                    <label className="col-span-5 text-xs font-medium text-slate-700">
                      {label}
                      {required && <span className="text-red-600 ml-0.5">*</span>}
                    </label>
                    <select
                      value={weeklyMapping[field] ?? ''}
                      onChange={(e) =>
                        onUpdateWeeklyMapping(field, e.target.value ? e.target.value : null)
                      }
                      className={`col-span-7 text-xs rounded-md border px-2.5 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 ${
                        required && !weeklyMapping[field]
                          ? 'border-red-300 text-red-900'
                          : 'border-slate-200 text-slate-800'
                      }`}
                    >
                      <option value="">— Not Mapped —</option>
                      {weeklyHeaders.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>

            {/* Store Master Mapping */}
            <div className="border border-slate-200 rounded-xl p-4 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">Store Master Reference</h4>
                  <p className="text-xs text-slate-500 truncate max-w-[220px]">
                    {storeWorkbook.fileName}
                  </p>
                </div>
                {storeWorkbook.sheets.length > 1 && (
                  <select
                    value={storeWorkbook.selectedSheet}
                    onChange={(e) => onChangeStoreSheet(e.target.value)}
                    className="text-xs border border-slate-200 rounded-md px-2 py-1 bg-slate-50 text-slate-800"
                  >
                    {storeWorkbook.sheets.map((s) => (
                      <option key={s.name} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="space-y-2.5">
                {STORE_FIELD_LABELS.map(({ field, label, required }) => (
                  <div key={field} className="grid grid-cols-12 items-center gap-2">
                    <label className="col-span-5 text-xs font-medium text-slate-700">
                      {label}
                      {required && <span className="text-red-600 ml-0.5">*</span>}
                    </label>
                    <select
                      value={storeMapping[field] ?? ''}
                      onChange={(e) =>
                        onUpdateStoreMapping(field, e.target.value ? e.target.value : null)
                      }
                      className={`col-span-7 text-xs rounded-md border px-2.5 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 ${
                        required && !storeMapping[field]
                          ? 'border-red-300 text-red-900'
                          : 'border-slate-200 text-slate-800'
                      }`}
                    >
                      <option value="">— Not Mapped —</option>
                      {storeHeaders.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            Apply & Return to Dashboard
          </button>
        </div>
      </div>
    </div>
  );
}
