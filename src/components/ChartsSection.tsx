import React, { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  CategoryMetric,
  RegionMetric,
  StockoutRiskItem,
  StoreMetric,
  WeeklyTrendPoint,
} from '../types/retail';
import { formatCurrency, formatPercent } from '../utils/analyticsEngine';

interface ChartsSectionProps {
  weeklyTrend: WeeklyTrendPoint[];
  regionSales: RegionMetric[];
  categoryPerf: CategoryMetric[];
  storeLeaderboard: StoreMetric[];
  stockoutByCategory: StockoutRiskItem[];
  stockoutByStore: StockoutRiskItem[];
  hasTargetData: boolean;
  hasReturnData: boolean;
  hasStockoutData: boolean;
  stockoutMode: string;
}

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name: string; value: number; color: string; dataKey: string }>;
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-lg px-3.5 py-2.5 text-xs space-y-1.5 min-w-[180px]">
      <p className="font-semibold text-slate-900 border-b border-slate-100 pb-1">{label}</p>
      {payload.map((entry) => {
        const isPct =
          entry.dataKey.toLowerCase().includes('pct') ||
          entry.dataKey.toLowerCase().includes('rate') ||
          entry.dataKey.toLowerCase().includes('score');
        return (
          <div key={entry.dataKey} className="flex items-center justify-between gap-4">
            <span className="text-slate-600 flex items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-xs shrink-0"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-medium text-slate-900 tabular-nums">
              {isPct ? `${Number(entry.value).toFixed(1)}%` : formatCurrency(Number(entry.value))}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function formatAxisCurrency(val: number): string {
  if (Math.abs(val) >= 1_000_000) return `$${(val / 1_000_000).toFixed(1)}M`;
  if (Math.abs(val) >= 1_000) return `$${(val / 1_000).toFixed(0)}K`;
  return `$${val}`;
}

export function ChartsSection({
  weeklyTrend,
  regionSales,
  categoryPerf,
  storeLeaderboard,
  stockoutByCategory,
  stockoutByStore,
  hasTargetData,
  hasReturnData,
  hasStockoutData,
  stockoutMode,
}: ChartsSectionProps) {
  const [categoryView, setCategoryView] = useState<'returns' | 'target'>(
    hasReturnData ? 'returns' : 'target'
  );
  const [storeSortMode, setStoreSortMode] = useState<'top' | 'bottom' | 'all'>('top');
  const [stockoutGroup, setStockoutGroup] = useState<'category' | 'store'>('category');

  const activeCategoryView =
    categoryView === 'returns' && !hasReturnData
      ? 'target'
      : categoryView === 'target' && !hasTargetData && hasReturnData
        ? 'returns'
        : categoryView;

  const displayedStores = useMemo(() => {
    if (storeLeaderboard.length === 0) return [];
    const sorted = [...storeLeaderboard];
    if (storeSortMode === 'bottom') {
      sorted.sort((a, b) => {
        if (a.achievementPct !== null && b.achievementPct !== null) {
          return a.achievementPct - b.achievementPct;
        }
        return a.netSales - b.netSales;
      });
      return sorted.slice(0, 8);
    }
    sorted.sort((a, b) => b.netSales - a.netSales);
    return storeSortMode === 'all' ? sorted : sorted.slice(0, 8);
  }, [storeLeaderboard, storeSortMode]);

  const displayedStockout = useMemo(() => {
    const src = stockoutGroup === 'category' ? stockoutByCategory : stockoutByStore;
    return src.slice(0, 8);
  }, [stockoutGroup, stockoutByCategory, stockoutByStore]);

  const maxStoreSales = useMemo(() => {
    return Math.max(1, ...storeLeaderboard.map((s) => s.netSales));
  }, [storeLeaderboard]);

  return (
    <section aria-label="Performance Charts" className="space-y-6">
      {/* Row 1: Weekly Sales Trend (8 cols) + Sales by Region (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <article className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Weekly Sales Trend</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {hasTargetData
                  ? 'Weekly Net Sales compared against Target Sales'
                  : 'Weekly Net Sales trajectory across reporting periods'}
              </p>
            </div>
            <span className="text-xs text-slate-500 tabular-nums">
              {weeklyTrend.length} week{weeklyTrend.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="h-72 w-full">
            {weeklyTrend.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-500">
                No weekly data matches the current filters.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={weeklyTrend} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="netSalesGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#1D4ED8" stopOpacity={0.16} />
                      <stop offset="95%" stopColor="#1D4ED8" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="weekLabel"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickLine={false}
                    axisLine={{ stroke: '#E2E8F0' }}
                  />
                  <YAxis
                    tickFormatter={formatAxisCurrency}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickLine={false}
                    axisLine={false}
                    width={62}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend
                    wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }}
                    iconType="plainline"
                  />
                  <Area
                    type="monotone"
                    dataKey="netSales"
                    name="Net Sales"
                    stroke="#1D4ED8"
                    strokeWidth={2.5}
                    fill="url(#netSalesGradient)"
                    activeDot={{ r: 5 }}
                  />
                  {hasTargetData && (
                    <Line
                      type="monotone"
                      dataKey="targetSales"
                      name="Target Sales"
                      stroke="#64748B"
                      strokeWidth={2}
                      strokeDasharray="5 4"
                      dot={false}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </article>

        <article className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Sales by Region</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Net Sales and Target comparison across geographic regions
              </p>
            </div>
            <span className="text-xs text-slate-500 tabular-nums">
              {regionSales.length} region{regionSales.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="h-72 w-full">
            {regionSales.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-500">
                No regional data matches the current filters.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={regionSales} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="region"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickLine={false}
                    axisLine={{ stroke: '#E2E8F0' }}
                  />
                  <YAxis
                    tickFormatter={formatAxisCurrency}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickLine={false}
                    axisLine={false}
                    width={62}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                  <Bar
                    dataKey="netSales"
                    name="Net Sales"
                    fill="#1D4ED8"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={38}
                  />
                  {hasTargetData && (
                    <Bar
                      dataKey="targetSales"
                      name="Target Sales"
                      fill="#CBD5E1"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={38}
                    />
                  )}
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </article>
      </div>

      {/* Row 2: Category Performance (6 cols) + Stockout Risk (6 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <article className="xl:col-span-6 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Category Performance</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {activeCategoryView === 'returns' && hasReturnData
                  ? 'Net Sales volume alongside Return Rate (%)'
                  : 'Net Sales volume vs Target Sales by product category'}
              </p>
            </div>

            {(hasReturnData || hasTargetData) && (
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {hasReturnData && (
                  <button
                    type="button"
                    onClick={() => setCategoryView('returns')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      activeCategoryView === 'returns'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Sales & Returns
                  </button>
                )}
                {hasTargetData && (
                  <button
                    type="button"
                    onClick={() => setCategoryView('target')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      activeCategoryView === 'target'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Sales vs Target
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="h-72 w-full">
            {categoryPerf.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-500">
                No category data matches the current filters.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={categoryPerf.slice(0, 10)}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="category"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickLine={false}
                    axisLine={{ stroke: '#E2E8F0' }}
                    interval={0}
                    angle={categoryPerf.length > 5 ? -15 : 0}
                    textAnchor={categoryPerf.length > 5 ? 'end' : 'middle'}
                    height={categoryPerf.length > 5 ? 48 : 30}
                  />
                  <YAxis
                    yAxisId="left"
                    tickFormatter={formatAxisCurrency}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickLine={false}
                    axisLine={false}
                    width={62}
                  />
                  {activeCategoryView === 'returns' && hasReturnData && (
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      tickFormatter={(v) => `${v}%`}
                      tick={{ fontSize: 11, fill: '#DC2626' }}
                      tickLine={false}
                      axisLine={false}
                      width={42}
                    />
                  )}
                  <Tooltip content={<CustomTooltip />} />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                  <Bar
                    yAxisId="left"
                    dataKey="netSales"
                    name="Net Sales"
                    fill="#2563EB"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={36}
                  />
                  {activeCategoryView === 'target' && hasTargetData && (
                    <Bar
                      yAxisId="left"
                      dataKey="targetSales"
                      name="Target Sales"
                      fill="#CBD5E1"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={36}
                    />
                  )}
                  {activeCategoryView === 'returns' && hasReturnData && (
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="returnRatePct"
                      name="Return Rate (%)"
                      stroke="#DC2626"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#DC2626' }}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </article>

        {/* Stockout Risk */}
        <article className="xl:col-span-6 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Stockout Risk</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {hasStockoutData
                  ? `Risk score (0–100) derived from ${
                      stockoutMode === 'rate'
                        ? 'stockout rate %'
                        : stockoutMode === 'count'
                          ? 'stockout incidents'
                          : stockoutMode === 'days_of_supply'
                            ? 'days of supply'
                            : 'risk level'
                    } · High >= 60 · Med 30–59`
                  : 'Inventory availability risk exposure'}
              </p>
            </div>

            {hasStockoutData && (
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setStockoutGroup('category')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    stockoutGroup === 'category'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  By Category
                </button>
                <button
                  type="button"
                  onClick={() => setStockoutGroup('store')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    stockoutGroup === 'store'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  By Store
                </button>
              </div>
            )}
          </div>

          <div className="h-72 w-full">
            {!hasStockoutData ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-6 bg-slate-50/70 rounded-lg border border-dashed border-slate-200">
                <p className="text-sm font-medium text-slate-800">
                  No stockout or inventory column mapped
                </p>
                <p className="text-xs text-slate-500 mt-1 max-w-sm leading-relaxed">
                  Include a column like <span className="font-mono">stockout_rate</span>,{' '}
                  <span className="font-mono">stockouts</span>,{' '}
                  <span className="font-mono">days_of_supply</span>, or{' '}
                  <span className="font-mono">stockout_risk</span> in retail_weekly_sales.xlsx, or
                  map it via Columns & Validation.
                </p>
              </div>
            ) : displayedStockout.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-500">
                No stockout records match the current filters.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={displayedStockout}
                  layout="vertical"
                  margin={{ top: 4, right: 24, left: 8, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis
                    type="number"
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickLine={false}
                    axisLine={{ stroke: '#E2E8F0' }}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={130}
                    tick={{ fontSize: 11, fill: '#334155' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const item = payload[0].payload as StockoutRiskItem;
                      return (
                        <div className="bg-white border border-slate-200 rounded-lg shadow-lg px-3.5 py-2.5 text-xs space-y-1">
                          <p className="font-semibold text-slate-900">{item.label}</p>
                          <p className="text-slate-500">{item.sublabel}</p>
                          <div className="pt-1 border-t border-slate-100 space-y-1 tabular-nums">
                            <p className="text-slate-700">
                              Risk Level:{' '}
                              <span
                                className={`font-semibold ${
                                  item.riskLevel === 'High'
                                    ? 'text-red-700'
                                    : item.riskLevel === 'Medium'
                                      ? 'text-amber-700'
                                      : 'text-emerald-700'
                                }`}
                              >
                                {item.riskLevel} ({item.riskScore.toFixed(1)}/100)
                              </span>
                            </p>
                            {item.stockoutRatePct !== null && (
                              <p className="text-slate-600">
                                Avg Stockout Rate: {item.stockoutRatePct.toFixed(1)}%
                              </p>
                            )}
                            {item.daysOfSupply !== null && (
                              <p className="text-slate-600">
                                Avg Days of Supply: {item.daysOfSupply.toFixed(1)} days
                              </p>
                            )}
                            <p className="text-slate-600">
                              Exposed Sales: {formatCurrency(item.netSalesAtRisk)}
                            </p>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="riskScore"
                    name="Stockout Risk Score"
                    radius={[0, 4, 4, 0]}
                    maxBarSize={22}
                  >
                    {displayedStockout.map((entry) => {
                      const fill =
                        entry.riskLevel === 'High'
                          ? '#DC2626'
                          : entry.riskLevel === 'Medium'
                            ? '#D97706'
                            : '#16A34A';
                      return <Cell key={entry.id} fill={fill} />;
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </article>
      </div>

      {/* Row 3: Store Leaderboard (full width structured table + bar benchmark) */}
      <article className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Store Leaderboard</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ranked store performance across Net Sales, Target Achievement, ATV, and Return Rate
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setStoreSortMode('top')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                storeSortMode === 'top'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Top Performing
            </button>
            <button
              type="button"
              onClick={() => setStoreSortMode('bottom')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                storeSortMode === 'bottom'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Needs Attention
            </button>
            <button
              type="button"
              onClick={() => setStoreSortMode('all')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                storeSortMode === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All ({storeLeaderboard.length})
            </button>
          </div>
        </div>

        {displayedStores.length === 0 ? (
          <p className="text-sm text-slate-500 py-8 text-center">
            No stores match the active filter criteria.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pr-4 w-12">Rank</th>
                  <th className="py-2.5 pr-4">Store</th>
                  <th className="py-2.5 pr-4">Region · Format</th>
                  <th className="py-2.5 pr-4 text-right">Net Sales</th>
                  <th className="py-2.5 pr-4 text-right">Target Sales</th>
                  <th className="py-2.5 px-4 w-36 hidden lg:table-cell">Relative Volume</th>
                  <th className="py-2.5 pr-4 text-right">Target Ach.</th>
                  <th className="py-2.5 pr-4 text-right">ATV</th>
                  <th className="py-2.5 text-right">Return Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {displayedStores.map((store) => {
                  const pctBar = Math.max(4, Math.round((store.netSales / maxStoreSales) * 100));
                  const ach = store.achievementPct;
                  const achColor =
                    ach === null
                      ? 'text-slate-500'
                      : ach >= 100
                        ? 'text-emerald-700'
                        : ach >= 92
                          ? 'text-amber-700'
                          : 'text-red-700';

                  return (
                    <tr key={store.storeId} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 pr-4 font-mono text-xs text-slate-500 tabular-nums">
                        #{store.rank}
                      </td>
                      <td className="py-3 pr-4">
                        <div className="font-medium text-slate-900">{store.storeName}</div>
                        <div className="text-xs text-slate-500">
                          {store.storeId} · {store.city}
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-600 whitespace-nowrap">
                        {store.region} · {store.storeFormat}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(store.netSales)}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono text-xs text-slate-600 tabular-nums">
                        {store.targetSales > 0 ? formatCurrency(store.targetSales) : 'N/A'}
                      </td>
                      <td className="py-3 px-4 hidden lg:table-cell">
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-600 rounded-full"
                            style={{ width: `${pctBar}%` }}
                          />
                        </div>
                      </td>
                      <td className={`py-3 pr-4 text-right font-mono text-xs font-semibold tabular-nums ${achColor}`}>
                        {ach !== null ? (
                          <span>
                            {formatPercent(ach)}{' '}
                            <span className="font-sans font-normal opacity-80">
                              ({ach >= 100 ? 'On Target' : 'Missed'})
                            </span>
                          </span>
                        ) : (
                          'N/A'
                        )}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {formatCurrency(store.atv)}
                      </td>
                      <td className="py-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {formatPercent(store.returnRatePct)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </article>
    </section>
  );
}
