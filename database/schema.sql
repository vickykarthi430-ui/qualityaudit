-- QC & Vendor Quality Control SQL Schema (Supabase/Postgres)

-- Drop existing tables/views if they exist
DROP VIEW IF EXISTS rejection_summary;
DROP TABLE IF EXISTS audit_flags;
DROP TABLE IF EXISTS rework_orders;
DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS debit_notes;
DROP TABLE IF EXISTS rejections;
DROP TABLE IF EXISTS qc_inspections;
DROP TABLE IF EXISTS purchase_orders;
DROP TABLE IF EXISTS processes;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS vendors;

-- 1. Vendors Table
CREATE TABLE vendors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50) UNIQUE NOT NULL,
    contact_email VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Products Table
CREATE TABLE products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50) UNIQUE NOT NULL,
    sku VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Processes Table
CREATE TABLE processes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Purchase Orders Table
CREATE TABLE purchase_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    po_number VARCHAR(100) UNIQUE NOT NULL,
    vendor_id UUID NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
    amount DECIMAL(15, 2) NOT NULL,
    order_date DATE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. QC Inspections Table
CREATE TABLE qc_inspections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    inspection_number VARCHAR(100) UNIQUE NOT NULL,
    inspector VARCHAR(255) NOT NULL,
    status VARCHAR(50) NOT NULL CHECK (status IN ('pass', 'fail', 'partial')),
    qty_checked INTEGER NOT NULL CHECK (qty_checked > 0),
    qty_passed INTEGER NOT NULL DEFAULT 0,
    qty_failed INTEGER NOT NULL DEFAULT 0,
    po_id UUID REFERENCES purchase_orders(id) ON DELETE SET NULL,
    inspection_date DATE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT check_qty_totals CHECK (qty_passed + qty_failed <= qty_checked)
);

-- 6. Rejections Table
CREATE TABLE rejections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    inspection_id UUID NOT NULL REFERENCES qc_inspections(id) ON DELETE CASCADE,
    qty INTEGER NOT NULL CHECK (qty > 0),
    reason_code VARCHAR(100) NOT NULL,
    process_id UUID REFERENCES processes(id) ON DELETE SET NULL,
    product_id UUID REFERENCES products(id) ON DELETE SET NULL,
    vendor_id UUID REFERENCES vendors(id) ON DELETE SET NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
    action_taken TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 7. Debit Notes Table
CREATE TABLE debit_notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rejection_id UUID UNIQUE NOT NULL REFERENCES rejections(id) ON DELETE CASCADE,
    debit_note_number VARCHAR(100) UNIQUE NOT NULL,
    amount DECIMAL(15, 2) NOT NULL CHECK (amount >= 0),
    status VARCHAR(50) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'issued', 'acknowledged', 'settled')),
    remarks TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 8. Payments Table
CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    po_id UUID NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
    amount DECIMAL(15, 2) NOT NULL CHECK (amount > 0),
    payment_date DATE NOT NULL,
    qc_clearance_id UUID REFERENCES qc_inspections(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 9. Rework Orders Table
CREATE TABLE rework_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rejection_id UUID NOT NULL REFERENCES rejections(id) ON DELETE CASCADE,
    order_number VARCHAR(100) UNIQUE NOT NULL,
    labor_cost DECIMAL(15, 2) NOT NULL DEFAULT 0 CHECK (labor_cost >= 0),
    material_cost DECIMAL(15, 2) NOT NULL DEFAULT 0 CHECK (material_cost >= 0),
    overhead_cost DECIMAL(15, 2) NOT NULL DEFAULT 0 CHECK (overhead_cost >= 0),
    total_cost DECIMAL(15, 2) GENERATED ALWAYS AS (labor_cost + material_cost + overhead_cost) STORED,
    standard_cost DECIMAL(15, 2) NOT NULL DEFAULT 0 CHECK (standard_cost >= 0),
    status VARCHAR(50) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 10. Audit Flags Table
CREATE TABLE audit_flags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    flag_type VARCHAR(100) NOT NULL CHECK (flag_type IN ('repeated_failures', 'missing_qc_clearance', 'debit_note_mismatch')),
    message TEXT NOT NULL,
    severity VARCHAR(50) NOT NULL DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high')),
    status VARCHAR(50) NOT NULL DEFAULT 'unresolved' CHECK (status IN ('unresolved', 'resolved')),
    resolution_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    acknowledged_at TIMESTAMP WITH TIME ZONE,
    resolved_at TIMESTAMP WITH TIME ZONE
);

-- =========================================================
-- INDEXES FOR PERFORMANCE
-- =========================================================
CREATE INDEX idx_rejections_vendor_id ON rejections(vendor_id);
CREATE INDEX idx_rejections_product_id ON rejections(product_id);
CREATE INDEX idx_rejections_process_id ON rejections(process_id);
CREATE INDEX idx_qc_inspections_po_id ON qc_inspections(po_id);
CREATE INDEX idx_payments_po_id ON payments(po_id);
CREATE INDEX idx_payments_qc_clearance_id ON payments(qc_clearance_id);
CREATE INDEX idx_rework_orders_rejection_id ON rework_orders(rejection_id);

-- =========================================================
-- VIEWS
-- =========================================================

-- Rejection Summary View
CREATE OR REPLACE VIEW rejection_summary AS
SELECT 
    r.id AS rejection_id,
    v.id AS vendor_id,
    v.name AS vendor_name,
    v.code AS vendor_code,
    p.id AS product_id,
    p.name AS product_name,
    p.code AS product_code,
    pr.id AS process_id,
    pr.name AS process_name,
    pr.code AS process_code,
    r.qty AS rejected_qty,
    r.reason_code,
    r.status AS rejection_status,
    i.inspection_date,
    r.created_at
FROM rejections r
JOIN qc_inspections i ON r.inspection_id = i.id
LEFT JOIN vendors v ON r.vendor_id = v.id
LEFT JOIN products p ON r.product_id = p.id
LEFT JOIN processes pr ON r.process_id = pr.id;

-- =========================================================
-- FUNCTIONS & PROCEDURES (RPCs)
-- =========================================================

-- RPC: Get payments lacking prior QC clearance
CREATE OR REPLACE FUNCTION get_qc_payment_exceptions(date_from DATE, date_to DATE)
RETURNS TABLE (
    payment_id UUID,
    po_number VARCHAR(100),
    vendor_name VARCHAR(255),
    payment_amount DECIMAL(15, 2),
    payment_date DATE,
    qc_clearance_id UUID,
    qc_inspection_date DATE,
    exception_reason TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        p.id AS payment_id,
        po.po_number,
        v.name AS vendor_name,
        p.amount AS payment_amount,
        p.payment_date,
        p.qc_clearance_id,
        qi.inspection_date AS qc_inspection_date,
        CASE 
            WHEN p.qc_clearance_id IS NULL THEN 'Payment completed without any prior QC inspection clearance linked.'::TEXT
            WHEN qi.inspection_date > p.payment_date THEN 'QC clearance occurred after the payment date.'::TEXT
            ELSE 'Unknown exception'::TEXT
        END AS exception_reason
    FROM payments p
    JOIN purchase_orders po ON p.po_id = po.id
    JOIN vendors v ON po.vendor_id = v.id
    LEFT JOIN qc_inspections qi ON p.qc_clearance_id = qi.id
    WHERE p.payment_date BETWEEN date_from AND date_to
      AND (p.qc_clearance_id IS NULL OR qi.inspection_date > p.payment_date);
END;
$$ LANGUAGE plpgsql;

-- RPC: Get vendor risk scores / analytics
CREATE OR REPLACE FUNCTION get_vendor_risk_scores()
RETURNS TABLE (
    vendor_id UUID,
    vendor_name VARCHAR(255),
    vendor_code VARCHAR(50),
    total_inspections BIGINT,
    failed_inspections BIGINT,
    rejection_rate DECIMAL(5, 2),
    total_rework_cost DECIMAL(15, 2),
    risk_score INTEGER, -- 0-100 scale
    risk_rating VARCHAR(10) -- green, amber, red
) AS $$
BEGIN
    RETURN QUERY
    WITH vendor_metrics AS (
        SELECT 
            v.id AS v_id,
            v.name AS v_name,
            v.code AS v_code,
            COUNT(DISTINCT qi.id) AS inspections_count,
            COUNT(DISTINCT CASE WHEN qi.status = 'fail' OR qi.status = 'partial' THEN qi.id END) AS failed_count,
            COALESCE(SUM(ro.labor_cost + ro.material_cost + ro.overhead_cost), 0) AS rework_cost
        FROM vendors v
        LEFT JOIN purchase_orders po ON po.vendor_id = v.id
        LEFT JOIN qc_inspections qi ON qi.po_id = po.id
        LEFT JOIN rejections r ON r.vendor_id = v.id
        LEFT JOIN rework_orders ro ON ro.rejection_id = r.id
        GROUP BY v.id, v.name, v.code
    )
    SELECT 
        v_id AS vendor_id,
        v_name AS vendor_name,
        v_code AS vendor_code,
        inspections_count AS total_inspections,
        failed_count AS failed_inspections,
        CASE 
            WHEN inspections_count = 0 THEN 0.00
            ELSE ROUND((failed_count::DECIMAL / inspections_count::DECIMAL) * 100, 2)
        END AS rejection_rate,
        rework_cost AS total_rework_cost,
        -- Risk score based on Rejection Rate (60%) and Rework Cost (40%)
        -- Caps: Rejection Rate >= 30% yields red. Rework cost > 50000 yields red.
        CASE
            WHEN inspections_count = 0 THEN 0
            ELSE LEAST(100, ROUND(
                (CASE 
                    WHEN inspections_count = 0 THEN 0
                    ELSE (failed_count::DECIMAL / inspections_count::DECIMAL) * 60
                 END) + 
                (LEAST(rework_cost, 100000::DECIMAL) / 100000::DECIMAL * 40)
            )::INTEGER)
        END AS risk_score,
        -- Risk Rating Thresholds
        CASE
            -- If rejection rate >= 25% or rework cost > $20,000 -> Red
            WHEN (inspections_count > 0 AND (failed_count::DECIMAL / inspections_count::DECIMAL) >= 0.25) OR rework_cost > 20000 THEN 'red'::VARCHAR
            -- If rejection rate >= 10% or rework cost > $5,000 -> Amber
            WHEN (inspections_count > 0 AND (failed_count::DECIMAL / inspections_count::DECIMAL) >= 0.10) OR rework_cost > 5000 THEN 'amber'::VARCHAR
            -- Otherwise -> Green
            ELSE 'green'::VARCHAR
        END AS risk_rating
    FROM vendor_metrics;
END;
$$ LANGUAGE plpgsql;

-- RLS (Row Level Security) Mock Templates for Supabase
ALTER TABLE vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE processes ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE qc_inspections ENABLE ROW LEVEL SECURITY;
ALTER TABLE rejections ENABLE ROW LEVEL SECURITY;
ALTER TABLE debit_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE rework_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_flags ENABLE ROW LEVEL SECURITY;

-- Allow all authenticated users to read records
CREATE POLICY read_all_authenticated ON vendors FOR SELECT TO authenticated USING (true);
CREATE POLICY read_all_authenticated ON products FOR SELECT TO authenticated USING (true);
CREATE POLICY read_all_authenticated ON processes FOR SELECT TO authenticated USING (true);
CREATE POLICY read_all_authenticated ON purchase_orders FOR SELECT TO authenticated USING (true);
CREATE POLICY read_all_authenticated ON qc_inspections FOR SELECT TO authenticated USING (true);
CREATE POLICY read_all_authenticated ON rejections FOR SELECT TO authenticated USING (true);
CREATE POLICY read_all_authenticated ON debit_notes FOR SELECT TO authenticated USING (true);
CREATE POLICY read_all_authenticated ON payments FOR SELECT TO authenticated USING (true);
CREATE POLICY read_all_authenticated ON rework_orders FOR SELECT TO authenticated USING (true);
CREATE POLICY read_all_authenticated ON audit_flags FOR SELECT TO authenticated USING (true);

-- QC write permissions (for inspections, rejections, rework orders)
-- Admin/QC users can insert/update QC tables
-- (In Supabase, this checks a auth.jwt() custom claim or profile role, represented here broadly)
CREATE POLICY qc_write_policy ON qc_inspections FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY qc_write_policy ON rejections FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY qc_write_policy ON rework_orders FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Finance write permissions (for debit notes, payments)
CREATE POLICY finance_write_policy ON debit_notes FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY finance_write_policy ON payments FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Admin write permissions (for vendors, products, processes, purchase orders, audit flags)
CREATE POLICY admin_write_policy ON vendors FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY admin_write_policy ON products FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY admin_write_policy ON processes FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY admin_write_policy ON purchase_orders FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY admin_write_policy ON audit_flags FOR ALL TO authenticated USING (true) WITH CHECK (true);
