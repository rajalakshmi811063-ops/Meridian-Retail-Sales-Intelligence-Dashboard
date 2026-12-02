import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, ChevronDown, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { ChartsSection } from './components/ChartsSection';
import { ColumnMappingModal } from './components/ColumnMappingModal';
import { DataExplorerTable } from './components/DataExplorerTable';
import { FileUploadPanel } from './components/FileUploadPanel';
import { FilterBar } from './components/FilterBar';
import { InsightsPanel } from './components/InsightsPanel';
import { KpiGrid } from './components/KpiGrid';
import type {
  FilterState,
  ParsedWorkbook,
  StoreMasterField,
  StoreMasterMapping,
  WeeklySalesField,
  WeeklySalesMapping,
} from './types/retail';
import {
  applyFilters,
  computeBusinessInsights,
  computeCategoryPerformance,
  computeKPIs,
  computeRegionSales,
  computeStockoutRisk,
  computeStoreLeaderboard,
  computeWeeklyTrend,
  extractFilterOptions,
} from './utils/analyticsEngine';
import {
  autoDetectStoreMasterMapping,
  autoDetectWeeklySalesMapping,
  buildMergedDataset,
  parseExcelFile,
} from './utils/excelParser';
import {
  exportFilteredCSV,
  exportFilteredExcelReport,
  exportInsightsBrief,
} from './utils/exportUtils';
import {
  createSampleExcelFiles,
  downloadSampleExcelTemplates,
} from './utils/sampleTemplates';

const EMPTY_FILTERS: FilterState = {
  weeks: [],
  regions: [],
  stores: [],
  cities: [],
  storeFormats: [],
  categories: [],
  searchQuery: '',
};

type ActiveView = 'overview' | 'ledger';

export default function App() {
  const [weeklyWorkbook, setWeeklyWorkbook] = useState<ParsedWorkbook | null>(null);
  const [storeWorkbook, setStoreWorkbook] = useState<ParsedWorkbook | null>(null);
  const [weeklyMapping, setWeeklyMapping] = useState<WeeklySalesMapping | null>(null);
  const [storeMapping, setStoreMapping] = useState<StoreMasterMapping | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);

  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
  const [activeView, setActiveView] = useState<ActiveView>('overview');
  const [mappingModalOpen, setMappingModalOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [exportMenuOpen]);

  const handleUploadWeekly = async (file: File, demo = false) => {
    setUploadError(null);
    setIsParsing(true);
    try {
      const parsed = await parseExcelFile(file);
      const sheet =
        parsed.sheets.find((s) => s.name === parsed.selectedSheet) ?? parsed.sheets[0];
      setWeeklyWorkbook(parsed);
      setWeeklyMapping(autoDetectWeeklySalesMapping(sheet.headers));
      setFilters(EMPTY_FILTERS);
      if (!demo) setIsDemoMode(false);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Unable to read the weekly sales Excel file.'
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleUploadStore = async (file: File, demo = false) => {
    setUploadError(null);
    setIsParsing(true);
    try {
      const parsed = await parseExcelFile(file);
      const sheet =
        parsed.sheets.find((s) => s.name === parsed.selectedSheet) ?? parsed.sheets[0];
      setStoreWorkbook(parsed);
      setStoreMapping(autoDetectStoreMasterMapping(sheet.headers));
      setFilters(EMPTY_FILTERS);
      if (!demo) setIsDemoMode(false);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Unable to read the store master Excel file.'
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleChangeWeeklySheet = (sheetName: string) => {
    if (!weeklyWorkbook) return;
    const sheet = weeklyWorkbook.sheets.find((s) => s.name === sheetName);
    if (!sheet) return;
    setWeeklyWorkbook({ ...weeklyWorkbook, selectedSheet: sheetName });
    setWeeklyMapping(autoDetectWeeklySalesMapping(sheet.headers));
    setFilters(EMPTY_FILTERS);
  };

  const handleChangeStoreSheet = (sheetName: string) => {
    if (!storeWorkbook) return;
    const sheet = storeWorkbook.sheets.find((s) => s.name === sheetName);
    if (!sheet) return;
    setStoreWorkbook({ ...storeWorkbook, selectedSheet: sheetName });
    setStoreMapping(autoDetectStoreMasterMapping(sheet.headers));
    setFilters(EMPTY_FILTERS);
  };

  const handleLoadSampleFiles = async () => {
    setUploadError(null);
    setIsParsing(true);
    try {
      const { weeklySalesFile, storeMasterFile } = createSampleExcelFiles();
      const [parsedWeekly, parsedStore] = await Promise.all([
        parseExcelFile(weeklySalesFile),
        parseExcelFile(storeMasterFile),
      ]);
      const wSheet =
        parsedWeekly.sheets.find((s) => s.name === parsedWeekly.selectedSheet) ??
        parsedWeekly.sheets[0];
      const sSheet =
        parsedStore.sheets.find((s) => s.name === parsedStore.selectedSheet) ??
        parsedStore.sheets[0];

      setWeeklyWorkbook(parsedWeekly);
      setStoreWorkbook(parsedStore);
      setWeeklyMapping(autoDetectWeeklySalesMapping(wSheet.headers));
      setStoreMapping(autoDetectStoreMasterMapping(sSheet.headers));
      setFilters(EMPTY_FILTERS);
      setIsDemoMode(true);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Failed to load sample Excel workbooks.'
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleClearFiles = () => {
    setWeeklyWorkbook(null);
    setStoreWorkbook(null);
    setWeeklyMapping(null);
    setStoreMapping(null);
    setIsDemoMode(false);
    setUploadError(null);
    setFilters(EMPTY_FILTERS);
    setActiveView('overview');
  };

  const handleUpdateWeeklyMapping = (field: WeeklySalesField, column: string | null) => {
    setWeeklyMapping((prev) => (prev ? { ...prev, [field]: column } : null));
  };

  const handleUpdateStoreMapping = (field: StoreMasterField, column: string | null) => {
    setStoreMapping((prev) => (prev ? { ...prev, [field]: column } : null));
  };

  const dataset = useMemo(() => {
    if (!weeklyWorkbook || !storeWorkbook || !weeklyMapping || !storeMapping) {
      return null;
    }
    return buildMergedDataset(weeklyWorkbook, storeWorkbook, weeklyMapping, storeMapping);
  }, [weeklyWorkbook, storeWorkbook, weeklyMapping, storeMapping]);

  const filterOptions = useMemo(() => {
    if (!dataset) return null;
    return extractFilterOptions(dataset.records, filters);
  }, [dataset, filters]);

  const filteredRecords = useMemo(() => {
    if (!dataset) return [];
    return applyFilters(dataset.records, filters);
  }, [dataset, filters]);

  const kpis = useMemo(() => computeKPIs(filteredRecords), [filteredRecords]);
  const weeklyTrend = useMemo(() => computeWeeklyTrend(filteredRecords), [filteredRecords]);
  const regionSales = useMemo(() => computeRegionSales(filteredRecords), [filteredRecords]);
  const categoryPerf = useMemo(
    () => computeCategoryPerformance(filteredRecords),
    [filteredRecords]
  );
  const storeLeaderboard = useMemo(
    () => computeStoreLeaderboard(filteredRecords),
    [filteredRecords]
  );
  const stockoutByCategory = useMemo(
    () => computeStockoutRisk(filteredRecords, 'category'),
    [filteredRecords]
  );
  const stockoutByStore = useMemo(
    () => computeStockoutRisk(filteredRecords, 'store'),
    [filteredRecords]
  );
  const insights = useMemo(() => computeBusinessInsights(filteredRecords), [filteredRecords]);

  const bothFilesReady = Boolean(dataset && filterOptions);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar: 3-zone contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveView('overview');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Meridian Retail
          </a>

          {/* Zone 2: Clean single-line navigation links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => setActiveView('overview')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'overview'
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => setActiveView('ledger')}
              disabled={!bothFilesReady}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                !bothFilesReady
                  ? 'border-transparent text-slate-300 cursor-not-allowed'
                  : activeView === 'ledger'
                    ? 'border-blue-700 text-slate-900 cursor-pointer'
                    : 'border-transparent hover:text-slate-900 cursor-pointer'
              }`}
            >
              Data Ledger
            </button>
            {bothFilesReady && (
              <>
                <a
                  href="#insights-section"
                  onClick={() => setActiveView('overview')}
                  className="py-1 border-b-2 border-transparent hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
                >
                  Insights
                </a>
                <button
                  type="button"
                  onClick={() => setMappingModalOpen(true)}
                  className="py-1 border-b-2 border-transparent hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Validation
                </button>
              </>
            )}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0" ref={exportMenuRef}>
            {bothFilesReady ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setExportMenuOpen((o) => !o)}
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Report</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>

                {exportMenuOpen && (
                  <div className="absolute right-0 mt-1.5 w-64 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-40">
                    <button
                      type="button"
                      onClick={() => {
                        exportFilteredExcelReport({
                          records: filteredRecords,
                          kpis,
                          insights,
                          regions: regionSales,
                          categories: categoryPerf,
                          stores: storeLeaderboard,
                          filters,
                        });
                        setExportMenuOpen(false);
                      }}
                      className="w-full text-left px-4 py-2.5 text-xs text-slate-700 hover:bg-slate-50 flex items-start gap-2.5 cursor-pointer"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-medium text-slate-900">Excel Workbook (.xlsx)</p>
                        <p className="text-slate-500 mt-0.5">
                          KPIs, Insights, Store/Region/Category tables & filtered data
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        exportFilteredCSV(filteredRecords);
                        setExportMenuOpen(false);
                      }}
                      className="w-full text-left px-4 py-2.5 text-xs text-slate-700 hover:bg-slate-50 flex items-start gap-2.5 cursor-pointer"
                    >
                      <Download className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-medium text-slate-900">Filtered Data (.csv)</p>
                        <p className="text-slate-500 mt-0.5">
                          {filteredRecords.length.toLocaleString()} filtered joined rows
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        exportInsightsBrief({ kpis, insights, filters });
                        setExportMenuOpen(false);
                      }}
                      className="w-full text-left px-4 py-2.5 text-xs text-slate-700 hover:bg-slate-50 flex items-start gap-2.5 cursor-pointer"
                    >
                      <FileText className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-medium text-slate-900">Insights Brief (.txt)</p>
                        <p className="text-slate-500 mt-0.5">
                          Executive summary of regions, targets & return alerts
                        </p>
                      </div>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={handleLoadSampleFiles}
                disabled={isParsing}
                className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                Load Sample Files
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="top" className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Upload / File Bar */}
        <FileUploadPanel
          weeklyWorkbook={weeklyWorkbook}
          storeWorkbook={storeWorkbook}
          validation={dataset?.validation ?? null}
          isDemoMode={isDemoMode}
          uploadError={uploadError}
          isParsing={isParsing}
          onUploadWeekly={(f) => handleUploadWeekly(f, false)}
          onUploadStore={(f) => handleUploadStore(f, false)}
          onChangeWeeklySheet={handleChangeWeeklySheet}
          onChangeStoreSheet={handleChangeStoreSheet}
          onClearFiles={handleClearFiles}
          onOpenMapping={() => setMappingModalOpen(true)}
          onDownloadTemplates={downloadSampleExcelTemplates}
          onLoadSampleFiles={handleLoadSampleFiles}
          compact={bothFilesReady}
        />

        {/* Mobile View Switcher when data is loaded */}
        {bothFilesReady && (
          <div className="flex md:hidden items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
            <button
              type="button"
              onClick={() => setActiveView('overview')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeView === 'overview'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => setActiveView('ledger')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeView === 'ledger'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              Data Ledger
            </button>
          </div>
        )}

        {/* Critical Validation Blocking State */}
        {bothFilesReady && dataset && !dataset.validation.isValid && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-red-900">
                  Required column mapping needs attention
                </h2>
                <p className="text-xs text-red-800 leading-relaxed">
                  One or more required columns (Store ID, Week, or Net Sales) could not be matched
                  automatically, or no valid sales rows were found. Map your columns to build the
                  dashboard.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMappingModalOpen(true)}
              className="px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              Fix Column Mapping
            </button>
          </div>
        )}

        {/* Active Dashboard */}
        {bothFilesReady && dataset && dataset.validation.isValid && filterOptions && (
          <>
            <FilterBar
              options={filterOptions}
              filters={filters}
              onChange={setFilters}
              totalRows={dataset.records.length}
              filteredRows={filteredRecords.length}
            />

            {activeView === 'overview' ? (
              <div className="space-y-8">
                <KpiGrid kpis={kpis} />

                <ChartsSection
                  weeklyTrend={weeklyTrend}
                  regionSales={regionSales}
                  categoryPerf={categoryPerf}
                  storeLeaderboard={storeLeaderboard}
                  stockoutByCategory={stockoutByCategory}
                  stockoutByStore={stockoutByStore}
                  hasTargetData={dataset.validation.hasTargetData}
                  hasReturnData={dataset.validation.hasReturnData}
                  hasStockoutData={dataset.validation.hasStockoutData}
                  stockoutMode={dataset.validation.stockoutMode}
                />

                <div id="insights-section">
                  <InsightsPanel
                    insights={insights}
                    hasTargetData={dataset.validation.hasTargetData}
                    hasReturnData={dataset.validation.hasReturnData}
                  />
                </div>
              </div>
            ) : (
              <DataExplorerTable records={filteredRecords} />
            )}
          </>
        )}
      </main>

      {/* Column Mapping & Validation Modal */}
      {weeklyWorkbook && storeWorkbook && weeklyMapping && storeMapping && dataset && (
        <ColumnMappingModal
          isOpen={mappingModalOpen}
          onClose={() => setMappingModalOpen(false)}
          weeklyWorkbook={weeklyWorkbook}
          storeWorkbook={storeWorkbook}
          weeklyMapping={weeklyMapping}
          storeMapping={storeMapping}
          validation={dataset.validation}
          onUpdateWeeklyMapping={handleUpdateWeeklyMapping}
          onUpdateStoreMapping={handleUpdateStoreMapping}
          onChangeWeeklySheet={handleChangeWeeklySheet}
          onChangeStoreSheet={handleChangeStoreSheet}
        />
      )}
    </div>
  );
}
