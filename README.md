# Smart Procurement Analytics & Supplier Management System (ProcureIQ)

A data-driven **Procurement Analytics & Supplier Management** web application built with **React (Vite)**, **Flask**, and **Neon Postgres**, deployed on **Vercel**.

🌐 **Live Demo:** https://smart-procurement-analytics-and-sup.vercel.app/

## Features

- **Landing Page & Auth Portal**
  - Clean landing page with **Sign In** and **Create Account** flows
  - Field-level validation (email format, 10–15 digit phone number, password matching)
  - Secure password hashing (`werkzeug.security`) and signed bearer tokens (`itsdangerous`)
- **Procurement Analytics Dashboard**
  - **KPI Cards:** Total Spend (`₹`), Maverick (Off-Contract) Spend, Savings Opportunity, and Purchase Orders count
  - **Spend Analysis by Category:** Aggregated live from `Fact_Sales` joined with `Dim_Products` in Neon Postgres
  - **Supplier Performance Scorecard:** Delivery, Quality, and Compliance scores per supplier
  - **Purchase Orders & Maverick Buying Tracker:** View orders and add new on-contract or off-contract POs
  - **Excel Dataset Explorer:** Browse `Fact_Sales` (1,200 rows) and `Dim_Products` (24 rows) imported from `PowerBI_Dashboard_Dataset.xlsx`

## Project Structure

```text
├── api/
│   └── index.py            # Vercel serverless entrypoint for Flask
├── backend/
│   ├── app.py              # Flask REST API & Neon Postgres queries
│   └── requirements.txt    # Python dependencies
├── frontend/
│   ├── src/
│   │   ├── App.jsx         # Landing, Auth & Procurement Dashboard UI
│   │   └── index.css       # Styling
│   └── package.json
├── requirements.txt        # Root Python dependencies for Vercel
├── vercel.json             # Vercel build & routing config
└── README.md
```

## Running Locally

### 1. Backend (Flask + Neon Postgres)
```bash
pip install -r requirements.txt
# Set DATABASE_URL in backend/.env
python backend/app.py
```

### 2. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.
