import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api.ts";
import { AlertCircle, Calendar, FileDown, Loader2, RefreshCw, ShieldAlert, Sparkles } from "lucide-react";

export default function QCPaymentExceptions() {
  const [dateFrom, setDateFrom] = useState("2026-06-01");
  const [dateTo, setDateTo] = useState("2026-07-31");
  const [downloading, setDownloading] = useState(false);

  // Query exceptions
  const { data: exceptions = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["paymentExceptions", dateFrom, dateTo],
    queryFn: () => api.getQCPaymentExceptions(dateFrom, dateTo),
  });

  const handleDownloadPDF = async () => {
    setDownloading(true);
    try {
      await api.downloadReport("qc-payment-exceptions", { dateFrom, dateTo }, "qc-payment-exceptions-report.pdf");
    } catch (e) {
      console.error(e);
      alert("Failed to compile PDF report. Ensure backend is running.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div id="qc-payment-exceptions-portal" class="space-y-6">
      {/* Header and Filter */}
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div class="flex-1">
          <div class="flex items-center gap-2">
            <ShieldAlert class="w-5 h-5 text-red-600" />
            <h2 class="text-sm font-bold text-slate-800 uppercase tracking-wider">Compliance: Payments Prior to QC Checks</h2>
          </div>
          <p class="text-[11px] text-slate-500 mt-1">Audit purchase order payment dates against certified physical QA inspection dates to identify material exposure risks.</p>
        </div>

        {/* Filters */}
        <div class="flex flex-wrap items-center gap-3">
          <div class="flex items-center gap-1">
            <Calendar class="w-3.5 h-3.5 text-slate-400" />
            <input
              id="exc-date-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              class="text-xs border border-slate-200 rounded-lg p-1.5 outline-none text-slate-700 focus:border-indigo-500 bg-slate-50"
            />
          </div>
          <span class="text-xs text-slate-400">to</span>
          <div class="flex items-center gap-1">
            <input
              id="exc-date-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              class="text-xs border border-slate-200 rounded-lg p-1.5 outline-none text-slate-700 focus:border-indigo-500 bg-slate-50"
            />
          </div>
          <button
            id="exc-refresh-btn"
            onClick={() => refetch()}
            disabled={isLoading || isRefetching}
            class="p-2 border border-slate-200 hover:border-slate-300 text-slate-600 rounded-lg transition-all cursor-pointer"
          >
            <RefreshCw class={`w-3.5 h-3.5 ${isLoading || isRefetching ? "animate-spin" : ""}`} />
          </button>
          <button
            id="exc-pdf-btn"
            onClick={handleDownloadPDF}
            disabled={downloading}
            class="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:bg-rose-500/50 text-white rounded-xl text-xs font-semibold shadow-sm flex items-center gap-1.5 cursor-pointer"
          >
            {downloading ? <Loader2 class="w-4 h-4 animate-spin" /> : <FileDown class="w-4 h-4" />}
            {downloading ? "Compiling PDF..." : "Generate PDF Audit Report"}
          </button>
        </div>
      </div>

      {/* Main Table View */}
      <div id="exceptions-ledger" class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {isLoading ? (
          <div class="flex flex-col items-center justify-center py-16 text-slate-400 text-xs">
            <Loader2 class="w-8 h-8 animate-spin mb-2 text-slate-300" />
            <span>Scanning payments ledger against inspections...</span>
          </div>
        ) : (
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50">
                  <th class="py-3 px-4">PO REF</th>
                  <th class="py-3 px-4">SUPPLIER PARTNER</th>
                  <th class="py-3 px-4 text-right">DISBURSED VALUE</th>
                  <th class="py-3 px-4 text-center">PAYMENT DATE</th>
                  <th class="py-3 px-4 text-center">QC CERT DATE</th>
                  <th class="py-3 px-4">COMPLIANCE DEVIATION ANALYSIS</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 text-xs text-slate-700">
                {exceptions.length === 0 ? (
                  <tr>
                    <td colSpan={6} class="text-center py-12">
                      <div class="flex flex-col items-center text-slate-400 max-w-sm mx-auto">
                        <Sparkles class="w-8 h-8 text-indigo-500/50 mb-2" />
                        <span class="font-bold text-slate-600">Zero Compliance Exposure Detected!</span>
                        <p class="text-[10px] text-slate-400 mt-1 text-center">Every single payment transaction matched a verified, prior-completed material quality inspection clearance. Excellent accounting discipline!</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  exceptions.map((exc) => (
                    <tr key={exc.payment_id} id={`exc-row-${exc.payment_id}`} class="hover:bg-rose-50/30 transition-colors">
                      <td class="py-4 px-4 font-bold text-slate-600">
                        {exc.po_number}
                      </td>
                      <td class="py-4 px-4 font-semibold text-slate-800">
                        {exc.vendor_name}
                      </td>
                      <td class="py-4 px-4 text-right font-bold text-slate-800 font-mono">
                        ${exc.payment_amount.toLocaleString()}
                      </td>
                      <td class="py-4 px-4 text-center text-slate-500">
                        {exc.payment_date}
                      </td>
                      <td class="py-4 px-4 text-center font-semibold text-rose-600">
                        {exc.qc_inspection_date || "N/A - MISSING"}
                      </td>
                      <td class="py-4 px-4">
                        <div class="flex items-start gap-1.5 text-red-700 font-medium">
                          <AlertCircle class="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
                          <span>{exc.exception_reason}</span>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
