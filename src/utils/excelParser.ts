import * as XLSX from 'xlsx';
import type {
  DatasetValidationSummary,
  ExcludedRowDetail,
  MergedSalesRecord,
  MergedWeekFormatItem,
  MissingWeekAuditItem,
  ParsedSheet,
  ParsedWorkbook,
  RawRow,
  StockoutLevel,
  StoreMasterField,
  StoreMasterMapping,
  ValidationIssue,
  WeekCoverageAudit,
  WeeklySalesField,
  WeeklySalesMapping,
} from '../types/retail';

function normalizeHeader(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

const WEEKLY_SALES_ALIASES: Record<WeeklySalesField, string[]> = {
  storeId: [
    'store_id',
    'storeid',
    'store_code',
    'store_no',
    'store_number',
    'shop_id',
    'branch_id',
    'outlet_id',
    'store',
  ],
  week: [
    'week',
    'week_start',
    'week_start_date',
    'week_start_dt',
    'week_date',
    'week_ending',
    'week_ending_date',
    'week_end',
    'week_no',
    'week_number',
    'week_id',
    'reporting_week',
    'fiscal_week',
    'year_week',
    'yr_wk',
    'wk_start',
    'sales_date',
    'date',
    'period',
  ],
  category: [
    'product_category',
    'category',
    'cat',
    'category_name',
    'department',
    'dept',
    'product_line',
    'merchandise_category',
    'division',
  ],
  netSales: [
    'net_sales',
    'netsales',
    'net_revenue',
    'net_sales_usd',
    'net_sales_amount',
    'net_amt',
    'actual_sales',
    'sales',
    'revenue',
    'total_sales',
    'sales_amount',
  ],
  grossSales: [
    'gross_sales',
    'grosssales',
    'gross_revenue',
    'gross_sales_amount',
    'gross_sales_usd',
    'gross_amt',
    'gross_amount',
  ],
  targetSales: [
    'target_sales',
    'sales_target',
    'weekly_target',
    'target',
    'target_revenue',
    'target_amount',
    'plan_sales',
    'sales_plan',
    'budget',
    'quota',
  ],
  transactions: [
    'transactions',
    'transaction_count',
    'num_transactions',
    'orders',
    'order_count',
    'receipts',
    'basket_count',
    'bills',
    'txns',
  ],
  visitors: [
    'visitors',
    'visitor',
    'visitor_count',
    'visitors_count',
    'weekly_visitors',
    'daily_visitors',
    'footfall',
    'footfall_count',
    'foot_traffic',
    'store_traffic',
    'traffic',
    'shoppers',
    'walk_ins',
    'walkins',
    'entrances',
    'people_count',
    'store_visitors',
    'customer_visits',
    'store_visits',
    'visits',
  ],
  avgTransactionValue: [
    'avg_transaction_value',
    'average_transaction_value',
    'atv',
    'avg_basket',
    'basket_value',
    'aov',
  ],
  returns: [
    'returns',
    'return_amount',
    'return_amt',
    'returns_amount',
    'returned_sales',
    'returns_value',
    'return_value',
    'refunds',
    'refund_amount',
    'sales_returns',
    'return_sales',
    'returns_usd',
  ],
  returnRate: ['return_rate', 'return_pct', 'returns_pct', 'return_percentage', 'refund_rate'],
  discounts: [
    'discounts',
    'discount_amount',
    'discount_amt',
    'discount_value',
    'discount_dollars',
    'total_discount',
    'total_discounts',
    'markdowns',
    'markdown_amount',
    'promo_discount',
    'discount',
    'discounts_usd',
  ],
  discountRate: [
    'discount_rate',
    'discount_pct',
    'discounts_pct',
    'discount_percentage',
    'markdown_rate',
  ],
  stockoutRisk: [
    'stockout_risk',
    'stockout_risk_level',
    'oos_risk',
    'risk_level',
    'inventory_risk',
    'stock_risk',
    'stockout_status',
  ],
  stockoutRate: [
    'stockout_rate',
    'stockout_pct',
    'oos_rate',
    'oos_pct',
    'out_of_stock_rate',
    'out_of_stock_pct',
    'stockout_probability',
  ],
  stockoutsCount: [
    'stockouts',
    'stockout_count',
    'stockout_events',
    'oos_count',
    'stockout_skus',
    'out_of_stock_count',
    'stockout_incidents',
  ],
  daysOfSupply: ['days_of_supply', 'dos', 'inventory_days', 'days_cover', 'stock_cover_days'],
  unitsSold: ['units_sold', 'units', 'quantity', 'qty', 'items_sold', 'volume'],
};

const STORE_MASTER_ALIASES: Record<StoreMasterField, string[]> = {
  storeId: [
    'store_id',
    'storeid',
    'store_code',
    'store_no',
    'store_number',
    'shop_id',
    'branch_id',
    'outlet_id',
  ],
  storeName: [
    'store_name',
    'storename',
    'name',
    'shop_name',
    'branch_name',
    'outlet_name',
    'store_title',
  ],
  region: ['region', 'sales_region', 'zone', 'territory', 'area', 'geo_region', 'market_region'],
  city: ['city', 'town', 'location', 'municipality', 'metro'],
  storeFormat: [
    'store_format',
    'format',
    'store_type',
    'type',
    'channel',
    'tier',
    'store_tier',
    'concept',
  ],
  weeklyTarget: ['weekly_target', 'weekly_sales_target', 'store_weekly_target'],
};

const AMOUNT_ONLY_FIELDS = new Set<string>([
  'netSales',
  'grossSales',
  'targetSales',
  'returns',
  'discounts',
  'weeklyTarget',
]);

const COUNT_ONLY_FIELDS = new Set<string>([
  'transactions',
  'visitors',
  'unitsSold',
  'stockoutsCount',
]);

const RATE_LIKE_TOKEN_RE = /(?:^|_)(rate|pct|percent|percentage|ratio|avg|average|mean|count|qty|level|status)(?:_|$)/;
const STRICT_RATE_TOKEN_RE = /(?:^|_)(rate|pct|percent|percentage|ratio)(?:_|$)/;

function matchHeaders<T extends string>(
  headers: string[],
  aliases: Record<T, string[]>
): Record<T, string | null> {
  const normalizedMap = new Map<string, string>();
  for (const h of headers) {
    const norm = normalizeHeader(h);
    if (norm && !normalizedMap.has(norm)) {
      normalizedMap.set(norm, h);
    }
  }

  const usedHeaders = new Set<string>();
  const result = {} as Record<T, string | null>;
  const fields = Object.keys(aliases) as T[];

  // Pass 1: Exact normalized header matches across ALL fields first
  for (const field of fields) {
    let matched: string | null = null;
    for (const alias of aliases[field]) {
      const candidate = normalizedMap.get(alias);
      if (candidate && !usedHeaders.has(candidate)) {
        matched = candidate;
        usedHeaders.add(candidate);
        break;
      }
    }
    result[field] = matched;
  }

  // Pass 2: Safe partial/contains fallback for remaining unmapped fields
  for (const field of fields) {
    if (result[field]) continue;
    const isAmountField = AMOUNT_ONLY_FIELDS.has(field);
    const isCountField = COUNT_ONLY_FIELDS.has(field);

    for (const alias of aliases[field]) {
      if (alias.length < 4) continue;
      const found = headers.find((h) => {
        if (usedHeaders.has(h)) return false;
        const norm = normalizeHeader(h);
        if (isAmountField && RATE_LIKE_TOKEN_RE.test(norm)) return false;
        if (isCountField && STRICT_RATE_TOKEN_RE.test(norm)) return false;
        return (
          norm.includes(alias) ||
          (alias.length >= 6 && alias.includes(norm) && norm.length >= 4)
        );
      });
      if (found) {
        result[field] = found;
        usedHeaders.add(found);
        break;
      }
    }
  }

  return result;
}

export function autoDetectWeeklySalesMapping(headers: string[]): WeeklySalesMapping {
  return matchHeaders<WeeklySalesField>(headers, WEEKLY_SALES_ALIASES);
}

export function autoDetectStoreMasterMapping(headers: string[]): StoreMasterMapping {
  return matchHeaders<StoreMasterField>(headers, STORE_MASTER_ALIASES);
}

export async function parseExcelFile(file: File): Promise<ParsedWorkbook> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, {
    type: 'array',
    cellDates: true,
    cellNF: true,
  });

  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error(`"${file.name}" does not contain any readable worksheets.`);
  }

  const sheets: ParsedSheet[] = [];

  for (const sheetName of workbook.SheetNames) {
    const worksheet = workbook.Sheets[sheetName];
    if (!worksheet) continue;

    const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
      header: 1,
      defval: null,
      blankrows: true,
    });

    if (!matrix || matrix.length === 0) continue;

    const headerRowIndex = matrix.findIndex(
      (row) =>
        Array.isArray(row) &&
        row.some((cell) => cell !== null && String(cell).trim() !== '')
    );

    if (headerRowIndex === -1) continue;

    const rawHeaders = matrix[headerRowIndex] as unknown[];
    const headers: string[] = [];
    const headerIndices: number[] = [];
    const seenHeaders = new Map<string, number>();

    rawHeaders.forEach((cell, idx) => {
      const baseName = cell !== null && cell !== undefined ? String(cell).trim() : '';
      if (!baseName) return;
      const count = seenHeaders.get(baseName) ?? 0;
      seenHeaders.set(baseName, count + 1);
      const uniqueName = count === 0 ? baseName : `${baseName} (${count + 1})`;
      headers.push(uniqueName);
      headerIndices.push(idx);
    });

    if (headers.length === 0) continue;

    const rows: RawRow[] = [];
    const rowNumbers: number[] = [];
    for (let r = headerRowIndex + 1; r < matrix.length; r++) {
      const rowArr = matrix[r];
      if (!Array.isArray(rowArr)) continue;

      const rowObj: RawRow = {};
      let hasNonEmpty = false;

      headers.forEach((header, idx) => {
        const colIdx = headerIndices[idx];
        const val = colIdx < rowArr.length ? rowArr[colIdx] : null;
        if (val !== null && val !== undefined && String(val).trim() !== '') {
          hasNonEmpty = true;
        }
        rowObj[header] = val ?? null;
      });

      if (hasNonEmpty) {
        rows.push(rowObj);
        rowNumbers.push(r + 1);
      }
    }

    sheets.push({
      name: sheetName,
      headers,
      rows,
      rowNumbers,
    });
  }

  if (sheets.length === 0) {
    throw new Error(`"${file.name}" has no populated data sheets.`);
  }

  const bestSheet = sheets.find((s) => s.rows.length > 0) ?? sheets[0];

  return {
    fileName: file.name,
    fileSize: file.size,
    sheets,
    selectedSheet: bestSheet.name,
    uploadedAt: Date.now(),
  };
}

export function cleanNumericValue(val: unknown): {
  value: number | null;
  wasInvalid: boolean;
  hadPercentSign: boolean;
} {
  if (val === null || val === undefined) {
    return { value: null, wasInvalid: false, hadPercentSign: false };
  }

  if (typeof val === 'number') {
    if (!Number.isFinite(val)) {
      return { value: null, wasInvalid: true, hadPercentSign: false };
    }
    return { value: val, wasInvalid: false, hadPercentSign: false };
  }

  const rawStr = String(val).trim();
  if (!rawStr) {
    return { value: null, wasInvalid: false, hadPercentSign: false };
  }

  const lower = rawStr.toLowerCase();
  if (
    lower === 'n/a' ||
    lower === 'na' ||
    lower === 'null' ||
    lower === 'none' ||
    lower === '-' ||
    lower === '--'
  ) {
    return { value: null, wasInvalid: false, hadPercentSign: false };
  }

  const hadPercentSign = rawStr.includes('%');
  let cleaned = rawStr;
  let isNegative = false;

  if (/^\(.*\)$/.test(cleaned)) {
    isNegative = true;
    cleaned = cleaned.slice(1, -1);
  }

  cleaned = cleaned.replace(/[$€£¥₹,\s%]/g, '');
  if (!cleaned) {
    return { value: null, wasInvalid: true, hadPercentSign };
  }

  const num = Number(cleaned);
  if (!Number.isFinite(num)) {
    return { value: null, wasInvalid: true, hadPercentSign };
  }

  return {
    value: isNegative ? -Math.abs(num) : num,
    wasInvalid: false,
    hadPercentSign,
  };
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

function formatYmd(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatUtcDate(date: Date): string {
  // Add 60s tolerance so SheetJS float rounding like 23:59:59.999Z lands on intended calendar day
  const adjusted = new Date(date.getTime() + 60_000);
  return formatYmd(
    adjusted.getUTCFullYear(),
    adjusted.getUTCMonth() + 1,
    adjusted.getUTCDate()
  );
}

const MONTH_ABBR_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const INVALID_DATE_LITERALS = new Set([
  'invalid-date',
  'invalid date',
  'invalid',
  'nat',
  'nan',
  'null',
  'none',
  'n/a',
  'na',
  '#value!',
  '#n/a',
  '#ref!',
  '#div/0!',
  '#name?',
  'error',
  'undefined',
  '-',
  '--',
]);

export interface DelimiterDateOrders {
  dash: 'DMY' | 'MDY';
  slash: 'DMY' | 'MDY';
  dot: 'DMY' | 'MDY';
}

function inferDelimiterDateOrders(rows: RawRow[], col: string | null): DelimiterDateOrders {
  const result: DelimiterDateOrders = { dash: 'DMY', slash: 'DMY', dot: 'DMY' };
  if (!col) return result;

  const stats: Record<'-' | '/' | '.', { firstOver12: boolean; secondOver12: boolean }> = {
    '-': { firstOver12: false, secondOver12: false },
    '/': { firstOver12: false, secondOver12: false },
    '.': { firstOver12: false, secondOver12: false },
  };

  for (const row of rows) {
    const raw = row[col];
    if (typeof raw !== 'string') continue;
    const trimmed = stripDateDecorations(raw);
    const m = trimmed.match(/^(\d{1,2})([-/.])(\d{1,2})\2(\d{2,4})$/);
    if (!m) continue;
    const first = Number(m[1]);
    const sep = m[2] as '-' | '/' | '.';
    const second = Number(m[3]);
    if (first > 12 && second <= 12) stats[sep].firstOver12 = true;
    if (second > 12 && first <= 12) stats[sep].secondOver12 = true;
  }

  result.dash = stats['-'].secondOver12 && !stats['-'].firstOver12 ? 'MDY' : 'DMY';
  result.slash = stats['/'].secondOver12 && !stats['/'].firstOver12 ? 'MDY' : 'DMY';
  result.dot = stats['.'].secondOver12 && !stats['.'].firstOver12 ? 'MDY' : 'DMY';
  return result;
}

function stripDateDecorations(raw: string): string {
  let s = raw.trim();
  // Strip optional trailing time component (24h or 12h AM/PM with optional TZ)
  s = s.replace(
    /(?:T|\s+)\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:\s*(?:AM|PM))?(?:Z|[+-]\d{2}:?\d{2})?$/i,
    ''
  );
  // Strip leading weekday or week-start indicator ONLY when followed by a digit or month name
  s = s.replace(
    /^(?:week\s+(?:of|starting|ending|beginning)|w\/?c|w\/?e|mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)[,:\s]+(?=\d|[A-Za-z]{3})/i,
    ''
  );
  // Strip ordinal suffixes on day numbers (e.g., "15th Jan 2025" -> "15 Jan 2025")
  s = s.replace(/\b(\d{1,2})(?:st|nd|rd|th)\b/gi, '$1');
  return s.trim();
}

function expandTwoDigitYear(yy: number): number {
  return yy >= 70 ? 1900 + yy : 2000 + yy;
}

export function normalizeWeekValue(
  val: unknown,
  preferredOrder: 'DMY' | 'MDY' | DelimiterDateOrders = 'DMY'
): {
  label: string;
  sortKey: string;
  isValid: boolean;
} {
  if (val === null || val === undefined) {
    return { label: '', sortKey: 'zzzz', isValid: false };
  }

  if (val instanceof Date) {
    if (Number.isNaN(val.getTime())) {
      return { label: '', sortKey: 'zzzz', isValid: false };
    }
    const iso = formatUtcDate(val);
    return { label: iso, sortKey: iso, isValid: true };
  }

  if (typeof val === 'number') {
    if (!Number.isFinite(val)) {
      return { label: '', sortKey: 'zzzz', isValid: false };
    }
    // Excel serial date heuristic (1968-2119 roughly 25000 to 80000)
    if (val > 25000 && val < 80000) {
      const parsed = XLSX.SSF.parse_date_code(val);
      if (parsed && parsed.y && parsed.m && parsed.d && isValidCalendarDate(parsed.y, parsed.m, parsed.d)) {
        const iso = formatYmd(parsed.y, parsed.m, parsed.d);
        return { label: iso, sortKey: iso, isValid: true };
      }
    }
    if (val >= 1 && val <= 53) {
      const numStr = String(Math.round(val)).padStart(4, '0');
      return { label: `Week ${Math.round(val)}`, sortKey: `W-${numStr}`, isValid: true };
    }
    return { label: '', sortKey: 'zzzz', isValid: false };
  }

  const str = String(val).trim();
  if (!str || INVALID_DATE_LITERALS.has(str.toLowerCase())) {
    return { label: '', sortKey: 'zzzz', isValid: false };
  }

  const datePart = stripDateDecorations(str);
  if (!datePart || INVALID_DATE_LITERALS.has(datePart.toLowerCase())) {
    return { label: '', sortKey: 'zzzz', isValid: false };
  }

  const orders: DelimiterDateOrders =
    typeof preferredOrder === 'string'
      ? { dash: preferredOrder, slash: preferredOrder, dot: preferredOrder }
      : preferredOrder;

  // 1. Match "2025-W01" or "2025W1" (also optional "-1" ISO day)
  const isoWeekMatch = datePart.match(/^(\d{4})[-_\s]?w(\d{1,2})(?:[-_\s]?[1-7])?$/i);
  if (isoWeekMatch) {
    const yr = Number(isoWeekMatch[1]);
    const wk = Number(isoWeekMatch[2]);
    if (wk >= 1 && wk <= 53) {
      const label = `${yr}-W${String(wk).padStart(2, '0')}`;
      return { label, sortKey: label, isValid: true };
    }
    return { label: '', sortKey: 'zzzz', isValid: false };
  }

  // 1b. Match reverse ISO week: "W01-2025", "Week 1, 2025", "Wk 12 2025"
  const revIsoWeekMatch = datePart.match(/^(?:week|wk|w)[\s\-_#]*(\d{1,2})[\s,\-_/]+(\d{4})$/i);
  if (revIsoWeekMatch) {
    const wk = Number(revIsoWeekMatch[1]);
    const yr = Number(revIsoWeekMatch[2]);
    if (wk >= 1 && wk <= 53 && yr >= 1900 && yr <= 2100) {
      const label = `${yr}-W${String(wk).padStart(2, '0')}`;
      return { label, sortKey: label, isValid: true };
    }
    return { label: '', sortKey: 'zzzz', isValid: false };
  }

  // 2. Match "W1", "W05", "Week 5", "Wk 12"
  const shortWeekMatch = datePart.match(/^(?:week|wk|w)[\s\-_#]*(\d{1,3})$/i);
  if (shortWeekMatch) {
    const wkNum = Number(shortWeekMatch[1]);
    return {
      label: `Week ${wkNum}`,
      sortKey: `W-${String(wkNum).padStart(4, '0')}`,
      isValid: true,
    };
  }

  // 3. Match pure integer string "1", "02", "12"
  if (/^\d{1,3}$/.test(datePart)) {
    const wkNum = Number(datePart);
    return {
      label: `Week ${wkNum}`,
      sortKey: `W-${String(wkNum).padStart(4, '0')}`,
      isValid: true,
    };
  }

  // 3b. Match compact 8-digit YYYYMMDD (e.g. "20250105")
  const compactYmd = datePart.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (compactYmd) {
    const year = Number(compactYmd[1]);
    const month = Number(compactYmd[2]);
    const day = Number(compactYmd[3]);
    if (year >= 1990 && year <= 2099 && isValidCalendarDate(year, month, day)) {
      const iso = formatYmd(year, month, day);
      return { label: iso, sortKey: iso, isValid: true };
    }
  }

  // 4. Match YYYY-MM-DD, YYYY/MM/DD, YYYY.MM.DD
  const ymdMatch = datePart.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const month = Number(ymdMatch[2]);
    const day = Number(ymdMatch[3]);
    if (!isValidCalendarDate(year, month, day)) {
      return { label: '', sortKey: 'zzzz', isValid: false };
    }
    const iso = formatYmd(year, month, day);
    return { label: iso, sortKey: iso, isValid: true };
  }

  // 5. Match DD-MM-YYYY, DD/MM/YYYY, DD.MM.YYYY (and 2-digit year DD-MM-YY / MM-DD-YY)
  const dmyMatch = datePart.match(/^(\d{1,2})([-/.])(\d{1,2})\2(\d{2}|\d{4})$/);
  if (dmyMatch) {
    const first = Number(dmyMatch[1]);
    const sep = dmyMatch[2] as '-' | '/' | '.';
    const second = Number(dmyMatch[3]);
    const rawYear = Number(dmyMatch[4]);
    const year = dmyMatch[4].length === 2 ? expandTwoDigitYear(rawYear) : rawYear;
    const sepOrder = sep === '-' ? orders.dash : sep === '/' ? orders.slash : orders.dot;

    let day: number;
    let month: number;

    if (first > 12 && second <= 12) {
      day = first;
      month = second;
    } else if (second > 12 && first <= 12) {
      month = first;
      day = second;
    } else if (sepOrder === 'MDY') {
      month = first;
      day = second;
    } else {
      day = first;
      month = second;
    }

    if (!isValidCalendarDate(year, month, day)) {
      return { label: '', sortKey: 'zzzz', isValid: false };
    }
    const iso = formatYmd(year, month, day);
    return { label: iso, sortKey: iso, isValid: true };
  }

  // 6. Match DD-MMM-YYYY, "15 Jan 2025", or 2-digit year "15-Jan-25"
  const dMonYMatch = datePart.match(/^(\d{1,2})[-\s]+([A-Za-z]{3,9})[-\s,]+(\d{2}|\d{4})$/);
  if (dMonYMatch) {
    const day = Number(dMonYMatch[1]);
    const month = MONTH_ABBR_MAP[dMonYMatch[2].toLowerCase()];
    const rawYear = Number(dMonYMatch[3]);
    const year = dMonYMatch[3].length === 2 ? expandTwoDigitYear(rawYear) : rawYear;
    if (month && isValidCalendarDate(year, month, day)) {
      const iso = formatYmd(year, month, day);
      return { label: iso, sortKey: iso, isValid: true };
    }
    return { label: '', sortKey: 'zzzz', isValid: false };
  }

  // 7. Match "Jan 15, 2025", "Jan 15 2025", or "Jan 15, 25"
  const monDYMatch = datePart.match(/^([A-Za-z]{3,9})[-\s]+(\d{1,2})[,\s]+(\d{2}|\d{4})$/);
  if (monDYMatch) {
    const month = MONTH_ABBR_MAP[monDYMatch[1].toLowerCase()];
    const day = Number(monDYMatch[2]);
    const rawYear = Number(monDYMatch[3]);
    const year = monDYMatch[3].length === 2 ? expandTwoDigitYear(rawYear) : rawYear;
    if (month && isValidCalendarDate(year, month, day)) {
      const iso = formatYmd(year, month, day);
      return { label: iso, sortKey: iso, isValid: true };
    }
    return { label: '', sortKey: 'zzzz', isValid: false };
  }

  // 8. Match Excel serial stored as numeric string (e.g. "45662")
  if (/^\d{5}$/.test(datePart)) {
    const serial = Number(datePart);
    if (serial > 25000 && serial < 80000) {
      const parsed = XLSX.SSF.parse_date_code(serial);
      if (parsed && parsed.y && parsed.m && parsed.d && isValidCalendarDate(parsed.y, parsed.m, parsed.d)) {
        const iso = formatYmd(parsed.y, parsed.m, parsed.d);
        return { label: iso, sortKey: iso, isValid: true };
      }
    }
  }

  // Reject any unrecognized "invalid-*" / malformed date string
  return { label: '', sortKey: 'zzzz', isValid: false };
}

function cleanStringValue(val: unknown, fallback: string): string {
  if (val === null || val === undefined) return fallback;
  const trimmed = String(val).trim();
  if (!trimmed || ['n/a', 'na', 'null', 'none', '-'].includes(trimmed.toLowerCase())) {
    return fallback;
  }
  return trimmed;
}

function normalizeStoreKey(id: unknown): string {
  if (id === null || id === undefined) return '';
  return String(id).trim().toUpperCase();
}

function classifyStockoutRisk(params: {
  rawLabel: string | null;
  ratePct: number | null;
  count: number | null;
  daysOfSupply: number | null;
}): { score: number | null; level: StockoutLevel } {
  const { rawLabel, ratePct, count, daysOfSupply } = params;

  if (ratePct !== null) {
    const clamped = Math.max(0, Math.min(100, ratePct));
    const level: StockoutLevel = clamped >= 15 ? 'High' : clamped >= 6 ? 'Medium' : 'Low';
    return { score: clamped, level };
  }

  if (daysOfSupply !== null) {
    const score = Math.max(
      0,
      Math.min(100, Math.round(((21 - Math.min(21, daysOfSupply)) / 21) * 100))
    );
    const level: StockoutLevel = daysOfSupply < 5 ? 'High' : daysOfSupply < 10 ? 'Medium' : 'Low';
    return { score, level };
  }

  if (count !== null) {
    const score = Math.max(0, Math.min(100, count * 12));
    const level: StockoutLevel = count >= 5 ? 'High' : count >= 2 ? 'Medium' : 'Low';
    return { score, level };
  }

  if (rawLabel) {
    const numCheck = cleanNumericValue(rawLabel);
    if (numCheck.value !== null) {
      const val =
        numCheck.value <= 1 && numCheck.value > 0 && !numCheck.hadPercentSign
          ? numCheck.value * 100
          : numCheck.value;
      const clamped = Math.max(0, Math.min(100, val));
      const level: StockoutLevel = clamped >= 60 ? 'High' : clamped >= 30 ? 'Medium' : 'Low';
      return { score: clamped, level };
    }
    const lower = rawLabel.toLowerCase();
    if (
      lower.includes('high') ||
      lower.includes('critical') ||
      lower.includes('severe') ||
      lower === 'yes' ||
      lower === 'true' ||
      lower === 'oos'
    ) {
      return { score: 85, level: 'High' };
    }
    if (
      lower.includes('med') ||
      lower.includes('mod') ||
      lower.includes('watch') ||
      lower.includes('warn')
    ) {
      return { score: 50, level: 'Medium' };
    }
    if (
      lower.includes('low') ||
      lower.includes('ok') ||
      lower.includes('normal') ||
      lower.includes('healthy') ||
      lower === 'no' ||
      lower === 'false'
    ) {
      return { score: 15, level: 'Low' };
    }
  }

  return { score: null, level: 'Unknown' };
}

function inferDecimalRateScale(rows: RawRow[], col: string | null): boolean {
  if (!col) return false;
  let sampleCount = 0;
  let maxVal = -Infinity;
  let hasPercent = false;

  for (const row of rows) {
    const res = cleanNumericValue(row[col]);
    if (res.value !== null) {
      sampleCount++;
      if (res.hadPercentSign) hasPercent = true;
      if (res.value > maxVal) maxVal = res.value;
      if (sampleCount >= 50) break;
    }
  }

  return sampleCount > 0 && !hasPercent && maxVal > 0 && maxVal <= 1;
}

function inferNegativeMagnitudeColumn(rows: RawRow[], col: string | null): boolean {
  if (!col) return false;
  let nonZeroCount = 0;
  let negativeCount = 0;

  for (const row of rows) {
    const res = cleanNumericValue(row[col]);
    if (res.value !== null && res.value !== 0) {
      nonZeroCount++;
      if (res.value < 0) negativeCount++;
      if (nonZeroCount >= 50) break;
    }
  }

  return nonZeroCount > 0 && negativeCount === nonZeroCount;
}

export function buildMergedDataset(
  weeklyWorkbook: ParsedWorkbook,
  storeWorkbook: ParsedWorkbook,
  weeklyMapping: WeeklySalesMapping,
  storeMapping: StoreMasterMapping
): {
  records: MergedSalesRecord[];
  validation: DatasetValidationSummary;
} {
  const issues: ValidationIssue[] = [];
  const weeklySheet =
    weeklyWorkbook.sheets.find((s) => s.name === weeklyWorkbook.selectedSheet) ??
    weeklyWorkbook.sheets[0];
  const storeSheet =
    storeWorkbook.sheets.find((s) => s.name === storeWorkbook.selectedSheet) ??
    storeWorkbook.sheets[0];

  const weeklyRows = weeklySheet?.rows ?? [];
  const weeklyRowNumbers = weeklySheet?.rowNumbers ?? [];
  const storeRows = storeSheet?.rows ?? [];

  if (!weeklyMapping.storeId) {
    issues.push({
      id: 'ws-missing-store-id',
      source: 'weekly_sales',
      severity: 'error',
      title: 'Missing Store ID column in weekly sales file',
      detail: 'Map a Store ID column to join weekly sales records with Store Master.',
    });
  }
  if (!weeklyMapping.week) {
    issues.push({
      id: 'ws-missing-week',
      source: 'weekly_sales',
      severity: 'error',
      title: 'Missing Week column in weekly sales file',
      detail: 'Map a Week or Date column to build weekly trends and week filters.',
    });
  }
  if (!weeklyMapping.netSales && !weeklyMapping.grossSales) {
    issues.push({
      id: 'ws-missing-sales',
      source: 'weekly_sales',
      severity: 'error',
      title: 'Missing Net Sales column in weekly sales file',
      detail: 'Map a Net Sales (or Gross Sales) column to calculate revenue KPIs.',
    });
  }
  if (!storeMapping.storeId) {
    issues.push({
      id: 'sm-missing-store-id',
      source: 'store_master',
      severity: 'error',
      title: 'Missing Store ID column in Store Master file',
      detail: 'Map the Store ID column in store_master.xlsx to match store attributes.',
    });
  }

  // Build store lookup map
  const storeLookup = new Map<
    string,
    {
      storeId: string;
      storeName: string;
      region: string;
      city: string;
      storeFormat: string;
      weeklyTarget: number | null;
    }
  >();

  let storeMasterRowsValid = 0;
  let duplicateStoreIds = 0;

  if (storeMapping.storeId) {
    for (const row of storeRows) {
      const key = normalizeStoreKey(row[storeMapping.storeId]);
      if (!key) continue;
      storeMasterRowsValid++;
      if (storeLookup.has(key)) {
        duplicateStoreIds++;
      }
      const rawId = cleanStringValue(row[storeMapping.storeId], key);
      const weeklyTargetRes = storeMapping.weeklyTarget
        ? cleanNumericValue(row[storeMapping.weeklyTarget])
        : { value: null, wasInvalid: false };

      storeLookup.set(key, {
        storeId: rawId,
        storeName: storeMapping.storeName
          ? cleanStringValue(row[storeMapping.storeName], rawId)
          : rawId,
        region: storeMapping.region
          ? cleanStringValue(row[storeMapping.region], 'Unassigned')
          : 'Unassigned',
        city: storeMapping.city ? cleanStringValue(row[storeMapping.city], 'Unknown') : 'Unknown',
        storeFormat: storeMapping.storeFormat
          ? cleanStringValue(row[storeMapping.storeFormat], 'Standard')
          : 'Standard',
        weeklyTarget: weeklyTargetRes.value,
      });
    }
  }

  if (duplicateStoreIds > 0) {
    issues.push({
      id: 'sm-duplicate-stores',
      source: 'store_master',
      severity: 'warning',
      title: 'Duplicate Store IDs in Store Master',
      detail: `${duplicateStoreIds} duplicate Store ID row(s) detected; the latest entry was retained for joins.`,
      affectedCount: duplicateStoreIds,
    });
  }

  const hasTargetColumn = Boolean(weeklyMapping.targetSales || storeMapping.weeklyTarget);
  const hasTxnColumn = Boolean(weeklyMapping.transactions || weeklyMapping.avgTransactionValue);
  const hasVisitorColumn = Boolean(weeklyMapping.visitors);
  const hasReturnColumn = Boolean(weeklyMapping.returns || weeklyMapping.returnRate);
  const hasDiscountColumn = Boolean(weeklyMapping.discounts || weeklyMapping.discountRate);

  const stockoutMode: DatasetValidationSummary['stockoutMode'] = weeklyMapping.stockoutRate
    ? 'rate'
    : weeklyMapping.stockoutsCount
      ? 'count'
      : weeklyMapping.daysOfSupply
        ? 'days_of_supply'
        : weeklyMapping.stockoutRisk
          ? 'label'
          : 'none';

  const hasStockoutData = stockoutMode !== 'none';

  if (!weeklyMapping.category) {
    issues.push({
      id: 'ws-no-category',
      source: 'weekly_sales',
      severity: 'info',
      title: 'No Product Category column detected',
      detail:
        'All records will be grouped under "All Categories". Use Column Mapping if your category column has a custom header.',
    });
  }
  if (!hasTargetColumn) {
    issues.push({
      id: 'ws-no-target',
      source: 'weekly_sales',
      severity: 'warning',
      title: 'No Sales Target column detected',
      detail: 'Target Achievement and Stores Missing Targets insights require a Target Sales column.',
    });
  }
  if (!hasTxnColumn) {
    issues.push({
      id: 'ws-no-txns',
      source: 'weekly_sales',
      severity: 'info',
      title: 'No Transactions / ATV column detected',
      detail: 'Average Transaction Value will display as N/A until mapped.',
    });
  }
  if (!hasVisitorColumn) {
    issues.push({
      id: 'ws-no-visitors',
      source: 'weekly_sales',
      severity: 'info',
      title: 'No Visitor / Footfall column detected',
      detail:
        'Conversion Rate: Not Available – Visitor Data Missing. Map a valid Visitors or Footfall column if your dataset includes visitor counts.',
    });
  }
  if (!hasReturnColumn) {
    issues.push({
      id: 'ws-no-returns',
      source: 'weekly_sales',
      severity: 'info',
      title: 'No Returns column detected',
      detail: 'Return Rate KPI and high-return category insights are unavailable without return data.',
    });
  }
  if (!hasDiscountColumn) {
    issues.push({
      id: 'ws-no-discounts',
      source: 'weekly_sales',
      severity: 'info',
      title: 'No Discounts column detected',
      detail: 'Discount Rate KPI is unavailable without discount data.',
    });
  }
  if (!hasStockoutData) {
    issues.push({
      id: 'ws-no-stockout',
      source: 'weekly_sales',
      severity: 'info',
      title: 'No Stockout / Inventory Risk column detected',
      detail:
        'Stockout Risk chart requires stockout rate, stockout count, days of supply, or risk level.',
    });
  }

  const preferredDateOrders = inferDelimiterDateOrders(weeklyRows, weeklyMapping.week);
  const scaleReturnRate = inferDecimalRateScale(weeklyRows, weeklyMapping.returnRate);
  const scaleDiscountRate = inferDecimalRateScale(weeklyRows, weeklyMapping.discountRate);
  const scaleStockoutRate = inferDecimalRateScale(weeklyRows, weeklyMapping.stockoutRate);
  const negateReturns = inferNegativeMagnitudeColumn(weeklyRows, weeklyMapping.returns);
  const negateDiscounts = inferNegativeMagnitudeColumn(weeklyRows, weeklyMapping.discounts);

  // Count rows per (storeKey, weekSortKey) so a store-level fallback target from store_master
  // is split cleanly rather than multiplied across category rows
  const storeWeekRowCounts = new Map<string, number>();
  const canBuildRows =
    Boolean(weeklyMapping.storeId) &&
    Boolean(weeklyMapping.week) &&
    Boolean(weeklyMapping.netSales || weeklyMapping.grossSales);

  if (canBuildRows && !weeklyMapping.targetSales && storeMapping.weeklyTarget) {
    for (const row of weeklyRows) {
      const storeKey = normalizeStoreKey(row[weeklyMapping.storeId!]);
      const weekInfo = normalizeWeekValue(row[weeklyMapping.week!], preferredDateOrders);
      if (!storeKey || !weekInfo.isValid) continue;
      const netCheck = weeklyMapping.netSales
        ? cleanNumericValue(row[weeklyMapping.netSales]).value
        : null;
      const grossCheck = weeklyMapping.grossSales
        ? cleanNumericValue(row[weeklyMapping.grossSales]).value
        : null;
      if (netCheck === null && grossCheck === null) continue;
      const k = `${storeKey}::${weekInfo.sortKey}`;
      storeWeekRowCounts.set(k, (storeWeekRowCounts.get(k) ?? 0) + 1);
    }
  }

  const records: MergedSalesRecord[] = [];
  const excludedRows: ExcludedRowDetail[] = [];
  let invalidNumericCells = 0;
  let missingWeekCells = 0;
  let missingStoreIdCells = 0;
  let missingNetSalesCells = 0;
  let matchedRecords = 0;
  let unmatchedRecords = 0;
  const unmatchedStoreIdSet = new Set<string>();

  let anyTargetValue = false;
  let anyGrossSalesValue = false;
  let anyTxnValue = false;
  let anyVisitorValue = false;
  let anyReturnValue = false;
  let anyDiscountValue = false;
  let anyStockoutValue = false;

  const formatRawCellDisplay = (val: unknown): string => {
    if (val === null || val === undefined) return '(Blank)';
    if (val instanceof Date) {
      return Number.isNaN(val.getTime()) ? 'Invalid Date Object' : formatUtcDate(val);
    }
    const str = String(val).trim();
    return str === '' ? '(Blank)' : str;
  };

  interface RawWeekStat {
    rawWeekValue: string;
    normalizedLabel: string | null;
    rowCount: number;
    validCount: number;
    rowNumbers: number[];
    storeIds: Set<string>;
    reasons: Set<'invalid_date' | 'missing_store_id' | 'missing_net_sales'>;
  }

  const rawWeekStats = new Map<string, RawWeekStat>();
  const normalizedVariantsMap = new Map<
    string,
    Map<string, { rawValue: string; rowCount: number; sampleRowNumbers: number[] }>
  >();

  const trackRawWeek = (
    rawWeekDisplay: string,
    normalizedLabel: string | null,
    excelRowNumber: number,
    storeDisplay: string,
    status: 'valid' | 'invalid_date' | 'missing_store_id' | 'missing_net_sales'
  ) => {
    let stat = rawWeekStats.get(rawWeekDisplay);
    if (!stat) {
      stat = {
        rawWeekValue: rawWeekDisplay,
        normalizedLabel,
        rowCount: 0,
        validCount: 0,
        rowNumbers: [],
        storeIds: new Set<string>(),
        reasons: new Set(),
      };
      rawWeekStats.set(rawWeekDisplay, stat);
    }
    stat.rowCount += 1;
    stat.rowNumbers.push(excelRowNumber);
    if (storeDisplay && storeDisplay !== '(Blank)') {
      stat.storeIds.add(storeDisplay);
    }
    if (status === 'valid') {
      stat.validCount += 1;
      if (!stat.normalizedLabel && normalizedLabel) {
        stat.normalizedLabel = normalizedLabel;
      }
      if (normalizedLabel) {
        let variantMap = normalizedVariantsMap.get(normalizedLabel);
        if (!variantMap) {
          variantMap = new Map();
          normalizedVariantsMap.set(normalizedLabel, variantMap);
        }
        let variant = variantMap.get(rawWeekDisplay);
        if (!variant) {
          variant = { rawValue: rawWeekDisplay, rowCount: 0, sampleRowNumbers: [] };
          variantMap.set(rawWeekDisplay, variant);
        }
        variant.rowCount += 1;
        if (variant.sampleRowNumbers.length < 10) {
          variant.sampleRowNumbers.push(excelRowNumber);
        }
      }
    } else {
      stat.reasons.add(status);
    }
  };

  if (canBuildRows) {
    weeklyRows.forEach((row, index) => {
      const excelRowNumber = weeklyRowNumbers[index] ?? index + 2;
      const rawStoreVal = row[weeklyMapping.storeId!];
      const rawWeekVal = row[weeklyMapping.week!];

      const storeDisplay = formatRawCellDisplay(rawStoreVal);
      const weekDisplay = formatRawCellDisplay(rawWeekVal);
      const storeKey = normalizeStoreKey(rawStoreVal);
      const weekInfo = normalizeWeekValue(rawWeekVal, preferredDateOrders);

      if (!storeKey || !weekInfo.isValid) {
        const weekBlank = weekDisplay === '(Blank)';

        if (!storeKey) missingStoreIdCells++;
        if (!weekInfo.isValid) missingWeekCells++;

        let reason: string;
        let categoryType: ExcludedRowDetail['categoryType'];

        if (!storeKey && !weekInfo.isValid) {
          categoryType = 'both';
          reason = weekBlank
            ? 'Missing Store ID and blank Week/Date'
            : `Missing Store ID and invalid Week/Date ("${weekDisplay}")`;
          trackRawWeek(weekDisplay, null, excelRowNumber, storeDisplay, 'invalid_date');
          trackRawWeek(weekDisplay, null, excelRowNumber, storeDisplay, 'missing_store_id');
          // Adjust double-counted rowCount back by 1 when tracking both reasons
          const stat = rawWeekStats.get(weekDisplay);
          if (stat) {
            stat.rowCount -= 1;
            stat.rowNumbers.pop();
          }
        } else if (!storeKey) {
          categoryType = 'store_id';
          reason = 'Missing Store ID (blank cell)';
          trackRawWeek(
            weekDisplay,
            weekInfo.label,
            excelRowNumber,
            storeDisplay,
            'missing_store_id'
          );
        } else {
          categoryType = 'week_date';
          reason = weekBlank
            ? 'Missing Week/Date (blank cell)'
            : `Invalid Week/Date value ("${weekDisplay}")`;
          trackRawWeek(weekDisplay, null, excelRowNumber, storeDisplay, 'invalid_date');
        }

        excludedRows.push({
          id: `excluded-${excelRowNumber}-${index}`,
          rowNumber: excelRowNumber,
          storeIdValue: storeDisplay,
          weekValue: weekDisplay,
          reason,
          categoryType,
        });
        return;
      }

      let hasCoercedFields = false;

      const netRes = weeklyMapping.netSales
        ? cleanNumericValue(row[weeklyMapping.netSales])
        : { value: null, wasInvalid: false, hadPercentSign: false };
      const grossRes = weeklyMapping.grossSales
        ? cleanNumericValue(row[weeklyMapping.grossSales])
        : { value: null, wasInvalid: false, hadPercentSign: false };

      if (netRes.wasInvalid) {
        invalidNumericCells++;
        hasCoercedFields = true;
      }
      if (grossRes.wasInvalid) {
        invalidNumericCells++;
        hasCoercedFields = true;
      }

      const returnsRes = weeklyMapping.returns
        ? cleanNumericValue(row[weeklyMapping.returns])
        : { value: null, wasInvalid: false, hadPercentSign: false };
      const returnRateRes = weeklyMapping.returnRate
        ? cleanNumericValue(row[weeklyMapping.returnRate])
        : { value: null, wasInvalid: false, hadPercentSign: false };
      const discountsRes = weeklyMapping.discounts
        ? cleanNumericValue(row[weeklyMapping.discounts])
        : { value: null, wasInvalid: false, hadPercentSign: false };
      const discountRateRes = weeklyMapping.discountRate
        ? cleanNumericValue(row[weeklyMapping.discountRate])
        : { value: null, wasInvalid: false, hadPercentSign: false };

      if (
        returnsRes.wasInvalid ||
        returnRateRes.wasInvalid ||
        discountsRes.wasInvalid ||
        discountRateRes.wasInvalid
      ) {
        invalidNumericCells++;
        hasCoercedFields = true;
      }

      let returnsVal =
        returnsRes.value !== null
          ? negateReturns
            ? Math.abs(returnsRes.value)
            : returnsRes.value
          : null;
      let discountsVal =
        discountsRes.value !== null
          ? negateDiscounts
            ? Math.abs(discountsRes.value)
            : discountsRes.value
          : null;

      let netSales = netRes.value;
      if (netSales === null && grossRes.value !== null) {
        netSales = grossRes.value - (returnsVal ?? 0) - (discountsVal ?? 0);
      }
      if (netSales === null) {
        missingNetSalesCells++;
        const rawNetDisplay = weeklyMapping.netSales
          ? formatRawCellDisplay(row[weeklyMapping.netSales])
          : '(Not Mapped)';
        trackRawWeek(
          weekDisplay,
          weekInfo.label,
          excelRowNumber,
          storeDisplay,
          'missing_net_sales'
        );
        excludedRows.push({
          id: `excluded-netsales-${excelRowNumber}-${index}`,
          rowNumber: excelRowNumber,
          storeIdValue: storeDisplay,
          weekValue: weekDisplay,
          reason:
            rawNetDisplay === '(Blank)'
              ? 'Missing Net Sales (blank cell)'
              : `Invalid Net Sales value ("${rawNetDisplay}")`,
          categoryType: 'net_sales',
        });
        return;
      }

      trackRawWeek(weekDisplay, weekInfo.label, excelRowNumber, storeDisplay, 'valid');

      if (returnsVal === null && returnRateRes.value !== null) {
        const ratePct = scaleReturnRate ? returnRateRes.value * 100 : returnRateRes.value;
        returnsVal = (netSales * Math.max(0, ratePct)) / 100;
      }

      if (discountsVal === null && discountRateRes.value !== null) {
        const ratePct = scaleDiscountRate ? discountRateRes.value * 100 : discountRateRes.value;
        const base = grossRes.value ?? netSales;
        discountsVal = (base * Math.max(0, ratePct)) / 100;
      }

      if (returnsVal !== null) anyReturnValue = true;
      if (discountsVal !== null) anyDiscountValue = true;
      if (grossRes.value !== null) anyGrossSalesValue = true;

      const storeInfo = storeLookup.get(storeKey);
      const storeMatched = Boolean(storeInfo);
      if (storeMatched) {
        matchedRecords++;
      } else {
        unmatchedRecords++;
        unmatchedStoreIdSet.add(cleanStringValue(row[weeklyMapping.storeId!], storeKey));
      }

      const targetRes = weeklyMapping.targetSales
        ? cleanNumericValue(row[weeklyMapping.targetSales])
        : { value: null, wasInvalid: false, hadPercentSign: false };
      if (targetRes.wasInvalid) {
        invalidNumericCells++;
        hasCoercedFields = true;
      }

      let targetSales = targetRes.value;
      if (targetSales === null && storeInfo?.weeklyTarget !== null && storeInfo?.weeklyTarget !== undefined) {
        const div = storeWeekRowCounts.get(`${storeKey}::${weekInfo.sortKey}`) ?? 1;
        targetSales = storeInfo.weeklyTarget / Math.max(1, div);
      }
      if (targetSales !== null) anyTargetValue = true;

      const txnRes = weeklyMapping.transactions
        ? cleanNumericValue(row[weeklyMapping.transactions])
        : { value: null, wasInvalid: false, hadPercentSign: false };
      const atvRes = weeklyMapping.avgTransactionValue
        ? cleanNumericValue(row[weeklyMapping.avgTransactionValue])
        : { value: null, wasInvalid: false, hadPercentSign: false };
      if (txnRes.wasInvalid || atvRes.wasInvalid) {
        invalidNumericCells++;
        hasCoercedFields = true;
      }
      let transactions = txnRes.value;
      if (transactions === null && atvRes.value !== null && atvRes.value > 0) {
        transactions = netSales / atvRes.value;
      }
      if (transactions !== null) anyTxnValue = true;

      const visitorsRes = weeklyMapping.visitors
        ? cleanNumericValue(row[weeklyMapping.visitors])
        : { value: null, wasInvalid: false, hadPercentSign: false };
      let visitors: number | null = visitorsRes.value;
      if (visitorsRes.wasInvalid || (visitors !== null && visitors < 0)) {
        invalidNumericCells++;
        hasCoercedFields = true;
        if (visitors !== null && visitors < 0) visitors = null;
      }
      if (visitors !== null) anyVisitorValue = true;

      const unitsRes = weeklyMapping.unitsSold
        ? cleanNumericValue(row[weeklyMapping.unitsSold])
        : { value: null, wasInvalid: false, hadPercentSign: false };

      const stockoutRateRes = weeklyMapping.stockoutRate
        ? cleanNumericValue(row[weeklyMapping.stockoutRate])
        : { value: null, wasInvalid: false, hadPercentSign: false };
      const stockoutsCountRes = weeklyMapping.stockoutsCount
        ? cleanNumericValue(row[weeklyMapping.stockoutsCount])
        : { value: null, wasInvalid: false, hadPercentSign: false };
      const dosRes = weeklyMapping.daysOfSupply
        ? cleanNumericValue(row[weeklyMapping.daysOfSupply])
        : { value: null, wasInvalid: false, hadPercentSign: false };
      const rawRiskLabel = weeklyMapping.stockoutRisk
        ? cleanStringValue(row[weeklyMapping.stockoutRisk], '')
        : '';

      if (stockoutRateRes.wasInvalid || stockoutsCountRes.wasInvalid || dosRes.wasInvalid) {
        invalidNumericCells++;
        hasCoercedFields = true;
      }

      const normalizedStockoutRate =
        stockoutRateRes.value !== null
          ? scaleStockoutRate
            ? stockoutRateRes.value * 100
            : stockoutRateRes.value
          : null;

      const stockoutClass = classifyStockoutRisk({
        rawLabel: rawRiskLabel || null,
        ratePct: normalizedStockoutRate,
        count: stockoutsCountRes.value,
        daysOfSupply: dosRes.value,
      });

      if (stockoutClass.score !== null) anyStockoutValue = true;

      const rawStoreId = cleanStringValue(row[weeklyMapping.storeId!], storeKey);

      records.push({
        id: `${index}-${storeKey}-${weekInfo.sortKey}`,
        rowIndex: excelRowNumber,
        storeId: storeInfo?.storeId ?? rawStoreId,
        storeName: storeInfo?.storeName ?? `Store ${rawStoreId}`,
        region: storeInfo?.region ?? 'Unassigned',
        city: storeInfo?.city ?? 'Unknown',
        storeFormat: storeInfo?.storeFormat ?? 'Unknown',
        storeMatched,
        weekLabel: weekInfo.label,
        weekSortKey: weekInfo.sortKey,
        category: weeklyMapping.category
          ? cleanStringValue(row[weeklyMapping.category], 'Uncategorized')
          : 'All Categories',
        netSales,
        grossSales: grossRes.value,
        targetSales,
        transactions,
        visitors,
        returns: returnsVal,
        discounts: discountsVal,
        unitsSold: unitsRes.value,
        stockoutScore: stockoutClass.score,
        stockoutRatePct: normalizedStockoutRate,
        stockoutsCount: stockoutsCountRes.value,
        daysOfSupply: dosRes.value,
        stockoutLevel: stockoutClass.level,
        hasCoercedFields,
      });
    });
  }

  // Compute Week Coverage Audit across raw vs normalized dashboard weeks
  const rawNonBlankEntries = Array.from(rawWeekStats.values()).filter(
    (s) => s.rawWeekValue !== '(Blank)'
  );
  const missingOrExcludedWeeks: MissingWeekAuditItem[] = rawNonBlankEntries
    .filter((s) => s.validCount === 0)
    .map((s) => {
      const reasonsArr = Array.from(s.reasons);
      const reasonCategory: MissingWeekAuditItem['reasonCategory'] =
        reasonsArr.length > 1
          ? 'multiple'
          : reasonsArr[0] ?? 'invalid_date';
      const reason =
        reasonCategory === 'invalid_date'
          ? `Unrecognized or invalid Week/Date value ("${s.rawWeekValue}") failed date validation`
          : reasonCategory === 'missing_store_id'
            ? `All ${s.rowCount} row(s) with this Week/Date had blank Store ID`
            : reasonCategory === 'missing_net_sales'
              ? `All ${s.rowCount} row(s) with this Week/Date had missing or invalid Net Sales`
              : `Rows were excluded by multiple validation checks (${reasonsArr.join(', ')})`;
      return {
        rawWeekValue: s.rawWeekValue,
        normalizedLabel: s.normalizedLabel,
        rowCount: s.rowCount,
        rowNumbers: s.rowNumbers,
        storeIds: Array.from(s.storeIds),
        reasonCategory,
        reason,
      };
    });

  const mergedFormatWeeks: MergedWeekFormatItem[] = [];
  for (const [weekLabel, variantMap] of normalizedVariantsMap.entries()) {
    if (variantMap.size > 1) {
      mergedFormatWeeks.push({
        weekLabel,
        rawVariants: Array.from(variantMap.values()),
      });
    }
  }

  const weekCoverage: WeekCoverageAudit = {
    rawNonBlankDistinctCount: rawNonBlankEntries.length,
    validNormalizedDistinctCount: normalizedVariantsMap.size,
    missingOrExcludedWeeks,
    mergedFormatWeeks,
  };

  if (unmatchedRecords > 0) {
    const sampleIds = Array.from(unmatchedStoreIdSet).slice(0, 5).join(', ');
    const more = unmatchedStoreIdSet.size > 5 ? ` (+${unmatchedStoreIdSet.size - 5} more)` : '';
    issues.push({
      id: 'join-unmatched-stores',
      source: 'join',
      severity: 'warning',
      title: `${unmatchedStoreIdSet.size} Store ID(s) not found in Store Master`,
      detail: `${unmatchedRecords} weekly sales row(s) had Store IDs absent from store_master.xlsx (${sampleIds}${more}). They are grouped under Region "Unassigned".`,
      affectedCount: unmatchedRecords,
    });
  }

  if (invalidNumericCells > 0) {
    issues.push({
      id: 'ws-invalid-numbers',
      source: 'weekly_sales',
      severity: 'warning',
      title: 'Invalid or non-numeric values handled safely',
      detail: `${invalidNumericCells} cell(s) contained non-numeric text and were safely excluded or coerced to null without breaking aggregations.`,
      affectedCount: invalidNumericCells,
    });
  }

  if (excludedRows.length > 0) {
    issues.push({
      id: 'ws-skipped-rows',
      source: 'weekly_sales',
      severity: 'warning',
      title: `${excludedRows.length} row(s) excluded during validation`,
      detail: `Excluded ${excludedRows.length} row(s): Store ID missing (${missingStoreIdCells}), Week/Date blank or invalid (${missingWeekCells}), Net Sales missing/invalid (${missingNetSalesCells}). Inspect the exact row details below.`,
      affectedCount: excludedRows.length,
    });
  }

  if (missingOrExcludedWeeks.length > 0 || mergedFormatWeeks.length > 0) {
    const parts: string[] = [];
    if (missingOrExcludedWeeks.length > 0) {
      parts.push(
        `${missingOrExcludedWeeks.length} raw Week/Date value(s) (${missingOrExcludedWeeks.map((m) => `"${m.rawWeekValue}"`).join(', ')}) produced 0 valid rows`
      );
    }
    if (mergedFormatWeeks.length > 0) {
      parts.push(
        `${mergedFormatWeeks.length} dashboard week(s) merged multiple distinct raw date formats`
      );
    }
    issues.push({
      id: 'ws-week-coverage-audit',
      source: 'weekly_sales',
      severity: 'warning',
      title: `Week Coverage: ${weekCoverage.validNormalizedDistinctCount} valid dashboard week(s) from ${weekCoverage.rawNonBlankDistinctCount} distinct raw date value(s)`,
      detail: `${parts.join('; ')}. Check the Week Coverage Audit section below for exact row numbers and original values.`,
      affectedCount: missingOrExcludedWeeks.length + mergedFormatWeeks.length,
    });
  }

  const hasCriticalErrors = issues.some((i) => i.severity === 'error');

  return {
    records,
    validation: {
      isValid: !hasCriticalErrors && records.length > 0,
      weeklySalesRowsRaw: weeklyRows.length,
      weeklySalesRowsValid: records.length,
      storeMasterRowsRaw: storeRows.length,
      storeMasterRowsValid,
      matchedRecords,
      unmatchedRecords,
      unmatchedStoreIds: Array.from(unmatchedStoreIdSet),
      invalidNumericCells,
      missingWeekCells,
      missingStoreIdCells,
      missingNetSalesCells,
      excludedRows,
      weekCoverage,
      hasTargetData: anyTargetValue,
      hasGrossSalesData: anyGrossSalesValue,
      hasTransactionData: anyTxnValue,
      hasVisitorData: anyVisitorValue,
      hasReturnData: anyReturnValue,
      hasDiscountData: anyDiscountValue,
      hasStockoutData: anyStockoutValue,
      stockoutMode,
      issues,
    },
  };
}
