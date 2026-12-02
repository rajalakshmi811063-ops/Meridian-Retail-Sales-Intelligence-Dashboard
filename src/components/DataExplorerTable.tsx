import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from 'lucide-react';
import type { MergedSalesRecord } from '../types/retail';
import { formatCurrency, formatNumber } from '../utils/analyticsEngine';

interface DataExplorerTableProps {
  records: MergedSalesRecord[];
}

type SortKey =
  | 'weekSortKey'
  | 'storeName'
  | 'region'
  | 'category'
  | 'netSales'
  | 'targetSales'
  | 'returns'
  | 'discounts'
  | 'stockoutScore';

const PAGE_SIZE = 15;

export function DataExplorerTable({ records }: DataExplorerTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>('netSales');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const showVisitors = useMemo(() => records.some((r) => r.visitors !== null), [records]);

  useEffect(() => {
    setPage(1);
  }, [records]);

  const sorted = useMemo(() => {
    const copy = [...records];
    copy.sort((a, b) => {
      const valA = a[sortKey];
      const valB = b[sortKey];
      if (valA === null && valB === null) return 0;
      if (valA === null) return 1;
      if (valB === null) return -1;

      if (typeof valA === 'number' && typeof valB === 'number') {
        return sortDir === 'asc' ? valA - valB : valB - valA;
      }
      return sortDir === 'asc'
        ? String(valA).localeCompare(String(valB))
        : String(valB).localeCompare(String(valA));
    });
    return copy;
  }, [records, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = sorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'storeName' || key === 'region' || key === 'category' ? 'asc' : 'desc');
    }
    setPage(1);
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return null;
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 inline ml-1" />
    ) : (
      <ArrowDown className="w-3 h-3 inline ml-1" />
    );
  };

  return (
    <section aria-label="Filtered Dataset Explorer" className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Filtered Sales Ledger</h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            Joined weekly sales and store master records ({records.length.toLocaleString()} matching rows)
          </p>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center gap-2 text-xs text-slate-600 tabular-nums">
            <span>
              Page {safePage} of {totalPages}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                aria-label="Previous page"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                aria-label="Next page"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {records.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
          No records match the current filter selection. Try adjusting or resetting your filters.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 whitespace-nowrap">
                <th className="py-2.5 pr-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('weekSortKey')}
                    className="hover:text-slate-900 cursor-pointer"
                  >
                    Week {renderSortIcon('weekSortKey')}
                  </button>
                </th>
                <th className="py-2.5 pr-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('storeName')}
                    className="hover:text-slate-900 cursor-pointer"
                  >
                    Store {renderSortIcon('storeName')}
                  </button>
                </th>
                <th className="py-2.5 pr-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('region')}
                    className="hover:text-slate-900 cursor-pointer"
                  >
                    Region · City {renderSortIcon('region')}
                  </button>
                </th>
                <th className="py-2.5 pr-4">Format</th>
                <th className="py-2.5 pr-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('category')}
                    className="hover:text-slate-900 cursor-pointer"
                  >
                    Category {renderSortIcon('category')}
                  </button>
                </th>
                <th className="py-2.5 pr-4 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('netSales')}
                    className="hover:text-slate-900 cursor-pointer"
                  >
                    Net Sales {renderSortIcon('netSales')}
                  </button>
                </th>
                <th className="py-2.5 pr-4 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('targetSales')}
                    className="hover:text-slate-900 cursor-pointer"
                  >
                    Target {renderSortIcon('targetSales')}
                  </button>
                </th>
                <th className="py-2.5 pr-4 text-right">Txns</th>
                {showVisitors && <th className="py-2.5 pr-4 text-right">Visitors</th>}
                <th className="py-2.5 pr-4 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('returns')}
                    className="hover:text-slate-900 cursor-pointer"
                  >
                    Returns {renderSortIcon('returns')}
                  </button>
                </th>
                <th className="py-2.5 pr-4 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('discounts')}
                    className="hover:text-slate-900 cursor-pointer"
                  >
                    Discounts {renderSortIcon('discounts')}
                  </button>
                </th>
                <th className="py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('stockoutScore')}
                    className="hover:text-slate-900 cursor-pointer"
                  >
                    Stockout Risk {renderSortIcon('stockoutScore')}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {pageRows.map((row) => {
                const riskColor =
                  row.stockoutLevel === 'High'
                    ? 'text-red-700'
                    : row.stockoutLevel === 'Medium'
                      ? 'text-amber-700'
                      : row.stockoutLevel === 'Low'
                        ? 'text-emerald-700'
                        : 'text-slate-400';

                return (
                  <tr key={row.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 pr-4 font-mono text-slate-700 whitespace-nowrap tabular-nums">
                      {row.weekLabel}
                    </td>
                    <td className="py-2.5 pr-4 whitespace-nowrap">
                      <span className="font-medium text-slate-900">{row.storeName}</span>
                      <span className="text-slate-400 ml-1.5 font-mono">{row.storeId}</span>
                      {!row.storeMatched && (
                        <span className="text-amber-700 ml-1.5">(Unmatched)</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-600 whitespace-nowrap">
                      {row.region} · {row.city}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-600 whitespace-nowrap">
                      {row.storeFormat}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-800 whitespace-nowrap">{row.category}</td>
                    <td className="py-2.5 pr-4 text-right font-mono font-medium text-slate-900 tabular-nums whitespace-nowrap">
                      {formatCurrency(row.netSales)}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                      {formatCurrency(row.targetSales)}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                      {formatNumber(row.transactions)}
                    </td>
                    {showVisitors && (
                      <td className="py-2.5 pr-4 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                        {formatNumber(row.visitors)}
                      </td>
                    )}
                    <td className="py-2.5 pr-4 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                      {formatCurrency(row.returns)}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                      {formatCurrency(row.discounts)}
                    </td>
                    <td className={`py-2.5 text-right font-medium whitespace-nowrap tabular-nums ${riskColor}`}>
                      {row.stockoutScore !== null
                        ? `${row.stockoutLevel} (${row.stockoutScore.toFixed(0)})`
                        : 'N/A'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
