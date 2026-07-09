import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

// Check if we can use actual Supabase
export const isSupabaseConfigured = !!(supabaseUrl && supabaseServiceKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseServiceKey!)
  : null;

if (isSupabaseConfigured) {
  console.log("Database Service: Real Supabase database client initialized.");
} else {
  console.log("Database Service: Supabase credentials missing. Initializing in-memory mock database.");
}

// =========================================================
// IN-MEMORY SEEDED DATABASE FALLBACK FOR PREVIEW MODE
// =========================================================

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

// ---------------------------------------------------------
// SEED DATA DEFINITIONS
// ---------------------------------------------------------
let vendors: Vendor[] = [
  { id: "v1", name: "Acme Components Corp", code: "ACME-01", contact_email: "qc@acmecomponents.com" },
  { id: "v2", name: "Bolt Quality Industries", code: "BOLT-02", contact_email: "quality@boltind.com" },
  { id: "v3", name: "Apex Metal Foundry", code: "APEX-03", contact_email: "supplier@apexfoundry.net" },
  { id: "v4", name: "Zenith Plast Tech", code: "ZEN-04", contact_email: "compliance@zenithplast.com" },
  { id: "v5", name: "Global Circuits Ltd", code: "GBL-05", contact_email: "circuits@globalcircuits.co.uk" }
];

let products: Product[] = [
  { id: "p1", name: "Steel Rods 10mm", code: "ST-ROD-10", sku: "SKU-ST-10MM-001" },
  { id: "p2", name: "Microprocessor V2", code: "MC-V2-8T", sku: "SKU-MC-V28T-010" },
  { id: "p3", name: "Custom Plastic Mold Shell", code: "PL-MOLD-SH", sku: "SKU-PL-MOLD-554" },
  { id: "p4", name: "Copper Coil 5m", code: "CO-COIL-5", sku: "SKU-CO-COIL-009" },
  { id: "p5", name: "Aluminum Bracket Type-C", code: "AL-BRKT-C", sku: "SKU-AL-BRKT-992" }
];

let processes: Process[] = [
  { id: "pr1", name: "Casting & Foundry", code: "CAST-01", description: "Metal casting, furnace heating, mold cooling" },
  { id: "pr2", name: "SMT Surface Mount Tech", code: "SMT-02", description: "PCB component picking, placing, and soldering" },
  { id: "pr3", name: "Injection Molding", code: "INJ-03", description: "Thermosetting resin molding under heavy pressure" },
  { id: "pr4", name: "Extrusion Profile", code: "EXTR-04", description: "Metal/Plastic shape drawing through structural dies" },
  { id: "pr5", name: "Precision Milling", code: "MILL-05", description: "Automated CNC computer-aided high precision metal removal" }
];

let purchaseOrders: PurchaseOrder[] = [
  { id: "po1", po_number: "PO-2026-001", vendor_id: "v1", amount: 25000.00, order_date: "2026-06-01" },
  { id: "po2", po_number: "PO-2026-002", vendor_id: "v2", amount: 15400.00, order_date: "2026-06-05" },
  { id: "po3", po_number: "PO-2026-003", vendor_id: "v3", amount: 48000.00, order_date: "2026-06-10" },
  { id: "po4", po_number: "PO-2026-004", vendor_id: "v4", amount: 8900.00, order_date: "2026-06-15" },
  { id: "po5", po_number: "PO-2026-005", vendor_id: "v5", amount: 62000.00, order_date: "2026-06-20" }
];

let qcInspections: QCInspection[] = [
  { id: "i1", inspection_number: "QC-INSP-101", inspector: "John Doe", status: "pass", qty_checked: 500, qty_passed: 498, qty_failed: 2, po_id: "po1", inspection_date: "2026-06-02", created_at: "2026-06-02T10:00:00Z" },
  { id: "i2", inspection_number: "QC-INSP-102", inspector: "Alice Smith", status: "fail", qty_checked: 200, qty_passed: 120, qty_failed: 80, po_id: "po2", inspection_date: "2026-06-06", created_at: "2026-06-06T11:30:00Z" },
  { id: "i3", inspection_number: "QC-INSP-103", inspector: "John Doe", status: "partial", qty_checked: 1000, qty_passed: 950, qty_failed: 50, po_id: "po3", inspection_date: "2026-06-12", created_at: "2026-06-12T09:15:00Z" },
  { id: "i4", inspection_number: "QC-INSP-104", inspector: "Sarah Connor", status: "fail", qty_checked: 150, qty_passed: 100, qty_failed: 50, po_id: "po4", inspection_date: "2026-06-18", created_at: "2026-06-18T14:40:00Z" },
  { id: "i5", inspection_number: "QC-INSP-105", inspector: "Alice Smith", status: "pass", qty_checked: 800, qty_passed: 800, qty_failed: 0, po_id: "po5", inspection_date: "2026-06-22", created_at: "2026-06-22T08:00:00Z" }
];

let rejections: Rejection[] = [
  { id: "r1", inspection_id: "i2", qty: 80, reason_code: "Dimension out of tolerance", process_id: "pr4", product_id: "p1", vendor_id: "v2", status: "open", action_taken: "Pending vendor dispute and debit note acknowledgement.", created_at: "2026-06-06T12:00:00Z" },
  { id: "r2", inspection_id: "i3", qty: 50, reason_code: "Surface defects and crack lines", process_id: "pr1", product_id: "p5", vendor_id: "v3", status: "closed", action_taken: "Vendor agreed to rework cost offset.", created_at: "2026-06-12T10:00:00Z" },
  { id: "r3", inspection_id: "i4", qty: 50, reason_code: "Molding flashing and shrinkage", process_id: "pr3", product_id: "p3", vendor_id: "v4", status: "open", action_taken: "In process of issuing debit note.", created_at: "2026-06-18T15:00:00Z" }
];

let debitNotes: DebitNote[] = [
  { id: "dn1", rejection_id: "r1", debit_note_number: "DN-2026-001", amount: 1200.00, status: "draft", remarks: "Debit note computed at $15/item base on steel grade scrap standard. Rejected qty: 80.", created_at: "2026-06-06T14:00:00Z" },
  { id: "dn2", rejection_id: "r2", debit_note_number: "DN-2026-002", amount: 1500.00, status: "settled", remarks: "Rework cost recovery of $1500 approved by CFO. Settled against payment PO-2026-003.", created_at: "2026-06-12T11:00:00Z" }
];

let payments: Payment[] = [
  { id: "pay1", po_id: "po1", amount: 25000.00, payment_date: "2026-06-05", qc_clearance_id: "i1" },
  { id: "pay2", po_id: "po2", amount: 15400.00, payment_date: "2026-06-10", qc_clearance_id: "i2" },
  // Missing prior QC clearance payment (payment made, but QC inspection happens LATER or not linked)
  { id: "pay3", po_id: "po3", amount: 48000.00, payment_date: "2026-06-08", qc_clearance_id: null }, // Paid June 8th, QC happens June 12th! Exception!
  { id: "pay4", po_id: "po4", amount: 8900.00, payment_date: "2026-06-14", qc_clearance_id: null }   // Paid June 14th, QC happens June 18th! Exception!
];

let reworkOrders: ReworkOrder[] = [
  { id: "ro1", rejection_id: "r1", order_number: "REWORK-101", labor_cost: 350.00, material_cost: 150.00, overhead_cost: 100.00, standard_cost: 500.00, status: "in_progress" },
  { id: "ro2", rejection_id: "r2", order_number: "REWORK-102", labor_cost: 450.00, material_cost: 600.00, overhead_cost: 300.00, standard_cost: 1200.00, status: "completed" }
];

let auditFlags: AuditFlag[] = [
  { id: "f1", flag_type: "missing_qc_clearance", message: "PO-2026-003 was paid $48,000 on 2026-06-08, but QC clearance (QC-INSP-103) occurred on 2026-06-12.", severity: "high", status: "unresolved", created_at: "2026-07-01T00:00:00Z" },
  { id: "f2", flag_type: "debit_note_mismatch", message: "Debit Note DN-2026-001 amount ($1,200.00) does not match the actual rejection impact cost ($1,450.00).", severity: "medium", status: "unresolved", created_at: "2026-07-02T00:00:00Z" },
  { id: "f3", flag_type: "repeated_failures", message: "Vendor Apex Metal Foundry has triggered 3 rejections in casting processes over the past 30 days.", severity: "high", status: "unresolved", created_at: "2026-07-03T00:00:00Z" }
];

// =========================================================
// MOCK API METHOD IMPLEMENTATIONS
// =========================================================

export async function dbGetVendors(): Promise<Vendor[]> {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase!.from("vendors").select("*").order("name");
    if (error) throw error;
    return data;
  }
  return vendors;
}

export async function dbGetProducts(): Promise<Product[]> {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase!.from("products").select("*").order("name");
    if (error) throw error;
    return data;
  }
  return products;
}

export async function dbGetProcesses(): Promise<Process[]> {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase!.from("processes").select("*").order("name");
    if (error) throw error;
    return data;
  }
  return processes;
}

export async function dbGetPurchaseOrders(): Promise<PurchaseOrder[]> {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase!.from("purchase_orders").select("*").order("po_number");
    if (error) throw error;
    return data;
  }
  return purchaseOrders;
}

export async function dbGetQCInspections(): Promise<QCInspection[]> {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase!.from("qc_inspections").select("*").order("inspection_date", { ascending: false });
    if (error) throw error;
    return data;
  }
  return qcInspections;
}

export async function dbAddQCInspection(inspection: Omit<QCInspection, "id" | "created_at">): Promise<QCInspection> {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase!.from("qc_inspections").insert([inspection]).select().single();
    if (error) throw error;
    return data;
  }
  const newInspection: QCInspection = {
    ...inspection,
    id: `i${qcInspections.length + 1}`,
    created_at: new Date().toISOString()
  };
  qcInspections.push(newInspection);
  return newInspection;
}

export async function dbGetRejections(): Promise<Rejection[]> {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase!.from("rejections").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  }
  return rejections;
}

export async function dbAddRejection(rejection: Omit<Rejection, "id" | "created_at">): Promise<Rejection> {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase!.from("rejections").insert([rejection]).select().single();
    if (error) throw error;
    return data;
  }
  const newRejection: Rejection = {
    ...rejection,
    id: `r${rejections.length + 1}`,
    created_at: new Date().toISOString()
  };
  rejections.push(newRejection);
  return newRejection;
}

export async function dbGetDebitNotes(): Promise<DebitNote[]> {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase!.from("debit_notes").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  }
  return debitNotes;
}

export async function dbAddDebitNote(dn: Omit<DebitNote, "id" | "created_at">): Promise<DebitNote> {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase!.from("debit_notes").insert([dn]).select().single();
    if (error) throw error;
    return data;
  }
  const newDN: DebitNote = {
    ...dn,
    id: `dn${debitNotes.length + 1}`,
    created_at: new Date().toISOString()
  };
  debitNotes.push(newDN);
  return newDN;
}

export async function dbUpdateDebitNote(id: string, updates: Partial<DebitNote>): Promise<DebitNote> {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase!.from("debit_notes").update(updates).eq("id", id).select().single();
    if (error) throw error;
    return data;
  }
  const idx = debitNotes.findIndex((dn) => dn.id === id);
  if (idx === -1) throw new Error("Debit note not found");
  debitNotes[idx] = { ...debitNotes[idx], ...updates };
  return debitNotes[idx];
}

export async function dbGetPayments(): Promise<Payment[]> {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase!.from("payments").select("*").order("payment_date", { ascending: false });
    if (error) throw error;
    return data;
  }
  return payments;
}

export async function dbGetReworkOrders(): Promise<ReworkOrder[]> {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase!.from("rework_orders").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  }
  return reworkOrders;
}

export async function dbAddReworkOrder(order: Omit<ReworkOrder, "id">): Promise<ReworkOrder> {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase!.from("rework_orders").insert([order]).select().single();
    if (error) throw error;
    return data;
  }
  const newOrder: ReworkOrder = {
    ...order,
    id: `ro${reworkOrders.length + 1}`
  };
  reworkOrders.push(newOrder);
  return newOrder;
}

export async function dbUpdateReworkOrder(id: string, updates: Partial<ReworkOrder>): Promise<ReworkOrder> {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase!.from("rework_orders").update(updates).eq("id", id).select().single();
    if (error) throw error;
    return data;
  }
  const idx = reworkOrders.findIndex((ro) => ro.id === id);
  if (idx === -1) throw new Error("Rework order not found");
  reworkOrders[idx] = { ...reworkOrders[idx], ...updates };
  return reworkOrders[idx];
}

export async function dbGetAuditFlags(): Promise<AuditFlag[]> {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase!.from("audit_flags").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return data;
;
  }
  return auditFlags;
}

export async function dbResolveAuditFlag(id: string, resolutionNotes: string): Promise<AuditFlag> {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase!
      .from("audit_flags")
      .update({
        status: "resolved",
        resolution_notes: resolutionNotes,
        resolved_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  const idx = auditFlags.findIndex((af) => af.id === id);
  if (idx === -1) throw new Error("Audit flag not found");
  auditFlags[idx] = {
    ...auditFlags[idx],
    status: "resolved",
    resolution_notes: resolutionNotes,
    resolved_at: new Date().toISOString(),
  };
  return auditFlags[idx];
}

export async function dbAddAuditFlag(flag: Omit<AuditFlag, "id" | "created_at">): Promise<AuditFlag> {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase!.from("audit_flags").insert([flag]).select().single();
    if (error) throw error;
    return data;
  }
  const newFlag: AuditFlag = {
    ...flag,
    id: `f${auditFlags.length + 1}`,
    created_at: new Date().toISOString()
  };
  auditFlags.push(newFlag);
  return newFlag;
}

// =========================================================
// COMPUTED / AGGREGATED VIEWS AND RPC IMPLEMENTATIONS
// =========================================================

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

export async function dbGetRejectionSummary(): Promise<RejectionSummaryRecord[]> {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase!.from("rejection_summary").select("*");
    if (error) throw error;
    return data as RejectionSummaryRecord[];
  }

  // Local/In-memory Join
  return rejections.map((rej) => {
    const insp = qcInspections.find((i) => i.id === rej.inspection_id);
    const vend = vendors.find((v) => v.id === rej.vendor_id);
    const prod = products.find((p) => p.id === rej.product_id);
    const proc = processes.find((pr) => pr.id === rej.process_id);

    return {
      rejection_id: rej.id,
      vendor_id: rej.vendor_id,
      vendor_name: vend?.name || "Unknown",
      vendor_code: vend?.code || "UNK",
      product_id: rej.product_id,
      product_name: prod?.name || "Unknown",
      product_code: prod?.code || "UNK",
      process_id: rej.process_id,
      process_name: proc?.name || "Unknown",
      process_code: proc?.code || "UNK",
      rejected_qty: rej.qty,
      reason_code: rej.reason_code,
      rejection_status: rej.status,
      inspection_date: insp?.inspection_date || "2026-06-01",
    };
  });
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

export async function dbGetQCPaymentExceptions(dateFrom: string, dateTo: string): Promise<QCPaymentExceptionRecord[]> {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase!.rpc("get_qc_payment_exceptions", {
      date_from: dateFrom,
      date_to: dateTo,
    });
    if (error) throw error;
    return data as QCPaymentExceptionRecord[];
  }

  // Local calculation
  const list: QCPaymentExceptionRecord[] = [];
  const from = new Date(dateFrom);
  const to = new Date(dateTo);

  for (const pay of payments) {
    const pDate = new Date(pay.payment_date);
    if (pDate >= from && pDate <= to) {
      const po = purchaseOrders.find((p) => p.id === pay.po_id);
      const vend = po ? vendors.find((v) => v.id === po.vendor_id) : null;
      const qi = pay.qc_clearance_id ? qcInspections.find((i) => i.id === pay.qc_clearance_id) : null;

      const isException = !pay.qc_clearance_id || (qi && new Date(qi.inspection_date) > pDate);
      if (isException) {
        let reason = "";
        if (!pay.qc_clearance_id) {
          reason = "Payment completed without any prior QC inspection clearance linked.";
        } else if (qi && new Date(qi.inspection_date) > pDate) {
          reason = "QC clearance occurred after the payment date.";
        }

        list.push({
          payment_id: pay.id,
          po_number: po?.po_number || "Unknown PO",
          vendor_name: vend?.name || "Unknown Vendor",
          payment_amount: pay.amount,
          payment_date: pay.payment_date,
          qc_clearance_id: pay.qc_clearance_id,
          qc_inspection_date: qi?.inspection_date || null,
          exception_reason: reason,
        });
      }
    }
  }

  return list;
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

export async function dbGetVendorRiskScores(): Promise<VendorRiskScoreRecord[]> {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase!.rpc("get_vendor_risk_scores");
    if (error) throw error;
    return data as VendorRiskScoreRecord[];
  }

  // Local calculation
  return vendors.map((v) => {
    // Find all inspections for purchase orders of this vendor
    const poIds = purchaseOrders.filter((po) => po.vendor_id === v.id).map((po) => po.id);
    const inspections = qcInspections.filter((qi) => qi.po_id && poIds.includes(qi.po_id));
    const total_inspections = inspections.length;
    const failed_inspections = inspections.filter((qi) => qi.status === "fail" || qi.status === "partial").length;

    const rejection_rate = total_inspections === 0
      ? 0
      : parseFloat(((failed_inspections / total_inspections) * 100).toFixed(2));

    // Calculate rework costs for rejections of this vendor
    const rejectionIds = rejections.filter((rej) => rej.vendor_id === v.id).map((rej) => rej.id);
    const reworks = reworkOrders.filter((ro) => rejectionIds.includes(ro.rejection_id));
    const total_rework_cost = reworks.reduce((sum, ro) => sum + (ro.labor_cost + ro.material_cost + ro.overhead_cost), 0);

    // Compute Risk Score & Rating
    const rateScore = total_inspections === 0 ? 0 : (failed_inspections / total_inspections) * 60;
    const costScore = Math.min(total_rework_cost, 100000) / 100000 * 40;
    const risk_score = Math.min(100, Math.round(rateScore + costScore));

    let risk_rating: "green" | "amber" | "red" = "green";
    const failRate = total_inspections === 0 ? 0 : failed_inspections / total_inspections;
    if (failRate >= 0.25 || total_rework_cost > 20000) {
      risk_rating = "red";
    } else if (failRate >= 0.10 || total_rework_cost > 5000) {
      risk_rating = "amber";
    }

    return {
      vendor_id: v.id,
      vendor_name: v.name,
      vendor_code: v.code,
      total_inspections,
      failed_inspections,
      rejection_rate,
      total_rework_cost,
      risk_score,
      risk_rating,
    };
  });
}
