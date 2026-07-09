export interface Vendor {
  id: string;
  name: string;
  code: string;
  contact_email: string;
}

export interface Product {
  id: string;
  name: string;
  code: string;
  sku: string;
}

export interface Process {
  id: string;
  name: string;
  code: string;
  description: string;
}

export interface PurchaseOrder {
  id: string;
  po_number: string;
  vendor_id: string;
  amount: number;
  order_date: string;
}

export interface QCInspection {
  id: string;
  inspection_number: string;
  inspector: string;
  status: "pass" | "fail" | "partial";
  qty_checked: number;
  qty_passed: number;
  qty_failed: number;
  po_id: string | null;
  inspection_date: string;
  created_at?: string;
}

export interface Rejection {
  id: string;
  inspection_id: string;
  qty: number;
  reason_code: string;
  process_id: string;
  product_id: string;
  vendor_id: string;
  status: "open" | "closed";
  action_taken?: string;
  created_at?: string;
}

export interface RejectionSummaryRecord {
  rejection_id: string;
  vendor_id: string;
  vendor_name: string;
  vendor_code: string;
  product_id: string;
  product_name: string;
  product_code: string;
  process_id: string;
  process_name: string;
  process_code: string;
  rejected_qty: number;
  reason_code: string;
  rejection_status: "open" | "closed";
  inspection_date: string;
}

export interface DebitNote {
  id: string;
  rejection_id: string;
  debit_note_number: string;
  amount: number;
  status: "draft" | "issued" | "acknowledged" | "settled";
  remarks?: string;
  created_at?: string;
}

export interface Payment {
  id: string;
  po_id: string;
  amount: number;
  payment_date: string;
  qc_clearance_id: string | null;
}

export interface ReworkOrder {
  id: string;
  rejection_id: string;
  order_number: string;
  labor_cost: number;
  material_cost: number;
  overhead_cost: number;
  total_cost?: number;
  standard_cost: number;
  status: "pending" | "in_progress" | "completed";
}

export interface AuditFlag {
  id: string;
  flag_type: "repeated_failures" | "missing_qc_clearance" | "debit_note_mismatch";
  message: string;
  severity: "low" | "medium" | "high";
  status: "unresolved" | "resolved";
  resolution_notes?: string;
  created_at: string;
  acknowledged_at?: string;
  resolved_at?: string;
}

export interface VendorRiskScoreRecord {
  vendor_id: string;
  vendor_name: string;
  vendor_code: string;
  total_inspections: number;
  failed_inspections: number;
  rejection_rate: number;
  total_rework_cost: number;
  risk_score: number;
  risk_rating: "green" | "amber" | "red";
}

export interface QCPaymentExceptionRecord {
  payment_id: string;
  po_number: string;
  vendor_name: string;
  payment_amount: number;
  payment_date: string;
  qc_clearance_id: string | null;
  qc_inspection_date: string | null;
  exception_reason: string;
}
