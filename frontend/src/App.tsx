import React, { useState, useEffect } from "react";
import { 
  BarChart3, 
  ClipboardList, 
  Coins, 
  DollarSign, 
  FileSpreadsheet, 
  LayoutDashboard, 
  ShieldAlert, 
  TrendingUp, 
  Users, 
  Wrench, 
  UserCheck, 
  Clock 
} from "lucide-react";

// Import custom sub-components
import DashboardOverview from "./components/DashboardOverview.tsx";
import RejectionTrends from "./components/RejectionTrends.tsx";
import QCInspectionEntry from "./components/QCInspectionEntry.tsx";
import RejectionsLog from "./components/RejectionsLog.tsx";
import DebitNoteReconciliation from "./components/DebitNoteReconciliation.tsx";
import QCPaymentExceptions from "./components/QCPaymentExceptions.tsx";
import VendorScorecards from "./components/VendorScorecards.tsx";
import ReworkCostTracker from "./components/ReworkCostTracker.tsx";
import AuditFlagsAlerts from "./components/AuditFlagsAlerts.tsx";

type TabID = 
  | "dashboard" 
  | "trends" 
  | "inspections" 
  | "rejections" 
  | "debit-notes" 
  | "exceptions" 
  | "scorecards" 
  | "rework" 
  | "alerts";

type Role = "QC User" | "Finance User" | "Procurement User" | "Admin";

export default function App() {
  const [activeTab, setActiveTab] = useState<TabID>("dashboard");
  const [userRole, setUserRole] = useState<Role>("Admin");
  const [currentTime, setCurrentTime] = useState("");

  // Global filters shared by multiple dashboards
  const [filters, setFilters] = useState({
    vendorId: "",
    productId: "",
    processId: "",
    dateFrom: "2026-06-01",
    dateTo: "2026-07-31"
  });

  // Track system time
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(now.toUTCString().replace("GMT", "UTC"));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const getRoleBadgeColor = (role: Role) => {
    switch (role) {
      case "Admin": return "bg-slate-900 border-slate-700 text-white";
      case "QC User": return "bg-indigo-50 border-indigo-200 text-indigo-700";
      case "Finance User": return "bg-emerald-50 border-emerald-200 text-emerald-700";
      case "Procurement User": return "bg-blue-50 border-blue-200 text-blue-700";
    }
  };

  return (
    <div id="full-app-container" class="min-h-screen bg-slate-50 flex flex-col font-sans">
      
      {/* 1. Portal Top Navigation Bar */}
      <header class="bg-slate-900 text-white border-b border-slate-800 shrink-0 sticky top-0 z-40">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center font-bold text-lg text-white shadow-sm">
              QC
            </div>
            <div>
              <h1 class="text-sm font-extrabold tracking-tight">V-QUALITY AUDIT</h1>
              <p class="text-[9px] text-slate-400 font-medium">Enterprise QC & Vendor Cost-Recovery</p>
            </div>
          </div>

          {/* Time & Role Controls */}
          <div class="flex items-center gap-4">
            {/* UTC Clock */}
            <div class="hidden sm:flex items-center gap-1.5 text-[10px] font-mono text-slate-400 bg-slate-800/50 px-2.5 py-1 rounded-lg border border-slate-800">
              <Clock class="w-3.5 h-3.5" />
              <span>{currentTime || "2026-07-06 23:00:00 UTC"}</span>
            </div>

            {/* Simulated RBAC Role Selector */}
            <div class="flex items-center gap-2 bg-slate-800 p-1 rounded-xl border border-slate-700">
              <span class="text-[10px] font-bold text-slate-400 px-2 hidden md:inline">TEST ROLE:</span>
              <select
                id="role-switcher-select"
                value={userRole}
                onChange={(e) => setUserRole(e.target.value as Role)}
                class="text-[10px] bg-slate-900 border-0 outline-none text-slate-200 p-1.5 rounded-lg font-bold cursor-pointer"
              >
                <option value="Admin">Admin (Full Access)</option>
                <option value="QC User">QC Specialist (Read/Write QC)</option>
                <option value="Finance User">Finance Auditor (Read/Write Fees)</option>
                <option value="Procurement User">Procurement Analyst (Read-only)</option>
              </select>
            </div>
          </div>
        </div>
      </header>

      {/* 2. Main Portal Columns */}
      <div class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col md:flex-row gap-6">
        
        {/* Navigation Sidebar */}
        <aside class="md:w-64 shrink-0 flex flex-col gap-2">
          <div class="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm">
            <span class="text-[10px] font-bold text-slate-400 block px-3 mb-2 tracking-wider uppercase">Analytics Portal</span>
            
            <nav class="space-y-1">
              {[
                { id: "dashboard", label: "Executive Summary", icon: LayoutDashboard },
                { id: "trends", label: "Rejection Trends", icon: TrendingUp },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    id={`nav-tab-${t.id}`}
                    onClick={() => setActiveTab(t.id as TabID)}
                    class={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      activeTab === t.id
                        ? "bg-indigo-600 text-white shadow-sm"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <Icon class="w-4 h-4" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div class="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm">
            <span class="text-[10px] font-bold text-slate-400 block px-3 mb-2 tracking-wider uppercase">Quality Control</span>
            
            <nav class="space-y-1">
              {[
                { id: "inspections", label: "Log QC Inspection", icon: ClipboardList, qcOnly: true },
                { id: "rejections", label: "Rejections Ledger", icon: BarChart3 },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    id={`nav-tab-${t.id}`}
                    onClick={() => setActiveTab(t.id as TabID)}
                    class={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      activeTab === t.id
                        ? "bg-indigo-600 text-white shadow-sm"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <Icon class="w-4 h-4" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div class="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm">
            <span class="text-[10px] font-bold text-slate-400 block px-3 mb-2 tracking-wider uppercase">Financial Audit</span>
            
            <nav class="space-y-1">
              {[
                { id: "debit-notes", label: "Debit Note Audits", icon: Coins },
                { id: "exceptions", label: "Compliance Exceptions", icon: ShieldAlert },
                { id: "rework", label: "Rework Cost Tracker", icon: DollarSign },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    id={`nav-tab-${t.id}`}
                    onClick={() => setActiveTab(t.id as TabID)}
                    class={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      activeTab === t.id
                        ? "bg-indigo-600 text-white shadow-sm"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <Icon class="w-4 h-4" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div class="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm">
            <span class="text-[10px] font-bold text-slate-400 block px-3 mb-2 tracking-wider uppercase">Risk & Compliance</span>
            
            <nav class="space-y-1">
              {[
                { id: "scorecards", label: "Vendor Risk Scores", icon: Users },
                { id: "alerts", label: "Compliance Alerts Feed", icon: ShieldAlert },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    id={`nav-tab-${t.id}`}
                    onClick={() => setActiveTab(t.id as TabID)}
                    class={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      activeTab === t.id
                        ? "bg-indigo-600 text-white shadow-sm"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <Icon class="w-4 h-4" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Active RBAC Display Block */}
          <div class="bg-slate-100 border border-slate-200 rounded-2xl p-4 text-xs">
            <div class="flex items-center gap-1.5 text-slate-600 font-bold mb-1">
              <UserCheck class="w-4 h-4 text-indigo-600" />
              <span>Session Authorization</span>
            </div>
            <p class="text-[10px] text-slate-400 leading-normal mb-2">RBAC controls which forms and actions are writable versus read-only.</p>
            <span class={`inline-block px-2.5 py-1 rounded-lg border font-mono font-bold text-[9px] uppercase tracking-wider ${getRoleBadgeColor(userRole)}`}>
              {userRole} Mode
            </span>
          </div>
        </aside>

        {/* Workspace Display Area */}
        <main class="flex-1 min-w-0 bg-white md:bg-transparent rounded-2xl p-0 md:p-0">
          {activeTab === "dashboard" && (
            <DashboardOverview filters={filters} setFilters={setFilters} />
          )}

          {activeTab === "trends" && (
            <RejectionTrends filters={filters} />
          )}

          {activeTab === "inspections" && (
            <div>
              {userRole === "QC User" || userRole === "Admin" ? (
                <QCInspectionEntry />
              ) : (
                <div class="bg-white p-12 text-center rounded-2xl border border-slate-200">
                  <ShieldAlert class="w-12 h-12 text-rose-500 mx-auto mb-3" />
                  <h3 class="font-bold text-slate-700 text-sm">Action Restricted (QC Specialists Only)</h3>
                  <p class="text-xs text-slate-400 mt-1 max-w-md mx-auto">Your active role ({userRole}) is limited to read-only clearance lists. Toggle to 'QC Specialist' or 'Admin' above to unlock entries.</p>
                </div>
              )}
            </div>
          )}

          {activeTab === "rejections" && (
            <div>
              {/* Show rejections ledger list for anyone, but limit logging form in component if they can't write */}
              <RejectionsLog />
            </div>
          )}

          {activeTab === "debit-notes" && (
            <div>
              {userRole === "Finance User" || userRole === "Admin" ? (
                <DebitNoteReconciliation />
              ) : (
                <div class="bg-white p-12 text-center rounded-2xl border border-slate-200">
                  <ShieldAlert class="w-12 h-12 text-rose-500 mx-auto mb-3" />
                  <h3 class="font-bold text-slate-700 text-sm">Action Restricted (Finance Users Only)</h3>
                  <p class="text-xs text-slate-400 mt-1 max-w-md mx-auto">Your active role ({userRole}) does not contain financial chargeback permissions. Switch to 'Finance Auditor' or 'Admin' above to reconcile notes.</p>
                </div>
              )}
            </div>
          )}

          {activeTab === "exceptions" && (
            <QCPaymentExceptions />
          )}

          {activeTab === "scorecards" && (
            <VendorScorecards />
          )}

          {activeTab === "rework" && (
            <ReworkCostTracker />
          )}

          {activeTab === "alerts" && (
            <AuditFlagsAlerts />
          )}
        </main>
      </div>

      {/* Footer copyright */}
      <footer class="bg-slate-900 border-t border-slate-800 py-4 text-center text-[10px] text-slate-500 shrink-0">
        <div class="max-w-7xl mx-auto px-4">
          <span>QC & Vendor Quality Portal &copy; 2026. Certified full-stack manufacturing compliance analytics application.</span>
        </div>
      </footer>

    </div>
  );
}
