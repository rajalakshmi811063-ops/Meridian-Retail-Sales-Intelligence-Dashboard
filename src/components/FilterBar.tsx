import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, RotateCcw, Search } from 'lucide-react';
import type { FilterState } from '../types/retail';
import type { FilterOptions } from '../utils/analyticsEngine';

interface MultiSelectDropdownProps {
  label: string;
  options: { value: string; label: string }[];
  selected: string[];
  onChange: (next: string[]) => void;
}

function MultiSelectDropdown({
  label,
  options,
  selected,
  onChange,
}: MultiSelectDropdownProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const filteredOptions = query.trim()
    ? options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase()))
    : options;

  const toggleOption = (val: string) => {
    if (selected.includes(val)) {
      onChange(selected.filter((item) => item !== val));
    } else {
      onChange([...selected, val]);
    }
  };

  const buttonText =
    selected.length === 0
      ? label
      : selected.length === 1
        ? options.find((o) => o.value === selected[0])?.label ?? selected[0]
        : `${label} (${selected.length})`;

  const isActive = selected.length > 0;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`h-9 px-3 text-xs font-medium rounded-lg border flex items-center justify-between gap-2 transition-colors whitespace-nowrap cursor-pointer ${
          isActive
            ? 'bg-blue-50 border-blue-200 text-blue-800'
            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
        }`}
      >
        <span className="truncate max-w-[140px]">{buttonText}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="absolute left-0 mt-1.5 w-64 bg-white border border-slate-200 rounded-xl shadow-lg z-40 overflow-hidden">
          <div className="p-2 border-b border-slate-100 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800 px-1">{label}</span>
            {selected.length > 0 && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-xs text-blue-700 hover:underline px-1 cursor-pointer"
              >
                Clear ({selected.length})
              </button>
            )}
          </div>

          {options.length > 7 && (
            <div className="p-2 border-b border-slate-100">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`Search ${label.toLowerCase()}...`}
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            </div>
          )}

          <div className="max-h-56 overflow-y-auto p-1">
            {filteredOptions.length === 0 ? (
              <p className="text-xs text-slate-500 px-3 py-4 text-center">No matching options</p>
            ) : (
              filteredOptions.map((opt) => {
                const checked = selected.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleOption(opt.value)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      checked
                        ? 'bg-blue-50 text-blue-900 font-medium'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {checked && <Check className="w-3.5 h-3.5 text-blue-700 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface FilterBarProps {
  options: FilterOptions;
  filters: FilterState;
  onChange: (next: FilterState) => void;
  totalRows: number;
  filteredRows: number;
}

export function FilterBar({
  options,
  filters,
  onChange,
  totalRows,
  filteredRows,
}: FilterBarProps) {
  const activeCount =
    filters.weeks.length +
    filters.regions.length +
    filters.stores.length +
    filters.cities.length +
    filters.storeFormats.length +
    filters.categories.length +
    (filters.searchQuery.trim() ? 1 : 0);

  const resetAll = () => {
    onChange({
      weeks: [],
      regions: [],
      stores: [],
      cities: [],
      storeFormats: [],
      categories: [],
      searchQuery: '',
    });
  };

  return (
    <section
      aria-label="Dashboard Filters"
      className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <MultiSelectDropdown
            label="Week"
            options={options.weeks.map((w) => ({ value: w.label, label: w.label }))}
            selected={filters.weeks}
            onChange={(weeks) => onChange({ ...filters, weeks })}
          />
          <MultiSelectDropdown
            label="Region"
            options={options.regions.map((r) => ({ value: r, label: r }))}
            selected={filters.regions}
            onChange={(regions) => onChange({ ...filters, regions })}
          />
          <MultiSelectDropdown
            label="Store"
            options={options.stores.map((s) => ({
              value: s.id,
              label: s.name !== s.id ? `${s.name} (${s.id})` : s.id,
            }))}
            selected={filters.stores}
            onChange={(stores) => onChange({ ...filters, stores })}
          />
          <MultiSelectDropdown
            label="City"
            options={options.cities.map((c) => ({ value: c, label: c }))}
            selected={filters.cities}
            onChange={(cities) => onChange({ ...filters, cities })}
          />
          <MultiSelectDropdown
            label="Store Format"
            options={options.storeFormats.map((f) => ({ value: f, label: f }))}
            selected={filters.storeFormats}
            onChange={(storeFormats) => onChange({ ...filters, storeFormats })}
          />
          <MultiSelectDropdown
            label="Product Category"
            options={options.categories.map((c) => ({ value: c, label: c }))}
            selected={filters.categories}
            onChange={(categories) => onChange({ ...filters, categories })}
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-52">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.searchQuery}
              onChange={(e) => onChange({ ...filters, searchQuery: e.target.value })}
              placeholder="Search store, city, category..."
              className="w-full h-9 pl-8 pr-3 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          {activeCount > 0 && (
            <button
              type="button"
              onClick={resetAll}
              className="h-9 px-3 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-500">
        <div className="tabular-nums">
          Showing <span className="font-semibold text-slate-800">{filteredRows.toLocaleString()}</span> of{' '}
          <span className="font-medium text-slate-700">{totalRows.toLocaleString()}</span> joined records
        </div>
        {activeCount > 0 && (
          <div className="text-slate-600">
            {activeCount} active filter{activeCount > 1 ? 's' : ''} applied across KPIs, charts, insights & exports
          </div>
        )}
      </div>
    </section>
  );
}
