import type {
  BusinessInsights,
  CategoryMetric,
  DashboardKPIs,
  FilterState,
  MergedSalesRecord,
  RegionMetric,
  StockoutLevel,
  StockoutRiskItem,
  StoreMetric,
  WeeklyTrendPoint,
} from '../types/retail';

export function formatCurrency(value: number | null, compact = false): string {
  if (value === null || !Number.isFinite(value)) return 'N/A';
  if (compact) {
    const abs = Math.abs(value);
    if (abs >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(2)}B`;
    if (abs >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
    if (abs >= 10_000) return `$${(value / 1_000).toFixed(1)}K`;
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: Math.abs(value) >= 1000 ? 0 : 2,
  }).format(value);
}

export function formatPercent(value: number | null, decimals = 1): string {
  if (value === null || !Number.isFinite(value)) return 'N/A';
  return `${value.toFixed(decimals)}%`;
}

export function formatNumber(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return 'N/A';
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(value);
}

export interface FilterOptions {
  weeks: { label: string; sortKey: string }[];
  regions: string[];
  stores: { id: string; name: string }[];
  cities: string[];
  storeFormats: string[];
  categories: string[];
}

export function extractFilterOptions(
  records: MergedSalesRecord[],
  filters?: FilterState
): FilterOptions {
  const weekMap = new Map<string, string>();
  const regionSet = new Set<string>();
  const storeMap = new Map<string, string>();
  const citySet = new Set<string>();
  const formatSet = new Set<string>();
  const categorySet = new Set<string>();

  const matchesExcept = (
    r: MergedSalesRecord,
    skip: keyof Omit<FilterState, 'searchQuery'>
  ): boolean => {
    if (!filters) return true;
    if (skip !== 'weeks' && filters.weeks.length > 0 && !filters.weeks.includes(r.weekLabel))
      return false;
    if (skip !== 'regions' && filters.regions.length > 0 && !filters.regions.includes(r.region))
      return false;
    if (skip !== 'stores' && filters.stores.length > 0 && !filters.stores.includes(r.storeId))
      return false;
    if (skip !== 'cities' && filters.cities.length > 0 && !filters.cities.includes(r.city))
      return false;
    if (
      skip !== 'storeFormats' &&
      filters.storeFormats.length > 0 &&
      !filters.storeFormats.includes(r.storeFormat)
    )
      return false;
    if (
      skip !== 'categories' &&
      filters.categories.length > 0 &&
      !filters.categories.includes(r.category)
    )
      return false;
    return true;
  };

  for (const r of records) {
    if (matchesExcept(r, 'weeks') || filters?.weeks.includes(r.weekLabel)) {
      if (!weekMap.has(r.weekLabel)) weekMap.set(r.weekLabel, r.weekSortKey);
    }
    if (matchesExcept(r, 'regions') || filters?.regions.includes(r.region)) {
      regionSet.add(r.region);
    }
    if (matchesExcept(r, 'stores') || filters?.stores.includes(r.storeId)) {
      if (!storeMap.has(r.storeId)) storeMap.set(r.storeId, r.storeName);
    }
    if (matchesExcept(r, 'cities') || filters?.cities.includes(r.city)) {
      citySet.add(r.city);
    }
    if (matchesExcept(r, 'storeFormats') || filters?.storeFormats.includes(r.storeFormat)) {
      formatSet.add(r.storeFormat);
    }
    if (matchesExcept(r, 'categories') || filters?.categories.includes(r.category)) {
      categorySet.add(r.category);
    }
  }

  const weeks = Array.from(weekMap.entries())
    .map(([label, sortKey]) => ({ label, sortKey }))
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey));

  const stores = Array.from(storeMap.entries())
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    weeks,
    regions: Array.from(regionSet).sort((a, b) => a.localeCompare(b)),
    stores,
    cities: Array.from(citySet).sort((a, b) => a.localeCompare(b)),
    storeFormats: Array.from(formatSet).sort((a, b) => a.localeCompare(b)),
    categories: Array.from(categorySet).sort((a, b) => a.localeCompare(b)),
  };
}

export function applyFilters(records: MergedSalesRecord[], filters: FilterState): MergedSalesRecord[] {
  const query = filters.searchQuery.trim().toLowerCase();

  return records.filter((r) => {
    if (filters.weeks.length > 0 && !filters.weeks.includes(r.weekLabel)) return false;
    if (filters.regions.length > 0 && !filters.regions.includes(r.region)) return false;
    if (filters.stores.length > 0 && !filters.stores.includes(r.storeId)) return false;
    if (filters.cities.length > 0 && !filters.cities.includes(r.city)) return false;
    if (filters.storeFormats.length > 0 && !filters.storeFormats.includes(r.storeFormat)) return false;
    if (filters.categories.length > 0 && !filters.categories.includes(r.category)) return false;

    if (query) {
      const hay = `${r.storeId} ${r.storeName} ${r.region} ${r.city} ${r.storeFormat} ${r.category} ${r.weekLabel}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }

    return true;
  });
}

function classifyScore(score: number | null): StockoutLevel {
  if (score === null || !Number.isFinite(score)) return 'Unknown';
  if (score >= 60) return 'High';
  if (score >= 30) return 'Medium';
  return 'Low';
}

function getWeekFormatKind(sortKey: string): 'date' | 'iso_week' | 'week_num' {
  if (/^\d{4}-\d{2}-\d{2}$/.test(sortKey)) return 'date';
  if (/^\d{4}-W\d{2}$/.test(sortKey)) return 'iso_week';
  return 'week_num';
}

export function computeKPIs(records: MergedSalesRecord[]): DashboardKPIs {
  let netSales = 0;
  let grossSalesTotal = 0;
  let hasGrossSalesData = false;

  let targetSales = 0;
  let hasTargetData = false;

  let transactions = 0;
  let hasTransactionData = false;

  let visitors = 0;
  let hasVisitorData = false;

  let returnsAmount = 0;
  let hasReturnData = false;

  let discountsAmount = 0;
  let discountGrossBase = 0;
  let hasDiscountData = false;

  const storeSet = new Set<string>();
  const weekSalesMap = new Map<
    string,
    { sortKey: string; label: string; sales: number; stores: Set<string>; rowCount: number }
  >();

  for (const r of records) {
    netSales += r.netSales;
    storeSet.add(r.storeId);

    if (r.grossSales !== null) {
      hasGrossSalesData = true;
      grossSalesTotal += r.grossSales;
    }

    const wk = weekSalesMap.get(r.weekLabel);
    if (wk) {
      wk.sales += r.netSales;
      wk.stores.add(r.storeId);
      wk.rowCount += 1;
    } else {
      weekSalesMap.set(r.weekLabel, {
        sortKey: r.weekSortKey,
        label: r.weekLabel,
        sales: r.netSales,
        stores: new Set([r.storeId]),
        rowCount: 1,
      });
    }

    if (r.targetSales !== null && r.targetSales > 0) {
      hasTargetData = true;
      targetSales += r.targetSales;
    }

    if (r.transactions !== null && r.transactions > 0) {
      hasTransactionData = true;
      transactions += r.transactions;
    }

    if (r.visitors !== null && r.visitors >= 0) {
      hasVisitorData = true;
      visitors += r.visitors;
    }

    if (r.returns !== null) {
      hasReturnData = true;
      returnsAmount += r.returns;
    }

    if (r.discounts !== null) {
      hasDiscountData = true;
      discountsAmount += r.discounts;
      if (r.grossSales !== null && r.grossSales > 0) {
        discountGrossBase += r.grossSales;
      }
    }
  }

  // Exact verified KPI formulas:
  // Target Achievement = Total Net Sales / Total Target Sales * 100
  const targetAchievementPct =
    hasTargetData && targetSales > 0 ? (netSales / targetSales) * 100 : null;
  const targetVariance = hasTargetData ? netSales - targetSales : null;

  // Average Transaction Value = Total Net Sales / Total Transactions
  const avgTransactionValue =
    hasTransactionData && transactions > 0 ? netSales / transactions : null;

  // Conversion Rate = Total Transactions / Total Visitors * 100 (only when valid visitor denominator exists)
  const conversionRatePct =
    hasVisitorData && hasTransactionData && visitors > 0
      ? (transactions / visitors) * 100
      : null;

  // Return Rate = Total Return Amount / Total Net Sales * 100
  const returnRatePct =
    hasReturnData && netSales > 0 ? (returnsAmount / netSales) * 100 : null;

  // Discount Rate = Total Discount Amount / Total Gross Sales * 100 (when gross_sales is present in dataset)
  // or Total Discount Amount / Total Net Sales * 100 (when gross_sales is not in dataset)
  const useGrossForDiscounts = hasGrossSalesData && discountGrossBase > 0;
  const discountDenominator = useGrossForDiscounts ? discountGrossBase : netSales;
  const discountDenominatorLabel: 'Gross Sales' | 'Net Sales' = useGrossForDiscounts
    ? 'Gross Sales'
    : 'Net Sales';
  const discountRatePct =
    hasDiscountData && discountDenominator > 0
      ? (discountsAmount / discountDenominator) * 100
      : null;

  // Week-over-week comparison ONLY when a valid, comparable prior-week baseline exists
  const sortedWeeks = Array.from(weekSalesMap.values()).sort((a, b) =>
    a.sortKey.localeCompare(b.sortKey)
  );
  let latestWeekDeltaPct: number | null = null;
  let latestWeekLabel: string | null = null;
  let previousWeekLabel: string | null = null;

  if (sortedWeeks.length >= 2) {
    const latest = sortedWeeks[sortedWeeks.length - 1];
    const prev = sortedWeeks[sortedWeeks.length - 2];
    const sameFormatFamily =
      getWeekFormatKind(latest.sortKey) === getWeekFormatKind(prev.sortKey);
    let overlappingStores = 0;
    for (const sid of prev.stores) {
      if (latest.stores.has(sid)) overlappingStores++;
    }
    const hasComparableStoreCoverage =
      prev.stores.size > 0 &&
      latest.stores.size >= Math.ceil(prev.stores.size * 0.9) &&
      overlappingStores >= Math.ceil(prev.stores.size * 0.9);
    const hasComparableRowCoverage =
      prev.rowCount > 0 && latest.rowCount >= Math.ceil(prev.rowCount * 0.9);

    if (
      sameFormatFamily &&
      prev.sales > 0 &&
      hasComparableStoreCoverage &&
      hasComparableRowCoverage
    ) {
      latestWeekLabel = latest.label;
      previousWeekLabel = prev.label;
      latestWeekDeltaPct = ((latest.sales - prev.sales) / prev.sales) * 100;
    }
  } else if (sortedWeeks.length === 1) {
    latestWeekLabel = sortedWeeks[0].label;
  }

  return {
    netSales,
    grossSales: hasGrossSalesData ? grossSalesTotal : null,
    hasGrossSalesData,
    targetSales,
    hasTargetData,
    targetAchievementPct,
    targetVariance,
    transactions,
    hasTransactionData,
    visitors,
    hasVisitorData,
    conversionRatePct,
    avgTransactionValue,
    returnsAmount,
    hasReturnData,
    returnRatePct,
    discountsAmount,
    hasDiscountData,
    discountRatePct,
    discountDenominatorLabel,
    recordCount: records.length,
    storeCount: storeSet.size,
    weekCount: sortedWeeks.length,
    latestWeekDeltaPct,
    latestWeekLabel,
    previousWeekLabel,
  };
}

export function computeWeeklyTrend(records: MergedSalesRecord[]): WeeklyTrendPoint[] {
  const map = new Map<
    string,
    {
      weekLabel: string;
      weekSortKey: string;
      netSales: number;
      targetSales: number;
      hasTarget: boolean;
      transactions: number;
      returns: number;
      hasReturn: boolean;
      discounts: number;
      discountGrossBase: number;
      hasGross: boolean;
      hasDiscount: boolean;
    }
  >();

  for (const r of records) {
    let entry = map.get(r.weekLabel);
    if (!entry) {
      entry = {
        weekLabel: r.weekLabel,
        weekSortKey: r.weekSortKey,
        netSales: 0,
        targetSales: 0,
        hasTarget: false,
        transactions: 0,
        returns: 0,
        hasReturn: false,
        discounts: 0,
        discountGrossBase: 0,
        hasGross: false,
        hasDiscount: false,
      };
      map.set(r.weekLabel, entry);
    }

    entry.netSales += r.netSales;
    if (r.targetSales !== null && r.targetSales > 0) {
      entry.hasTarget = true;
      entry.targetSales += r.targetSales;
    }
    if (r.transactions !== null && r.transactions > 0) {
      entry.transactions += r.transactions;
    }
    if (r.returns !== null) {
      entry.hasReturn = true;
      entry.returns += r.returns;
    }
    if (r.discounts !== null) {
      entry.hasDiscount = true;
      entry.discounts += r.discounts;
      if (r.grossSales !== null && r.grossSales > 0) {
        entry.hasGross = true;
        entry.discountGrossBase += r.grossSales;
      }
    }
  }

  return Array.from(map.values())
    .sort((a, b) => a.weekSortKey.localeCompare(b.weekSortKey))
    .map((e) => {
      const discountBase =
        e.hasGross && e.discountGrossBase > 0 ? e.discountGrossBase : e.netSales;
      return {
        weekLabel: e.weekLabel,
        weekSortKey: e.weekSortKey,
        netSales: e.netSales,
        targetSales: e.targetSales,
        achievementPct: e.hasTarget && e.targetSales > 0 ? (e.netSales / e.targetSales) * 100 : null,
        transactions: e.transactions,
        atv: e.transactions > 0 ? e.netSales / e.transactions : null,
        returnRatePct: e.hasReturn && e.netSales > 0 ? (e.returns / e.netSales) * 100 : null,
        discountRatePct:
          e.hasDiscount && discountBase > 0 ? (e.discounts / discountBase) * 100 : null,
      };
    });
}

export function computeRegionSales(records: MergedSalesRecord[]): RegionMetric[] {
  const totalNet = records.reduce((sum, r) => sum + r.netSales, 0);
  const map = new Map<
    string,
    {
      region: string;
      netSales: number;
      targetSales: number;
      hasTarget: boolean;
      transactions: number;
      returns: number;
      hasReturn: boolean;
      discounts: number;
      discountGrossBase: number;
      hasGross: boolean;
      hasDiscount: boolean;
      stores: Set<string>;
    }
  >();

  for (const r of records) {
    let entry = map.get(r.region);
    if (!entry) {
      entry = {
        region: r.region,
        netSales: 0,
        targetSales: 0,
        hasTarget: false,
        transactions: 0,
        returns: 0,
        hasReturn: false,
        discounts: 0,
        discountGrossBase: 0,
        hasGross: false,
        hasDiscount: false,
        stores: new Set(),
      };
      map.set(r.region, entry);
    }
    entry.netSales += r.netSales;
    entry.stores.add(r.storeId);
    if (r.targetSales !== null && r.targetSales > 0) {
      entry.hasTarget = true;
      entry.targetSales += r.targetSales;
    }
    if (r.transactions !== null && r.transactions > 0) {
      entry.transactions += r.transactions;
    }
    if (r.returns !== null) {
      entry.hasReturn = true;
      entry.returns += r.returns;
    }
    if (r.discounts !== null) {
      entry.hasDiscount = true;
      entry.discounts += r.discounts;
      if (r.grossSales !== null && r.grossSales > 0) {
        entry.hasGross = true;
        entry.discountGrossBase += r.grossSales;
      }
    }
  }

  return Array.from(map.values())
    .map((e) => {
      const discountBase =
        e.hasGross && e.discountGrossBase > 0 ? e.discountGrossBase : e.netSales;
      return {
        region: e.region,
        netSales: e.netSales,
        targetSales: e.targetSales,
        achievementPct:
          e.hasTarget && e.targetSales > 0 ? (e.netSales / e.targetSales) * 100 : null,
        variance: e.hasTarget ? e.netSales - e.targetSales : null,
        returnRatePct: e.hasReturn && e.netSales > 0 ? (e.returns / e.netSales) * 100 : null,
        discountRatePct:
          e.hasDiscount && discountBase > 0 ? (e.discounts / discountBase) * 100 : null,
        atv: e.transactions > 0 ? e.netSales / e.transactions : null,
        storeCount: e.stores.size,
        sharePct: totalNet > 0 ? (e.netSales / totalNet) * 100 : 0,
      };
    })
    .sort((a, b) => b.netSales - a.netSales);
}

export function computeCategoryPerformance(records: MergedSalesRecord[]): CategoryMetric[] {
  const totalNet = records.reduce((sum, r) => sum + r.netSales, 0);
  const map = new Map<
    string,
    {
      category: string;
      netSales: number;
      targetSales: number;
      hasTarget: boolean;
      transactions: number;
      returns: number;
      hasReturn: boolean;
      discounts: number;
      discountGrossBase: number;
      hasGross: boolean;
      hasDiscount: boolean;
      stockoutSum: number;
      stockoutCount: number;
    }
  >();

  for (const r of records) {
    let entry = map.get(r.category);
    if (!entry) {
      entry = {
        category: r.category,
        netSales: 0,
        targetSales: 0,
        hasTarget: false,
        transactions: 0,
        returns: 0,
        hasReturn: false,
        discounts: 0,
        discountGrossBase: 0,
        hasGross: false,
        hasDiscount: false,
        stockoutSum: 0,
        stockoutCount: 0,
      };
      map.set(r.category, entry);
    }
    entry.netSales += r.netSales;
    if (r.targetSales !== null && r.targetSales > 0) {
      entry.hasTarget = true;
      entry.targetSales += r.targetSales;
    }
    if (r.transactions !== null && r.transactions > 0) {
      entry.transactions += r.transactions;
    }
    if (r.returns !== null) {
      entry.hasReturn = true;
      entry.returns += r.returns;
    }
    if (r.discounts !== null) {
      entry.hasDiscount = true;
      entry.discounts += r.discounts;
      if (r.grossSales !== null && r.grossSales > 0) {
        entry.hasGross = true;
        entry.discountGrossBase += r.grossSales;
      }
    }
    if (r.stockoutScore !== null) {
      entry.stockoutSum += r.stockoutScore;
      entry.stockoutCount++;
    }
  }

  return Array.from(map.values())
    .map((e) => {
      const avgStockoutScore = e.stockoutCount > 0 ? e.stockoutSum / e.stockoutCount : null;
      const discountBase =
        e.hasGross && e.discountGrossBase > 0 ? e.discountGrossBase : e.netSales;
      return {
        category: e.category,
        netSales: e.netSales,
        targetSales: e.targetSales,
        achievementPct:
          e.hasTarget && e.targetSales > 0 ? (e.netSales / e.targetSales) * 100 : null,
        returnsAmount: e.returns,
        returnRatePct: e.hasReturn && e.netSales > 0 ? (e.returns / e.netSales) * 100 : null,
        discountRatePct:
          e.hasDiscount && discountBase > 0 ? (e.discounts / discountBase) * 100 : null,
        atv: e.transactions > 0 ? e.netSales / e.transactions : null,
        avgStockoutScore,
        stockoutLevel: classifyScore(avgStockoutScore),
        sharePct: totalNet > 0 ? (e.netSales / totalNet) * 100 : 0,
      };
    })
    .sort((a, b) => b.netSales - a.netSales);
}

export function computeStoreLeaderboard(records: MergedSalesRecord[]): StoreMetric[] {
  const map = new Map<
    string,
    {
      storeId: string;
      storeName: string;
      region: string;
      city: string;
      storeFormat: string;
      storeMatched: boolean;
      netSales: number;
      targetSales: number;
      hasTarget: boolean;
      transactions: number;
      returns: number;
      hasReturn: boolean;
      discounts: number;
      discountGrossBase: number;
      hasGross: boolean;
      hasDiscount: boolean;
      stockoutSum: number;
      stockoutCount: number;
    }
  >();

  for (const r of records) {
    let entry = map.get(r.storeId);
    if (!entry) {
      entry = {
        storeId: r.storeId,
        storeName: r.storeName,
        region: r.region,
        city: r.city,
        storeFormat: r.storeFormat,
        storeMatched: r.storeMatched,
        netSales: 0,
        targetSales: 0,
        hasTarget: false,
        transactions: 0,
        returns: 0,
        hasReturn: false,
        discounts: 0,
        discountGrossBase: 0,
        hasGross: false,
        hasDiscount: false,
        stockoutSum: 0,
        stockoutCount: 0,
      };
      map.set(r.storeId, entry);
    }

    entry.netSales += r.netSales;
    if (r.targetSales !== null && r.targetSales > 0) {
      entry.hasTarget = true;
      entry.targetSales += r.targetSales;
    }
    if (r.transactions !== null && r.transactions > 0) {
      entry.transactions += r.transactions;
    }
    if (r.returns !== null) {
      entry.hasReturn = true;
      entry.returns += r.returns;
    }
    if (r.discounts !== null) {
      entry.hasDiscount = true;
      entry.discounts += r.discounts;
      if (r.grossSales !== null && r.grossSales > 0) {
        entry.hasGross = true;
        entry.discountGrossBase += r.grossSales;
      }
    }
    if (r.stockoutScore !== null) {
      entry.stockoutSum += r.stockoutScore;
      entry.stockoutCount++;
    }
  }

  return Array.from(map.values())
    .sort((a, b) => b.netSales - a.netSales)
    .map((e, idx) => {
      const avgStockoutScore = e.stockoutCount > 0 ? e.stockoutSum / e.stockoutCount : null;
      const discountBase =
        e.hasGross && e.discountGrossBase > 0 ? e.discountGrossBase : e.netSales;
      return {
        storeId: e.storeId,
        storeName: e.storeName,
        region: e.region,
        city: e.city,
        storeFormat: e.storeFormat,
        storeMatched: e.storeMatched,
        netSales: e.netSales,
        targetSales: e.targetSales,
        achievementPct:
          e.hasTarget && e.targetSales > 0 ? (e.netSales / e.targetSales) * 100 : null,
        variance: e.hasTarget ? e.netSales - e.targetSales : null,
        transactions: e.transactions,
        atv: e.transactions > 0 ? e.netSales / e.transactions : null,
        returnRatePct: e.hasReturn && e.netSales > 0 ? (e.returns / e.netSales) * 100 : null,
        discountRatePct:
          e.hasDiscount && discountBase > 0 ? (e.discounts / discountBase) * 100 : null,
        avgStockoutScore,
        stockoutLevel: classifyScore(avgStockoutScore),
        rank: idx + 1,
      };
    });
}

export function computeStockoutRisk(
  records: MergedSalesRecord[],
  groupBy: 'category' | 'store'
): StockoutRiskItem[] {
  const map = new Map<
    string,
    {
      id: string;
      label: string;
      sublabel: string;
      scoreSum: number;
      scoreCount: number;
      rateSum: number;
      rateCount: number;
      countSum: number;
      hasCount: boolean;
      dosSum: number;
      dosCount: number;
      netSalesAtRisk: number;
      affectedRecords: number;
    }
  >();

  for (const r of records) {
    if (r.stockoutScore === null) continue;
    const key = groupBy === 'category' ? r.category : r.storeId;
    let entry = map.get(key);
    if (!entry) {
      entry = {
        id: key,
        label: groupBy === 'category' ? r.category : r.storeName,
        sublabel: groupBy === 'category' ? 'Category' : `${r.region} · ${r.city}`,
        scoreSum: 0,
        scoreCount: 0,
        rateSum: 0,
        rateCount: 0,
        countSum: 0,
        hasCount: false,
        dosSum: 0,
        dosCount: 0,
        netSalesAtRisk: 0,
        affectedRecords: 0,
      };
      map.set(key, entry);
    }

    entry.scoreSum += r.stockoutScore;
    entry.scoreCount++;
    entry.affectedRecords++;

    if (r.stockoutLevel === 'High' || r.stockoutLevel === 'Medium') {
      entry.netSalesAtRisk += r.netSales;
    }
    if (r.stockoutRatePct !== null) {
      entry.rateSum += r.stockoutRatePct;
      entry.rateCount++;
    }
    if (r.stockoutsCount !== null) {
      entry.hasCount = true;
      entry.countSum += r.stockoutsCount;
    }
    if (r.daysOfSupply !== null) {
      entry.dosSum += r.daysOfSupply;
      entry.dosCount++;
    }
  }

  return Array.from(map.values())
    .map((e) => {
      const riskScore = e.scoreCount > 0 ? e.scoreSum / e.scoreCount : 0;
      return {
        id: e.id,
        label: e.label,
        sublabel: e.sublabel,
        groupType: groupBy,
        riskScore: Math.round(riskScore * 10) / 10,
        riskLevel: classifyScore(riskScore),
        netSalesAtRisk: e.netSalesAtRisk,
        stockoutRatePct: e.rateCount > 0 ? e.rateSum / e.rateCount : null,
        stockoutsCount: e.hasCount ? e.countSum : null,
        daysOfSupply: e.dosCount > 0 ? e.dosSum / e.dosCount : null,
        affectedRecords: e.affectedRecords,
      };
    })
    .sort((a, b) => b.riskScore - a.riskScore);
}

export function computeBusinessInsights(records: MergedSalesRecord[]): BusinessInsights {
  const kpis = computeKPIs(records);
  const regions = computeRegionSales(records);
  const stores = computeStoreLeaderboard(records);
  const categories = computeCategoryPerformance(records);
  const stockoutByCategory = computeStockoutRisk(records, 'category');

  let bestRegion: RegionMetric | null = null;
  let worstRegion: RegionMetric | null = null;
  let regionSpreadPct: number | null = null;

  if (regions.length > 0) {
    const regionsWithTargets = regions.filter((r) => r.achievementPct !== null);
    if (regionsWithTargets.length > 0) {
      const sorted = [...regionsWithTargets].sort(
        (a, b) => (b.achievementPct ?? 0) - (a.achievementPct ?? 0)
      );
      bestRegion = sorted[0];
      worstRegion = sorted[sorted.length - 1];
      if (bestRegion && worstRegion && bestRegion.region !== worstRegion.region) {
        regionSpreadPct = (bestRegion.achievementPct ?? 0) - (worstRegion.achievementPct ?? 0);
      }
    } else {
      bestRegion = regions[0];
      worstRegion = regions[regions.length - 1];
    }
  }

  const targetedStores = stores.filter((s) => s.achievementPct !== null);
  const storesMissingTargets = targetedStores
    .filter((s) => (s.achievementPct ?? 0) < 100)
    .sort((a, b) => (a.variance ?? 0) - (b.variance ?? 0));

  const networkAvgReturnRatePct = kpis.returnRatePct;
  const categoriesWithReturns = categories.filter((c) => c.returnRatePct !== null);
  const threshold = networkAvgReturnRatePct !== null ? networkAvgReturnRatePct : 5;

  const highReturnCategories = categoriesWithReturns
    .filter((c) => (c.returnRatePct ?? 0) >= threshold && (c.returnRatePct ?? 0) > 0)
    .map((c) => ({
      ...c,
      deltaVsAvgPct:
        networkAvgReturnRatePct !== null ? (c.returnRatePct ?? 0) - networkAvgReturnRatePct : 0,
    }))
    .sort((a, b) => (b.returnRatePct ?? 0) - (a.returnRatePct ?? 0));

  const highStockoutItems = stockoutByCategory.filter(
    (s) => s.riskLevel === 'High' || s.riskLevel === 'Medium'
  );

  return {
    bestRegion,
    worstRegion,
    regionSpreadPct,
    storesMissingTargets,
    totalTargetedStores: targetedStores.length,
    highReturnCategories,
    networkAvgReturnRatePct,
    highStockoutItems,
  };
}
