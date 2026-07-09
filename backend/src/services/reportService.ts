import PDFDocument from "pdfkit";
import ExcelJS from "exceljs";
import { 
  dbGetRejectionSummary, 
  dbGetVendorRiskScores, 
  dbGetDebitNotes,
  dbGetRejections,
  dbGetQCInspections,
  dbGetQCPaymentExceptions,
  dbGetReworkOrders,
  dbGetPurchaseOrders,
  dbGetVendors,
  dbGetProducts,
  dbGetProcesses
} from "./db.js";

// Helper to write text wrapped in a rectangle or with style
function drawHeader(doc: typeof PDFDocument, title: string, subtitle?: string) {
  // Brand Header
  doc.rect(0, 0, 612, 100).fill("#1e293b"); // Deep charcoal gray
  
  doc.fillColor("#ffffff")
     .font("Helvetica-Bold")
     .fontSize(22)
     .text("QC & VENDOR QUALITY ANALYTICS", 40, 25);
     
  doc.fontSize(12)
     .font("Helvetica")
     .text(title.toUpperCase(), 40, 55);

  if (subtitle) {
    doc.fontSize(9)
       .fillColor("#94a3b8")
       .text(subtitle, 40, 72);
  }

  doc.fillColor("#1e293b").font("Helvetica").fontSize(10);
  doc.y = 130;
}

function drawFooter(doc: typeof PDFDocument, pageNum: number) {
  doc.strokeColor("#cbd5e1").lineWidth(1).moveTo(40, 730).lineTo(572, 730).stroke();
  doc.fillColor("#64748b")
     .fontSize(8)
     .text("QC & Vendor Quality Control App - Confidential Manufacturing Procurement Report", 40, 740)
     .text(`Page ${pageNum}`, 530, 740, { align: "right" });
}

// 1. Rejection Trends Report (PDF)
export async function generateRejectionTrendsPDF(filters: {
  vendorId?: string;
  processId?: string;
  productId?: string;
  dateFrom?: string;
  dateTo?: string;
}): Promise<Buffer> {
  const doc = new PDFDocument({ size: "LETTER", margin: 40 });
  const chunks: Buffer[] = [];

  return new Promise(async (resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", (err) => reject(err));

    try {
      // Fetch full records
      let records = await dbGetRejectionSummary();

      // Filter data
      if (filters.vendorId) records = records.filter(r => r.vendor_id === filters.vendorId);
      if (filters.processId) records = records.filter(r => r.process_id === filters.processId);
      if (filters.productId) records = records.filter(r => r.product_id === filters.productId);
      if (filters.dateFrom) records = records.filter(r => new Date(r.inspection_date) >= new Date(filters.dateFrom!));
      if (filters.dateTo) records = records.filter(r => new Date(r.inspection_date) <= new Date(filters.dateTo!));

      // Calculate aggregated metrics
      const totalRejections = records.length;
      const totalQtyRejected = records.reduce((sum, r) => sum + r.rejected_qty, 0);
      
      // Top reason counts
      const reasonCounts: Record<string, number> = {};
      records.forEach(r => {
        reasonCounts[r.reason_code] = (reasonCounts[r.reason_code] || 0) + r.rejected_qty;
      });
      const sortedReasons = Object.entries(reasonCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);

      // Start building PDF
      drawHeader(doc, "Rejection Trends & Pareto Report", `Filter Scope: Vendor: ${filters.vendorId || 'All'} | Process: ${filters.processId || 'All'} | Product: ${filters.productId || 'All'}`);

      // Summary Statistics Cards
      doc.rect(40, 130, 160, 60).fill("#f8fafc").stroke("#e2e8f0");
      doc.fillColor("#475569").fontSize(9).text("TOTAL DEFECT EVENTS", 50, 140);
      doc.fillColor("#0f172a").fontSize(18).font("Helvetica-Bold").text(totalRejections.toString(), 50, 155);

      doc.rect(220, 130, 160, 60).fill("#f8fafc").stroke("#e2e8f0");
      doc.fillColor("#475569").fontSize(9).font("Helvetica").text("TOTAL QUANTITY REJECTED", 230, 140);
      doc.fillColor("#e11d48").fontSize(18).font("Helvetica-Bold").text(totalQtyRejected.toLocaleString(), 230, 155);

      doc.rect(400, 130, 172, 60).fill("#f8fafc").stroke("#e2e8f0");
      doc.fillColor("#475569").fontSize(9).font("Helvetica").text("UNIQUE IMPACTED VENDORS", 410, 140);
      const uniqueVendors = new Set(records.map(r => r.vendor_id)).size;
      doc.fillColor("#0f172a").fontSize(18).font("Helvetica-Bold").text(uniqueVendors.toString(), 410, 155);

      // Rejection Reason Pareto Table Section
      doc.fillColor("#1e293b").font("Helvetica-Bold").fontSize(14).text("Pareto Analysis: Top Defect Reasons", 40, 220);
      doc.strokeColor("#cbd5e1").lineWidth(1).moveTo(40, 240).lineTo(572, 240).stroke();

      // Table Header
      let y = 250;
      doc.fillColor("#475569").font("Helvetica-Bold").fontSize(9);
      doc.text("REASON CODE", 45, y);
      doc.text("QUANTITY REJECTED", 300, y, { width: 120, align: "right" });
      doc.text("% OF TOTAL", 450, y, { width: 100, align: "right" });

      doc.strokeColor("#e2e8f0").lineWidth(1).moveTo(40, y + 15).lineTo(572, y + 15).stroke();
      y += 22;

      doc.font("Helvetica").fontSize(9).fillColor("#334155");
      if (sortedReasons.length === 0) {
        doc.text("No rejection records found matching the specified date range and filters.", 45, y);
      } else {
        sortedReasons.forEach(([reason, qty]) => {
          const pct = totalQtyRejected === 0 ? "0%" : `${((qty / totalQtyRejected) * 100).toFixed(1)}%`;
          doc.text(reason, 45, y, { width: 240 });
          doc.text(qty.toLocaleString(), 300, y, { width: 120, align: "right" });
          doc.text(pct, 450, y, { width: 100, align: "right" });
          
          doc.strokeColor("#f1f5f9").lineWidth(0.5).moveTo(40, y + 15).lineTo(572, y + 15).stroke();
          y += 22;
        });
      }

      // Live List of Failures
      y += 15;
      doc.fillColor("#1e293b").font("Helvetica-Bold").fontSize(14).text("Recent Rejection Failures Log", 40, y);
      doc.strokeColor("#cbd5e1").lineWidth(1).moveTo(40, y + 20).lineTo(572, y + 20).stroke();
      y += 30;

      doc.fillColor("#475569").font("Helvetica-Bold").fontSize(9);
      doc.text("DATE", 45, y);
      doc.text("VENDOR", 110, y);
      doc.text("PRODUCT", 240, y);
      doc.text("PROCESS", 380, y);
      doc.text("QTY", 480, y, { width: 40, align: "right" });
      doc.text("STATUS", 530, y, { width: 40, align: "right" });

      doc.strokeColor("#e2e8f0").lineWidth(1).moveTo(40, y + 15).lineTo(572, y + 15).stroke();
      y += 22;

      doc.font("Helvetica").fontSize(8).fillColor("#334155");
      const recentRecords = records.slice(0, 10);
      if (recentRecords.length === 0) {
        doc.text("No recent rejections recorded.", 45, y);
      } else {
        recentRecords.forEach((rec) => {
          doc.text(rec.inspection_date, 45, y);
          doc.text(rec.vendor_name.length > 25 ? rec.vendor_name.substring(0, 22) + "..." : rec.vendor_name, 110, y);
          doc.text(rec.product_name, 240, y);
          doc.text(rec.process_name, 380, y);
          doc.text(rec.rejected_qty.toString(), 480, y, { width: 40, align: "right" });
          
          const statusColor = rec.rejection_status === "open" ? "#b91c1c" : "#16a34a";
          doc.fillColor(statusColor).font("Helvetica-Bold").text(rec.rejection_status.toUpperCase(), 530, y, { width: 40, align: "right" }).fillColor("#334155").font("Helvetica");
          
          doc.strokeColor("#f1f5f9").lineWidth(0.5).moveTo(40, y + 15).lineTo(572, y + 15).stroke();
          y += 20;
        });
      }

      drawFooter(doc, 1);
      doc.end();
    } catch (e) {
      reject(e);
    }
  });
}

// 2. Vendor Scorecard Report (PDF)
export async function generateVendorScorecardPDF(vendorId: string, dateFrom?: string, dateTo?: string): Promise<Buffer> {
  const doc = new PDFDocument({ size: "LETTER", margin: 40 });
  const chunks: Buffer[] = [];

  return new Promise(async (resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", (err) => reject(err));

    try {
      const allScores = await dbGetVendorRiskScores();
      const scorecard = allScores.find(s => s.vendor_id === vendorId);
      
      const fullVendors = await dbGetVendors();
      const currentVendor = fullVendors.find(v => v.id === vendorId);

      if (!scorecard || !currentVendor) {
        throw new Error("Vendor details or metrics not found.");
      }

      // Fetch debit notes and rejections for this vendor
      const allRejections = await dbGetRejections();
      const vendorRejections = allRejections.filter(r => r.vendor_id === vendorId);
      const rejIds = vendorRejections.map(r => r.id);

      const allDNs = await dbGetDebitNotes();
      const vendorDNs = allDNs.filter(dn => rejIds.includes(dn.rejection_id));
      const totalDNCost = vendorDNs.reduce((sum, dn) => sum + Number(dn.amount), 0);

      drawHeader(doc, `Vendor Quality Scorecard: ${currentVendor.name}`, `Vendor Code: ${currentVendor.code} | Generated On: ${new Date().toLocaleDateString()}`);

      // Large Rating Box
      let ratingColor = "#16a34a"; // Green
      let ratingText = "LOW RISK (GOOD)";
      if (scorecard.risk_rating === "red") {
        ratingColor = "#e11d48";
        ratingText = "HIGH RISK (CRITICAL)";
      } else if (scorecard.risk_rating === "amber") {
        ratingColor = "#d97706";
        ratingText = "MEDIUM RISK (MONITOR)";
      }

      doc.rect(40, 130, 532, 50).fill(ratingColor);
      doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(13).text(`QUALITY CONTROL CLASSIFICATION: ${ratingText}`, 55, 148);

      // Scorecard Details Cards
      let y = 200;
      doc.rect(40, y, 160, 70).fill("#f8fafc").stroke("#e2e8f0");
      doc.fillColor("#475569").font("Helvetica").fontSize(8).text("TOTAL INSPECTIONS", 50, y + 12);
      doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(20).text(scorecard.total_inspections.toString(), 50, y + 26);

      doc.rect(220, y, 160, 70).fill("#f8fafc").stroke("#e2e8f0");
      doc.fillColor("#e11d48").font("Helvetica").fontSize(8).text("REJECTION EVENTS", 230, y + 12);
      doc.fillColor("#e11d48").font("Helvetica-Bold").fontSize(20).text(scorecard.failed_inspections.toString(), 230, y + 26);

      doc.rect(400, y, 172, 70).fill("#f8fafc").stroke("#e2e8f0");
      doc.fillColor("#475569").font("Helvetica").fontSize(8).text("QC REJECTION RATE (%)", 410, y + 12);
      doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(20).text(`${scorecard.rejection_rate}%`, 410, y + 26);

      y += 85;
      doc.rect(40, y, 250, 70).fill("#f8fafc").stroke("#e2e8f0");
      doc.fillColor("#475569").font("Helvetica").fontSize(8).text("REWORK COST DIRECT INFLUENCE", 50, y + 12);
      doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(18).text(`$${scorecard.total_rework_cost.toLocaleString()}`, 50, y + 26);

      doc.rect(320, y, 252, 70).fill("#f8fafc").stroke("#e2e8f0");
      doc.fillColor("#475569").font("Helvetica").fontSize(8).text("TOTAL ISSUED DEBIT NOTES VALUE", 330, y + 12);
      doc.fillColor("#16a34a").font("Helvetica-Bold").fontSize(18).text(`$${totalDNCost.toLocaleString()}`, 330, y + 26);

      // List of active defects
      y += 95;
      doc.fillColor("#1e293b").font("Helvetica-Bold").fontSize(12).text("Recent Vendor Quality Incidents", 40, y);
      doc.strokeColor("#cbd5e1").lineWidth(1).moveTo(40, y + 15).lineTo(572, y + 15).stroke();
      y += 25;

      doc.fillColor("#475569").font("Helvetica-Bold").fontSize(8);
      doc.text("INCIDENT DATE", 45, y);
      doc.text("DEFECT TYPE / REASON", 130, y);
      doc.text("QTY", 400, y, { width: 50, align: "right" });
      doc.text("DEBIT NOTE Status", 470, y, { width: 100, align: "right" });

      doc.strokeColor("#e2e8f0").lineWidth(1).moveTo(40, y + 12).lineTo(572, y + 12).stroke();
      y += 18;

      doc.font("Helvetica").fontSize(8).fillColor("#334155");
      if (vendorRejections.length === 0) {
        doc.text("No defect incident records found for this vendor.", 45, y);
      } else {
        vendorRejections.slice(0, 8).forEach((rej) => {
          const dn = allDNs.find(d => d.rejection_id === rej.id);
          const dnStatusText = dn ? `${dn.debit_note_number} (${dn.status.toUpperCase()})` : "NOT ISSUED";

          doc.text(rej.created_at ? new Date(rej.created_at).toLocaleDateString() : "N/A", 45, y);
          doc.text(rej.reason_code, 130, y, { width: 250 });
          doc.text(rej.qty.toString(), 400, y, { width: 50, align: "right" });
          
          doc.fillColor(dn ? "#16a34a" : "#b91c1c").font("Helvetica-Bold");
          doc.text(dnStatusText, 470, y, { width: 100, align: "right" });
          doc.fillColor("#334155").font("Helvetica");

          doc.strokeColor("#f1f5f9").lineWidth(0.5).moveTo(40, y + 12).lineTo(572, y + 12).stroke();
          y += 16;
        });
      }

      drawFooter(doc, 1);
      doc.end();
    } catch (e) {
      reject(e);
    }
  });
}

// 3. Debit Note Reconciliation Export (ExcelJS)
export async function generateDebitNoteReconciliationExcel(filters: {
  dateFrom?: string;
  dateTo?: string;
  status?: string;
}): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Debit Note Reconciliation");

  // Title
  sheet.mergeCells("A1:G1");
  sheet.getCell("A1").value = "QC REJECTION TO DEBIT NOTE RECONCILIATION REPORT";
  sheet.getCell("A1").font = { name: "Calibri", size: 14, bold: true, color: { argb: "FFFFFF" } };
  sheet.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "1F497D" } };
  sheet.getCell("A1").alignment = { vertical: "middle", horizontal: "center" };
  sheet.getRow(1).height = 40;

  // Filters Subtitle
  sheet.mergeCells("A2:G2");
  sheet.getCell("A2").value = `Generated: ${new Date().toLocaleDateString()} | Scope Dates: ${filters.dateFrom || 'All'} to ${filters.dateTo || 'All'}`;
  sheet.getCell("A2").font = { name: "Calibri", size: 10, italic: true };
  sheet.getRow(2).height = 20;

  // Column Headers
  const headers = [
    "REJECTION ID",
    "VENDOR CODE & NAME",
    "REJECTED QTY",
    "STANDARD CHARGEBACK RATE",
    "ESTIMATED COST IMPACT",
    "ACTUAL DEBIT NOTE AMOUNT",
    "RECONCILIATION STATUS"
  ];
  sheet.getRow(4).values = headers;
  sheet.getRow(4).font = { bold: true };
  sheet.getRow(4).height = 25;

  const headerFill = { type: "pattern", pattern: "solid", fgColor: { argb: "DCE6F1" } };
  for (let col = 1; col <= 7; col++) {
    const cell = sheet.getCell(4, col);
    cell.fill = headerFill as any;
    cell.border = {
      bottom: { style: "medium" },
      top: { style: "thin" },
      left: { style: "thin" },
      right: { style: "thin" }
    };
  }

  // Load datasets
  const allRejections = await dbGetRejections();
  const allDNs = await dbGetDebitNotes();
  const allVendors = await dbGetVendors();

  let filteredDNs = [...allDNs];
  if (filters.status) {
    filteredDNs = filteredDNs.filter(dn => dn.status === filters.status);
  }

  let rowNum = 5;
  for (const dn of filteredDNs) {
    const rej = allRejections.find(r => r.id === dn.rejection_id);
    if (!rej) continue;

    // Filter by rejection date if dates are supplied
    if (filters.dateFrom && rej.created_at && new Date(rej.created_at) < new Date(filters.dateFrom)) continue;
    if (filters.dateTo && rej.created_at && new Date(rej.created_at) > new Date(filters.dateTo)) continue;

    const vendor = allVendors.find(v => v.id === rej.vendor_id);
    const vendorLabel = vendor ? `${vendor.code} - ${vendor.name}` : "Unknown";

    // Rate estimate (e.g. standard charge rate is estimated at $20 per unit failed)
    const stdRate = 20.00;
    const estImpact = rej.qty * stdRate;
    const actualAmt = Number(dn.amount);
    
    // Variance check
    const mismatch = Math.abs(estImpact - actualAmt) > 0.01;
    const statusText = mismatch 
      ? `MISMATCH (Diff: $${(estImpact - actualAmt).toFixed(2)})` 
      : "RECONCILED";

    sheet.getRow(rowNum).values = [
      rej.id.substring(0, 8).toUpperCase(),
      vendorLabel,
      rej.qty,
      stdRate,
      estImpact,
      actualAmt,
      statusText
    ];

    // Number formats
    sheet.getCell(`C${rowNum}`).numFmt = "#,##0";
    sheet.getCell(`D${rowNum}`).numFmt = "$#,##0.00";
    sheet.getCell(`E${rowNum}`).numFmt = "$#,##0.00";
    sheet.getCell(`F${rowNum}`).numFmt = "$#,##0.00";

    // Style mismatch rows with warning color
    if (mismatch) {
      const warningFill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF2CC" } }; // Light yellow
      for (let col = 1; col <= 7; col++) {
        sheet.getCell(rowNum, col).fill = warningFill as any;
        sheet.getCell(rowNum, col).font = { color: { argb: "9C6500" } };
      }
    }

    rowNum++;
  }

  // Autofit Column Widths
  sheet.columns.forEach((column) => {
    let maxLength = 12;
    column.eachCell!({ includeEmpty: true }, (cell) => {
      const cellVal = cell.value ? cell.value.toString() : "";
      if (cellVal.length > maxLength) {
        maxLength = cellVal.length;
      }
    });
    column.width = maxLength + 2;
  });

  return (await workbook.xlsx.writeBuffer()) as Buffer;
}

// 4. QC-Payment Exceptions Report (PDF)
export async function generateQCPaymentExceptionsPDF(dateFrom: string, dateTo: string): Promise<Buffer> {
  const doc = new PDFDocument({ size: "LETTER", margin: 40 });
  const chunks: Buffer[] = [];

  return new Promise(async (resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", (err) => reject(err));

    try {
      const exceptions = await dbGetQCPaymentExceptions(dateFrom, dateTo);

      drawHeader(doc, "QC Clearance & Payment Exception Report", `Scope Range: ${dateFrom} to ${dateTo}`);

      // Summary
      doc.rect(40, 130, 532, 60).fill("#fff1f2").stroke("#fecdd3");
      doc.fillColor("#9f1239").font("Helvetica-Bold").fontSize(10).text("COMPLIANCE AUDIT EXCEPTION SUMMARY", 50, 142);
      doc.fillColor("#4c0519").font("Helvetica").fontSize(9)
         .text(`This automated audit report logs all purchase payments processed where no valid QC inspection was completed, or where QC clearance was obtained AFTER material distribution/payment occurred.`, 50, 158, { width: 512 });

      let y = 210;
      doc.fillColor("#1e293b").font("Helvetica-Bold").fontSize(13).text(`Identified Exceptions (${exceptions.length} events)`, 40, y);
      doc.strokeColor("#cbd5e1").lineWidth(1).moveTo(40, y + 16).lineTo(572, y + 16).stroke();
      y += 28;

      doc.fillColor("#475569").font("Helvetica-Bold").fontSize(8);
      doc.text("PO NUMBER", 45, y);
      doc.text("VENDOR", 115, y);
      doc.text("PAYMENT DATE", 230, y);
      doc.text("PAY VALUE", 310, y, { width: 60, align: "right" });
      doc.text("COMPLIANCE AUDIT DISCREPANCY REASON", 380, y, { width: 190 });

      doc.strokeColor("#e2e8f0").lineWidth(1).moveTo(40, y + 12).lineTo(572, y + 12).stroke();
      y += 18;

      doc.font("Helvetica").fontSize(8).fillColor("#334155");
      if (exceptions.length === 0) {
        doc.fillColor("#16a34a").font("Helvetica-Bold").text("Prudent compliance! No payments were discovered without prior QC clearance.", 45, y);
      } else {
        exceptions.forEach((exc) => {
          doc.text(exc.po_number, 45, y);
          doc.text(exc.vendor_name.length > 20 ? exc.vendor_name.substring(0, 18) + "..." : exc.vendor_name, 115, y);
          doc.text(exc.payment_date, 230, y);
          doc.text(`$${exc.payment_amount.toLocaleString()}`, 310, y, { width: 60, align: "right" });
          
          doc.fillColor("#b91c1c").font("Helvetica-Bold");
          doc.text(exc.exception_reason, 380, y, { width: 190 });
          doc.fillColor("#334155").font("Helvetica");

          doc.strokeColor("#f1f5f9").lineWidth(0.5).moveTo(40, y + 25).lineTo(572, y + 25).stroke();
          y += 30;

          // Page overflow safety
          if (y > 680) {
            drawFooter(doc, 1);
            doc.addPage();
            drawHeader(doc, "QC Clearance & Payment Exception Report", `Scope Range: ${dateFrom} to ${dateTo}`);
            y = 130;
          }
        });
      }

      drawFooter(doc, 1);
      doc.end();
    } catch (e) {
      reject(e);
    }
  });
}

// 5. Rework Cost Summary Report (PDF)
export async function generateReworkCostSummaryPDF(filters: {
  vendorId?: string;
  productId?: string;
  dateFrom?: string;
  dateTo?: string;
}): Promise<Buffer> {
  const doc = new PDFDocument({ size: "LETTER", margin: 40 });
  const chunks: Buffer[] = [];

  return new Promise(async (resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", (err) => reject(err));

    try {
      const allReworks = await dbGetReworkOrders();
      const allRejections = await dbGetRejections();
      const allVendors = await dbGetVendors();
      const allProducts = await dbGetProducts();

      // Filter
      let records = allReworks.map(ro => {
        const rej = allRejections.find(r => r.id === ro.rejection_id);
        const vend = rej ? allVendors.find(v => v.id === rej.vendor_id) : null;
        const prod = rej ? allProducts.find(p => p.id === rej.product_id) : null;

        return {
          ...ro,
          vendor_id: rej?.vendor_id,
          vendor_name: vend?.name || "Unknown Vendor",
          product_id: rej?.product_id,
          product_name: prod?.name || "Unknown Product",
          date: rej?.created_at || "2026-06-01"
        };
      });

      if (filters.vendorId) records = records.filter(r => r.vendor_id === filters.vendorId);
      if (filters.productId) records = records.filter(r => r.product_id === filters.productId);
      if (filters.dateFrom) records = records.filter(r => new Date(r.date) >= new Date(filters.dateFrom!));
      if (filters.dateTo) records = records.filter(r => new Date(r.date) <= new Date(filters.dateTo!));

      // Calculate totals
      let totalLabor = 0;
      let totalMaterial = 0;
      let totalOverhead = 0;
      let totalReworkCost = 0;
      let totalStandardCost = 0;

      records.forEach(r => {
        totalLabor += Number(r.labor_cost);
        totalMaterial += Number(r.material_cost);
        totalOverhead += Number(r.overhead_cost);
        const actualTotal = Number(r.labor_cost) + Number(r.material_cost) + Number(r.overhead_cost);
        totalReworkCost += actualTotal;
        totalStandardCost += Number(r.standard_cost);
      });

      const variance = totalReworkCost - totalStandardCost;
      const pctVariance = totalStandardCost === 0 ? "0%" : `${((variance / totalStandardCost) * 100).toFixed(1)}%`;

      drawHeader(doc, "Rework Costs Analysis & Variance Report", `Scope Parameters: Vendor: ${filters.vendorId || 'All'} | Product: ${filters.productId || 'All'}`);

      // Metric Cards
      doc.rect(40, 130, 160, 60).fill("#f8fafc").stroke("#e2e8f0");
      doc.fillColor("#475569").fontSize(9).text("TOTAL ACTUAL REWORK COST", 50, 140);
      doc.fillColor("#b91c1c").fontSize(16).font("Helvetica-Bold").text(`$${totalReworkCost.toLocaleString()}`, 50, 155);

      doc.rect(220, 130, 160, 60).fill("#f8fafc").stroke("#e2e8f0");
      doc.fillColor("#475569").fontSize(9).font("Helvetica").text("STANDARD BUFFERS EXPECTED", 230, 140);
      doc.fillColor("#334155").fontSize(16).font("Helvetica-Bold").text(`$${totalStandardCost.toLocaleString()}`, 230, 155);

      doc.rect(400, 130, 172, 60).fill(variance > 0 ? "#fff1f2" : "#f0fdf4").stroke(variance > 0 ? "#fecdd3" : "#bbf7d0");
      doc.fillColor(variance > 0 ? "#9f1239" : "#166534").fontSize(9).font("Helvetica").text("BUDGET COMPLIANCE VARIANCE", 410, 140);
      doc.fontSize(14).font("Helvetica-Bold").text(`${variance > 0 ? '+' : ''}$${variance.toLocaleString()} (${pctVariance})`, 410, 155);

      // Cost Breakdown Row
      let y = 210;
      doc.fillColor("#1e293b").font("Helvetica-Bold").fontSize(13).text("Rework Category Cost Allocation", 40, y);
      doc.strokeColor("#cbd5e1").lineWidth(1).moveTo(40, y + 16).lineTo(572, y + 16).stroke();
      y += 28;

      doc.fillColor("#475569").font("Helvetica-Bold").fontSize(9);
      doc.text("LABOR COSTS", 50, y);
      doc.text("MATERIAL CONSUMPTION", 230, y);
      doc.text("OVERHEAD OVERAGES", 410, y);

      doc.fillColor("#334155").font("Helvetica-Bold").fontSize(14);
      doc.text(`$${totalLabor.toLocaleString()}`, 50, y + 15);
      doc.text(`$${totalMaterial.toLocaleString()}`, 230, y + 15);
      doc.text(`$${totalOverhead.toLocaleString()}`, 410, y + 15);

      // Detailed Table
      y += 50;
      doc.fillColor("#1e293b").font("Helvetica-Bold").fontSize(13).text("Rework Work Orders Detailed Ledger", 40, y);
      doc.strokeColor("#cbd5e1").lineWidth(1).moveTo(40, y + 16).lineTo(572, y + 16).stroke();
      y += 28;

      doc.fillColor("#475569").font("Helvetica-Bold").fontSize(8);
      doc.text("WO NUMBER", 45, y);
      doc.text("VENDOR INFLUENCED", 115, y);
      doc.text("PRODUCT", 230, y);
      doc.text("EXPECTED STD", 340, y, { width: 70, align: "right" });
      doc.text("ACTUAL TOTAL", 420, y, { width: 70, align: "right" });
      doc.text("VARIANCE", 500, y, { width: 65, align: "right" });

      doc.strokeColor("#e2e8f0").lineWidth(1).moveTo(40, y + 12).lineTo(572, y + 12).stroke();
      y += 18;

      doc.font("Helvetica").fontSize(8).fillColor("#334155");
      if (records.length === 0) {
        doc.text("No active rework order registers available.", 45, y);
      } else {
        records.forEach((rec) => {
          const actTotal = Number(rec.labor_cost) + Number(rec.material_cost) + Number(rec.overhead_cost);
          const varAmt = actTotal - Number(rec.standard_cost);

          doc.text(rec.order_number, 45, y);
          doc.text(rec.vendor_name.length > 20 ? rec.vendor_name.substring(0, 18) + "..." : rec.vendor_name, 115, y);
          doc.text(rec.product_name, 230, y);
          doc.text(`$${Number(rec.standard_cost).toLocaleString()}`, 340, y, { width: 70, align: "right" });
          doc.text(`$${actTotal.toLocaleString()}`, 420, y, { width: 70, align: "right" });
          
          doc.fillColor(varAmt > 0 ? "#b91c1c" : "#16a34a").font("Helvetica-Bold");
          doc.text(`${varAmt > 0 ? '+' : ''}$${varAmt.toLocaleString()}`, 500, y, { width: 65, align: "right" });
          doc.fillColor("#334155").font("Helvetica");

          doc.strokeColor("#f1f5f9").lineWidth(0.5).moveTo(40, y + 12).lineTo(572, y + 12).stroke();
          y += 16;
        });
      }

      drawFooter(doc, 1);
      doc.end();
    } catch (e) {
      reject(e);
    }
  });
}
