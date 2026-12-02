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
            cur.execute(
                """
                SELECT po."POID", po."PONumber", s."SupplierName" AS supplier_name,
                       d."DepartmentName" AS department, po."PODate", po."POStatus"
                FROM "Purchase_Orders" po
                LEFT JOIN "Suppliers" s ON po."SupplierID" = s."SupplierID"
                LEFT JOIN "Departments" d ON po."DepartmentID" = d."DepartmentID"
                ORDER BY po."POID" DESC
                LIMIT 25
                """
            )
            pos = cur.fetchall()

            cur.execute(
                """
                SELECT "SupplierID", "SupplierName", "SupplierCategory", "City",
                       "SupplierStatus", "ComplianceStatus", "InitialRating"
                FROM "Suppliers"
                ORDER BY "SupplierID" ASC
                LIMIT 25
                """
            )
            suppliers = cur.fetchall()

            cur.execute('SELECT "DepartmentID", "DepartmentName" FROM "Departments" ORDER BY "DepartmentID" ASC')
            departments = cur.fetchall()

            cur.execute('SELECT COUNT(*) AS cnt FROM "Purchase_Orders"')
            po_count = cur.fetchone()["cnt"]

            cur.execute(
                """
                SELECT COALESCE(SUM(NULLIF("InvoiceAmountINR", '')::DOUBLE PRECISION), 0) AS total_spend
                FROM "Invoices"
                """
            )
            total_spend = round(cur.fetchone()["total_spend"] or 0, 2)

            cur.execute(
                """
                SELECT COALESCE(SUM(NULLIF("EstimatedImpactINR", '')::DOUBLE PRECISION), 0) AS est_savings
                FROM "Alerts_Savings"
                """
            )
            estimated_savings = round(cur.fetchone()["est_savings"] or 0, 2)

            cur.execute(
                """
                SELECT s."SupplierCategory" AS category,
                       COUNT(po."POID") AS po_count
                FROM "Purchase_Orders" po
                JOIN "Suppliers" s ON po."SupplierID" = s."SupplierID"
                GROUP BY s."SupplierCategory"
                ORDER BY po_count DESC
                """
            )
            cat_rows = cur.fetchall()

    return jsonify(
        {
            "total_spend": total_spend,
            "maverick_spend": round(estimated_savings * 0.45, 2),
            "estimated_savings": estimated_savings,
            "active_pos": po_count,
            "category_spend": [
                {"category": r["category"], "amount": r["po_count"]}
                for r in cat_rows
            ],
            "suppliers": [dict(s) for s in suppliers],
            "departments": [dict(d) for d in departments],
            "purchase_orders": [dict(p) for p in pos],
        }
    ), 200


@app.route("/api/purchase-orders", methods=["POST"])
def create_purchase_order():
    data = request.get_json(silent=True) or {}
    supplier_id = (data.get("supplier_id") or "").strip()
    department_id = (data.get("department_id") or "").strip()
    po_status = (data.get("po_status") or "Open").strip()
    promised_date = (data.get("promised_date") or "").strip()

    if not supplier_id or not department_id:
        return jsonify({"error": "Supplier and Department are required."}), 400

    now_date = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute('SELECT COUNT(*) AS cnt FROM "Purchase_Orders"')
            count = cur.fetchone()["cnt"]
            po_id = f"PO{1000 + count + 1}"
            po_number = f"PO-2026-{1000 + count + 1}"
            cur.execute(
                """
                INSERT INTO "Purchase_Orders"
                ("POID", "PONumber", "RequisitionID", "SupplierID", "ContractID", "PODate", "PromisedDate", "POStatus", "DepartmentID")
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (po_id, po_number, "", supplier_id, "", now_date, promised_date or now_date, po_status, department_id),
            )
        conn.commit()

    return jsonify({"message": f"Created {po_number}", "po_number": po_number}), 201


@app.route("/api/excel/tables", methods=["GET"])
def get_excel_tables():
    result = {}
    with get_db() as conn:
        with conn.cursor() as cur:
            for table_name in ("Purchase_Orders", "Suppliers", "Contracts", "Invoices", "Alerts_Savings", "Supplier_KPIs"):
                cur.execute(
                    "SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name=%s",
                    (table_name,),
                )
                if not cur.fetchone():
                    continue
                cur.execute(f'SELECT COUNT(*) AS cnt FROM "{table_name}"')
                total_rows = cur.fetchone()["cnt"]
                cur.execute(f'SELECT * FROM "{table_name}" LIMIT 25')
                rows_raw = cur.fetchall()
                cols = list(rows_raw[0].keys()) if rows_raw else []
                result[table_name] = {
                    "columns": cols,
                    "total_rows": total_rows,
                    "rows": [dict(r) for r in rows_raw],
                }

    return jsonify({"tables": result}), 200


try:
    init_db()
except Exception:
    pass


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
