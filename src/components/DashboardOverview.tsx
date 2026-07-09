import React from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api.ts";
import { AlertCircle, AlertTriangle, ArrowUpRight, DollarSign, ShieldAlert, Sparkles, TrendingUp } from "lucide-react";

interface Filters {
  vendorId: string;
  productId: string;
  processId: string;
  dateFrom: string;
  dateTo: string;
}

interface DashboardProps {
  filters: Filters;
  setFilters: React.Dispatch<React.SetStateAction<Filters>>;
}

export default function DashboardOverview({ filters, setFilters }: DashboardProps) {
  // Query core datasets
  const { data: inspections = [] } = useQuery({ queryKey: ["inspections"], queryFn: api.getQCInspections });
  const { data: rejections = [] } = useQuery({ queryKey: ["rejections"], queryFn: api.getRejections });
  const { data: debitNotes = [] } = useQuery({ queryKey: ["debit-notes"], queryFn: api.getDebitNotes });
  const { data: reworkOrders = [] } = useQuery({ queryKey: ["rework-orders"], queryFn: api.getReworkOrders });
  const { data: auditFlags = [] } = useQuery({ queryKey: ["audit-flags"], queryFn: api.getAuditFlags });
  const { data: vendors = [] } = useQuery({ queryKey: ["vendors"], queryFn: api.getVendors });
  const { data: products = [] } = useQuery({ queryKey: ["products"], queryFn: api.getProducts });
  const { data: processes = [] } = useQuery({ queryKey: ["processes"], queryFn: api.getProcesses });

  // Filter datasets based on selection
  const filteredInspections = inspections.filter((i) => {
    if (filters.dateFrom && new Date(i.inspection_date) < new Date(filters.dateFrom)) return false;
    if (filters.dateTo && new Date(i.inspection_date) > new Date(filters.dateTo)) return false;
    return true;
  });

  const filteredRejections = rejections.filter((r) => {
    if (filters.vendorId && r.vendor_id !== filters.vendorId) return false;
    if (filters.productId && r.product_id !== filters.productId) return false;
    if (filters.processId && r.process_id !== filters.processId) return false;
    if (filters.dateFrom && r.created_at && new Date(r.created_at) < new Date(filters.dateFrom)) return false;
    if (filters.dateTo && r.created_at && new Date(r.created_at) > new Date(filters.dateTo)) return false;
    return true;
  });

  // Calculate Metrics
  const totalChecked = filteredInspections.reduce((sum, i) => sum + i.qty_checked, 0);
  const totalFailed = filteredInspections.reduce((sum, i) => sum + i.qty_failed, 0);
  const defectRate = totalChecked === 0 ? 0 : parseFloat(((totalFailed / totalChecked) * 100).toFixed(1));

  const openRejectionsCount = filteredRejections.filter((r) => r.status === "open").length;

  const activeAlerts = auditFlags.filter((f) => f.status === "unresolved");
  const highSeverityAlerts = activeAlerts.filter((f) => f.severity === "high").length;

  const totalReworkCost = reworkOrders
    .filter((ro) => {
      const rej = rejections.find((r) => r.id === ro.rejection_id);
      if (!rej) return false;
      if (filters.vendorId && rej.vendor_id !== filters.vendorId) return false;
      if (filters.productId && rej.product_id !== filters.productId) return false;
      return true;
    })
    .reduce((sum, ro) => sum + (ro.labor_cost + ro.material_cost + ro.overhead_cost), 0);

  const pendingDebitNotesSum = debitNotes
    .filter((dn) => dn.status !== "settled")
    .reduce((sum, dn) => sum + Number(dn.amount), 0);

  return (
    <div id="dashboard-overview" class="space-y-6">
      {/* Filters Control Panel */}
      <div class="bg-white p-4 rounded-xl shadow-sm border border-slate-200">
        <div class="flex items-center justify-between mb-4">
          <div class="flex items-center gap-2">
            <Sparkles class="w-5 h-5 text-indigo-600" />
            <h2 class="font-semibold text-slate-800 text-sm">Interactive Analytics Global Filters</h2>
          </div>
          <button
            id="reset-filters-btn"
            onClick={() => setFilters({ vendorId: "", productId: "", processId: "", dateFrom: "2026-06-01", dateTo: "2026-07-31" })}
            class="text-xs text-indigo-600 hover:text-indigo-800 font-medium"
          >
            Reset Filters
          </button>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
          <div>
            <label class="block text-xs font-medium text-slate-500 mb-1">Vendor Partner</label>
            <select
              id="filter-vendor-select"
              value={filters.vendorId}
              onChange={(e) => setFilters({ ...filters, vendorId: e.target.value })}
              class="w-full text-xs rounded-lg border border-slate-200 p-2 bg-slate-50 text-slate-700 outline-none focus:border-indigo-500"
            >
              <option value="">All Vendors</option>
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>{v.name} ({v.code})</option>
              ))}
            </select>
          </div>
          <div>
            <label class="block text-xs font-medium text-slate-500 mb-1">Impacted Product</label>
            <select
              id="filter-product-select"
              value={filters.productId}
              onChange={(e) => setFilters({ ...filters, productId: e.target.value })}
              class="w-full text-xs rounded-lg border border-slate-200 p-2 bg-slate-50 text-slate-700 outline-none focus:border-indigo-500"
            >
              <option value="">All Products</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label class="block text-xs font-medium text-slate-500 mb-1">Process Area</label>
            <select
              id="filter-process-select"
              value={filters.processId}
              onChange={(e) => setFilters({ ...filters, processId: e.target.value })}
              class="w-full text-xs rounded-lg border border-slate-200 p-2 bg-slate-50 text-slate-700 outline-none focus:border-indigo-500"
            >
              <option value="">All Processes</option>
              {processes.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label class="block text-xs font-medium text-slate-500 mb-1">Date From</label>
            <input
              id="filter-date-from"
              type="date"
              value={filters.dateFrom}
              onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })}
              class="w-full text-xs rounded-lg border border-slate-200 p-2 bg-slate-50 text-slate-700 outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label class="block text-xs font-medium text-slate-500 mb-1">Date To</label>
            <input
              id="filter-date-to"
              type="date"
              value={filters.dateTo}
              onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })}
              class="w-full text-xs rounded-lg border border-slate-200 p-2 bg-slate-50 text-slate-700 outline-none focus:border-indigo-500"
            />
          </div>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Card 1: Defect Rate */}
        <div id="kpi-defect-rate" class="bg-gradient-to-tr from-slate-900 to-slate-800 text-white p-5 rounded-2xl shadow-sm border border-slate-700 flex flex-col justify-between min-h-[140px]">
          <div class="flex items-start justify-between">
            <span class="text-xs font-semibold text-slate-400 uppercase tracking-wider">Overall Defect Rate</span>
            <div class="p-2 rounded-lg bg-rose-500/20 text-rose-400">
              <TrendingUp class="w-5 h-5" />
            </div>
          </div>
          <div>
            <div class="text-3xl font-bold font-sans">{defectRate}%</div>
            <p class="text-[11px] text-slate-400 mt-1">Checked: {totalChecked.toLocaleString()} units</p>
          </div>
        </div>

        {/* Card 2: Open Rejection Incidents */}
        <div id="kpi-open-rejections" class="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 flex flex-col justify-between min-h-[140px]">
          <div class="flex items-start justify-between">
            <span class="text-xs font-semibold text-slate-400 uppercase tracking-wider">Open Rejections</span>
            <div class="p-2 rounded-lg bg-amber-50 text-amber-600">
              <AlertTriangle class="w-5 h-5" />
            </div>
          </div>
          <div>
            <div class="text-3xl font-bold text-slate-800">{openRejectionsCount}</div>
            <p class="text-[11px] text-slate-500 mt-1">Pending review & chargebacks</p>
          </div>
        </div>

        {/* Card 3: Rework Costs Influence */}
        <div id="kpi-rework-costs" class="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 flex flex-col justify-between min-h-[140px]">
          <div class="flex items-start justify-between">
            <span class="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Rework Costs</span>
            <div class="p-2 rounded-lg bg-red-50 text-red-600">
              <DollarSign class="w-5 h-5" />
            </div>
          </div>
          <div>
            <div class="text-3xl font-bold text-slate-800">${totalReworkCost.toLocaleString()}</div>
            <p class="text-[11px] text-slate-500 mt-1">Direct labor, material & overheads</p>
          </div>
        </div>

        {/* Card 4: Open Debit Notes Value */}
        <div id="kpi-debit-notes" class="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 flex flex-col justify-between min-h-[140px]">
          <div class="flex items-start justify-between">
            <span class="text-xs font-semibold text-slate-400 uppercase tracking-wider">Unsettled Debit Notes</span>
            <div class="p-2 rounded-lg bg-emerald-50 text-emerald-600">
              <ArrowUpRight class="w-5 h-5" />
            </div>
          </div>
          <div>
            <div class="text-3xl font-bold text-slate-800">${pendingDebitNotesSum.toLocaleString()}</div>
            <p class="text-[11px] text-slate-500 mt-1">Value pending collection/credit</p>
          </div>
        </div>
      </div>

      {/* Compliance / Audit alerts summary banner */}
      {activeAlerts.length > 0 && (
        <div id="audit-alerts-banner" class="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
          <ShieldAlert class="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div class="flex-1">
            <div class="flex items-center gap-2">
              <h3 class="font-semibold text-amber-900 text-xs">Compliance Audit System Alerts</h3>
              <span class="bg-amber-200 text-amber-900 font-bold px-1.5 py-0.2 rounded text-[10px]">
                {activeAlerts.length} Active
              </span>
            </div>
            <p class="text-xs text-amber-800 mt-1">
              There are currently <span class="font-bold">{highSeverityAlerts} HIGH severity</span> exceptions requiring Finance and QC reconciliations. Please check the Audit Flags & Alerts feed.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
