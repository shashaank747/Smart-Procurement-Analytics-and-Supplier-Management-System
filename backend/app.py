import os
import re
import sqlite3
from datetime import datetime, timezone
from flask import Flask, request, jsonify
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash
from itsdangerous import URLSafeTimedSerializer, BadSignature, SignatureExpired

app = Flask(__name__)
app.config["SECRET_KEY"] = os.environ.get("SECRET_KEY", "dev-secret-key-change-in-prod")
CORS(app, resources={r"/api/*": {"origins": "*"}})

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "procurement.db")
serializer = URLSafeTimedSerializer(app.config["SECRET_KEY"])


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    with get_db() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                phone TEXT DEFAULT '',
                role TEXT DEFAULT 'Student',
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        cols = [row["name"] for row in conn.execute("PRAGMA table_info(users)").fetchall()]
        if "phone" not in cols:
            conn.execute("ALTER TABLE users ADD COLUMN phone TEXT DEFAULT ''")
        if "role" not in cols:
            conn.execute("ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'Student'")

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS suppliers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                delivery_score INTEGER NOT NULL,
                quality_score INTEGER NOT NULL,
                compliance_score INTEGER NOT NULL,
                contract_status TEXT NOT NULL
            )
            """
        )

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS purchase_orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                po_number TEXT UNIQUE NOT NULL,
                supplier_name TEXT NOT NULL,
                category TEXT NOT NULL,
                amount REAL NOT NULL,
                on_contract INTEGER NOT NULL DEFAULT 1,
                status TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )

        if conn.execute("SELECT COUNT(*) FROM suppliers").fetchone()[0] == 0:
            conn.executemany(
                "INSERT INTO suppliers (name, category, delivery_score, quality_score, compliance_score, contract_status) VALUES (?, ?, ?, ?, ?, ?)",
                [
                    ("Apex Industrial", "Raw Materials", 94, 96, 98, "Active"),
                    ("Nova Logistics", "Logistics", 88, 91, 95, "Active"),
                    ("Vertex Tech Supply", "IT & Hardware", 92, 89, 90, "Active"),
                    ("Metro Office Co", "Office Supplies", 76, 82, 74, "Review"),
                ],
            )

        if conn.execute("SELECT COUNT(*) FROM purchase_orders").fetchone()[0] == 0:
            now = datetime.now(timezone.utc).isoformat()
            conn.executemany(
                "INSERT INTO purchase_orders (po_number, supplier_name, category, amount, on_contract, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                [
                    ("PO-2026-101", "Apex Industrial", "Raw Materials", 48500, 1, "Delivered", now),
                    ("PO-2026-102", "Nova Logistics", "Logistics", 19200, 1, "In Transit", now),
                    ("PO-2026-103", "Metro Office Co", "Office Supplies", 8400, 0, "Flagged (Maverick)", now),
                    ("PO-2026-104", "Vertex Tech Supply", "IT & Hardware", 32000, 1, "Approved", now),
                    ("PO-2026-105", "Off-Catalog Vendor", "IT & Hardware", 11500, 0, "Flagged (Maverick)", now),
                ],
            )
        conn.commit()


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "ok"}), 200


@app.route("/api/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    phone = (data.get("phone") or "").strip()
    role = (data.get("role") or "Student").strip() or "Student"
    password = data.get("password") or ""

    if not name or not email or not phone or not password:
        return jsonify({"error": "Full Name, Email, Phone, and Password are required."}), 400
    if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
        return jsonify({"error": "Please enter a valid email address.", "field": "email"}), 400
    digits_only = re.sub(r"\D", "", phone)
    if len(digits_only) < 10 or len(digits_only) > 15:
        return jsonify({"error": "Phone number must be 10 to 15 digits.", "field": "phone"}), 400
    if len(password) < 6:
        return jsonify({"error": "Password must be at least 6 characters.", "field": "password"}), 400

    password_hash = generate_password_hash(password)
    created_at = datetime.now(timezone.utc).isoformat()

    try:
        with get_db() as conn:
            cursor = conn.execute(
                "INSERT INTO users (name, email, phone, role, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                (name, email, phone, role, password_hash, created_at),
            )
            conn.commit()
            user_id = cursor.lastrowid
    except sqlite3.IntegrityError:
        return jsonify({"error": "An account with this email already exists."}), 409

    token = serializer.dumps({"user_id": user_id, "email": email})
    return (
        jsonify(
            {
                "message": "Registration successful.",
                "token": token,
                "user": {"id": user_id, "name": name, "email": email, "phone": phone, "role": role},
            }
        ),
        201,
    )


@app.route("/api/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not email or not password:
        return jsonify({"error": "Email and password are required."}), 400

    with get_db() as conn:
        user = conn.execute(
            "SELECT id, name, email, phone, role, password_hash FROM users WHERE email = ?",
            (email,),
        ).fetchone()

    if not user or not check_password_hash(user["password_hash"], password):
        return jsonify({"error": "Invalid email or password."}), 401

    token = serializer.dumps({"user_id": user["id"], "email": user["email"]})
    return (
        jsonify(
            {
                "message": "Login successful.",
                "token": token,
                "user": {
                    "id": user["id"],
                    "name": user["name"],
                    "email": user["email"],
                    "phone": user["phone"],
                    "role": user["role"] or "Student",
                },
            }
        ),
        200,
    )


@app.route("/api/me", methods=["GET"])
def me():
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        return jsonify({"error": "Missing or invalid authorization header."}), 401

    token = auth_header.split(" ", 1)[1].strip()
    try:
        payload = serializer.loads(token, max_age=86400)
    except (BadSignature, SignatureExpired):
        return jsonify({"error": "Invalid or expired token."}), 401

    with get_db() as conn:
        user = conn.execute(
            "SELECT id, name, email, phone, role, created_at FROM users WHERE id = ?",
            (payload["user_id"],),
        ).fetchone()

    if not user:
        return jsonify({"error": "User not found."}), 404

    return jsonify(
        {
            "user": {
                "id": user["id"],
                "name": user["name"],
                "email": user["email"],
                "phone": user["phone"],
                "role": user["role"] or "Student",
                "created_at": user["created_at"],
            }
        }
    ), 200


@app.route("/api/procurement/summary", methods=["GET"])
def procurement_summary():
    with get_db() as conn:
        pos = conn.execute("SELECT * FROM purchase_orders ORDER BY id DESC").fetchall()
        suppliers = conn.execute("SELECT * FROM suppliers ORDER BY id ASC").fetchall()

    total_spend = sum(p["amount"] for p in pos)
    maverick_spend = sum(p["amount"] for p in pos if p["on_contract"] == 0)
    estimated_savings = round(maverick_spend * 0.18 + total_spend * 0.04, 2)

    category_totals = {}
    for p in pos:
        category_totals[p["category"]] = category_totals.get(p["category"], 0) + p["amount"]

    return jsonify(
        {
            "total_spend": total_spend,
            "maverick_spend": maverick_spend,
            "estimated_savings": estimated_savings,
            "active_pos": len(pos),
            "category_spend": [
                {"category": k, "amount": v} for k, v in category_totals.items()
            ],
            "suppliers": [dict(s) for s in suppliers],
            "purchase_orders": [dict(p) for p in pos],
        }
    ), 200


@app.route("/api/purchase-orders", methods=["POST"])
def create_purchase_order():
    data = request.get_json(silent=True) or {}
    supplier_name = (data.get("supplier_name") or "").strip()
    category = (data.get("category") or "").strip()
    amount = data.get("amount")
    on_contract = 1 if data.get("on_contract", True) else 0

    if not supplier_name or not category or amount is None:
        return jsonify({"error": "Supplier, category, and amount are required."}), 400

    try:
        amount_val = float(amount)
        if amount_val <= 0:
            raise ValueError()
    except (TypeError, ValueError):
        return jsonify({"error": "Amount must be a positive number."}), 400

    now = datetime.now(timezone.utc).isoformat()
    with get_db() as conn:
        count = conn.execute("SELECT COUNT(*) FROM purchase_orders").fetchone()[0]
        po_number = f"PO-2026-{101 + count}"
        status = "Approved" if on_contract else "Flagged (Maverick)"
        conn.execute(
            "INSERT INTO purchase_orders (po_number, supplier_name, category, amount, on_contract, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (po_number, supplier_name, category, amount_val, on_contract, status, now),
        )
        conn.commit()

    return jsonify({"message": f"Created {po_number}", "po_number": po_number}), 201


@app.route("/api/excel/tables", methods=["GET"])
def get_excel_tables():
    result = {}
    with get_db() as conn:
        for table_name in ("Fact_Sales", "Dim_Products"):
            exists = conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table' AND name=?",
                (table_name,),
            ).fetchone()
            if not exists:
                continue
            total_rows = conn.execute(f'SELECT COUNT(*) FROM "{table_name}"').fetchone()[0]
            rows_raw = conn.execute(f'SELECT * FROM "{table_name}" LIMIT 50').fetchall()
            cols = [d[0] for d in conn.execute(f'SELECT * FROM "{table_name}" LIMIT 1').description]
            result[table_name] = {
                "columns": cols,
                "total_rows": total_rows,
                "rows": [dict(r) for r in rows_raw],
            }

    return jsonify({"tables": result}), 200


if __name__ == "__main__":
    init_db()
    app.run(host="127.0.0.1", port=5000, debug=True)
