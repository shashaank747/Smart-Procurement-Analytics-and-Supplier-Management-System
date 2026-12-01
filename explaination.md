# Project Explanation (`explaination.md`)

This document explains everything inside this folder in detail—what each file does, why it exists, how the frontend and backend communicate, and why each API and library is used.

---

## 1. High-Level Architecture

The project is split into two independent parts that communicate over HTTP/JSON:

1. **Frontend (`frontend/`)**: A **React** single-page application built with **Vite** running on `http://localhost:5173`.
2. **Backend (`backend/`)**: A **Flask** REST API server with an **SQLite** database (`registrations.db`) running on `http://127.0.0.1:5000`.

### Why separate React and Flask?
- **React** handles the user interface (Landing Page, Login, Registration, Role-Based Dashboard) with instant state updates and client-side validation.
- **Flask** handles business logic, database storage, password hashing, and token verification so sensitive operations never happen in the browser.

---

## 2. Folder & File Breakdown

### `backend/requirements.txt`
Lists the Python packages required by the Flask server:
- **`flask`**: Lightweight Python web framework used to define API routes (`/api/register`, `/api/login`, `/api/me`, `/api/health`).
- **`flask-cors`**: Enables **Cross-Origin Resource Sharing (CORS)**. Because React runs on port `5173` and Flask runs on port `5000`, browsers block requests between different ports unless the backend explicitly allows them via CORS headers.
- **`werkzeug`**: Provides `generate_password_hash` and `check_password_hash` for secure password hashing.

### `backend/app.py`
The entire backend server and database layer:
- **`init_db()`**: Creates the `users` table in `registrations.db` if it doesn't exist, with columns `id`, `name`, `email`, `phone`, `role`, `password_hash`, and `created_at`.
- **`URLSafeTimedSerializer` (`itsdangerous`)**: Generates and verifies signed authentication tokens. When a user logs in or registers, Flask signs their `user_id` and `email` with `SECRET_KEY` and returns a token. On `/api/me`, Flask verifies the signature and checks that the token hasn't expired (`max_age=86400` seconds = 24 hours).

### `backend/registrations.db`
An **SQLite** database file automatically created by `app.py`. It stores registered users locally in a single file without needing a separate database server.

### `frontend/src/App.jsx`
The main React component containing all UI views and API calls:
- **Landing Page (`view === "landing"`)**: Introduces the LMS portal with **Sign In** / **Get Started** buttons and feature cards.
- **Login Screen (`mode === "login"`)**: Collects Email/Username and masked Password, validates non-empty fields, and calls `POST /api/login`.
- **Registration Screen (`mode === "register"`)**: Collects Full Name, Email Address, Phone Number, Password, and Confirm Password. Defaults `role` to `"Student"`. Validates email format, 10–15 digit phone numbers, password length, and password matching, showing errors directly beneath each field.
- **Role-Based Dashboard (`if (user)`)**: Displays the user's role (`Student Dashboard`, `Instructor Dashboard`, or `Admin Dashboard`), profile details, and a **Sign Out** button.
- **Session Persistence (`useEffect`)**: On page load, checks `localStorage.getItem("auth_token")` and calls `GET /api/me` so refreshing the browser keeps the user signed in.

### `frontend/src/index.css`
Defines the clean, responsive light-mode styling:
- Landing page navigation, hero section, and 3-column feature grid.
- Auth card with blue (`#2563eb`) theme for Login and teal (`#00898a`) theme for Registration.
- Field-level error highlights (`.input-error`, `.field-error`) and mobile-responsive breakpoints.

---

## 3. API Endpoints Explained

| Method & Path | Why It Is Used | What It Does |
| :--- | :--- | :--- |
| `GET /api/health` | Health check | Returns `{"status": "ok"}` (`200`) to confirm the Flask server is running. |
| `POST /api/register` | Create new user | Validates `name`, `email`, `phone`, and `password`; hashes the password; inserts the user into SQLite with default role `Student`; returns `201` with a signed `token` and `user` object (or `409` if email already exists). |
| `POST /api/login` | Authenticate user | Looks up the user by `email`, verifies the password against `password_hash` using `check_password_hash`, and returns `200` with a signed `token` and `user` object (or `401` on invalid credentials). |
| `GET /api/me` | Restore session | Reads the `Authorization: Bearer <token>` header, verifies the token signature and expiration, fetches the user from SQLite, and returns `200` with the `user` object (or `401` if invalid/expired). |

---

## 4. Security Practices Used

1. **No Plain-Text Passwords**: Passwords are never stored in plain text. `werkzeug.security.generate_password_hash` hashes them with a salt before saving to `registrations.db`.
2. **Signed Tokens**: `itsdangerous.URLSafeTimedSerializer` prevents clients from forging a `user_id`—any tampered token fails signature verification.
3. **Dual Validation**: Both the React frontend (for instant field-level feedback) and the Flask backend (for security) validate inputs.
