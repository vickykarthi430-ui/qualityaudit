import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api.ts";
import { AlertCircle, ArrowDownCircle, CheckCircle2, ChevronRight, Filter, Info, Plus } from "lucide-react";

export default function RejectionsLog() {
  const queryClient = useQueryClient();

  // Core Data Queries
  const { data: inspections = [] } = useQuery({ queryKey: ["inspections"], queryFn: api.getQCInspections });
  const { data: rejections = [] } = useQuery({ queryKey: ["rejections"], queryFn: api.getRejections });
  const { data: vendors = [] } = useQuery({ queryKey: ["vendors"], queryFn: api.getVendors });
  const { data: products = [] } = useQuery({ queryKey: ["products"], queryFn: api.getProducts });
  const { data: processes = [] } = useQuery({ queryKey: ["processes"], queryFn: api.getProcesses });

  // UI state
  const [showForm, setShowForm] = useState(false);
  const [filterVendor, setFilterVendor] = useState("");
  const [filterReason, setFilterReason] = useState("");

  // Form states
  const [inspectionId, setInspectionId] = useState("");
  const [qty, setQty] = useState(0);
  const [reasonCode, setReasonCode] = useState("");
  const [processId, setProcessId] = useState("");
  const [productId, setProductId] = useState("");
  const [vendorId, setVendorId] = useState("");
  const [actionTaken, setActionTaken] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Filter inspections that actually contain failures to make logging easy
  const failedInspections = inspections.filter(
    (i) => (i.status === "fail" || i.status === "partial") && i.qty_failed > 0
  );

  // Handle choice of inspection to auto-fill variables
  const handleInspectionSelect = (idSelected: string) => {
    setInspectionId(idSelected);
    const insp = inspections.find((i) => i.id === idSelected);
    if (insp) {
      setQty(insp.qty_failed);
      
      // Auto-fill product and vendor if the PO link is present
      const po = queryClient.getQueryData<any[]>(["purchase-orders"])?.find((p) => p.id === insp.po_id);
      if (po) {
        setVendorId(po.vendor_id);
      }
    }
  };

  const addRejectionMutation = useMutation({
    mutationFn: api.addRejection,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rejections"] });
      queryClient.invalidateQueries({ queryKey: ["rejectionSummary"] });
      queryClient.invalidateQueries({ queryKey: ["vendorRiskScores"] });
      setSuccessMsg("Defective material rejection log recorded successfully!");
      // Reset Form
      setInspectionId("");
      setQty(0);
      setReasonCode("");
      setProcessId("");
      setProductId("");
      setVendorId("");
      setActionTaken("");
      setShowForm(false);
      setTimeout(() => setSuccessMsg(""), 4000);
    },
    onError: (err: any) => {
      setErrorMsg(`Failed to save log: ${err.message}`);
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!inspectionId) {
      setErrorMsg("Please link this rejection log to a failed QC Inspection.");
      return;
    }
    if (qty <= 0) {
      setErrorMsg("Rejection quantity must be greater than zero.");
      return;
    }
    if (!reasonCode.trim()) {
      setErrorMsg("Please specify a quality failure reason code.");
      return;
    }
    if (!processId) {
      setErrorMsg("Please choose the failure process area.");
      return;
    }
    if (!productId) {
      setErrorMsg("Please choose the defect product.");
      return;
    }
    if (!vendorId) {
      setErrorMsg("Please choose the supplier partner.");
      return;
    }

    addRejectionMutation.mutate({
      inspection_id: inspectionId,
      qty: Number(qty),
      reason_code: reasonCode,
      process_id: processId,
      product_id: productId,
      vendor_id: vendorId,
      status: "open",
      action_taken: actionTaken,
    });
  };

  // Filter rejections listing in table
  const displayedRejections = rejections.filter((r) => {
    if (filterVendor && r.vendor_id !== filterVendor) return false;
    if (filterReason && !r.reason_code.toLowerCase().includes(filterReason.toLowerCase())) return false;
    return true;
  });

  return (
    <div id="rejections-log-section" class="space-y-6">
      {/* Messages */}
      {successMsg && (
        <div class="bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 class="w-4 h-4" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Primary Header Row */}
      <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 class="text-base font-bold text-slate-800">Rejections & Defect Incident Logs</h2>
          <p class="text-xs text-slate-500">Log material rejections and tie them to failed physical checks to prompt debit note processing.</p>
        </div>
        <button
          id="toggle-rejection-form-btn"
          onClick={() => {
            setErrorMsg("");
            setShowForm(!showForm);
          }}
          class="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-sm flex items-center gap-1.5 cursor-pointer"
        >
          <Plus class="w-4 h-4" />
          {showForm ? "View Rejections Ledger" : "Log Material Rejection"}
        </button>
      </div>

      {showForm ? (
        /* REJECTION ENTRY FORM CARD */
        <div id="rejection-form-card" class="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm max-w-xl mx-auto">
          <div class="flex items-center gap-2.5 mb-5 pb-3 border-b border-slate-100">
            <ArrowDownCircle class="w-5 h-5 text-indigo-600" />
            <h3 class="font-bold text-slate-800 text-sm">Create Rejection Cost Impact Ticket</h3>
          </div>

          {errorMsg && (
            <div class="bg-red-50 border border-red-200 rounded-lg p-3 text-xs text-red-800 mb-4 flex items-center gap-2">
              <AlertCircle class="w-4 h-4" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} class="space-y-4">
            {/* Inspection Selection */}
            <div>
              <label class="block text-xs font-semibold text-slate-600 mb-1">Link to Failed QC Certificate</label>
              <select
                id="form-rejection-inspection"
                value={inspectionId}
                onChange={(e) => handleInspectionSelect(e.target.value)}
                required
                class="w-full text-xs rounded-lg border border-slate-200 p-2.5 outline-none focus:border-indigo-500 bg-slate-50"
              >
                <option value="">Choose Failed / Partial Inspection</option>
                {failedInspections.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.inspection_number} ({i.inspection_date} | {i.qty_failed} failed parts)
                  </option>
                ))}
              </select>
              {failedInspections.length === 0 && (
                <p class="text-[10px] text-amber-600 mt-1 flex items-center gap-1">
                  <Info class="w-3 h-3" /> No pending failed inspections are registered. Log an inspection first!
                </p>
              )}
            </div>

            {/* Qty & Reason Code */}
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-semibold text-slate-600 mb-1">Rejection Quantity (Units)</label>
                <input
                  id="form-rejection-qty"
                  type="number"
                  min={1}
                  required
                  value={qty}
                  onChange={(e) => setQty(Math.max(1, parseInt(e.target.value) || 0))}
                  class="w-full text-xs rounded-lg border border-slate-200 p-2.5 outline-none focus:border-indigo-500 bg-slate-50"
                />
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-600 mb-1">Defect Reason Code</label>
                <input
                  id="form-rejection-reason"
                  type="text"
                  required
                  value={reasonCode}
                  onChange={(e) => setReasonCode(e.target.value)}
                  placeholder="e.g. Surface Crack, Out of Tolerance"
                  class="w-full text-xs rounded-lg border border-slate-200 p-2.5 outline-none focus:border-indigo-500 bg-slate-50"
                />
              </div>
            </div>

            {/* Product & Process Selection */}
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-semibold text-slate-600 mb-1">Impacted Product</label>
                <select
                  id="form-rejection-product"
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  required
                  class="w-full text-xs rounded-lg border border-slate-200 p-2.5 outline-none focus:border-indigo-500 bg-slate-50"
                >
                  <option value="">Select Defective Product</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.code})</option>
                  ))}
                </select>
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-600 mb-1">Process Area Where Triggered</label>
                <select
                  id="form-rejection-process"
                  value={processId}
                  onChange={(e) => setProcessId(e.target.value)}
                  required
                  class="w-full text-xs rounded-lg border border-slate-200 p-2.5 outline-none focus:border-indigo-500 bg-slate-50"
                >
                  <option value="">Select Failure Process</option>
                  {processes.map((pr) => (
                    <option key={pr.id} value={pr.id}>{pr.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Vendor Partner */}
            <div>
              <label class="block text-xs font-semibold text-slate-600 mb-1">Incurred Supplier Partner</label>
              <select
                id="form-rejection-vendor"
                value={vendorId}
                onChange={(e) => setVendorId(e.target.value)}
                required
                class="w-full text-xs rounded-lg border border-slate-200 p-2.5 outline-none focus:border-indigo-500 bg-slate-50"
              >
                <option value="">Choose Supplier</option>
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>{v.name} ({v.code})</option>
                ))}
              </select>
            </div>

            {/* Action Taken Remarks */}
            <div>
              <label class="block text-xs font-semibold text-slate-600 mb-1">Immediate Corrective Actions Taken</label>
              <textarea
                id="form-rejection-action"
                value={actionTaken}
                onChange={(e) => setActionTaken(e.target.value)}
                placeholder="Disputed material quarantined. Vendor notified via certified mail for Debit Note issued reconciliation."
                rows={3}
                class="w-full text-xs rounded-lg border border-slate-200 p-2.5 outline-none focus:border-indigo-500 bg-slate-50 resize-none"
              />
            </div>

            <button
              id="submit-rejection-btn"
              type="submit"
              disabled={addRejectionMutation.isPending}
              class="w-full py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {addRejectionMutation.isPending ? "Recording Defect Ticket..." : "Log Quality Rejection Entry"}
            </button>
          </form>
        </div>
      ) : (
        /* REJECTIONS LISTING TABLE */
        <div id="rejections-table-card" class="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          {/* Quick Filters */}
          <div class="p-4 bg-slate-50 border-b border-slate-100 flex flex-wrap items-center gap-3">
            <div class="flex items-center gap-1 text-slate-500 text-xs font-semibold">
              <Filter class="w-3.5 h-3.5" />
              <span>Table Filter:</span>
            </div>
            <div>
              <select
                id="table-filter-vendor"
                value={filterVendor}
                onChange={(e) => setFilterVendor(e.target.value)}
                class="text-xs bg-white rounded-lg border border-slate-200 p-1.5 outline-none"
              >
                <option value="">All Vendors</option>
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            </div>
            <div>
              <input
                id="table-filter-reason"
                type="text"
                placeholder="Search reason code..."
                value={filterReason}
                onChange={(e) => setFilterReason(e.target.value)}
                class="text-xs bg-white rounded-lg border border-slate-200 p-1.5 outline-none max-w-xs"
              />
            </div>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50">
                  <th class="py-3 px-4">REJECTION REF</th>
                  <th class="py-3 px-4">VENDOR</th>
                  <th class="py-3 px-4">PRODUCT / PART</th>
                  <th class="py-3 px-4">PROCESS AREA</th>
                  <th class="py-3 px-4 text-right">REJECTED QTY</th>
                  <th class="py-3 px-4">FAILURE REASON</th>
                  <th class="py-3 px-4 text-center">STATUS</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 text-xs text-slate-700">
                {displayedRejections.length === 0 ? (
                  <tr>
                    <td colSpan={7} class="text-center py-8 text-slate-400">
                      No quality rejections logged matching filters.
                    </td>
                  </tr>
                ) : (
                  displayedRejections.map((rej) => {
                    const vendorObj = vendors.find((v) => v.id === rej.vendor_id);
                    const prodObj = products.find((p) => p.id === rej.product_id);
                    const procObj = processes.find((p) => p.id === rej.process_id);

                    return (
                      <tr key={rej.id} id={`rejection-row-${rej.id}`} class="hover:bg-slate-50/50">
                        <td class="py-3.5 px-4 font-mono font-bold text-slate-500">
                          #{rej.id.substring(0, 8).toUpperCase()}
                        </td>
                        <td class="py-3.5 px-4 font-semibold text-slate-800">
                          {vendorObj ? vendorObj.name : "Unknown Vendor"}
                        </td>
                        <td class="py-3.5 px-4">
                          {prodObj ? prodObj.name : "Unknown Product"}
                        </td>
                        <td class="py-3.5 px-4">
                          <span class="bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded text-[10px] font-semibold">
                            {procObj ? procObj.name : "Process"}
                          </span>
                        </td>
                        <td class="py-3.5 px-4 text-right font-bold text-rose-600">
                          {rej.qty} units
                        </td>
                        <td class="py-3.5 px-4 text-slate-500">
                          {rej.reason_code}
                        </td>
                        <td class="py-3.5 px-4 text-center">
                          <span
                            class={`px-2 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                              rej.status === "open"
                                ? "bg-red-50 text-red-600"
                                : "bg-emerald-50 text-emerald-600"
                            }`}
                          >
                            {rej.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
