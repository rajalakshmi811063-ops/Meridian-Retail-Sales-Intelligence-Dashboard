import React from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import type { DashboardKPIs } from '../types/retail';
import { formatCurrency, formatNumber, formatPercent } from '../utils/analyticsEngine';

interface KpiGridProps {
  kpis: DashboardKPIs;
}

export function KpiGrid({ kpis }: KpiGridProps) {
  const achievement = kpis.targetAchievementPct;
  const achievementStatus =
    achievement === null
      ? { label: 'No Target Column', color: 'text-slate-500' }
      : achievement >= 100
        ? { label: 'On Target', color: 'text-emerald-700' }
        : achievement >= 92
          ? { label: 'Near Target', color: 'text-amber-700' }
          : { label: 'Below Target', color: 'text-red-700' };

  const returnRateStatus =
    kpis.returnRatePct === null
      ? { label: 'No Return Column', color: 'text-slate-500' }
      : kpis.returnRatePct >= 8
        ? { label: 'Elevated Returns', color: 'text-red-700' }
        : kpis.returnRatePct >= 5
          ? { label: 'Moderate Returns', color: 'text-amber-700' }
          : { label: 'Healthy Level', color: 'text-emerald-700' };

  const discountRateStatus =
    kpis.discountRatePct === null
      ? { label: 'No Discount Column', color: 'text-slate-500' }
      : kpis.discountRatePct >= 15
        ? { label: 'Heavy Promo', color: 'text-amber-700' }
        : { label: 'Controlled Promo', color: 'text-slate-600' };

  const conversionStatus =
    kpis.conversionRatePct === null
      ? { label: 'Visitor Data Missing', color: 'text-slate-500' }
      : { label: 'Txns / Visitors', color: 'text-slate-500' };

  const delta = kpis.latestWeekDeltaPct;

  return (
    <section aria-label="Key Performance Indicators">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* 1. Net Sales */}
        <article className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-medium text-slate-500">Net Sales</h3>
            {delta !== null && kpis.latestWeekLabel && kpis.previousWeekLabel && (
              <span
                title={`${kpis.latestWeekLabel} vs ${kpis.previousWeekLabel}`}
                className={`inline-flex items-center gap-0.5 text-xs font-medium tabular-nums ${
                  delta >= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {delta >= 0 ? (
                  <ArrowUpRight className="w-3.5 h-3.5" />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5" />
                )}
                {delta >= 0 ? '+' : ''}
                {delta.toFixed(1)}% WoW
              </span>
            )}
          </div>
          <div>
            <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {formatCurrency(kpis.netSales, true)}
            </p>
            <p className="text-xs text-slate-500 tabular-nums mt-1">
              {kpis.storeCount} store{kpis.storeCount === 1 ? '' : 's'} · {kpis.weekCount} week
              {kpis.weekCount === 1 ? '' : 's'}
            </p>
          </div>
        </article>

        {/* 2. Target Achievement */}
        <article className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-medium text-slate-500">Target Achievement</h3>
            <span className={`text-xs font-medium ${achievementStatus.color}`}>
              {achievementStatus.label}
            </span>
          </div>
          <div>
            <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {formatPercent(kpis.targetAchievementPct)}
            </p>
            <p className="text-xs text-slate-500 tabular-nums mt-1">
              {kpis.hasTargetData
                ? `Target ${formatCurrency(kpis.targetSales, true)} · ${
                    (kpis.targetVariance ?? 0) >= 0 ? '+' : ''
                  }${formatCurrency(kpis.targetVariance, true)}`
                : 'Map target_sales to enable'}
            </p>
          </div>
        </article>

        {/* 3. Average Transaction Value */}
        <article className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-medium text-slate-500">Avg Transaction Value</h3>
            <span className="text-xs font-medium text-slate-500">Net Sales / Txns</span>
          </div>
          <div>
            <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {formatCurrency(kpis.avgTransactionValue)}
            </p>
            <p className="text-xs text-slate-500 tabular-nums mt-1">
              {kpis.hasTransactionData
                ? `${formatNumber(kpis.transactions)} transactions`
                : 'Map transactions to enable'}
            </p>
          </div>
        </article>

        {/* 4. Return Rate */}
        <article className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-medium text-slate-500">Return Rate</h3>
            <span className={`text-xs font-medium ${returnRateStatus.color}`}>
              {returnRateStatus.label}
            </span>
          </div>
          <div>
            <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {formatPercent(kpis.returnRatePct)}
            </p>
            <p className="text-xs text-slate-500 tabular-nums mt-1">
              {kpis.hasReturnData
                ? `${formatCurrency(kpis.returnsAmount, true)} returned · vs Net Sales`
                : 'Map returns to enable'}
            </p>
          </div>
        </article>

        {/* 5. Discount Rate */}
        <article className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-medium text-slate-500">Discount Rate</h3>
            <span className={`text-xs font-medium ${discountRateStatus.color}`}>
              {discountRateStatus.label}
            </span>
          </div>
          <div>
            <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {formatPercent(kpis.discountRatePct)}
            </p>
            <p className="text-xs text-slate-500 tabular-nums mt-1">
              {kpis.hasDiscountData ? (
                <span>
                  {formatCurrency(kpis.discountsAmount, true)} · vs {kpis.discountDenominatorLabel}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1">
                  <Minus className="w-3 h-3" /> Map discounts to enable
                </span>
              )}
            </p>
          </div>
        </article>

        {/* 6. Conversion Rate */}
        <article className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-medium text-slate-500">Conversion Rate</h3>
            <span className={`text-xs font-medium ${conversionStatus.color}`}>
              {conversionStatus.label}
            </span>
          </div>
          <div>
            {kpis.conversionRatePct !== null ? (
              <>
                <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                  {formatPercent(kpis.conversionRatePct)}
                </p>
                <p className="text-xs text-slate-500 tabular-nums mt-1">
                  {formatNumber(kpis.transactions)} txns / {formatNumber(kpis.visitors)} visitors
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold text-slate-700 leading-snug py-1">
                  Conversion Rate: Not Available – Visitor Data Missing
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Requires Total Transactions / Total Visitors × 100
                </p>
              </>
            )}
          </div>
        </article>
      </div>
    </section>
  );
}
