import { Router, Request, Response } from "express";
import { 
  dbGetVendors, 
  dbGetProducts, 
  dbGetProcesses, 
  dbGetPurchaseOrders, 
  dbGetQCInspections, 
  dbAddQCInspection, 
  dbGetRejections, 
  dbAddRejection, 
  dbGetDebitNotes, 
  dbAddDebitNote, 
  dbUpdateDebitNote, 
  dbGetPayments, 
  dbGetReworkOrders, 
  dbAddReworkOrder, 
  dbUpdateReworkOrder, 
  dbGetAuditFlags, 
  dbResolveAuditFlag,
  dbGetVendorRiskScores,
  dbGetQCPaymentExceptions,
  dbGetRejectionSummary
} from "./services/db.js";
import { 
  generateRejectionTrendsPDF, 
  generateVendorScorecardPDF, 
  generateDebitNoteReconciliationExcel, 
  generateQCPaymentExceptionsPDF, 
  generateReworkCostSummaryPDF 
} from "./services/reportService.js";
import { runVendorRiskAudit, runPaymentComplianceAudit } from "./services/cronService.js";

export const router = Router();

// =========================================================
// 1. HEALTH CHECK & JOBS TRIGGER
// =========================================================
router.get("/health", (req: Request, res: Response) => {
  res.json({ status: "ok", uptime: process.uptime(), timestamp: new Date().toISOString() });
});

router.post("/jobs/trigger", async (req: Request, res: Response) => {
  try {
    const riskAudit = await runVendorRiskAudit();
    const complianceAudit = await runPaymentComplianceAudit();
    res.json({
      success: true,
      message: "Quality & compliance audit jobs executed successfully.",
      results: {
        vendorRisk: riskAudit,
        paymentCompliance: complianceAudit
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: "Failed to trigger background audits", details: err.message });
  }
});

// =========================================================
// 2. DATA CRUD ROUTES (FOR THE FULLY INTERACTIVE FRONTEND)
// =========================================================

// VENDORS
router.get("/vendors", async (req: Request, res: Response) => {
  try {
    const data = await dbGetVendors();
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PRODUCTS
router.get("/products", async (req: Request, res: Response) => {
  try {
    const data = await dbGetProducts();
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PROCESSES
router.get("/processes", async (req: Request, res: Response) => {
  try {
    const data = await dbGetProcesses();
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PURCHASE ORDERS
router.get("/purchase-orders", async (req: Request, res: Response) => {
  try {
    const data = await dbGetPurchaseOrders();
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// QC INSPECTIONS
router.get("/qc-inspections", async (req: Request, res: Response) => {
  try {
    const data = await dbGetQCInspections();
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/qc-inspections", async (req: Request, res: Response) => {
  try {
    const { inspection_number, inspector, status, qty_checked, qty_passed, qty_failed, po_id, inspection_date } = req.body;
    if (!inspection_number || !inspector || !status || !qty_checked || !inspection_date) {
      return res.status(400).json({ error: "Missing required inspection fields." });
    }
    const data = await dbAddQCInspection({
      inspection_number,
      inspector,
      status,
      qty_checked: Number(qty_checked),
      qty_passed: Number(qty_passed || 0),
      qty_failed: Number(qty_failed || 0),
      po_id: po_id || null,
      inspection_date
    });
    res.status(201).json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// REJECTIONS
router.get("/rejections", async (req: Request, res: Response) => {
  try {
    const data = await dbGetRejections();
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/rejections", async (req: Request, res: Response) => {
  try {
    const { inspection_id, qty, reason_code, process_id, product_id, vendor_id, status, action_taken } = req.body;
    if (!inspection_id || !qty || !reason_code || !process_id || !product_id || !vendor_id) {
      return res.status(400).json({ error: "Missing required rejection log fields." });
    }
    const data = await dbAddRejection({
      inspection_id,
      qty: Number(qty),
      reason_code,
      process_id,
      product_id,
      vendor_id,
      status: status || "open",
      action_taken: action_taken || ""
    });
    res.status(201).json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// REJECTION TRENDS SUMMARY (AGGREGATED VIEW)
router.get("/rejection-summary", async (req: Request, res: Response) => {
  try {
    const data = await dbGetRejectionSummary();
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// DEBIT NOTES
router.get("/debit-notes", async (req: Request, res: Response) => {
  try {
    const data = await dbGetDebitNotes();
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/debit-notes", async (req: Request, res: Response) => {
  try {
    const { rejection_id, debit_note_number, amount, status, remarks } = req.body;
    if (!rejection_id || !debit_note_number || !amount) {
      return res.status(400).json({ error: "Missing required debit note fields." });
    }
    const data = await dbAddDebitNote({
      rejection_id,
      debit_note_number,
      amount: Number(amount),
      status: status || "draft",
      remarks: remarks || ""
    });
    res.status(201).json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.patch("/debit-notes/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status, remarks, amount } = req.body;
    const updates: any = {};
    if (status) updates.status = status;
    if (remarks !== undefined) updates.remarks = remarks;
    if (amount !== undefined) updates.amount = Number(amount);

    const data = await dbUpdateDebitNote(id, updates);
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PAYMENTS
router.get("/payments", async (req: Request, res: Response) => {
  try {
    const data = await dbGetPayments();
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// REWORK ORDERS
router.get("/rework-orders", async (req: Request, res: Response) => {
  try {
    const data = await dbGetReworkOrders();
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/rework-orders", async (req: Request, res: Response) => {
  try {
    const { rejection_id, order_number, labor_cost, material_cost, overhead_cost, standard_cost, status } = req.body;
    if (!rejection_id || !order_number) {
      return res.status(400).json({ error: "Rejection ID and Work Order Number are required." });
    }
    const data = await dbAddReworkOrder({
      rejection_id,
      order_number,
      labor_cost: Number(labor_cost || 0),
      material_cost: Number(material_cost || 0),
      overhead_cost: Number(overhead_cost || 0),
      standard_cost: Number(standard_cost || 0),
      status: status || "pending"
    });
    res.status(201).json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.patch("/rework-orders/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status, labor_cost, material_cost, overhead_cost } = req.body;
    const updates: any = {};
    if (status) updates.status = status;
    if (labor_cost !== undefined) updates.labor_cost = Number(labor_cost);
    if (material_cost !== undefined) updates.material_cost = Number(material_cost);
    if (overhead_cost !== undefined) updates.overhead_cost = Number(overhead_cost);

    const data = await dbUpdateReworkOrder(id, updates);
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// AUDIT FLAGS
router.get("/audit-flags", async (req: Request, res: Response) => {
  try {
    const data = await dbGetAuditFlags();
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/audit-flags/:id/resolve", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { resolution_notes } = req.body;
    if (!resolution_notes) {
      return res.status(400).json({ error: "Resolution notes are required to resolve a flag." });
    }
    const data = await dbResolveAuditFlag(id, resolution_notes);
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// SPECIAL ANALYTICS RPCs
router.get("/vendor-risk-scores", async (req: Request, res: Response) => {
  try {
    const data = await dbGetVendorRiskScores();
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/qc-payment-exceptions", async (req: Request, res: Response) => {
  try {
    const { dateFrom, dateTo } = req.query;
    const from = (dateFrom as string) || "2026-01-01";
    const to = (dateTo as string) || "2026-12-31";
    const data = await dbGetQCPaymentExceptions(from, to);
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});


// =========================================================
// 3. REPORT GENERATION STREAMING ENDPOINTS
// =========================================================

// POST /api/reports/rejection-trends
router.post("/reports/rejection-trends", async (req: Request, res: Response) => {
  try {
    const { vendorId, processId, productId, dateFrom, dateTo } = req.body;
    const pdfBuffer = await generateRejectionTrendsPDF({ vendorId, processId, productId, dateFrom, dateTo });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", "attachment; filename=rejection-trends-report.pdf");
    res.send(pdfBuffer);
  } catch (err: any) {
    res.status(500).json({ error: "Failed to generate rejection trends PDF", details: err.message });
  }
});

// POST /api/reports/vendor-scorecard
router.post("/reports/vendor-scorecard", async (req: Request, res: Response) => {
  try {
    const { vendorId, dateFrom, dateTo } = req.body;
    if (!vendorId) {
      return res.status(400).json({ error: "Vendor ID is required for generating scorecard." });
    }
    const pdfBuffer = await generateVendorScorecardPDF(vendorId, dateFrom, dateTo);

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename=vendor-scorecard-${vendorId}.pdf`);
    res.send(pdfBuffer);
  } catch (err: any) {
    res.status(500).json({ error: "Failed to generate vendor scorecard PDF", details: err.message });
  }
});

// POST /api/reports/debit-note-reconciliation
router.post("/reports/debit-note-reconciliation", async (req: Request, res: Response) => {
  try {
    const { dateFrom, dateTo, status } = req.body;
    const excelBuffer = await generateDebitNoteReconciliationExcel({ dateFrom, dateTo, status });

    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", "attachment; filename=debit-note-reconciliation.xlsx");
    res.send(excelBuffer);
  } catch (err: any) {
    res.status(500).json({ error: "Failed to generate debit note reconciliation spreadsheet", details: err.message });
  }
});

// POST /api/reports/qc-payment-exceptions
router.post("/reports/qc-payment-exceptions", async (req: Request, res: Response) => {
  try {
    const { dateFrom, dateTo } = req.body;
    const from = dateFrom || "2026-01-01";
    const to = dateTo || "2026-12-31";
    const pdfBuffer = await generateQCPaymentExceptionsPDF(from, to);

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", "attachment; filename=qc-payment-exceptions-report.pdf");
    res.send(pdfBuffer);
  } catch (err: any) {
    res.status(500).json({ error: "Failed to generate compliance exceptions PDF", details: err.message });
  }
});

// POST /api/reports/rework-cost-summary
router.post("/reports/rework-cost-summary", async (req: Request, res: Response) => {
  try {
    const { vendorId, productId, dateFrom, dateTo } = req.body;
    const pdfBuffer = await generateReworkCostSummaryPDF({ vendorId, productId, dateFrom, dateTo });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", "attachment; filename=rework-cost-summary.pdf");
    res.send(pdfBuffer);
  } catch (err: any) {
    res.status(500).json({ error: "Failed to generate rework cost PDF", details: err.message });
  }
});
