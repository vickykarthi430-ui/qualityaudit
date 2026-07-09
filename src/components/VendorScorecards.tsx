import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api.ts";
import { Award, ChevronRight, FileDown, Loader2, ShieldCheck, ShieldX, TrendingUp } from "lucide-react";

export default function VendorScorecards() {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  // Queries
  const { data: scores = [], isLoading, refetch } = useQuery({
    queryKey: ["vendorRiskScores"],
    queryFn: api.getVendorRiskScores,
  });

  const handleDownloadScorecard = async (vendorId: string, vendorName: string) => {
    setDownloadingId(vendorId);
    try {
      await api.downloadReport(
        "vendor-scorecard",
        { vendorId },
        `vendor-scorecard-${vendorName.toLowerCase().replace(/\s+/g, "-")}.pdf`
      );
    } catch (e) {
      console.error(e);
      alert("Failed to compile vendor scorecard PDF. Ensure backend server is responsive.");
    } finally {
      setDownloadingId(null);
    }
  };

  const getRiskRatingBadge = (rating: "green" | "amber" | "red") => {
    switch (rating) {
      case "red":
        return "bg-rose-50 border-rose-200 text-rose-700 font-bold";
      case "amber":
        return "bg-amber-50 border-amber-200 text-amber-700 font-bold";
      case "green":
        return "bg-emerald-50 border-emerald-200 text-emerald-700 font-bold";
      default:
        return "bg-slate-50 border-slate-200 text-slate-700";
    }
  };

  const getRiskIcon = (rating: "green" | "amber" | "red") => {
    switch (rating) {
      case "red":
        return <ShieldX class="w-4 h-4 text-rose-500 shrink-0" />;
      case "amber":
        return <Award class="w-4 h-4 text-amber-500 shrink-0" />;
      case "green":
        return <ShieldCheck class="w-4 h-4 text-emerald-500 shrink-0" />;
    }
  };

  return (
    <div id="vendor-scorecards-dashboard" class="space-y-6">
      <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 class="text-base font-bold text-slate-800">Supplier Quality Scorecards & Risk Analytics</h2>
          <p class="text-xs text-slate-500">Continuous risk assessments based on audit failure rates and direct rework-cost overruns.</p>
        </div>
      </div>

      {isLoading ? (
        <div class="flex flex-col items-center justify-center py-12 text-slate-400 text-xs">
          <Loader2 class="w-8 h-8 animate-spin mb-2 text-slate-300" />
          <span>Analyzing supplier transaction ledgers...</span>
        </div>
      ) : (
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {scores.map((vendor) => (
            <div
              key={vendor.vendor_id}
              id={`vendor-card-${vendor.vendor_id}`}
              class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col justify-between hover:border-slate-300 hover:shadow-md transition-all duration-300"
            >
              {/* Header Box */}
              <div class="p-5 border-b border-slate-100 bg-slate-50/50">
                <div class="flex items-start justify-between gap-3">
                  <div>
                    <span class="text-[10px] font-bold text-indigo-600 font-mono tracking-wider">{vendor.vendor_code}</span>
                    <h3 class="font-bold text-slate-800 text-sm mt-0.5 line-clamp-1">{vendor.vendor_name}</h3>
                  </div>
                  {/* Status Indicator Badge */}
                  <span
                    class={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] border rounded-full capitalize ${getRiskRatingBadge(
                      vendor.risk_rating
                    )}`}
                  >
                    {getRiskIcon(vendor.risk_rating)}
                    {vendor.risk_rating === "red" ? "High Risk" : vendor.risk_rating === "amber" ? "Monitor" : "Low Risk"}
                  </span>
                </div>
              </div>

              {/* Body Statistics */}
              <div class="p-5 space-y-4 flex-1">
                <div class="grid grid-cols-2 gap-3 text-center border-b border-slate-100 pb-3">
                  <div>
                    <span class="text-[10px] text-slate-400 uppercase tracking-wider font-semibold block">Failure Rate</span>
                    <span class="text-lg font-bold text-slate-800">{vendor.rejection_rate}%</span>
                  </div>
                  <div>
                    <span class="text-[10px] text-slate-400 uppercase tracking-wider font-semibold block">Total Inspected</span>
                    <span class="text-lg font-bold text-slate-800">{vendor.total_inspections} checks</span>
                  </div>
                </div>

                <div class="space-y-2.5 text-xs">
                  <div class="flex items-center justify-between">
                    <span class="text-slate-400 font-semibold">Total Defect Events:</span>
                    <span class="font-bold text-red-600">{vendor.failed_inspections} events</span>
                  </div>
                  <div class="flex items-center justify-between">
                    <span class="text-slate-400 font-semibold">Rework Cost Exposure:</span>
                    <span class="font-bold text-slate-800">${vendor.total_rework_cost.toLocaleString()}</span>
                  </div>
                  <div class="flex items-center justify-between">
                    <span class="text-slate-400 font-semibold">Risk Priority Index:</span>
                    <div class="flex items-center gap-1.5 font-bold text-slate-800">
                      <div class="w-16 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                        <div
                          class={`h-full ${
                            vendor.risk_rating === "red"
                              ? "bg-rose-500"
                              : vendor.risk_rating === "amber"
                              ? "bg-amber-500"
                              : "bg-emerald-500"
                          }`}
                          style={{ width: `${vendor.risk_score}%` }}
                        ></div>
                      </div>
                      <span>{vendor.risk_score}/100</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Footer */}
              <div class="p-4 bg-slate-50 border-t border-slate-100">
                <button
                  id={`vendor-report-btn-${vendor.vendor_id}`}
                  onClick={() => handleDownloadScorecard(vendor.vendor_id, vendor.vendor_name)}
                  disabled={downloadingId === vendor.vendor_id}
                  class="w-full py-2 bg-indigo-50 hover:bg-indigo-100 disabled:bg-slate-100 text-indigo-700 hover:text-indigo-800 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {downloadingId === vendor.vendor_id ? (
                    <Loader2 class="w-4 h-4 animate-spin text-indigo-600" />
                  ) : (
                    <FileDown class="w-4 h-4" />
                  )}
                  {downloadingId === vendor.vendor_id ? "Generating PDF..." : "Download Scorecard Report (PDF)"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
