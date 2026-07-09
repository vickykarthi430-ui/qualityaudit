import cron from "node-cron";
import { 
  dbGetVendorRiskScores, 
  dbGetQCPaymentExceptions, 
  dbAddAuditFlag, 
  dbGetAuditFlags,
  dbGetDebitNotes,
  dbGetRejections,
  dbGetPurchaseOrders
} from "./db.js";

// =========================================================
// NIGHTLY JOB 1: Recompute Vendor Risk and Flag Failures
// =========================================================
export async function runVendorRiskAudit(): Promise<{ success: boolean; flaggedCount: number }> {
  try {
    const riskScores = await dbGetVendorRiskScores();
    const existingFlags = await dbGetAuditFlags();
    let flaggedCount = 0;

    for (const vScore of riskScores) {
      if (vScore.risk_rating === "red") {
        // Check if an unresolved flag of type repeated_failures exists for this vendor
        const msg = `Vendor ${vScore.vendor_name} (${vScore.vendor_code}) is classified as HIGH RISK. Rejection Rate: ${vScore.rejection_rate}%, Rework Cost: $${vScore.total_rework_cost.toLocaleString()}.`;
        
        const alreadyFlagged = existingFlags.some(
          f => f.flag_type === "repeated_failures" && f.status === "unresolved" && f.message.includes(vScore.vendor_code)
        );

        if (!alreadyFlagged) {
          await dbAddAuditFlag({
            flag_type: "repeated_failures",
            message: msg,
            severity: "high",
            status: "unresolved"
          });
          flaggedCount++;
        }
      }
    }

    return { success: true, flaggedCount };
  } catch (err) {
    console.error("Cron Job: Vendor Risk Audit failed:", err);
    return { success: false, flaggedCount: 0 };
  }
}

// =========================================================
// NIGHTLY JOB 2: Detect Payments Lacking QC Clearance
// =========================================================
export async function runPaymentComplianceAudit(): Promise<{ success: boolean; flaggedCount: number }> {
  try {
    const today = new Date();
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(today.getDate() - 90);

    const dateFrom = ninetyDaysAgo.toISOString().split("T")[0];
    const dateTo = today.toISOString().split("T")[0];

    const exceptions = await dbGetQCPaymentExceptions(dateFrom, dateTo);
    const existingFlags = await dbGetAuditFlags();
    let flaggedCount = 0;

    for (const exc of exceptions) {
      const msg = `PO ${exc.po_number} payment ($${exc.payment_amount.toLocaleString()}) on ${exc.payment_date} violates compliance: ${exc.exception_reason}`;
      
      const alreadyFlagged = existingFlags.some(
        f => f.flag_type === "missing_qc_clearance" && f.status === "unresolved" && f.message.includes(exc.po_number)
      );

      if (!alreadyFlagged) {
        await dbAddAuditFlag({
          flag_type: "missing_qc_clearance",
          message: msg,
          severity: exc.exception_reason.includes("without any prior") ? "high" : "medium",
          status: "unresolved"
        });
        flaggedCount++;
      }
    }

    // Additional Check: Debit Note Mismatch audit
    const rejections = await dbGetRejections();
    const debitNotes = await dbGetDebitNotes();
    for (const rej of rejections) {
      const dn = debitNotes.find(d => d.rejection_id === rej.id);
      if (dn) {
        const estCost = rej.qty * 20; // standard rate of $20 per failed unit
        const dnAmt = Number(dn.amount);
        if (Math.abs(estCost - dnAmt) > 0.01) {
          const msg = `Debit Note ${dn.debit_note_number} value ($${dnAmt.toLocaleString()}) has a cost mismatch against estimated rejection cost ($${estCost.toLocaleString()}).`;
          const alreadyFlagged = existingFlags.some(
            f => f.flag_type === "debit_note_mismatch" && f.status === "unresolved" && f.message.includes(dn.debit_note_number)
          );

          if (!alreadyFlagged) {
            await dbAddAuditFlag({
              flag_type: "debit_note_mismatch",
              message: msg,
              severity: "medium",
              status: "unresolved"
            });
            flaggedCount++;
          }
        }
      }
    }

    return { success: true, flaggedCount };
  } catch (err) {
    console.error("Cron Job: Payment Compliance Audit failed:", err);
    return { success: false, flaggedCount: 0 };
  }
}

// =========================================================
// CRON SCHEDULER SETUP (Every night at midnight)
// =========================================================
export function startCronScheduler() {
  console.log("Background Jobs: Initializing Node-Cron Schedules.");

  // Nightly jobs at midnight: "0 0 * * *"
  cron.schedule("0 0 * * *", async () => {
    console.log("Running scheduled nightly Quality and Compliance Audits...");
    const riskResult = await runVendorRiskAudit();
    const payResult = await runPaymentComplianceAudit();
    console.log(`Nightly audits finished. Risk flagged: ${riskResult.flaggedCount}, Payments flagged: ${payResult.flaggedCount}`);
  });

  // Run once on startup for local development / verification
  setTimeout(async () => {
    console.log("Running initial Quality and Compliance Audits on server start...");
    await runVendorRiskAudit();
    await runPaymentComplianceAudit();
  }, 3000);
}
