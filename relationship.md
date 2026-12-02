# Database Table Relationships (`relationship.md`)

This document shows all tables in the **Neon Postgres (`procurement`)** database and how they relate to each other.

---

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
    Departments ||--o{ Requisitions : "DepartmentID"
    Departments ||--o{ Purchase_Orders : "DepartmentID"

    Categories ||--o{ Items : "CategoryID"

    Suppliers ||--o{ Contracts : "SupplierID"
    Suppliers ||--o{ Purchase_Orders : "SupplierID"
    Suppliers ||--o{ Supplier_KPIs : "SupplierID"
    Suppliers ||--o{ Alerts_Savings : "SupplierID"

    Requisitions ||--o{ Req_Lines : "RequisitionID"
    Requisitions ||--o{ Approvals : "RequisitionID"
    Requisitions ||--o{ Purchase_Orders : "RequisitionID"

    Contracts ||--o{ Purchase_Orders : "ContractID"

    Items ||--o{ Req_Lines : "ItemID"
    Items ||--o{ PO_Lines : "ItemID"

    Purchase_Orders ||--o{ PO_Lines : "POID"
    Purchase_Orders ||--o{ Goods_Receipts : "POID"
    Purchase_Orders ||--o{ Invoices : "POID"
    Purchase_Orders ||--o{ Alerts_Savings : "POID"

    Goods_Receipts ||--o{ Quality_Inspections : "ReceiptID"

    Invoices ||--o{ Invoice_Lines : "InvoiceID"
    PO_Lines ||--o{ Invoice_Lines : "POLineID"
```

---

## 2. Table Relationships Breakdown

### Auth & Access Control
- **`users`**: Stores registered accounts (`id`, `name`, `email`, `phone`, `role`, `password_hash`, `created_at`).
  - `role` (`Administrator`, `Procurement Manager`, `Procurement Officer`, `Finance Approver`, `Data Analyst`, `Auditor`) controls which dashboard sections and actions the user can access in the React UI.

### Master Data
- **`Departments`** (`DepartmentID` PK): Referenced by `Requisitions` and `Purchase_Orders`.
- **`Categories`** (`CategoryID` PK): Referenced by `Items`.
- **`Items`** (`ItemID` PK): Linked to `Categories` via `CategoryID`; referenced by `Req_Lines` and `PO_Lines`.
- **`Suppliers`** (`SupplierID` PK): Referenced by `Contracts`, `Purchase_Orders`, `Supplier_KPIs`, and `Alerts_Savings`.
- **`Contracts`** (`ContractID` PK): Linked to `Suppliers` via `SupplierID`; referenced by `Purchase_Orders`.

### Procurement & Order Flow
1. **`Requisitions`** (`RequisitionID` PK) → linked to `Departments` (`DepartmentID`).
2. **`Req_Lines`** (`ReqLineID` PK) → linked to `Requisitions` (`RequisitionID`) and `Items` (`ItemID`).
3. **`Approvals`** (`ApprovalID` PK) → linked to `Requisitions` (`RequisitionID`).
4. **`Purchase_Orders`** (`POID` PK) → linked to `Requisitions` (`RequisitionID`), `Suppliers` (`SupplierID`), `Contracts` (`ContractID`), and `Departments` (`DepartmentID`).
5. **`PO_Lines`** (`POLineID` PK) → linked to `Purchase_Orders` (`POID`) and `Items` (`ItemID`).

### Fulfillment, Quality & Invoicing
- **`Goods_Receipts`** (`ReceiptID` PK) → linked to `Purchase_Orders` (`POID`).
- **`Quality_Inspections`** (`InspectionID` PK) → linked to `Goods_Receipts` (`ReceiptID`).
- **`Invoices`** (`InvoiceID` PK) → linked to `Purchase_Orders` (`POID`).
- **`Invoice_Lines`** (`InvoiceLineID` PK) → linked to `Invoices` (`InvoiceID`) and `PO_Lines` (`POLineID`).

### Analytics & Monitoring
- **`Supplier_KPIs`** (`KPIID` PK) → linked to `Suppliers` (`SupplierID`) for delivery, quality, and compliance tracking.
- **`Alerts_Savings`** (`AlertID` PK) → linked to `Purchase_Orders` (`POID`) and `Suppliers` (`SupplierID`) for maverick buying and cost-savings alerts.
