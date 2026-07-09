import { 
  Vendor, 
  Product, 
  Process, 
  PurchaseOrder, 
  QCInspection, 
  Rejection, 
  RejectionSummaryRecord, 
  DebitNote, 
  Payment, 
  ReworkOrder, 
  AuditFlag, 
  VendorRiskScoreRecord, 
  QCPaymentExceptionRecord 
} from "../types.ts";

const API_BASE = "/api";

// General fetch wrapper
async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${url}`, {
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `HTTP error! status: ${res.status}`);
  }
  return res.json();
}

export const api = {
  // Queries
  getVendors: () => fetchJson<Vendor[]>("/vendors"),
  getProducts: () => fetchJson<Product[]>("/products"),
  getProcesses: () => fetchJson<Process[]>("/processes"),
  getPurchaseOrders: () => fetchJson<PurchaseOrder[]>("/purchase-orders"),
  getQCInspections: () => fetchJson<QCInspection[]>("/qc-inspections"),
  getRejections: () => fetchJson<Rejection[]>("/rejections"),
  getRejectionSummary: () => fetchJson<RejectionSummaryRecord[]>("/rejection-summary"),
  getDebitNotes: () => fetchJson<DebitNote[]>("/debit-notes"),
  getPayments: () => fetchJson<Payment[]>("/payments"),
  getReworkOrders: () => fetchJson<ReworkOrder[]>("/rework-orders"),
  getAuditFlags: () => fetchJson<AuditFlag[]>("/audit-flags"),
  getVendorRiskScores: () => fetchJson<VendorRiskScoreRecord[]>("/vendor-risk-scores"),
  getQCPaymentExceptions: (dateFrom?: string, dateTo?: string) => 
    fetchJson<QCPaymentExceptionRecord[]>(`/qc-payment-exceptions?dateFrom=${dateFrom || ""}&dateTo=${dateTo || ""}`),

  // Mutations
  addQCInspection: (inspection: Omit<QCInspection, "id" | "created_at">) =>
    fetchJson<QCInspection>("/qc-inspections", {
      method: "POST",
      body: JSON.stringify(inspection),
    }),

  addRejection: (rejection: Omit<Rejection, "id" | "created_at">) =>
    fetchJson<Rejection>("/rejections", {
      method: "POST",
      body: JSON.stringify(rejection),
    }),

  addDebitNote: (dn: Omit<DebitNote, "id" | "created_at">) =>
    fetchJson<DebitNote>("/debit-notes", {
      method: "POST",
      body: JSON.stringify(dn),
    }),

  updateDebitNote: (id: string, updates: Partial<DebitNote>) =>
    fetchJson<DebitNote>(`/debit-notes/${id}`, {
      method: "PATCH",
      body: JSON.stringify(updates),
    }),

  addReworkOrder: (order: Omit<ReworkOrder, "id">) =>
    fetchJson<ReworkOrder>("/rework-orders", {
      method: "POST",
      body: JSON.stringify(order),
    }),

  updateReworkOrder: (id: string, updates: Partial<ReworkOrder>) =>
    fetchJson<ReworkOrder>(`/rework-orders/${id}`, {
      method: "PATCH",
      body: JSON.stringify(updates),
    }),

  resolveAuditFlag: (id: string, resolutionNotes: string) =>
    fetchJson<AuditFlag>(`/audit-flags/${id}/resolve`, {
      method: "POST",
      body: JSON.stringify({ resolution_notes: resolutionNotes }),
    }),

  triggerAudits: () =>
    fetchJson<{ success: boolean; message: string; results: any }>("/jobs/trigger", {
      method: "POST",
    }),

  // Report download integrations
  downloadReport: async (
    endpoint: "rejection-trends" | "vendor-scorecard" | "debit-note-reconciliation" | "qc-payment-exceptions" | "rework-cost-summary",
    body: any,
    filename: string
  ): Promise<void> => {
    const res = await fetch(`${API_BASE}/reports/${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      throw new Error(`Failed to generate document report: status ${res.status}`);
    }

    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  }
};
export default api;
