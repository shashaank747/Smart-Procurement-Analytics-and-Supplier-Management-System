# LMS Login & Registration Portal

A modern, responsive **Login & Student Registration Portal** built with **React (Vite)** on the frontend and **Flask + SQLite** on the backend.

## Features

- **Login Screen**
  - Required field validation (Email / Username & Password)
  - Masked password input
  - Backend credential verification with hashed passwords (`werkzeug.security`)
  - Clear error feedback for invalid credentials
  - Role-based dashboard redirect (`Student`, `Instructor`, `Admin`)
- **Registration Screen**
  - Required fields: Full Name, Email Address, Phone Number, Password, Confirm Password
  - Email format validation & duplicate email prevention
  - Phone number validation (10–15 digits)
  - Password & Confirm Password matching
  - Default role set to `Student`
  - Field-level validation feedback

## Project Structure

```text
login folder/
├── backend/
│   ├── app.py              # Flask API & SQLite database
│   ├── requirements.txt    # Python dependencies
│   └── registrations.db    # SQLite database (auto-created)
├── frontend/
│   ├── src/
│   │   ├── App.jsx         # Login, Registration & Dashboard UI
│   │   ├── index.css       # Styling
│   │   └── main.jsx
│   └── package.json
└── README.md
```

## Running Locally

### 1. Start the Flask Backend
```bash
pip install -r backend/requirements.txt
python backend/app.py
```
The backend runs on `http://127.0.0.1:5000`.

### 2. Start the React Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.
