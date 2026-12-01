# Project Explanation (`explaination.md`)

This document explains everything inside this repository—what each file does, how the React frontend, Flask backend, Neon Postgres database, and Vercel deployment work together, and why each API and library is used.

🌐 **Live Deployment:** https://smart-procurement-analytics-and-sup.vercel.app/

---

## 1. High-Level Architecture

1. **Frontend (`frontend/`)**: A **React (Vite)** single-page application that renders the Landing Page, Login/Registration forms, and the Procurement Analytics & Supplier Management Dashboard.
2. **Backend (`backend/`)**: A **Flask** REST API server (`app.py`) that handles authentication, procurement analytics, and database queries.
3. **Database (Neon Postgres)**: Serverless PostgreSQL hosting all 5 tables (`users`, `suppliers`, `purchase_orders`, `Fact_Sales`, `Dim_Products`).
4. **Hosting (Vercel)**: Deployed as a multi-service Vercel project via `vercel.json`, routing `/api/*` to the Flask `backend` service and `/*` to the Vite `frontend` service.

---

## 2. Folder & File Breakdown

- **`backend/app.py`**: Flask API server connecting to Neon Postgres via `psycopg2` (`RealDictCursor`) using `DATABASE_URL` from `backend/.env` (locally) or Vercel Environment Variables (in production).
- **`backend/requirements.txt` & `requirements.txt`**: Python dependencies (`flask`, `flask-cors`, `werkzeug`, `openpyxl`, `psycopg2-binary`, `python-dotenv`).
- **`frontend/src/App.jsx`**: React UI for the Landing Page, Login/Register forms with field-level validation, and the Procurement Dashboard (KPIs in `₹`, Category Spend bars, Supplier Scorecard, Purchase Order tracker, and Excel Dataset viewer).
- **`frontend/src/index.css`**: Responsive styling for the landing page, auth cards, and dashboard tables/KPIs.
- **`vercel.json`**: Configures Vercel Services (`backend` Flask + `frontend` Vite) and URL rewrites (`/api/(.*)` → `backend`, `/(.*)` → `frontend`).
- **`.gitignore`**: Excludes `node_modules/`, `frontend/dist/`, `__pycache__/`, `.env`, and `backend/.env` so secrets are never pushed to GitHub.

---

## 3. Neon Postgres Tables

| Table | Purpose |
| :--- | :--- |
| **`users`** | Stores registered user accounts (`id`, `name`, `email`, `phone`, `role`, `password_hash`, `created_at`). |
| **`suppliers`** | Stores supplier performance scorecards (`delivery_score`, `quality_score`, `compliance_score`, `contract_status`) synced from `Dim_Products` and `Fact_Sales`. |
| **`purchase_orders`** | Stores purchase orders (`po_number`, `supplier_name`, `category`, `amount`, `on_contract`, `status`, `created_at`) synced from `Fact_Sales` + `Dim_Products` and new POs added from the UI. |
| **`Fact_Sales`** | 1,200 historical order/sales rows imported from `PowerBI_Dashboard_Dataset.xlsx`. |
| **`Dim_Products`** | 24 product/brand/category rows imported from `PowerBI_Dashboard_Dataset.xlsx`. |

---

## 4. API Endpoints Explained

| Method & Path | Why It Is Used | What It Does |
| :--- | :--- | :--- |
| `GET /api/health` | Health check | Returns `{"status": "ok"}` (`200`). |
| `POST /api/register` | Create user | Validates name, email, phone (10–15 digits), and password; hashes password with `werkzeug.security`; inserts into `users` in Neon Postgres; returns `201` + signed token. |
| `POST /api/login` | Authenticate user | Verifies email and hashed password; returns `200` + signed token and user info (or `401`). |
| `GET /api/me` | Restore session | Verifies `Authorization: Bearer <token>` using `itsdangerous` and returns the user profile. |
| `GET /api/procurement/summary` | Dashboard analytics | Joins `Fact_Sales` and `Dim_Products` in Neon Postgres to compute Total Spend (`₹`), Maverick Spend, Savings Opportunity, Order Count, Category Spend, Suppliers, and Purchase Orders. |
| `POST /api/purchase-orders` | Add PO | Validates and inserts a new on-contract or maverick purchase order into `purchase_orders`. |
| `GET /api/excel/tables` | Dataset explorer | Queries `Fact_Sales` and `Dim_Products` from Neon Postgres and returns columns, row counts, and preview rows. |
