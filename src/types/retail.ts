export type RawRow = Record<string, unknown>;

export interface ParsedSheet {
  name: string;
  headers: string[];
  rows: RawRow[];
  rowNumbers: number[];
}

export interface ParsedWorkbook {
  fileName: string;
  fileSize: number;
  sheets: ParsedSheet[];
  selectedSheet: string;
  uploadedAt: number;
}

export type WeeklySalesField =
  | 'storeId'
  | 'week'
  | 'category'
  | 'netSales'
  | 'grossSales'
  | 'targetSales'
  | 'transactions'
  | 'visitors'
  | 'avgTransactionValue'
  | 'returns'
  | 'returnRate'
  | 'discounts'
  | 'discountRate'
  | 'stockoutRisk'
  | 'stockoutRate'
  | 'stockoutsCount'
  | 'daysOfSupply'
  | 'unitsSold';

export type StoreMasterField =
  | 'storeId'
  | 'storeName'
  | 'region'
  | 'city'
  | 'storeFormat'
  | 'weeklyTarget';

export type WeeklySalesMapping = Record<WeeklySalesField, string | null>;
export type StoreMasterMapping = Record<StoreMasterField, string | null>;

export type ValidationSeverity = 'error' | 'warning' | 'info';

export interface ValidationIssue {
  id: string;
  source: 'weekly_sales' | 'store_master' | 'join';
  severity: ValidationSeverity;
  title: string;
  detail: string;
  affectedCount?: number;
}

export interface ExcludedRowDetail {
  id: string;
  rowNumber: number;
  storeIdValue: string;
  weekValue: string;
  reason: string;
  categoryType: 'store_id' | 'week_date' | 'both' | 'net_sales';
}

export interface MissingWeekAuditItem {
  rawWeekValue: string;
  normalizedLabel: string | null;
  rowCount: number;
  rowNumbers: number[];
  storeIds: string[];
  reasonCategory: 'invalid_date' | 'missing_store_id' | 'missing_net_sales' | 'multiple';
  reason: string;
}

export interface MergedWeekFormatItem {
  weekLabel: string;
  rawVariants: { rawValue: string; rowCount: number; sampleRowNumbers: number[] }[];
}

export interface WeekCoverageAudit {
  rawNonBlankDistinctCount: number;
  validNormalizedDistinctCount: number;
  missingOrExcludedWeeks: MissingWeekAuditItem[];
  mergedFormatWeeks: MergedWeekFormatItem[];
}

export interface DatasetValidationSummary {
  isValid: boolean;
  weeklySalesRowsRaw: number;
  weeklySalesRowsValid: number;
  storeMasterRowsRaw: number;
  storeMasterRowsValid: number;
  matchedRecords: number;
  unmatchedRecords: number;
  unmatchedStoreIds: string[];
  invalidNumericCells: number;
  missingWeekCells: number;
  missingStoreIdCells: number;
  missingNetSalesCells: number;
  excludedRows: ExcludedRowDetail[];
  weekCoverage: WeekCoverageAudit;
  hasTargetData: boolean;
  hasGrossSalesData: boolean;
  hasTransactionData: boolean;
  hasVisitorData: boolean;
  hasReturnData: boolean;
  hasDiscountData: boolean;
  hasStockoutData: boolean;
  stockoutMode: 'rate' | 'count' | 'days_of_supply' | 'label' | 'none';
  issues: ValidationIssue[];
}

export type StockoutLevel = 'High' | 'Medium' | 'Low' | 'Unknown';

export interface MergedSalesRecord {
  id: string;
  rowIndex: number;
  storeId: string;
  storeName: string;
  region: string;
  city: string;
  storeFormat: string;
  storeMatched: boolean;
  weekLabel: string;
  weekSortKey: string;
  category: string;
  netSales: number;
  grossSales: number | null;
  targetSales: number | null;
  transactions: number | null;
  visitors: number | null;
  returns: number | null;
  discounts: number | null;
  unitsSold: number | null;
  stockoutScore: number | null; // Normalized 0-100 risk score
  stockoutRatePct: number | null; // Direct percentage if available
  stockoutsCount: number | null;
  daysOfSupply: number | null;
  stockoutLevel: StockoutLevel;
  hasCoercedFields: boolean;
}

export interface FilterState {
  weeks: string[];
  regions: string[];
  stores: string[];
  cities: string[];
  storeFormats: string[];
  categories: string[];
  searchQuery: string;
}

export interface DashboardKPIs {
  netSales: number;
  grossSales: number | null;
  hasGrossSalesData: boolean;
  targetSales: number;
  hasTargetData: boolean;
  targetAchievementPct: number | null;
  targetVariance: number | null;
  transactions: number;
  hasTransactionData: boolean;
  visitors: number;
  hasVisitorData: boolean;
  conversionRatePct: number | null;
  avgTransactionValue: number | null;
  returnsAmount: number;
  hasReturnData: boolean;
  returnRatePct: number | null;
  discountsAmount: number;
  hasDiscountData: boolean;
  discountRatePct: number | null;
  discountDenominatorLabel: 'Gross Sales' | 'Net Sales';
  recordCount: number;
  storeCount: number;
  weekCount: number;
  latestWeekDeltaPct: number | null;
  latestWeekLabel: string | null;
  previousWeekLabel: string | null;
}

export interface WeeklyTrendPoint {
  weekLabel: string;
  weekSortKey: string;
  netSales: number;
  targetSales: number;
  achievementPct: number | null;
  transactions: number;
  atv: number | null;
  returnRatePct: number | null;
  discountRatePct: number | null;
}

export interface RegionMetric {
  region: string;
  netSales: number;
  targetSales: number;
  achievementPct: number | null;
  variance: number | null;
  returnRatePct: number | null;
  discountRatePct: number | null;
  atv: number | null;
  storeCount: number;
  sharePct: number;
}

export interface CategoryMetric {
  category: string;
  netSales: number;
  targetSales: number;
  achievementPct: number | null;
  returnsAmount: number;
  returnRatePct: number | null;
  discountRatePct: number | null;
  atv: number | null;
  avgStockoutScore: number | null;
  stockoutLevel: StockoutLevel;
  sharePct: number;
}

export interface StoreMetric {
  storeId: string;
  storeName: string;
  region: string;
  city: string;
  storeFormat: string;
  storeMatched: boolean;
  netSales: number;
  targetSales: number;
  achievementPct: number | null;
  variance: number | null;
  transactions: number;
  atv: number | null;
  returnRatePct: number | null;
  discountRatePct: number | null;
  avgStockoutScore: number | null;
  stockoutLevel: StockoutLevel;
  rank: number;
}

export interface StockoutRiskItem {
  id: string;
  label: string;
  sublabel: string;
  groupType: 'category' | 'store';
  riskScore: number; // 0-100
  riskLevel: StockoutLevel;
  netSalesAtRisk: number;
  stockoutRatePct: number | null;
  stockoutsCount: number | null;
  daysOfSupply: number | null;
  affectedRecords: number;
}

export interface BusinessInsights {
  bestRegion: RegionMetric | null;
  worstRegion: RegionMetric | null;
  regionSpreadPct: number | null;
  storesMissingTargets: StoreMetric[];
  totalTargetedStores: number;
  highReturnCategories: (CategoryMetric & { deltaVsAvgPct: number })[];
  networkAvgReturnRatePct: number | null;
  highStockoutItems: StockoutRiskItem[];
}
