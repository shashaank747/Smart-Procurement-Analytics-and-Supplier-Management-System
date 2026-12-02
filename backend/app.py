import os
import re
from datetime import datetime, timezone
try:
    from dotenv import load_dotenv
    load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"))
except ImportError:
    pass
import psycopg2
from psycopg2.extras import RealDictCursor
from flask import Flask, request, jsonify
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash
from itsdangerous import URLSafeTimedSerializer, BadSignature, SignatureExpired

app = Flask(__name__)
app.config["SECRET_KEY"] = os.environ.get("SECRET_KEY", "dev-secret-key-change-in-prod")
CORS(app, resources={r"/api/*": {"origins": "*"}})

serializer = URLSafeTimedSerializer(app.config["SECRET_KEY"])


def get_db():
    return psycopg2.connect(os.environ["DATABASE_URL"], cursor_factory=RealDictCursor)


def init_db():
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id SERIAL PRIMARY KEY,
                    name TEXT NOT NULL,
                    email TEXT UNIQUE NOT NULL,
                    phone TEXT DEFAULT '',
                    role TEXT DEFAULT 'Student',
                    password_hash TEXT NOT NULL,
                    created_at TEXT NOT NULL
                )
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS suppliers (
                    id SERIAL PRIMARY KEY,
                    name TEXT NOT NULL,
                    category TEXT NOT NULL,
                    delivery_score INTEGER NOT NULL,
                    quality_score INTEGER NOT NULL,
                    compliance_score INTEGER NOT NULL,
                    contract_status TEXT NOT NULL
                )
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS purchase_orders (
                    id SERIAL PRIMARY KEY,
                    po_number TEXT UNIQUE NOT NULL,
                    supplier_name TEXT NOT NULL,
                    category TEXT NOT NULL,
                    amount DOUBLE PRECISION NOT NULL,
                    on_contract INTEGER NOT NULL DEFAULT 1,
                    status TEXT NOT NULL,
                    created_at TEXT NOT NULL
                )
                """
            )
            cur.execute(
                """
                INSERT INTO users (name, email, phone, role, password_hash, created_at)
                VALUES (%s, %s, %s, %s, %s, %s)
                ON CONFLICT (email) DO UPDATE SET
                    name = EXCLUDED.name,
                    role = EXCLUDED.role
                """,
                (
                    "Admin User",
                    "admin@demo.in",
                    "0000000000",
                    "Administrator",
                    generate_password_hash("admin123"),
                    datetime.now(timezone.utc).isoformat(),
                ),
            )
        conn.commit()


@app.errorhandler(Exception)
def handle_exception(e):
    return jsonify({"error": f"Server error: {type(e).__name__}: {str(e)}"}), 500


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
            with conn.cursor() as cur:
                cur.execute(
                    "INSERT INTO users (name, email, phone, role, password_hash, created_at) VALUES (%s, %s, %s, %s, %s, %s) RETURNING id",
                    (name, email, phone, role, password_hash, created_at),
                )
                user_id = cur.fetchone()["id"]
            conn.commit()
    except psycopg2.IntegrityError:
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
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, name, email, phone, role, password_hash FROM users WHERE email = %s",
                (email,),
            )
            user = cur.fetchone()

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
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, name, email, phone, role, created_at FROM users WHERE id = %s",
                (payload["user_id"],),
            )
            user = cur.fetchone()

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
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM purchase_orders ORDER BY id DESC")
            pos = cur.fetchall()
            cur.execute("SELECT * FROM suppliers ORDER BY id ASC")
            suppliers = cur.fetchall()

            cur.execute(
                """
                SELECT
                    COALESCE(SUM(NULLIF("Cost", '')::DOUBLE PRECISION), 0) AS total_cost,
                    COALESCE(SUM(NULLIF("Sales", '')::DOUBLE PRECISION), 0) AS total_sales,
                    COALESCE(SUM(NULLIF("Profit", '')::DOUBLE PRECISION), 0) AS total_profit,
                    COUNT(*) AS order_count
                FROM "Fact_Sales"
                """
            )
            fact_stats = cur.fetchone()

            cur.execute(
                """
                SELECT p."Category" AS category,
                       COALESCE(SUM(NULLIF(f."Cost", '')::DOUBLE PRECISION), 0) AS amount
                FROM "Fact_Sales" f
                JOIN "Dim_Products" p ON f."Product_ID" = p."Product_ID"
                GROUP BY p."Category"
                ORDER BY amount DESC
                """
            )
            cat_rows = cur.fetchall()

    po_spend = sum(p["amount"] for p in pos)
    total_spend = round((fact_stats["total_cost"] or 0) + po_spend, 2)
    maverick_spend = sum(p["amount"] for p in pos if p["on_contract"] == 0)
    estimated_savings = round((fact_stats["total_profit"] or 0) * 0.05 + maverick_spend * 0.18, 2)

    return jsonify(
        {
            "total_spend": total_spend,
            "maverick_spend": maverick_spend,
            "estimated_savings": estimated_savings,
            "active_pos": (fact_stats["order_count"] or 0) + len(pos),
            "category_spend": [
                {"category": r["category"], "amount": round(r["amount"], 2)}
                for r in cat_rows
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
        with conn.cursor() as cur:
            cur.execute("SELECT COUNT(*) AS cnt FROM purchase_orders")
            count = cur.fetchone()["cnt"]
            po_number = f"PO-2026-{101 + count}"
            status = "Approved" if on_contract else "Flagged (Maverick)"
            cur.execute(
                "INSERT INTO purchase_orders (po_number, supplier_name, category, amount, on_contract, status, created_at) VALUES (%s, %s, %s, %s, %s, %s, %s)",
                (po_number, supplier_name, category, amount_val, on_contract, status, now),
            )
        conn.commit()

    return jsonify({"message": f"Created {po_number}", "po_number": po_number}), 201


@app.route("/api/excel/tables", methods=["GET"])
def get_excel_tables():
    result = {}
    with get_db() as conn:
        with conn.cursor() as cur:
            for table_name in ("Fact_Sales", "Dim_Products"):
                cur.execute(
                    "SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name=%s",
                    (table_name,),
                )
                if not cur.fetchone():
                    continue
                cur.execute(f'SELECT COUNT(*) AS cnt FROM "{table_name}"')
                total_rows = cur.fetchone()["cnt"]
                cur.execute(f'SELECT * FROM "{table_name}" LIMIT 50')
                rows_raw = cur.fetchall()
                cols = list(rows_raw[0].keys()) if rows_raw else []
                result[table_name] = {
                    "columns": cols,
                    "total_rows": total_rows,
                    "rows": [dict(r) for r in rows_raw],
                }

    return jsonify({"tables": result}), 200


if __name__ == "__main__":
    init_db()
    app.run(host="127.0.0.1", port=5000, debug=True)
