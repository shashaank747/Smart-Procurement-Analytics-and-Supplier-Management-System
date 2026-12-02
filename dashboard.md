# Power BI Dashboard Blueprint (`dashboard.md`)

Complete 14-page Power BI specification for the **Smart Procurement Analytics & Supplier Management System** connected to **Neon Postgres**.

| Module | Power BI Page Name | KPIs / Analysis | Suggested Slicers | Main Measure | Recommended Visual Layout | Key Model Keys |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1. User & Access** | User / Role Admin | User count by role; users by department | Role, Department | User count | Matrix: role × department; user and role cards | `UserID`, `DepartmentID` |
| **2. Master Data** | Master Data Overview | Active items; category mix; reference prices | Category, Item status | Active item count | Category bar; item table; status donut | `CategoryID`, `ItemID` |
| **3. Supplier Management** | Supplier 360 | Supplier count; active suppliers; compliance status; city distribution | Supplier category, city, status | Supplier count | KPI cards; compliance donut; supplier detail table | `SupplierID` |
| **4. Contract Management** | Contract Compliance | Active contracts; expiring contracts; contract coverage | Contract status, expiry month, supplier | Contract count | Expiry timeline; status donut; contract table | `ContractID`, `SupplierID` |
| **5. Requisition Management** | Requisition Tracker | Request value; pending requests; approval turnaround | Request date, department, status | Requisition count | Status funnel; monthly trend; department bar; request table | `RequisitionID`, `DepartmentID` |
| **6. Purchase Order Management** | PO Control Tower | PO value; open POs; PO status; order volume | PO date, supplier, department, status | PO count and PO value | Status bar; monthly trend; supplier spend matrix; PO detail | `POID`, `SupplierID`, `ContractID` |
| **7. Goods Receipt & Quality** | Delivery & Quality Monitor | On-time delivery; received quantity; rejected quantity | Receipt date, supplier, delivery status | Receipt count | On-time KPI; delivery trend; rejection bar; receipt table | `ReceiptID`, `POID`, `SupplierID` |
| **8. Invoice & Payment** | Invoice Control | Invoice value; paid vs pending; overdue invoices | Invoice date, payment status, supplier | Invoice count and amount | Payment donut; ageing buckets; invoice trend; invoice table | `InvoiceID`, `POID`, `SupplierID` |
| **9. Spend Analytics** | Spend Intelligence | Total spend; spend by category/supplier/department; monthly trend | Date, category, supplier, department | Spend INR | Monthly line; category bar; top suppliers; department matrix | `POID`, `ItemID`, `SupplierID`, `DepartmentID` |
| **10. Price & Savings** | Cost Optimization | Price variance %; contract vs actual price; savings pipeline | Item, supplier, month, contract link | Potential savings INR | Variance bar; price trend; opportunity table | `POLineID`, `ItemID`, `ContractID` |
| **11. Maverick & Compliance** | Policy Compliance | Off-contract spend; maverick %; compliance gaps | Supplier, department, contract status | Off-contract spend INR | Maverick KPI; contract coverage; exception table; department bar | `POID`, `ContractID`, `SupplierID` |
| **12. Supplier Performance** | Supplier Scorecard | Supplier score; on-time delivery; defect rate; compliance score | Supplier, reporting month | Average supplier score | Supplier ranking; KPI components; trends; scatter plot | `SupplierID`, `ReportingMonth` |
| **13. Dashboards & Reports** | Executive Procurement Dashboard | Spend; savings pipeline; on-time delivery; maverick spend; supplier score | Date, department, category, supplier | Spend INR | KPI strip; spend trend; category bar; supplier ranking; alerts list | Shared dimensions |
| **14. Alerts & Notifications** | Exceptions & Action Centre | Open alerts; high-priority alerts; estimated impact; resolution status | Alert type, priority, status, date | Open alert count / impact INR | Priority cards; alert type bar; status donut; action register | `AlertID`, `SupplierID`, `POID` |

---

## DAX Measures (Use Measures Only for Calculations)

Create a dedicated `_Measures` table in Power BI and use these explicit DAX measures across all 14 pages:

```dax
-- 1. User & Access
User Count = COUNTROWS(users)

-- 2. Master Data
Active Item Count = CALCULATE(COUNTROWS(Items), Items[ItemStatus] = "Active")

-- 3. Supplier Management
Supplier Count = COUNTROWS(Suppliers)
Compliant Suppliers % = DIVIDE(CALCULATE(COUNTROWS(Suppliers), Suppliers[ComplianceStatus] = "Compliant"), [Supplier Count], 0)

-- 4. Contract Management
Contract Count = COUNTROWS(Contracts)
Active Contracts = CALCULATE(COUNTROWS(Contracts), Contracts[ContractStatus] = "Active")

-- 5. Requisition Management
Requisition Count = COUNTROWS(Requisitions)

-- 6. Purchase Order Management
PO Count = COUNTROWS(Purchase_Orders)
Open POs = CALCULATE(COUNTROWS(Purchase_Orders), Purchase_Orders[POStatus] = "Open")
PO Value INR = SUM(PO_Lines[LineTotalINR])

-- 7. Goods Receipt & Quality
Receipt Count = COUNTROWS(Goods_Receipts)
Quality Pass % = DIVIDE(CALCULATE(COUNTROWS(Quality_Inspections), Quality_Inspections[Result] = "Pass"), COUNTROWS(Quality_Inspections), 0)

-- 8. Invoice & Payment
Invoice Count = COUNTROWS(Invoices)
Invoice Amount INR = SUM(Invoices[InvoiceAmount])

-- 9. Spend Analytics
Spend INR = SUM(Invoices[InvoiceAmount])

-- 10. Price & Savings
Potential Savings INR = SUM(Alerts_Savings[EstimatedImpactINR])

-- 11. Maverick & Compliance
Off-Contract Spend INR = CALCULATE(SUM(Alerts_Savings[EstimatedImpactINR]), Alerts_Savings[AlertType] = "Maverick")

-- 12. Supplier Performance
Average Supplier Score = AVERAGE(Suppliers[InitialRating])

-- 14. Alerts & Notifications
Open Alert Count = CALCULATE(COUNTROWS(Alerts_Savings), Alerts_Savings[AlertStatus] = "Open")
Open Alert Impact INR = CALCULATE(SUM(Alerts_Savings[EstimatedImpactINR]), Alerts_Savings[AlertStatus] = "Open")
```
