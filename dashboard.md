# Power BI Dashboard Blueprint (`dashboard.md`)

A complete guide to building the **Smart Procurement Analytics & Supplier Management** Power BI report using your **Neon Postgres** tables.

---

## Page 1: Executive Spend & Cost Optimization Overview

**Purpose:** High-level spend visibility, maverick buying detection, and savings opportunities.

- **KPI Cards (Top Row):**
  - **Total Spend (`₹`)** = `SUM(Invoices[InvoiceAmount])`
  - **Total Purchase Orders** = `COUNTROWS(Purchase_Orders)`
  - **Savings Opportunity (`₹`)** = `SUM(Alerts_Savings[EstimatedImpactINR])`
  - **Active Suppliers** = `CALCULATE(COUNTROWS(Suppliers), Suppliers[SupplierStatus] = "Active")`
- **Visuals:**
  - **Monthly Spend Trend (Line Chart):** `Invoices[InvoiceDate]` (Axis) vs `SUM(Invoices[InvoiceAmount])` (Values)
  - **Spend by Category (Clustered Bar Chart):** `Suppliers[SupplierCategory]` vs `SUM(Invoices[InvoiceAmount])`
  - **Spend by Department (Donut Chart):** `Departments[DepartmentName]` vs `COUNT(Purchase_Orders[POID])`
  - **Contract vs Maverick Spend (Stacked Column Chart):** `Alerts_Savings[AlertType]` vs `SUM(Alerts_Savings[EstimatedImpactINR])`
- **Slicers:** `Departments[DepartmentName]`, `Suppliers[SupplierCategory]`, `Purchase_Orders[POStatus]`

---

## Page 2: Supplier Performance & Compliance Scorecard

**Purpose:** Evaluate suppliers on delivery, quality, and contract compliance.

- **KPI Cards:**
  - **Avg Supplier Rating** = `AVERAGE(Suppliers[InitialRating])`
  - **Compliant Suppliers %** = `DIVIDE(CALCULATE(COUNTROWS(Suppliers), Suppliers[ComplianceStatus] = "Compliant"), COUNTROWS(Suppliers))`
  - **Quality Inspections Passed %** = `DIVIDE(CALCULATE(COUNTROWS(Quality_Inspections), Quality_Inspections[Result] = "Pass"), COUNTROWS(Quality_Inspections))`
- **Visuals:**
  - **Supplier Scorecard Table:** `Suppliers[SupplierName]`, `Suppliers[SupplierCategory]`, `Suppliers[City]`, `Suppliers[InitialRating]`, `Suppliers[ComplianceStatus]`, `Suppliers[SupplierStatus]`
  - **Supplier KPI Trend (Line/Area Chart):** `Supplier_KPIs` metrics over time by `Suppliers[SupplierName]`
  - **Suppliers by City (Map / Bar Chart):** `Suppliers[City]` vs `COUNT(Suppliers[SupplierID])`
- **Slicers:** `Suppliers[ComplianceStatus]`, `Suppliers[SupplierStatus]`, `Suppliers[City]`

---

## Page 3: Purchase Orders, Requisitions & Fulfillment

**Purpose:** Track end-to-end procurement cycle from requisition to goods receipt and invoicing.

- **KPI Cards:**
  - **Total Requisitions** = `COUNTROWS(Requisitions)`
  - **Open POs** = `CALCULATE(COUNTROWS(Purchase_Orders), Purchase_Orders[POStatus] = "Open")`
  - **Goods Receipts** = `COUNTROWS(Goods_Receipts)`
  - **Total Invoices** = `COUNTROWS(Invoices)`
- **Visuals:**
  - **PO Status Breakdown (Funnel / Bar Chart):** `Purchase_Orders[POStatus]` vs `COUNT(Purchase_Orders[POID])`
  - **Requisition Approval Status (Pie Chart):** `Approvals[ApprovalStatus]` vs `COUNT(Approvals[ApprovalID])`
  - **Detailed PO & Invoice Table:** `Purchase_Orders[PONumber]`, `Suppliers[SupplierName]`, `Departments[DepartmentName]`, `Purchase_Orders[PODate]`, `Purchase_Orders[PromisedDate]`, `Purchase_Orders[POStatus]`

---

## Page 4: Maverick Buying & Alerts Tracker

**Purpose:** Pinpoint off-contract purchases, price variances, and high-priority cost-saving alerts.

- **Visuals:**
  - **Alerts by Priority (Clustered Column Chart):** `Alerts_Savings[Priority]` vs `COUNT(Alerts_Savings[AlertID])`
  - **Estimated Impact by Alert Type (Bar Chart):** `Alerts_Savings[AlertType]` vs `SUM(Alerts_Savings[EstimatedImpactINR])`
  - **Actionable Alerts Table:** `Alerts_Savings[AlertID]`, `Purchase_Orders[PONumber]`, `Suppliers[SupplierName]`, `Alerts_Savings[AlertType]`, `Alerts_Savings[Priority]`, `Alerts_Savings[AlertStatus]`, `Alerts_Savings[EstimatedImpactINR]`
