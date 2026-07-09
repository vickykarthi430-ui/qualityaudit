import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api.ts";
import { ClipboardList, CheckCircle2, ShieldAlert } from "lucide-react";

export default function QCInspectionEntry() {
  const queryClient = useQueryClient();

  // Queries
  const { data: purchaseOrders = [] } = useQuery({ queryKey: ["purchase-orders"], queryFn: api.getPurchaseOrders });
  const { data: vendors = [] } = useQuery({ queryKey: ["vendors"], queryFn: api.getVendors });

  // State
  const [inspector, setInspector] = useState("");
  const [status, setStatus] = useState<"pass" | "fail" | "partial">("pass");
  const [qtyChecked, setQtyChecked] = useState(100);
  const [qtyPassed, setQtyPassed] = useState(100);
  const [qtyFailed, setQtyFailed] = useState(0);
  const [poId, setPoId] = useState("");
  const [inspectionDate, setInspectionDate] = useState(new Date().toISOString().split("T")[0]);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const getVendorName = (poIdSelected: string) => {
    const po = purchaseOrders.find(p => p.id === poIdSelected);
    if (!po) return "";
    const vendor = vendors.find(v => v.id === po.vendor_id);
    return vendor ? `${vendor.name} (${vendor.code})` : "";
  };

  const handleQtyCheckedChange = (val: number) => {
    setQtyChecked(val);
    if (status === "pass") {
      setQtyPassed(val);
      setQtyFailed(0);
    }
  };

  const handleStatusChange = (newStatus: "pass" | "fail" | "partial") => {
    setStatus(newStatus);
    if (newStatus === "pass") {
      setQtyPassed(qtyChecked);
      setQtyFailed(0);
    } else if (newStatus === "fail") {
      setQtyPassed(0);
      setQtyFailed(qtyChecked);
    } else {
      setQtyPassed(Math.floor(qtyChecked / 2));
      setQtyFailed(Math.ceil(qtyChecked / 2));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!inspector.trim()) {
      setErrorMsg("Inspector name is required.");
      return;
    }
    if (qtyChecked <= 0) {
      setErrorMsg("Quantity checked must be greater than zero.");
      return;
    }
    if (qtyPassed + qtyFailed > qtyChecked) {
      setErrorMsg("The sum of passed and failed parts cannot exceed the checked parts quantity.");
      return;
    }
    if (status === "pass" && qtyFailed > 0) {
      setErrorMsg("A 'Pass' status cannot contain failed parts.");
      return;
    }
    if (status === "fail" && qtyPassed > 0) {
      setErrorMsg("A 'Fail' status cannot contain passed parts.");
      return;
    }

    // Auto-generate verification number
    const randNum = Math.floor(1000 + Math.random() * 9000);
    const inspection_number = `QC-INSP-${randNum}`;

    addInspectionMutation.mutate({
      inspection_number,
      inspector,
      status,
      qty_checked: Number(qtyChecked),
      qty_passed: Number(qtyPassed),
      qty_failed: Number(qtyFailed),
      po_id: poId || null,
      inspection_date: inspectionDate,
    });
  };

  // Mutation
  const addInspectionMutation = useMutation({
    mutationFn: api.addQCInspection,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inspections"] });
      queryClient.invalidateQueries({ queryKey: ["rejectionSummary"] });
      setSuccessMsg(`Inspection recorded successfully!`);
      // Reset form variables
      setInspector("");
      setPoId("");
      setStatus("pass");
      setQtyChecked(100);
      setQtyPassed(100);
      setQtyFailed(0);
      setTimeout(() => setSuccessMsg(""), 4000);
    },
    onError: (err: any) => {
      setErrorMsg(`Failed to save: ${err.message}`);
      setTimeout(() => setErrorMsg(""), 4000);
    }
  });

  return (
    <div id="qc-inspection-entry" class="max-w-2xl mx-auto bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
      <div class="flex items-center gap-3 mb-6">
        <ClipboardList class="w-6 h-6 text-indigo-600" />
        <div>
          <h2 class="text-base font-bold text-slate-800">Log New QC Inspection Clearance</h2>
          <p class="text-xs text-slate-500">Record certified materials intake clearance, failure metrics, and links to purchase orders.</p>
        </div>
      </div>

      {errorMsg && (
        <div id="form-error-alert" class="bg-red-50 border border-red-200 rounded-lg p-3 mb-5 flex items-center gap-2 text-xs text-red-800">
          <ShieldAlert class="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div id="form-success-alert" class="bg-emerald-50 border border-emerald-200 rounded-lg p-3 mb-5 flex items-center gap-2 text-xs text-emerald-800">
          <CheckCircle2 class="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} class="space-y-4">
        {/* Row 1: Inspector & Date */}
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1">Lead Inspector Name</label>
            <input
              id="inp-inspector"
              type="text"
              required
              value={inspector}
              onChange={(e) => setInspector(e.target.value)}
              placeholder="e.g. Inspector Smith"
              class="w-full text-xs rounded-lg border border-slate-200 p-2.5 outline-none focus:border-indigo-500 bg-slate-50"
            />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1">Inspection Date</label>
            <input
              id="inp-date"
              type="date"
              required
              value={inspectionDate}
              onChange={(e) => setInspectionDate(e.target.value)}
              class="w-full text-xs rounded-lg border border-slate-200 p-2.5 outline-none focus:border-indigo-500 bg-slate-50"
            />
          </div>
        </div>

        {/* Row 2: PO Link & Auto Vendor Label */}
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1">Link to Purchase Order</label>
            <select
              id="inp-poid"
              value={poId}
              onChange={(e) => setPoId(e.target.value)}
              class="w-full text-xs rounded-lg border border-slate-200 p-2.5 outline-none focus:border-indigo-500 bg-slate-50"
            >
              <option value="">Select Purchase Order (Optional)</option>
              {purchaseOrders.map((po) => (
                <option key={po.id} value={po.id}>{po.po_number} (${po.amount.toLocaleString()})</option>
              ))}
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1">Identified Supplier Partner</label>
            <div class="w-full text-xs rounded-lg border border-slate-200 p-2.5 bg-slate-100 text-slate-500 min-h-[38px] flex items-center">
              {poId ? getVendorName(poId) : "Choose a Purchase Order to reveal supplier"}
            </div>
          </div>
        </div>

        {/* Row 3: Status & Qty Checked */}
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1">QC Clearance Status</label>
            <div class="grid grid-cols-3 gap-2">
              {(["pass", "partial", "fail"] as const).map((st) => (
                <button
                  key={st}
                  id={`status-btn-${st}`}
                  type="button"
                  onClick={() => handleStatusChange(st)}
                  class={`py-2 rounded-lg text-xs font-semibold capitalize border transition-all ${
                    status === st
                      ? st === "pass"
                        ? "bg-emerald-50 border-emerald-500 text-emerald-800"
                        : st === "partial"
                        ? "bg-amber-50 border-amber-500 text-amber-800"
                        : "bg-red-50 border-red-500 text-red-800"
                      : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1">Total Quantity Inspected (Units)</label>
            <input
              id="inp-qtychecked"
              type="number"
              required
              min={1}
              value={qtyChecked}
              onChange={(e) => handleQtyCheckedChange(Math.max(1, parseInt(e.target.value) || 0))}
              class="w-full text-xs rounded-lg border border-slate-200 p-2.5 outline-none focus:border-indigo-500 bg-slate-50"
            />
          </div>
        </div>

        {/* Row 4: Qty Passed & Qty Failed (Adjustable if status is partial) */}
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1">Approved/Passed Quantity (Units)</label>
            <input
              id="inp-qtypassed"
              type="number"
              required
              disabled={status !== "partial"}
              value={qtyPassed}
              onChange={(e) => setQtyPassed(Math.max(0, parseInt(e.target.value) || 0))}
              class="w-full text-xs rounded-lg border border-slate-200 p-2.5 outline-none focus:border-indigo-500 disabled:bg-slate-100 disabled:text-slate-400 bg-slate-50"
            />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1">Failed/Rejected Quantity (Units)</label>
            <input
              id="inp-qtyfailed"
              type="number"
              required
              disabled={status !== "partial"}
              value={qtyFailed}
              onChange={(e) => setQtyFailed(Math.max(0, parseInt(e.target.value) || 0))}
              class="w-full text-xs rounded-lg border border-slate-200 p-2.5 outline-none focus:border-indigo-500 disabled:bg-slate-100 disabled:text-slate-400 bg-slate-50"
            />
          </div>
        </div>

        <button
          id="submit-inspection-btn"
          type="submit"
          disabled={addInspectionMutation.isPending}
          class="w-full py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
        >
          {addInspectionMutation.isPending ? "Recording Clearance..." : "Record Inspection Certificate"}
        </button>
      </form>
    </div>
  );
}
