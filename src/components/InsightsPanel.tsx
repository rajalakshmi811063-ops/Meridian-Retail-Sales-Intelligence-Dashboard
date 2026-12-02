import React from 'react';
import { AlertTriangle, RotateCcw, TrendingDown, TrendingUp } from 'lucide-react';
import type { BusinessInsights } from '../types/retail';
import { formatCurrency, formatPercent } from '../utils/analyticsEngine';

interface InsightsPanelProps {
  insights: BusinessInsights;
  hasTargetData: boolean;
  hasReturnData: boolean;
}

export function InsightsPanel({
  insights,
  hasTargetData,
  hasReturnData,
}: InsightsPanelProps) {
  return (
    <section aria-label="Business Insights" className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Business Insights</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Actionable regional gaps, underperforming stores, and category return exposure derived from your active filter scope
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {/* 1. Best & Worst Regions */}
        <article className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">Best & Worst Regions</h3>
              {insights.regionSpreadPct !== null && (
                <span className="text-xs text-slate-500 tabular-nums">
                  {insights.regionSpreadPct.toFixed(1)} pp spread
                </span>
              )}
            </div>

            {!insights.bestRegion ? (
              <p className="text-xs text-slate-500 py-6">
                No regional breakdown available for the current selection.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/40 p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-emerald-800 flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5" />
                      Top Region
                    </span>
                    <span className="text-xs font-mono font-semibold text-emerald-800 tabular-nums">
                      {insights.bestRegion.achievementPct !== null
                        ? `${formatPercent(insights.bestRegion.achievementPct)} of target`
                        : `${formatPercent(insights.bestRegion.sharePct)} share`}
                    </span>
                  </div>
                  <p className="text-base font-bold text-slate-900">{insights.bestRegion.region}</p>
                  <p className="text-xs text-slate-600 tabular-nums">
                    {formatCurrency(insights.bestRegion.netSales)} net sales ·{' '}
                    {insights.bestRegion.storeCount} store
                    {insights.bestRegion.storeCount === 1 ? '' : 's'}
                  </p>
                </div>

                {insights.worstRegion &&
                  insights.worstRegion.region !== insights.bestRegion.region && (
                    <div className="rounded-lg border border-red-200/80 bg-red-50/40 p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-red-800 flex items-center gap-1.5">
                          <TrendingDown className="w-3.5 h-3.5" />
                          Lagging Region
                        </span>
                        <span className="text-xs font-mono font-semibold text-red-800 tabular-nums">
                          {insights.worstRegion.achievementPct !== null
                            ? `${formatPercent(insights.worstRegion.achievementPct)} of target`
                            : `${formatPercent(insights.worstRegion.sharePct)} share`}
                        </span>
                      </div>
                      <p className="text-base font-bold text-slate-900">
                        {insights.worstRegion.region}
                      </p>
                      <p className="text-xs text-slate-600 tabular-nums">
                        {formatCurrency(insights.worstRegion.netSales)} net sales ·{' '}
                        {insights.worstRegion.storeCount} store
                        {insights.worstRegion.storeCount === 1 ? '' : 's'}
                      </p>
                    </div>
                  )}
              </div>
            )}
          </div>
        </article>

        {/* 2. Stores Missing Targets */}
        <article className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">Stores Missing Targets</h3>
            {hasTargetData && (
              <span className="text-xs font-medium text-red-700 tabular-nums">
                {insights.storesMissingTargets.length} of {insights.totalTargetedStores} below 100%
              </span>
            )}
          </div>

          {!hasTargetData ? (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-500 text-center py-6">
              Target Sales data is not mapped in the current workbook.
            </div>
          ) : insights.storesMissingTargets.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-emerald-700 bg-emerald-50/50 border border-emerald-200/70 rounded-lg p-4 text-center">
              All {insights.totalTargetedStores} store{insights.totalTargetedStores === 1 ? '' : 's'} within the active filter selection met or exceeded their sales targets.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto pr-1">
              {insights.storesMissingTargets.map((store) => (
                <div
                  key={store.storeId}
                  className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{store.storeName}</p>
                    <p className="text-xs text-slate-500 truncate tabular-nums">
                      {store.region} · {formatCurrency(store.netSales, true)} / {formatCurrency(store.targetSales, true)}
                    </p>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <p className="text-xs font-mono font-semibold text-red-700">
                      {formatPercent(store.achievementPct)}
                    </p>
                    <p className="text-xs text-slate-500">
                      -{formatCurrency(Math.abs(store.variance ?? 0), true)} gap
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>

        {/* 3. Categories with High Return Rates */}
        <article className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              High Return Rate Categories
            </h3>
            {hasReturnData && insights.networkAvgReturnRatePct !== null && (
              <span className="text-xs text-slate-500 tabular-nums">
                Avg {formatPercent(insights.networkAvgReturnRatePct)}
              </span>
            )}
          </div>

          {!hasReturnData ? (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-500 text-center py-6">
              Returns data is not mapped in the current workbook.
            </div>
          ) : insights.highReturnCategories.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-4 text-center">
              No categories exceed the network return rate average.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto pr-1">
              {insights.highReturnCategories.map((cat) => (
                <div
                  key={cat.category}
                  className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {(cat.returnRatePct ?? 0) >= 8 ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                      ) : (
                        <RotateCcw className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      )}
                      <p className="text-sm font-medium text-slate-900 truncate">{cat.category}</p>
                    </div>
                    <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                      {formatCurrency(cat.returnsAmount, true)} returned ·{' '}
                      {formatCurrency(cat.netSales, true)} net
                    </p>
                  </div>

                  <div className="text-right shrink-0 tabular-nums">
                    <p
                      className={`text-xs font-mono font-semibold ${
                        (cat.returnRatePct ?? 0) >= 8 ? 'text-red-700' : 'text-amber-700'
                      }`}
                    >
                      {formatPercent(cat.returnRatePct)}
                    </p>
                    <p className="text-xs text-slate-500">
                      {cat.deltaVsAvgPct >= 0 ? '+' : ''}
                      {cat.deltaVsAvgPct.toFixed(1)} pp vs avg
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>
      </div>
    </section>
  );
}
