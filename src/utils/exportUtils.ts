import * as XLSX from 'xlsx';
import type {
  BusinessInsights,
  CategoryMetric,
  DashboardKPIs,
  ExcludedRowDetail,
  FilterState,
  MergedSalesRecord,
  RegionMetric,
  StoreMetric,
} from '../types/retail';
import { formatCurrency, formatPercent } from './analyticsEngine';

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getDateStamp(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function exportFilteredExcelReport(params: {
  records: MergedSalesRecord[];
  kpis: DashboardKPIs;
  insights: BusinessInsights;
  regions: RegionMetric[];
  categories: CategoryMetric[];
  stores: StoreMetric[];
  filters: FilterState;
}): void {
  const { records, kpis, insights, regions, categories, stores, filters } = params;
  const wb = XLSX.utils.book_new();

  // Sheet 1: KPIs & Business Insights
  const summaryRows: (string | number)[][] = [
    ['Meridian Retail — Filtered Sales Intelligence Report'],
    ['Generated On', new Date().toLocaleString()],
    ['Filtered Records', records.length],
    [''],
    ['Applied Filters'],
    ['Weeks', filters.weeks.length > 0 ? filters.weeks.join(', ') : 'All Weeks'],
    ['Regions', filters.regions.length > 0 ? filters.regions.join(', ') : 'All Regions'],
    ['Stores', filters.stores.length > 0 ? filters.stores.join(', ') : 'All Stores'],
    ['Cities', filters.cities.length > 0 ? filters.cities.join(', ') : 'All Cities'],
    ['Store Formats', filters.storeFormats.length > 0 ? filters.storeFormats.join(', ') : 'All Formats'],
    ['Product Categories', filters.categories.length > 0 ? filters.categories.join(', ') : 'All Categories'],
    [''],
    ['Executive KPIs', 'Value'],
    ['Net Sales', kpis.netSales],
    ['Target Sales', kpis.hasTargetData ? kpis.targetSales : 'N/A'],
    ['Target Achievement (%)', kpis.targetAchievementPct !== null ? Number(kpis.targetAchievementPct.toFixed(2)) : 'N/A'],
    ['Average Transaction Value', kpis.avgTransactionValue !== null ? Number(kpis.avgTransactionValue.toFixed(2)) : 'N/A'],
    ['Return Rate (%) [Returns / Net Sales]', kpis.returnRatePct !== null ? Number(kpis.returnRatePct.toFixed(2)) : 'N/A'],
    [`Discount Rate (%) [Discounts / ${kpis.discountDenominatorLabel}]`, kpis.discountRatePct !== null ? Number(kpis.discountRatePct.toFixed(2)) : 'N/A'],
    ['Conversion Rate (%) [Transactions / Visitors]', kpis.conversionRatePct !== null ? Number(kpis.conversionRatePct.toFixed(2)) : 'Conversion Rate: Not Available – Visitor Data Missing'],
    ['Total Transactions', kpis.hasTransactionData ? kpis.transactions : 'N/A'],
    ['Total Visitors', kpis.hasVisitorData ? kpis.visitors : 'Visitor Data Missing'],
    [''],
    ['Business Insights'],
    [
      'Best Region',
      insights.bestRegion
        ? `${insights.bestRegion.region} (${formatCurrency(insights.bestRegion.netSales)} | Achievement: ${formatPercent(insights.bestRegion.achievementPct)})`
        : 'N/A',
    ],
    [
      'Worst Region',
      insights.worstRegion
        ? `${insights.worstRegion.region} (${formatCurrency(insights.worstRegion.netSales)} | Achievement: ${formatPercent(insights.worstRegion.achievementPct)})`
        : 'N/A',
    ],
    ['Stores Missing Target Count', insights.storesMissingTargets.length],
    ['High Return Categories Count', insights.highReturnCategories.length],
  ];

  if (insights.storesMissingTargets.length > 0) {
    summaryRows.push([''], ['Stores Missing Targets', 'Region', 'Net Sales', 'Target Sales', 'Achievement %', 'Shortfall']);
    for (const s of insights.storesMissingTargets) {
      summaryRows.push([
        `${s.storeName} (${s.storeId})`,
        s.region,
        Number(s.netSales.toFixed(2)),
        Number(s.targetSales.toFixed(2)),
        s.achievementPct !== null ? Number(s.achievementPct.toFixed(2)) : 'N/A',
        s.variance !== null ? Number(s.variance.toFixed(2)) : 'N/A',
      ]);
    }
  }

  if (insights.highReturnCategories.length > 0) {
    summaryRows.push([''], ['Categories with High Return Rates', 'Return Rate %', 'vs Network Avg (pp)', 'Returns Amount', 'Net Sales']);
    for (const c of insights.highReturnCategories) {
      summaryRows.push([
        c.category,
        c.returnRatePct !== null ? Number(c.returnRatePct.toFixed(2)) : 'N/A',
        Number(c.deltaVsAvgPct.toFixed(2)),
        Number(c.returnsAmount.toFixed(2)),
        Number(c.netSales.toFixed(2)),
      ]);
    }
  }

  const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, summarySheet, 'Summary & Insights');

  // Sheet 2: Store Leaderboard
  const storeRows = stores.map((s) => ({
    Rank: s.rank,
    'Store ID': s.storeId,
    'Store Name': s.storeName,
    Region: s.region,
    City: s.city,
    Format: s.storeFormat,
    'Net Sales': Number(s.netSales.toFixed(2)),
    'Target Sales': s.targetSales > 0 ? Number(s.targetSales.toFixed(2)) : null,
    'Achievement (%)': s.achievementPct !== null ? Number(s.achievementPct.toFixed(2)) : null,
    Variance: s.variance !== null ? Number(s.variance.toFixed(2)) : null,
    Transactions: s.transactions || null,
    ATV: s.atv !== null ? Number(s.atv.toFixed(2)) : null,
    'Return Rate (%)': s.returnRatePct !== null ? Number(s.returnRatePct.toFixed(2)) : null,
    'Discount Rate (%)': s.discountRatePct !== null ? Number(s.discountRatePct.toFixed(2)) : null,
    'Stockout Risk Level': s.stockoutLevel,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(storeRows), 'Store Leaderboard');

  // Sheet 3: Regional Performance
  const regionRows = regions.map((r) => ({
    Region: r.region,
    Stores: r.storeCount,
    'Net Sales': Number(r.netSales.toFixed(2)),
    'Share (%)': Number(r.sharePct.toFixed(2)),
    'Target Sales': r.targetSales > 0 ? Number(r.targetSales.toFixed(2)) : null,
    'Achievement (%)': r.achievementPct !== null ? Number(r.achievementPct.toFixed(2)) : null,
    'Return Rate (%)': r.returnRatePct !== null ? Number(r.returnRatePct.toFixed(2)) : null,
    'Discount Rate (%)': r.discountRatePct !== null ? Number(r.discountRatePct.toFixed(2)) : null,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(regionRows), 'Regional Performance');

  // Sheet 4: Category Performance
  const categoryRows = categories.map((c) => ({
    Category: c.category,
    'Net Sales': Number(c.netSales.toFixed(2)),
    'Share (%)': Number(c.sharePct.toFixed(2)),
    'Target Sales': c.targetSales > 0 ? Number(c.targetSales.toFixed(2)) : null,
    'Achievement (%)': c.achievementPct !== null ? Number(c.achievementPct.toFixed(2)) : null,
    'Returns Amount': Number(c.returnsAmount.toFixed(2)),
    'Return Rate (%)': c.returnRatePct !== null ? Number(c.returnRatePct.toFixed(2)) : null,
    'Discount Rate (%)': c.discountRatePct !== null ? Number(c.discountRatePct.toFixed(2)) : null,
    'Stockout Risk': c.stockoutLevel,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(categoryRows), 'Category Performance');

  // Sheet 5: Filtered Detail Rows
  const detailRows = records.map((r) => ({
    Week: r.weekLabel,
    'Store ID': r.storeId,
    'Store Name': r.storeName,
    Region: r.region,
    City: r.city,
    Format: r.storeFormat,
    Category: r.category,
    'Net Sales': Number(r.netSales.toFixed(2)),
    'Gross Sales': r.grossSales !== null ? Number(r.grossSales.toFixed(2)) : null,
    'Target Sales': r.targetSales !== null ? Number(r.targetSales.toFixed(2)) : null,
    Transactions: r.transactions,
    Visitors: r.visitors,
    Returns: r.returns !== null ? Number(r.returns.toFixed(2)) : null,
    Discounts: r.discounts !== null ? Number(r.discounts.toFixed(2)) : null,
    'Stockout Score': r.stockoutScore !== null ? Number(r.stockoutScore.toFixed(1)) : null,
    'Stockout Level': r.stockoutLevel,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(detailRows), 'Filtered Data');

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerDownload(blob, `retail_intelligence_report_${getDateStamp()}.xlsx`);
}

export function exportFilteredCSV(records: MergedSalesRecord[]): void {
  const detailRows = records.map((r) => ({
    Week: r.weekLabel,
    Store_ID: r.storeId,
    Store_Name: r.storeName,
    Region: r.region,
    City: r.city,
    Store_Format: r.storeFormat,
    Category: r.category,
    Net_Sales: Number(r.netSales.toFixed(2)),
    Gross_Sales: r.grossSales !== null ? Number(r.grossSales.toFixed(2)) : '',
    Target_Sales: r.targetSales !== null ? Number(r.targetSales.toFixed(2)) : '',
    Transactions: r.transactions ?? '',
    Visitors: r.visitors ?? '',
    Returns: r.returns !== null ? Number(r.returns.toFixed(2)) : '',
    Discounts: r.discounts !== null ? Number(r.discounts.toFixed(2)) : '',
    Stockout_Score: r.stockoutScore !== null ? Number(r.stockoutScore.toFixed(1)) : '',
    Stockout_Level: r.stockoutLevel,
  }));

  const ws = XLSX.utils.json_to_sheet(detailRows);
  const csv = XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `retail_filtered_data_${getDateStamp()}.csv`);
}

export function exportInsightsBrief(params: {
  kpis: DashboardKPIs;
  insights: BusinessInsights;
  filters: FilterState;
}): void {
  const { kpis, insights, filters } = params;
  const lines: string[] = [
    'MERIDIAN RETAIL — BUSINESS INSIGHTS BRIEF',
    `Generated: ${new Date().toLocaleString()}`,
    `Scope: ${kpis.recordCount} records across ${kpis.storeCount} stores and ${kpis.weekCount} week(s)`,
    `Active Filters: Weeks=[${filters.weeks.join(', ') || 'All'}], Regions=[${filters.regions.join(', ') || 'All'}], Stores=[${filters.stores.join(', ') || 'All'}], Cities=[${filters.cities.join(', ') || 'All'}], Formats=[${filters.storeFormats.join(', ') || 'All'}], Categories=[${filters.categories.join(', ') || 'All'}]`,
    '',
    '1. KEY PERFORMANCE INDICATORS',
    `   - Net Sales: ${formatCurrency(kpis.netSales)}`,
    `   - Target Achievement: ${formatPercent(kpis.targetAchievementPct)} (Target: ${formatCurrency(kpis.targetSales)})`,
    `   - Average Transaction Value: ${formatCurrency(kpis.avgTransactionValue)}`,
    `   - Return Rate: ${formatPercent(kpis.returnRatePct)} (${formatCurrency(kpis.returnsAmount)} / Net Sales)`,
    `   - Discount Rate: ${formatPercent(kpis.discountRatePct)} (${formatCurrency(kpis.discountsAmount)} / ${kpis.discountDenominatorLabel})`,
    `   - Conversion Rate: ${kpis.conversionRatePct !== null ? `${formatPercent(kpis.conversionRatePct)} (${kpis.transactions.toLocaleString()} txns / ${kpis.visitors.toLocaleString()} visitors)` : 'Conversion Rate: Not Available – Visitor Data Missing'}`,
    '',
    '2. REGIONAL PERFORMANCE',
    `   - Best Performing Region: ${
      insights.bestRegion
        ? `${insights.bestRegion.region} — ${formatCurrency(insights.bestRegion.netSales)} (${formatPercent(insights.bestRegion.achievementPct)} of target)`
        : 'N/A'
    }`,
    `   - Lowest Performing Region: ${
      insights.worstRegion
        ? `${insights.worstRegion.region} — ${formatCurrency(insights.worstRegion.netSales)} (${formatPercent(insights.worstRegion.achievementPct)} of target)`
        : 'N/A'
    }`,
    '',
    `3. STORES MISSING TARGETS (${insights.storesMissingTargets.length} of ${insights.totalTargetedStores})`,
    ...(insights.storesMissingTargets.length > 0
      ? insights.storesMissingTargets.map(
          (s) =>
            `   - ${s.storeName} (${s.storeId}, ${s.region}): ${formatPercent(s.achievementPct)} achieved | Shortfall ${formatCurrency(Math.abs(s.variance ?? 0))}`
        )
      : ['   - All stores in the current filter scope met or exceeded target.']),
    '',
    `4. CATEGORIES WITH HIGH RETURN RATES (${insights.highReturnCategories.length})`,
    ...(insights.highReturnCategories.length > 0
      ? insights.highReturnCategories.map(
          (c) =>
            `   - ${c.category}: ${formatPercent(c.returnRatePct)} (+${c.deltaVsAvgPct.toFixed(1)} pp vs network avg) | Returns: ${formatCurrency(c.returnsAmount)}`
        )
      : ['   - No categories exceed the network average return threshold.']),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8;' });
  triggerDownload(blob, `retail_insights_brief_${getDateStamp()}.txt`);
}

export function exportExcludedRowsCSV(excludedRows: ExcludedRowDetail[]): void {
  const rows = excludedRows.map((r) => ({
    Excel_Row_Number: r.rowNumber,
    Store_ID: r.storeIdValue,
    Week_Date_Value: r.weekValue,
    Reason_For_Exclusion: r.reason,
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `excluded_validation_rows_${getDateStamp()}.csv`);
}
