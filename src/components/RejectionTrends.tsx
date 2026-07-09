import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api.ts";
import { 
  ResponsiveContainer, 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid, 
  BarChart, 
  Bar, 
  Legend 
} from "recharts";
import { AlertCircle, BarChart3, LineChart as LineIcon, Grid } from "lucide-react";

interface Filters {
  vendorId: string;
  productId: string;
  processId: string;
  dateFrom: string;
  dateTo: string;
}

interface RejectionTrendsProps {
  filters: Filters;
}

export default function RejectionTrends({ filters }: RejectionTrendsProps) {
  const { data: records = [] } = useQuery({ 
    queryKey: ["rejectionSummary"], 
    queryFn: api.getRejectionSummary 
  });

  const { data: vendors = [] } = useQuery({ queryKey: ["vendors"], queryFn: api.getVendors });
  const { data: processes = [] } = useQuery({ queryKey: ["processes"], queryFn: api.getProcesses });

  // 1. Apply global filters to records
  const filteredRecords = records.filter((r) => {
    if (filters.vendorId && r.vendor_id !== filters.vendorId) return false;
    if (filters.productId && r.product_id !== filters.productId) return false;
    if (filters.processId && r.process_id !== filters.processId) return false;
    if (filters.dateFrom && new Date(r.inspection_date) < new Date(filters.dateFrom)) return false;
    if (filters.dateTo && new Date(r.inspection_date) > new Date(filters.dateTo)) return false;
    return true;
  });

  // 2. Trend Data Aggregation (by date)
  const trendMap: Record<string, number> = {};
  filteredRecords.forEach((r) => {
    const d = r.inspection_date;
    trendMap[d] = (trendMap[d] || 0) + r.rejected_qty;
  });
  
  const trendData = Object.entries(trendMap)
    .map(([date, qty]) => ({ date, qty }))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // 3. Pareto Chart Aggregation (by reason_code)
  const reasonMap: Record<string, number> = {};
  filteredRecords.forEach((r) => {
    reasonMap[r.reason_code] = (reasonMap[r.reason_code] || 0) + r.rejected_qty;
  });

  const paretoData = Object.entries(reasonMap)
    .map(([reason, qty]) => ({ reason, qty }))
    .sort((a, b) => b.qty - a.qty);

  // 4. Vendor × Process Defect Density Matrix (Heatmap)
  // Compute defect totals per vendor-process pair
  const heatmapMatrix: Record<string, Record<string, number>> = {};
  
  vendors.forEach(v => {
    heatmapMatrix[v.id] = {};
    processes.forEach(pr => {
      heatmapMatrix[v.id][pr.id] = 0;
    });
  });

  filteredRecords.forEach(r => {
    if (heatmapMatrix[r.vendor_id] && heatmapMatrix[r.vendor_id][r.process_id] !== undefined) {
      heatmapMatrix[r.vendor_id][r.process_id] += r.rejected_qty;
    }
  });

  // Helper to determine background density style based on defect volume
  const getHeatmapColor = (qty: number) => {
    if (qty === 0) return "bg-slate-50 text-slate-400";
    if (qty < 10) return "bg-red-50 text-red-800 font-medium";
    if (qty < 50) return "bg-red-200 text-red-900 font-bold";
    return "bg-red-500 text-white font-bold shadow-sm animate-pulse";
  };

  return (
    <div id="rejection-trends-section" class="space-y-6">
      {/* Chart Rows */}
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Rejection Trends Over Time */}
        <div id="trend-line-card" class="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
          <div class="flex items-center gap-2 mb-4">
            <LineIcon class="w-4 h-4 text-indigo-600" />
            <h3 class="font-semibold text-slate-800 text-xs uppercase tracking-wider">Defect Quantity Timeline</h3>
          </div>
          <div class="h-64">
            {trendData.length === 0 ? (
              <div class="flex flex-col items-center justify-center h-full text-slate-400">
                <AlertCircle class="w-8 h-8 mb-2 stroke-1" />
                <span class="text-xs">No trend records found for current filters</span>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="date" stroke="#94a3b8" fontSize={10} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: "#1e293b", borderColor: "#334155", borderRadius: "8px", color: "#fff" }} 
                    labelClassName="text-[11px] font-bold text-slate-400"
                    itemStyle={{ fontSize: "12px" }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="qty" 
                    name="Defects Count" 
                    stroke="#4f46e5" 
                    strokeWidth={2.5} 
                    dot={{ r: 4, stroke: "#4f46e5", strokeWidth: 1, fill: "#fff" }} 
                    activeDot={{ r: 6 }} 
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Chart 2: Pareto reason codes */}
        <div id="pareto-chart-card" class="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
          <div class="flex items-center gap-2 mb-4">
            <BarChart3 class="w-4 h-4 text-rose-600" />
            <h3 class="font-semibold text-slate-800 text-xs uppercase tracking-wider">Pareto: Defect Category Frequency</h3>
          </div>
          <div class="h-64">
            {paretoData.length === 0 ? (
              <div class="flex flex-col items-center justify-center h-full text-slate-400">
                <AlertCircle class="w-8 h-8 mb-2 stroke-1" />
                <span class="text-xs">No failure categories found for current filters</span>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={paretoData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="reason" stroke="#94a3b8" fontSize={8} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#1e293b", borderColor: "#334155", borderRadius: "8px", color: "#fff" }}
                    itemStyle={{ fontSize: "12px" }}
                  />
                  <Bar dataKey="qty" name="Defects Qty" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Heatmap Grid Section */}
      <div id="heatmap-card" class="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
        <div class="flex items-center gap-2 mb-4">
          <Grid class="w-4 h-4 text-indigo-600" />
          <h3 class="font-semibold text-slate-800 text-xs uppercase tracking-wider">Vendor × Process Defect Density (Heatmap)</h3>
        </div>

        {vendors.length === 0 || processes.length === 0 ? (
          <div class="text-center py-6 text-slate-400 text-xs">No vendor or process categories seeded yet.</div>
        ) : (
          <div class="overflow-x-auto">
            <div class="min-w-[600px]">
              {/* Heatmap Headers */}
              <div class="grid grid-cols-6 border-b border-slate-100 pb-2 mb-2 text-center text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                <div class="text-left font-semibold">Vendor Partner</div>
                {processes.map(pr => (
                  <div key={pr.id} title={pr.description} class="truncate px-1">{pr.name}</div>
                ))}
              </div>

              {/* Heatmap Rows */}
              <div class="space-y-1.5">
                {vendors.map(v => (
                  <div key={v.id} class="grid grid-cols-6 items-center text-center">
                    <div class="text-left text-xs font-semibold text-slate-700 truncate pr-2">{v.name}</div>
                    {processes.map(pr => {
                      const qty = heatmapMatrix[v.id]?.[pr.id] || 0;
                      return (
                        <div 
                          key={pr.id} 
                          class={`py-3 rounded-lg text-xs transition-all duration-300 ${getHeatmapColor(qty)}`}
                        >
                          {qty > 0 ? `${qty} units` : "0"}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>

              {/* Heatmap Legend */}
              <div class="flex items-center gap-4 mt-4 pt-4 border-t border-slate-100 text-[10px] text-slate-500">
                <span class="font-bold">Defect Density Scale:</span>
                <div class="flex items-center gap-1.5">
                  <span class="w-3 h-3 bg-slate-50 border border-slate-200 rounded"></span>
                  <span>0 defects</span>
                </div>
                <div class="flex items-center gap-1.5">
                  <span class="w-3 h-3 bg-red-50 rounded"></span>
                  <span>1-9 units</span>
                </div>
                <div class="flex items-center gap-1.5">
                  <span class="w-3 h-3 bg-red-200 rounded"></span>
                  <span>10-49 units</span>
                </div>
                <div class="flex items-center gap-1.5">
                  <span class="w-3 h-3 bg-red-500 rounded"></span>
                  <span>50+ units (Critical Warning)</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
