import { useEffect, useState } from "react";

const API_BASE =
  window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
    ? "http://127.0.0.1:5000/api"
    : "/api";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function App() {
  const [view, setView] = useState("landing");
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState("Procurement Officer");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [success, setSuccess] = useState("");
  const [user, setUser] = useState(null);

  const [summary, setSummary] = useState(null);
  const [excelTables, setExcelTables] = useState(null);
  const [activeTable, setActiveTable] = useState("Purchase_Orders");
  const [poSupplierId, setPoSupplierId] = useState("");
  const [poDepartmentId, setPoDepartmentId] = useState("");
  const [poStatus, setPoStatus] = useState("Open");
  const [poPromisedDate, setPoPromisedDate] = useState("");

  const loadSummary = () => {
    fetch(`${API_BASE}/procurement/summary`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setSummary(data);
          if (data.suppliers?.length && !poSupplierId) {
            setPoSupplierId(data.suppliers[0].SupplierID);
          }
          if (data.departments?.length && !poDepartmentId) {
            setPoDepartmentId(data.departments[0].DepartmentID);
          }
        }
      })
      .catch(() => {});

    fetch(`${API_BASE}/excel/tables`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.tables) setExcelTables(data.tables);
      })
      .catch(() => {});
  };

  useEffect(() => {
    const token = localStorage.getItem("auth_token");
    if (!token) return;

    fetch(`${API_BASE}/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        setUser(data.user);
        loadSummary();
      })
      .catch(() => localStorage.removeItem("auth_token"));
  }, []);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError("");
    setFieldErrors({});
    setSuccess("");
  };

  const validateForm = () => {
    const errs = {};

    if (mode === "login") {
      if (!email.trim()) errs.email = "Email / Username is required.";
      if (!password) errs.password = "Password is required.";
    } else {
      if (!name.trim()) errs.name = "Full Name is required.";
      if (!email.trim()) {
        errs.email = "Email Address is required.";
      } else if (!EMAIL_REGEX.test(email.trim())) {
        errs.email = "Enter a valid email address.";
      }
      const digits = phone.replace(/\D/g, "");
      if (!phone.trim()) {
        errs.phone = "Phone Number is required.";
      } else if (digits.length !== 10) {
        errs.phone = "Phone number must be exactly 10 digits.";
      }
      if (!password) {
        errs.password = "Password is required.";
      } else if (password.length < 6) {
        errs.password = "Minimum 6 characters.";
      }
      if (!confirmPassword) {
        errs.confirmPassword = "Confirm your password.";
      } else if (password !== confirmPassword) {
        errs.confirmPassword = "Passwords do not match.";
      }
    }

    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!validateForm()) return;

    setLoading(true);
    const endpoint = mode === "login" ? "/login" : "/register";
    const payload =
      mode === "login"
        ? { email: email.trim(), password }
        : { name: name.trim(), email: email.trim(), phone: phone.trim(), role, password };

    try {
      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const text = await res.text();
      let data = {};
      try {
        data = JSON.parse(text);
      } catch {
        setError(`Backend returned ${res.status} (non-JSON). Check Vercel logs & DATABASE_URL.`);
        return;
      }

      if (!res.ok) {
        if (data.field) {
          setFieldErrors({ [data.field]: data.error });
        } else {
          setError(data.error || "Invalid email or password.");
        }
        return;
      }

      localStorage.setItem("auth_token", data.token);
      setUser(data.user);
      setSuccess(data.message);
      setPassword("");
      setConfirmPassword("");
      setFieldErrors({});
      loadSummary();
    } catch {
      setError("Unable to reach the Flask backend. Is it running on port 5000?");
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePO = async (e) => {
    e.preventDefault();
    if (!poSupplierId || !poDepartmentId) return;

    const res = await fetch(`${API_BASE}/purchase-orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        supplier_id: poSupplierId,
        department_id: poDepartmentId,
        po_status: poStatus,
        promised_date: poPromisedDate,
      }),
    });

    if (res.ok) {
      setPoPromisedDate("");
      loadSummary();
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("auth_token");
    setUser(null);
    setSummary(null);
    setEmail("");
    setPassword("");
    setConfirmPassword("");
    setName("");
    setPhone("");
    setSuccess("");
    setError("");
    setFieldErrors({});
    setView("landing");
  };

  if (user) {
    const maxCat = summary?.category_spend?.length
      ? Math.max(...summary.category_spend.map((c) => c.amount))
      : 1;

    return (
      <div className="proc-dashboard">
        <header className="proc-header">
          <div>
            <h1>Smart Procurement Analytics & Supplier Management</h1>
            <p>
              Signed in as <strong>{user.name}</strong> ({user.role || "Procurement Analyst"})
            </p>
          </div>
          <button type="button" className="nav-btn-outline" onClick={handleLogout}>
            Sign Out
          </button>
        </header>

        <section className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">Total Spend</div>
            <div className="kpi-value">
              ₹{(summary?.total_spend || 0).toLocaleString("en-IN")}
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Maverick (Off-Contract)</div>
            <div className="kpi-value warn">
              ₹{(summary?.maverick_spend || 0).toLocaleString("en-IN")}
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Savings Opportunity</div>
            <div className="kpi-value good">
              ₹{(summary?.estimated_savings || 0).toLocaleString("en-IN")}
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Purchase Orders</div>
            <div className="kpi-value">{summary?.active_pos || 0}</div>
          </div>
        </section>

        <section className="proc-grid-2">
          <div className="panel-card">
            <h2>Spend Analysis by Category</h2>
            <div className="cat-bar-list">
              {(summary?.category_spend || []).map((item) => (
                <div key={item.category}>
                  <div className="cat-bar-header">
                    <span>{item.category}</span>
                    <span>₹{item.amount.toLocaleString("en-IN")}</span>
                  </div>
                  <div className="cat-bar-track">
                    <div
                      className="cat-bar-fill"
                      style={{ width: `${Math.round((item.amount / maxCat) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="panel-card">
            <h2>Supplier Performance Scorecard</h2>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Supplier</th>
                  <th>Delivery</th>
                  <th>Quality</th>
                  <th>Compliance</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {(summary?.suppliers || []).slice(0, 8).map((s) => (
                  <tr key={s.SupplierID}>
                    <td>
                      <strong>{s.SupplierName}</strong>
                    </td>
                    <td>{s.SupplierCategory}</td>
                    <td>{s.InitialRating}</td>
                    <td>{s.ComplianceStatus}</td>
                    <td>
                      <span
                        className={`pill ${
                          s.SupplierStatus === "Active" ? "pill-ok" : "pill-warn"
                        }`}
                      >
                        {s.SupplierStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel-card">
          <h2>Purchase Orders & Maverick Buying Tracker</h2>
          <form className="po-form-inline" onSubmit={handleCreatePO}>
            <div className="field">
              <label htmlFor="poSupplier">Supplier</label>
              <select
                id="poSupplier"
                value={poSupplierId}
                onChange={(e) => setPoSupplierId(e.target.value)}
                required
              >
                {(summary?.suppliers || []).map((s) => (
                  <option key={s.SupplierID} value={s.SupplierID}>
                    {s.SupplierName}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="poDept">Department</label>
              <select
                id="poDept"
                value={poDepartmentId}
                onChange={(e) => setPoDepartmentId(e.target.value)}
                required
              >
                {(summary?.departments || []).map((d) => (
                  <option key={d.DepartmentID} value={d.DepartmentID}>
                    {d.DepartmentName}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="poDate">Promised Date</label>
              <input
                id="poDate"
                type="date"
                value={poPromisedDate}
                onChange={(e) => setPoPromisedDate(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="poStatus">Status</label>
              <select
                id="poStatus"
                value={poStatus}
                onChange={(e) => setPoStatus(e.target.value)}
              >
                <option value="Open">Open</option>
                <option value="Approved">Approved</option>
                <option value="Closed">Closed</option>
              </select>
            </div>
            <button type="submit" className="nav-btn-primary" style={{ height: "42px" }}>
              + Add PO
            </button>
          </form>

          <table className="data-table">
            <thead>
              <tr>
                <th>PO #</th>
                <th>Supplier</th>
                <th>Department</th>
                <th>PO Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {(summary?.purchase_orders || []).slice(0, 12).map((po) => (
                <tr key={po.POID}>
                  <td>
                    <strong>{po.PONumber}</strong>
                  </td>
                  <td>{po.supplier_name}</td>
                  <td>{po.department}</td>
                  <td>{po.PODate}</td>
                  <td>
                    <span
                      className={`pill ${po.POStatus === "Closed" || po.POStatus === "Approved" ? "pill-ok" : "pill-warn"}`}
                    >
                      {po.POStatus}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {excelTables && (
          <section className="panel-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem", marginBottom: "1rem" }}>
              <h2 style={{ margin: 0 }}>Excel Dataset: PowerBI_Dashboard_Dataset.xlsx</h2>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                {Object.keys(excelTables).map((tName) => (
                  <button
                    key={tName}
                    type="button"
                    className={activeTable === tName ? "nav-btn-primary" : "nav-btn-outline"}
                    onClick={() => setActiveTable(tName)}
                  >
                    {tName} ({excelTables[tName].total_rows})
                  </button>
                ))}
              </div>
            </div>

            {excelTables[activeTable] && (
              <div style={{ overflowX: "auto" }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      {excelTables[activeTable].columns.slice(0, 8).map((col) => (
                        <th key={col}>{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {excelTables[activeTable].rows.slice(0, 15).map((row, idx) => (
                      <tr key={idx}>
                        {excelTables[activeTable].columns.slice(0, 8).map((col) => (
                          <td key={col}>{String(row[col] ?? "")}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </div>
    );
  }

  if (view === "landing") {
    return (
      <div className="landing-page">
        <nav className="landing-nav">
          <div className="landing-brand">
            <div className="landing-brand-dot" />
            <span>ProcureIQ</span>
          </div>
          <div className="landing-nav-actions">
            <button
              type="button"
              className="nav-btn-outline"
              onClick={() => {
                switchMode("login");
                setView("auth");
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              className="nav-btn-primary"
              onClick={() => {
                switchMode("register");
                setView("auth");
              }}
            >
              Get Started
            </button>
          </div>
        </nav>

        <section className="landing-hero">
          <span className="landing-badge">Smart Procurement Intelligence</span>
          <h1>Cost Optimization & Supplier Performance Analytics</h1>
          <p>
            Analyze historical purchasing data, detect maverick off-contract
            buying, score suppliers on delivery and quality, and manage purchase
            orders in one unified Flask + React platform.
          </p>
          <div className="landing-cta-group">
            <button
              type="button"
              className="cta-blue"
              onClick={() => {
                switchMode("login");
                setView("auth");
              }}
            >
              Login to Workspace
            </button>
            <button
              type="button"
              className="cta-teal"
              onClick={() => {
                switchMode("register");
                setView("auth");
              }}
            >
              Create Account
            </button>
          </div>
        </section>

        <section className="landing-features">
          <div className="feature-card">
            <h3>Spend & Maverick Analysis</h3>
            <p>
              Uncover spend patterns, price variations, and off-contract
              purchasing to capture hidden cost savings.
            </p>
          </div>
          <div className="feature-card">
            <h3>Supplier Scorecards</h3>
            <p>
              Evaluate suppliers across delivery reliability, quality metrics,
              and contract compliance.
            </p>
          </div>
          <div className="feature-card">
            <h3>Purchase Order Tracking</h3>
            <p>
              Maintain procurement records, track active POs, and monitor
              real-time dashboards powered by Flask & SQLite.
            </p>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className={`portal-container ${mode === "register" ? "register-mode" : ""}`}>
      <button
        type="button"
        className="back-home-btn"
        onClick={() => setView("landing")}
      >
        ← Back to Home
      </button>
      <div className="auth-card">
        <div
          className={`card-banner ${
            mode === "login" ? "login-banner" : "register-banner"
          }`}
        >
          <div
            className={`banner-circle ${
              mode === "login" ? "login-circle" : "register-circle"
            }`}
          />
          <div className="banner-text">
            <h1>
              {mode === "login" ? "Welcome back!" : "Create your account"}
            </h1>
            <p>
              {mode === "login"
                ? "Sign in to your Procurement Analytics workspace"
                : "Enter your details to access ProcureIQ"}
            </p>
          </div>
        </div>

        <div className="card-body">
          <form className="form" onSubmit={handleSubmit} noValidate>
            {mode === "login" ? (
              <>
                <div className="field">
                  <label htmlFor="email">Email / Username</label>
                  <input
                    id="email"
                    type="email"
                    className={fieldErrors.email ? "input-error" : ""}
                    placeholder="Enter your email or username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  {fieldErrors.email && (
                    <span className="field-error">{fieldErrors.email}</span>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="password">Password</label>
                  <input
                    id="password"
                    type="password"
                    className={fieldErrors.password ? "input-error" : ""}
                    placeholder="••••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  {fieldErrors.password && (
                    <span className="field-error">{fieldErrors.password}</span>
                  )}
                </div>

                <div className="options-row">
                  <label className="remember-label">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                    />
                    Remember me
                  </label>
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() =>
                      setError("Password reset is not configured in local dev.")
                    }
                  >
                    Forgot password?
                  </button>
                </div>

                <button
                  className="submit-btn login-btn"
                  type="submit"
                  disabled={loading}
                >
                  {loading ? "Signing in..." : "Login"}
                </button>
              </>
            ) : (
              <>
                <div className="field">
                  <label htmlFor="name">Full Name</label>
                  <input
                    id="name"
                    type="text"
                    className={fieldErrors.name ? "input-error" : ""}
                    placeholder="Enter your full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                  {fieldErrors.name && (
                    <span className="field-error">{fieldErrors.name}</span>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="email">Email Address</label>
                  <input
                    id="email"
                    type="email"
                    className={fieldErrors.email ? "input-error" : ""}
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  {fieldErrors.email && (
                    <span className="field-error">{fieldErrors.email}</span>
                  )}
                </div>

                <div className="form-row-2">
                  <div className="field">
                    <label htmlFor="phone">Phone Number</label>
                    <input
                      id="phone"
                      type="tel"
                      maxLength={10}
                      className={fieldErrors.phone ? "input-error" : ""}
                      placeholder="10-digit phone number"
                      value={phone}
                      onChange={(e) =>
                        setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                      }
                    />
                    {fieldErrors.phone && (
                      <span className="field-error">{fieldErrors.phone}</span>
                    )}
                  </div>

                  <div className="field">
                    <label htmlFor="role">Role</label>
                    <select
                      id="role"
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                    >
                      <option value="Administrator">Administrator</option>
                      <option value="Procurement Manager">Procurement Manager</option>
                      <option value="Procurement Officer">Procurement Officer</option>
                      <option value="Finance Approver">Finance Approver</option>
                      <option value="Data Analyst">Data Analyst</option>
                      <option value="Auditor">Auditor</option>
                    </select>
                  </div>
                </div>

                <div className="form-row-2">
                  <div className="field">
                    <label htmlFor="password">Password</label>
                    <input
                      id="password"
                      type="password"
                      className={fieldErrors.password ? "input-error" : ""}
                      placeholder="Create password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    {fieldErrors.password && (
                      <span className="field-error">{fieldErrors.password}</span>
                    )}
                  </div>

                  <div className="field">
                    <label htmlFor="confirmPassword">Confirm Password</label>
                    <input
                      id="confirmPassword"
                      type="password"
                      className={fieldErrors.confirmPassword ? "input-error" : ""}
                      placeholder="Re-enter password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                    />
                    {fieldErrors.confirmPassword && (
                      <span className="field-error">
                        {fieldErrors.confirmPassword}
                      </span>
                    )}
                  </div>
                </div>

                <button
                  className="submit-btn register-btn"
                  type="submit"
                  disabled={loading}
                >
                  {loading ? "Creating account..." : "Create Account"}
                </button>
              </>
            )}
          </form>

          <div className={`switch-footer ${mode === "register" ? "teal" : ""}`}>
            {mode === "login" ? (
              <button
                type="button"
                className="link-btn"
                onClick={() => switchMode("register")}
              >
                New here? Create an account
              </button>
            ) : (
              <button
                type="button"
                className="link-btn teal"
                onClick={() => switchMode("login")}
              >
                Already have an account? Sign in
              </button>
            )}
          </div>

          {error && <p className="error-text">{error}</p>}
        </div>
      </div>
    </div>
  );
}
