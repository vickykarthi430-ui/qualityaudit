import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api.ts";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { AlertTriangle, CheckCircle2, DollarSign, FileDown, Loader2, Plus, Sparkles, TrendingUp } from "lucide-react";

export default function ReworkCostTracker() {
  const queryClient = useQueryClient();

  // Core Data Queries
  const { data: rejections = [] } = useQuery({ queryKey: ["rejections"], queryFn: api.getRejections });
  const { data: reworkOrders = [] } = useQuery({ queryKey: ["rework-orders"], queryFn: api.getReworkOrders });
  const { data: products = [] } = useQuery({ queryKey: ["products"], queryFn: api.getProducts });
  const { data: vendors = [] } = useQuery({ queryKey: ["vendors"], queryFn: api.getVendors });

  // UI States
  const [showForm, setShowForm] = useState(false);
  const [downloading, setDownloading] = useState(false);

  // Form States
  const [rejectionId, setRejectionId] = useState("");
  const [laborCost, setLaborCost] = useState(100);
  const [materialCost, setMaterialCost] = useState(100);
  const [overheadCost, setOverheadCost] = useState(50);
  const [standardCost, setStandardCost] = useState(250);
  const [status, setStatus] = useState<"pending" | "in_progress" | "completed">("pending");
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const unlinkedRejections = rejections.filter(
    (rej) => !reworkOrders.some((ro) => ro.rejection_id === rej.id)
  );

  // Mutations
  const addReworkMutation = useMutation({
    mutationFn: api.addReworkOrder,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rework-orders"] });
      queryClient.invalidateQueries({ queryKey: ["vendorRiskScores"] });
      setSuccessMsg("Rework order costing recorded and filed successfully!");
      setRejectionId("");
      setLaborCost(100);
      setMaterialCost(100);
      setOverheadCost(50);
      setStandardCost(250);
      setStatus("pending");
      setShowForm(false);
      setTimeout(() => setSuccessMsg(""), 4000);
    },
    onError: (err: any) => {
      setErrorMsg(`Failed to record rework costs: ${err.message}`);
    }
  });

  const updateReworkStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: any }) => api.updateReworkOrder(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rework-orders"] });
      setSuccessMsg("Work order status filed and updated!");
      setTimeout(() => setSuccessMsg(""), 3000);
    }
  });

  const handleReworkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!rejectionId) {
      setErrorMsg("Please choose an open material rejection to rework.");
      return;
    }
    if (laborCost < 0 || materialCost < 0 || overheadCost < 0 || standardCost < 0) {
      setErrorMsg("Cost allocation budgets cannot be negative.");
      return;
    }

    const order_number = `WO-RWK-${Math.floor(1000 + Math.random() * 9000)}`;

    addReworkMutation.mutate({
      rejection_id: rejectionId,
      order_number,
      labor_cost: Number(laborCost),
      material_cost: Number(materialCost),
      overhead_cost: Number(overheadCost),
      standard_cost: Number(standardCost),
      status
    });
  };

  const handleDownloadPDF = async () => {
    setDownloading(true);
    try {
      await api.downloadReport("rework-cost-summary", {}, "rework-cost-summary.pdf");
    } catch (e) {
      console.error(e);
      alert("Failed to export PDF report. Ensure backend is running.");
    } finally {
      setDownloading(false);
    }
  };

  // Aggregated Cost by Product for Recharts
  const costMap: Record<string, number> = {};
  reworkOrders.forEach((ro) => {
    const rej = rejections.find((r) => r.id === ro.rejection_id);
    if (rej) {
      const prod = products.find((p) => p.id === rej.product_id);
      const prodName = prod ? prod.name : "Other";
      const totalCost = Number(ro.labor_cost) + Number(ro.material_cost) + Number(ro.overhead_cost);
      costMap[prodName] = (costMap[prodName] || 0) + totalCost;
    }
  });

  const chartData = Object.entries(costMap).map(([product, cost]) => ({
    product,
    cost
  }));

  return (
    <div id="rework-cost-tracker" class="space-y-6">
      {/* Alert boxes */}
      {successMsg && (
        <div class="bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 class="w-4 h-4" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Header Rows */}
      <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 class="text-base font-bold text-slate-800">Rework Cost Tracker & Variances</h2>
          <p class="text-xs text-slate-500">Analyze manufacturing repair work orders, log component losses, and audit variance margins against standards.</p>
        </div>
        <div class="flex items-center gap-2">
          <button
            id="rework-pdf-btn"
            onClick={handleDownloadPDF}
            disabled={downloading}
            class="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:bg-rose-500/50 text-white rounded-xl text-xs font-semibold shadow-sm flex items-center gap-1.5 cursor-pointer"
          >
            {downloading ? <Loader2 class="w-4 h-4 animate-spin" /> : <FileDown class="w-4 h-4" />}
            {downloading ? "Compiling PDF..." : "Download Rework Summary (PDF)"}
          </button>
          <button
            id="log-rework-btn"
            onClick={() => {
              setErrorMsg("");
              setShowForm(!showForm);
            }}
            class="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-sm flex items-center gap-1.5 cursor-pointer"
          >
            <Plus class="w-4 h-4" />
            {showForm ? "View Ledger" : "Create Rework Order"}
          </button>
        </div>
      </div>

      {showForm ? (
        /* CREATION FORM CARD */
        <div id="rework-creation-form" class="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm max-w-xl mx-auto">
          <div class="flex items-center gap-2 mb-5 pb-3 border-b border-slate-100">
            <DollarSign class="w-5 h-5 text-indigo-600" />
            <h3 class="font-bold text-slate-800 text-sm">File Repair & Rework Expenses</h3>
          </div>

          {errorMsg && (
            <div class="bg-red-50 border border-red-200 rounded-lg p-3 text-xs text-red-800 mb-4 flex items-center gap-2">
              <AlertTriangle class="w-4 h-4" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleReworkSubmit} class="space-y-4">
            <div>
              <label class="block text-xs font-semibold text-slate-600 mb-1">Select Open Quarantined Rejection</label>
              <select
                id="form-rwk-rejection"
                value={rejectionId}
                onChange={(e) => setRejectionId(e.target.value)}
                required
                class="w-full text-xs rounded-lg border border-slate-200 p-2.5 outline-none focus:border-indigo-500 bg-slate-50"
              >
                <option value="">Link to Rejection Entry</option>
                {unlinkedRejections.map((rej) => {
                  const vend = vendors.find((v) => v.id === rej.vendor_id);
                  const prod = products.find((p) => p.id === rej.product_id);
                  return (
                    <option key={rej.id} value={rej.id}>
                      #{rej.id.substring(0, 8).toUpperCase()} - Qty: {rej.qty} ({prod?.name || "Product"} | {vend?.name || "Vendor"})
                    </option>
                  );
                })}
              </select>
              {unlinkedRejections.length === 0 && (
                <p class="text-[10px] text-slate-400 mt-1">
                  All active defects currently have assigned repair orders filed.
                </p>
              )}
            </div>

            {/* Labor, Material, Overhead Costs */}
            <div class="grid grid-cols-3 gap-3">
              <div>
                <label class="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Labor Cost ($)</label>
                <input
                  id="form-rwk-labor"
                  type="number"
                  min={0}
                  required
                  value={laborCost}
                  onChange={(e) => setLaborCost(Math.max(0, parseInt(e.target.value) || 0))}
                  class="w-full text-xs rounded-lg border border-slate-200 p-2.5 outline-none focus:border-indigo-500 bg-slate-50"
                />
              </div>
              <div>
                <label class="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Material ($)</label>
                <input
                  id="form-rwk-material"
                  type="number"
                  min={0}
                  required
                  value={materialCost}
                  onChange={(e) => setMaterialCost(Math.max(0, parseInt(e.target.value) || 0))}
                  class="w-full text-xs rounded-lg border border-slate-200 p-2.5 outline-none focus:border-indigo-500 bg-slate-50"
                />
              </div>
              <div>
                <label class="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Overhead ($)</label>
                <input
                  id="form-rwk-overhead"
                  type="number"
                  min={0}
                  required
                  value={overheadCost}
                  onChange={(e) => setOverheadCost(Math.max(0, parseInt(e.target.value) || 0))}
                  class="w-full text-xs rounded-lg border border-slate-200 p-2.5 outline-none focus:border-indigo-500 bg-slate-50"
                />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-semibold text-slate-600 mb-1">Standard Budget Target ($)</label>
                <input
                  id="form-rwk-standard"
                  type="number"
                  min={0}
                  required
                  value={standardCost}
                  onChange={(e) => setStandardCost(Math.max(0, parseInt(e.target.value) || 0))}
                  class="w-full text-xs rounded-lg border border-slate-200 p-2.5 outline-none focus:border-indigo-500 bg-slate-50"
                />
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-600 mb-1">Execution Status</label>
                <select
                  id="form-rwk-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as any)}
                  class="w-full text-xs rounded-lg border border-slate-200 p-2.5 outline-none focus:border-indigo-500 bg-slate-50"
                >
                  <option value="pending">PENDING</option>
                  <option value="in_progress">IN PROGRESS</option>
                  <option value="completed">COMPLETED</option>
                </select>
              </div>
            </div>

            <button
              id="submit-rework-btn"
              type="submit"
              disabled={addReworkMutation.isPending}
              class="w-full py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {addReworkMutation.isPending ? "Filing Expenses..." : "Log Rework Expense Ticket"}
            </button>
          </form>
        </div>
      ) : (
        /* SPLIT LEDGER & CHART */
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Cost by product bar chart */}
          <div id="rework-chart-card" class="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm lg:col-span-1">
            <div class="flex items-center gap-2 mb-4">
              <TrendingUp class="w-4 h-4 text-indigo-600" />
              <h3 class="font-semibold text-slate-800 text-xs uppercase tracking-wider">Rework Costs by Product</h3>
            </div>
            <div class="h-64">
              {chartData.length === 0 ? (
                <div class="flex items-center justify-center h-full text-slate-400 text-xs">
                  No active rework expenses cataloged.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="product" stroke="#94a3b8" fontSize={8} tickLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={9} tickLine={false} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#1e293b", borderColor: "#334155", borderRadius: "8px", color: "#fff" }}
                      itemStyle={{ fontSize: "11px" }}
                    />
                    <Bar dataKey="cost" name="Actual cost ($)" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Rework cost ledger list */}
          <div id="rework-ledger-card" class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden lg:col-span-2">
            <div class="overflow-x-auto">
              <table class="w-full text-left border-collapse">
                <thead>
                  <tr class="border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50">
                    <th class="py-3 px-4">WO REF</th>
                    <th class="py-3 px-4">PRODUCT / PART</th>
                    <th class="py-3 px-4 text-right">EXPECTED TARGET</th>
                    <th class="py-3 px-4 text-right">ACTUAL SPEND</th>
                    <th class="py-3 px-4 text-right">BUDGET VARIANCE</th>
                    <th class="py-3 px-4 text-center">STATUS</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 text-xs text-slate-700">
                  {reworkOrders.length === 0 ? (
                    <tr>
                      <td colSpan={6} class="text-center py-8 text-slate-400">
                        No active repair order cost allocations recorded.
                      </td>
                    </tr>
                  ) : (
                    reworkOrders.map((ro) => {
                      const rej = rejections.find((r) => r.id === ro.rejection_id);
                      const prodObj = rej ? products.find((p) => p.id === rej.product_id) : null;
                      
                      const actualTotal = Number(ro.labor_cost) + Number(ro.material_cost) + Number(ro.overhead_cost);
                      const variance = actualTotal - Number(ro.standard_cost);

                      return (
                        <tr key={ro.id} id={`ro-row-${ro.id}`} class="hover:bg-slate-50/50">
                          <td class="py-3.5 px-4 font-bold text-slate-600 font-mono">
                            {ro.order_number}
                          </td>
                          <td class="py-3.5 px-4 font-semibold text-slate-800">
                            {prodObj ? prodObj.name : "Unknown Part"}
                          </td>
                          <td class="py-3.5 px-4 text-right text-slate-500 font-mono">
                            ${Number(ro.standard_cost).toLocaleString()}
                          </td>
                          <td class="py-3.5 px-4 text-right font-bold text-slate-800 font-mono">
                            ${actualTotal.toLocaleString()}
                          </td>
                          <td class="py-3.5 px-4 text-right font-mono">
                            {variance > 0 ? (
                              <span class="text-rose-600 font-bold">
                                +${variance.toLocaleString()} Overrun
                              </span>
                            ) : (
                              <span class="text-emerald-600 font-bold">
                                -${Math.abs(variance).toLocaleString()} Saved
                              </span>
                            )}
                          </td>
                          <td class="py-3.5 px-4 text-center">
                            <select
                              id={`ro-status-${ro.id}`}
                              value={ro.status}
                              onChange={(e) => updateReworkStatusMutation.mutate({ id: ro.id, status: e.target.value })}
                              class={`text-[10px] font-bold rounded p-1 border outline-none cursor-pointer ${
                                ro.status === "completed"
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : ro.status === "in_progress"
                                  ? "bg-blue-50 text-blue-700 border-blue-200"
                                  : "bg-slate-50 text-slate-600 border-slate-200"
                              }`}
                            >
                              <option value="pending">PENDING</option>
                              <option value="in_progress">IN PROGRESS</option>
                              <option value="completed">COMPLETED</option>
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
        </div>
      )}
    </div>
  );
}
