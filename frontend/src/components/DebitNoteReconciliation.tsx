import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api.ts";
import { AlertTriangle, CheckCircle2, ChevronRight, Coins, FileSpreadsheet, Loader2, Plus, ShieldCheck, Sparkles } from "lucide-react";

export default function DebitNoteReconciliation() {
  const queryClient = useQueryClient();

  // Core Data Queries
  const { data: debitNotes = [] } = useQuery({ queryKey: ["debit-notes"], queryFn: api.getDebitNotes });
  const { data: rejections = [] } = useQuery({ queryKey: ["rejections"], queryFn: api.getRejections });
  const { data: vendors = [] } = useQuery({ queryKey: ["vendors"], queryFn: api.getVendors });

  // UI state
  const [showAddForm, setShowAddForm] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Form states
  const [rejectionId, setRejectionId] = useState("");
  const [amount, setAmount] = useState(0);
  const [remarks, setRemarks] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // standard chargeback rate
  const stdChargeRate = 20.00;

  // Filter rejections that don't have a debit note yet
  const unlinkedRejections = rejections.filter(
    (rej) => !debitNotes.some((dn) => dn.rejection_id === rej.id)
  );

  const handleRejectionChange = (rejId: string) => {
    setRejectionId(rejId);
    const rej = rejections.find((r) => r.id === rejId);
    if (rej) {
      setAmount(rej.qty * stdChargeRate);
    }
  };

  // Mutations
  const addDNMutation = useMutation({
    mutationFn: api.addDebitNote,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["debit-notes"] });
      setSuccessMsg("Debit note issued and compiled successfully!");
      setRejectionId("");
      setAmount(0);
      setRemarks("");
      setShowAddForm(false);
      setTimeout(() => setSuccessMsg(""), 4000);
    },
    onError: (err: any) => {
      setErrorMsg(`Failed to save debit note: ${err.message}`);
    }
  });

  const updateDNStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: any }) => api.updateDebitNote(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["debit-notes"] });
      setSuccessMsg("Debit note status updated successfully!");
      setTimeout(() => setSuccessMsg(""), 3000);
    }
  });

  const handleIssueDebitNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!rejectionId) {
      setErrorMsg("Please select a rejection item to credit.");
      return;
    }
    if (amount <= 0) {
      setErrorMsg("Debit note credit amount must be greater than $0.");
      return;
    }

    const dn_number = `DN-2026-${Math.floor(100 + Math.random() * 900)}`;

    addDNMutation.mutate({
      rejection_id: rejectionId,
      debit_note_number: dn_number,
      amount: Number(amount),
      status: "draft",
      remarks
    });
  };

  const handleExportReconciliation = async () => {
    setExporting(true);
    try {
      await api.downloadReport("debit-note-reconciliation", {}, "debit-note-reconciliation.xlsx");
    } catch (e) {
      console.error(e);
      alert("Failed to export Excel report. Check backend logs.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div id="debit-note-reconciliation" class="space-y-6">
      {/* Notifications */}
      {successMsg && (
        <div class="bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 class="w-4 h-4" />
          <span>{successMsg}</span>
        </div>
      )}

      <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 class="text-base font-bold text-slate-800">Debit Note Reconciliation</h2>
          <p class="text-xs text-slate-500">Track vendor debit notes, reconcile estimated quality cost impacts, and process direct cost recovery.</p>
        </div>
        <div class="flex items-center gap-2">
          <button
            id="export-xlsx-btn"
            onClick={handleExportReconciliation}
            disabled={exporting}
            class="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-500/50 text-white rounded-xl text-xs font-semibold shadow-sm flex items-center gap-1.5 cursor-pointer"
          >
            {exporting ? <Loader2 class="w-4 h-4 animate-spin" /> : <FileSpreadsheet class="w-4 h-4" />}
            {exporting ? "Compiling XLSX..." : "Export Reconciliation Spreadsheet"}
          </button>
          <button
            id="issue-dn-toggle"
            onClick={() => {
              setErrorMsg("");
              setShowAddForm(!showAddForm);
            }}
            class="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-sm flex items-center gap-1.5 cursor-pointer"
          >
            <Plus class="w-4 h-4" />
            {showAddForm ? "View Ledger" : "Issue Debit Note"}
          </button>
        </div>
      </div>

      {showAddForm ? (
        /* CREATE FORM */
        <div id="dn-add-form" class="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm max-w-xl mx-auto">
          <div class="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
            <Coins class="w-5 h-5 text-indigo-600" />
            <h3 class="font-bold text-slate-800 text-sm">Compile Cost-Recovery Debit Note</h3>
          </div>

          {errorMsg && (
            <div class="bg-red-50 border border-red-200 rounded-lg p-3 text-xs text-red-800 mb-4 flex items-center gap-2">
              <AlertTriangle class="w-4 h-4" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleIssueDebitNoteSubmit} class="space-y-4">
            <div>
              <label class="block text-xs font-semibold text-slate-600 mb-1">Select Open Material Rejection</label>
              <select
                id="form-dn-rejection"
                value={rejectionId}
                onChange={(e) => handleRejectionChange(e.target.value)}
                required
                class="w-full text-xs rounded-lg border border-slate-200 p-2.5 outline-none focus:border-indigo-500 bg-slate-50"
              >
                <option value="">Choose Rejection Log Reference</option>
                {unlinkedRejections.map((rej) => {
                  const vend = vendors.find((v) => v.id === rej.vendor_id);
                  return (
                    <option key={rej.id} value={rej.id}>
                      #{rej.id.substring(0, 8).toUpperCase()} - Qty: {rej.qty} ({vend?.name || "Unknown Vendor"})
                    </option>
                  );
                })}
              </select>
              {unlinkedRejections.length === 0 && (
                <p class="text-[10px] text-slate-500 mt-1 flex items-center gap-1">
                  All logged rejections currently have active Debit Notes assigned.
                </p>
              )}
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-600 mb-1">Debit Note Credit Amount ($)</label>
              <input
                id="form-dn-amount"
                type="number"
                required
                min={1}
                value={amount}
                onChange={(e) => setAmount(Math.max(0, parseFloat(e.target.value) || 0))}
                class="w-full text-xs rounded-lg border border-slate-200 p-2.5 outline-none focus:border-indigo-500 bg-slate-50"
              />
              <p class="text-[10px] text-slate-400 mt-1">
                Autocalculated base rate: <span class="font-bold">${stdChargeRate}/unit failed</span>. Adjust if contract terms override.
              </p>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-600 mb-1">Remarks & Settlement Instructions</label>
              <textarea
                id="form-dn-remarks"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Charging back to vendor for manufacturing defects. Expecting credit offset on next accounts payable invoice."
                rows={3}
                class="w-full text-xs rounded-lg border border-slate-200 p-2.5 outline-none focus:border-indigo-500 bg-slate-50 resize-none"
              />
            </div>

            <button
              id="submit-dn-btn"
              type="submit"
              disabled={addDNMutation.isPending}
              class="w-full py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {addDNMutation.isPending ? "Generating Draft..." : "Compile Debit Note Ticket"}
            </button>
          </form>
        </div>
      ) : (
        /* LEDGER TABLE */
        <div id="debit-notes-ledger" class="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50">
                  <th class="py-3 px-4">DEBIT NOTE ID</th>
                  <th class="py-3 px-4">REJECTION REF</th>
                  <th class="py-3 px-4">SUPPLIER PARTNER</th>
                  <th class="py-3 px-4 text-right">EST. COST IMPACT</th>
                  <th class="py-3 px-4 text-right">DEBIT NOTE AMT</th>
                  <th class="py-3 px-4 text-center">RECONCILIATION</th>
                  <th class="py-3 px-4 text-center">STATUS</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 text-xs text-slate-700">
                {debitNotes.length === 0 ? (
                  <tr>
                    <td colSpan={7} class="text-center py-8 text-slate-400">
                      No debit notes processed yet. Click 'Issue Debit Note' to log cost-recovery details.
                    </td>
                  </tr>
                ) : (
                  debitNotes.map((dn) => {
                    const rej = rejections.find((r) => r.id === dn.rejection_id);
                    const vendorObj = rej ? vendors.find((v) => v.id === rej.vendor_id) : null;
                    const estCost = rej ? rej.qty * stdChargeRate : 0;
                    
                    // Cost mismatch check
                    const mismatch = Math.abs(estCost - dn.amount) > 0.01;

                    return (
                      <tr key={dn.id} id={`dn-row-${dn.id}`} class="hover:bg-slate-50/50">
                        <td class="py-3.5 px-4 font-bold text-indigo-600">
                          {dn.debit_note_number}
                        </td>
                        <td class="py-3.5 px-4 font-mono text-slate-500 text-[10px]">
                          #{dn.rejection_id.substring(0, 8).toUpperCase()}
                        </td>
                        <td class="py-3.5 px-4 font-semibold">
                          {vendorObj ? vendorObj.name : "Unknown Vendor"}
                        </td>
                        <td class="py-3.5 px-4 text-right text-slate-500 font-mono">
                          ${estCost.toLocaleString()}
                        </td>
                        <td class="py-3.5 px-4 text-right font-bold text-slate-800 font-mono">
                          ${dn.amount.toLocaleString()}
                        </td>
                        <td class="py-3.5 px-4 text-center">
                          {mismatch ? (
                            <span class="inline-flex items-center gap-1 bg-amber-50 text-amber-700 px-2 py-0.5 rounded text-[10px] font-bold">
                              <AlertTriangle class="w-3 h-3 text-amber-600" />
                              Mismatch
                            </span>
                          ) : (
                            <span class="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded text-[10px] font-bold">
                              <ShieldCheck class="w-3 h-3 text-emerald-600" />
                              Reconciled
                            </span>
                          )}
                        </td>
                        <td class="py-3.5 px-4 text-center">
                          <select
                            id={`status-select-${dn.id}`}
                            value={dn.status}
                            onChange={(e) => updateDNStatusMutation.mutate({ id: dn.id, status: e.target.value })}
                            class={`text-[10px] font-bold rounded p-1 border outline-none cursor-pointer ${
                              dn.status === "settled"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : dn.status === "acknowledged"
                                ? "bg-blue-50 text-blue-700 border-blue-200"
                                : dn.status === "issued"
                                ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                                : "bg-slate-50 text-slate-600 border-slate-200"
                            }`}
                          >
                            <option value="draft">DRAFT</option>
                            <option value="issued">ISSUED</option>
                            <option value="acknowledged">ACKNOWLEDGED</option>
                            <option value="settled">SETTLED</option>
                          </select>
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
