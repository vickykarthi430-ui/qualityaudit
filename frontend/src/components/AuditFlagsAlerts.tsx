import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api.ts";
import { AlertTriangle, CheckCircle, CheckCircle2, ShieldAlert, Sparkles, Wand2 } from "lucide-react";

export default function AuditFlagsAlerts() {
  const queryClient = useQueryClient();

  // Queries
  const { data: auditFlags = [], isLoading } = useQuery({
    queryKey: ["audit-flags"],
    queryFn: api.getAuditFlags,
  });

  // UI state for resolution form
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [triggeringJobs, setTriggeringJobs] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");

  // Mutations
  const resolveMutation = useMutation({
    mutationFn: ({ id, notes }: { id: string; notes: string }) => api.resolveAuditFlag(id, notes),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["audit-flags"] });
      setSuccessMsg("Audit exception flag successfully resolved!");
      setResolvingId(null);
      setNotes("");
      setTimeout(() => setSuccessMsg(""), 4000);
    }
  });

  const triggerAuditMutation = useMutation({
    mutationFn: api.triggerAudits,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["audit-flags"] });
      queryClient.invalidateQueries({ queryKey: ["vendorRiskScores"] });
      queryClient.invalidateQueries({ queryKey: ["paymentExceptions"] });
      setSuccessMsg(`Compliance scan finished. ${data.results?.vendorRisk?.flaggedCount || 0} risk entries and ${data.results?.paymentCompliance?.flaggedCount || 0} compliance entries flagged.`);
      setTimeout(() => setSuccessMsg(""), 5000);
    }
  });

  const handleResolveSubmit = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    if (!notes.trim()) return;
    resolveMutation.mutate({ id, notes });
  };

  const handleTriggerJobs = () => {
    triggerAuditMutation.mutate();
  };

  const getFlagBadge = (type: string) => {
    switch (type) {
      case "repeated_failures":
        return "bg-red-50 border-red-200 text-red-700 font-bold";
      case "missing_qc_clearance":
        return "bg-amber-50 border-amber-200 text-amber-700 font-bold";
      case "debit_note_mismatch":
        return "bg-blue-50 border-blue-200 text-blue-700 font-bold";
      default:
        return "bg-slate-50 border-slate-200 text-slate-700";
    }
  };

  const getFlagLabel = (type: string) => {
    switch (type) {
      case "repeated_failures":
        return "REPEATED FAILURES";
      case "missing_qc_clearance":
        return "MISSING PRIOR QC";
      case "debit_note_mismatch":
        return "DEBIT NOTE MISMATCH";
      default:
        return type.toUpperCase().replace("_", " ");
    }
  };

  return (
    <div id="audit-alerts-section" class="space-y-6">
      {/* Alert Notifications */}
      {successMsg && (
        <div class="bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 class="w-4 h-4" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Header and Manual Scan Button */}
      <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h2 class="text-sm font-bold text-slate-800 uppercase tracking-wider">Compliance Audit exceptions Feed</h2>
          <p class="text-[11px] text-slate-500 mt-1">Real-time alerts triggered by background risk computation and reconciliation crawlers.</p>
        </div>
        <button
          id="trigger-scan-btn"
          onClick={handleTriggerJobs}
          disabled={triggerAuditMutation.isPending}
          class="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-500/50 text-white rounded-xl text-xs font-semibold shadow-sm flex items-center gap-1.5 cursor-pointer"
        >
          {triggerAuditMutation.isPending ? <Wand2 class="w-4 h-4 animate-spin" /> : <Sparkles class="w-4 h-4" />}
          {triggerAuditMutation.isPending ? "Executing System Audit..." : "Run Compliance Audit Scan"}
        </button>
      </div>

      {/* Alert list */}
      <div id="alerts-ledger-container" class="space-y-4">
        {isLoading ? (
          <div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-12 text-center text-slate-400 text-xs">
            Scanning audit alerts registry...
          </div>
        ) : auditFlags.length === 0 ? (
          <div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-12 text-center">
            <CheckCircle class="w-12 h-12 text-emerald-500/50 mx-auto mb-2" />
            <h3 class="font-bold text-slate-700 text-xs uppercase tracking-wider">Compliance Registry Secure</h3>
            <p class="text-xs text-slate-400 mt-1 max-w-sm mx-auto">No exceptions logged. Click 'Run Compliance Audit Scan' above to scan current inventories.</p>
          </div>
        ) : (
          auditFlags.map((flag) => (
            <div
              key={flag.id}
              id={`flag-card-${flag.id}`}
              class={`bg-white rounded-xl border p-5 shadow-sm transition-all duration-300 ${
                flag.status === "resolved" 
                  ? "border-slate-200 bg-slate-50/50 opacity-75" 
                  : flag.severity === "high"
                  ? "border-red-200 hover:border-red-300 shadow-red-50/50"
                  : "border-amber-200 hover:border-amber-300"
              }`}
            >
              <div class="flex flex-col sm:flex-row items-start justify-between gap-4">
                <div class="space-y-2">
                  <div class="flex flex-wrap items-center gap-2">
                    {/* Severity Badge */}
                    <span
                      class={`text-[9px] font-bold px-2 py-0.5 border rounded-full tracking-wider uppercase ${
                        flag.severity === "high"
                          ? "bg-red-50 text-red-700 border-red-200 font-extrabold"
                          : "bg-amber-50 text-amber-700 border-amber-200"
                      }`}
                    >
                      {flag.severity} Priority
                    </span>

                    {/* Flag Type Badge */}
                    <span
                      class={`text-[9px] font-bold px-2 py-0.5 border rounded-full tracking-wider ${getFlagBadge(
                        flag.flag_type
                      )}`}
                    >
                      {getFlagLabel(flag.flag_type)}
                    </span>

                    {/* Resolved Status */}
                    {flag.status === "resolved" ? (
                      <span class="bg-emerald-50 border-emerald-200 border text-emerald-700 text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                        Resolved
                      </span>
                    ) : (
                      <span class="bg-indigo-50 border-indigo-200 border text-indigo-700 text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                        Outstanding Alert
                      </span>
                    )}
                  </div>

                  <p class="text-xs font-semibold text-slate-800 leading-relaxed">{flag.message}</p>
                  
                  {flag.status === "resolved" && flag.resolution_notes && (
                    <div class="bg-slate-100/80 rounded-lg p-3 border border-slate-200 mt-2">
                      <span class="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Resolution Audit notes</span>
                      <p class="text-xs text-slate-600 italic">"{flag.resolution_notes}"</p>
                    </div>
                  )}
                </div>

                {/* Resolve Action Form */}
                {flag.status !== "resolved" && (
                  <div class="w-full sm:w-auto shrink-0 self-center">
                    {resolvingId === flag.id ? (
                      <form onSubmit={(e) => handleResolveSubmit(e, flag.id)} class="flex flex-col gap-2 min-w-[260px]">
                        <textarea
                          id={`resolve-notes-input-${flag.id}`}
                          required
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder="Provide root-cause resolution comments..."
                          rows={2}
                          class="w-full text-xs rounded-lg border border-slate-200 p-2 outline-none focus:border-indigo-500 resize-none"
                        />
                        <div class="flex gap-2 justify-end">
                          <button
                            type="button"
                            onClick={() => setResolvingId(null)}
                            class="px-2.5 py-1 text-[10px] font-semibold text-slate-500 border border-slate-200 rounded-lg hover:bg-slate-50"
                          >
                            Cancel
                          </button>
                          <button
                            id={`submit-resolve-${flag.id}`}
                            type="submit"
                            disabled={resolveMutation.isPending}
                            class="px-3 py-1 text-[10px] font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm"
                          >
                            Resolve Alert
                          </button>
                        </div>
                      </form>
                    ) : (
                      <button
                        id={`resolve-trigger-btn-${flag.id}`}
                        onClick={() => {
                          setNotes("");
                          setResolvingId(flag.id);
                        }}
                        class="w-full sm:w-auto px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold transition-all shadow-sm flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <CheckCircle class="w-4 h-4 text-emerald-500" />
                        Resolve Flag
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
