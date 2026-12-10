import { useEffect, useState } from "react";

const API_BASE =
  window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
    ? "http://127.0.0.1:5000/api"
    : "/api";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ROLE_META = {
  Administrator: {
    color: "#2563eb",
    bg: "#eff6ff",
    tagline: "Full System Control, User Governance & Procurement Oversight",
  },
  "Procurement Manager": {
    color: "#7c3aed",
    bg: "#f5f3ff",
    tagline: "Category Strategy, Supplier Performance & PO Approvals",
  },
  "Procurement Officer": {
    color: "#0d9488",
    bg: "#f0fdfa",
    tagline: "Purchase Order Execution, Sourcing & Supplier Coordination",
  },
  "Finance Approver": {
    color: "#d97706",
    bg: "#fffbeb",
    tagline: "Budget Control, Spend Compliance & Invoice Oversight",
  },
  "Data Analyst": {
    color: "#0284c7",
    bg: "#f0f9ff",
    tagline: "Spend Intelligence, Category Trends & Supplier Metrics",
  },
  Auditor: {
    color: "#dc2626",
    bg: "#fef2f2",
    tagline: "Compliance Verification, Maverick Spend & Audit Trail",
  },
};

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
  const [poSupplierId, setPoSupplierId] = useState("");
  const [poDepartmentId, setPoDepartmentId] = useState("");
  const [poStatus, setPoStatus] = useState("Open");
  const [poPromisedDate, setPoPromisedDate] = useState("");
  const [supplierSearch, setSupplierSearch] = useState("");
  const [supplierStatusFilter, setSupplierStatusFilter] = useState("All");
  const [poSearch, setPoSearch] = useState("");
  const [poDeptFilter, setPoDeptFilter] = useState("All");
  const [poStatusFilter, setPoStatusFilter] = useState("All");
  const [adminUsers, setAdminUsers] = useState([]);
  const [adminRoleFilter, setAdminRoleFilter] = useState("All");
  const [adminDomainFilter, setAdminDomainFilter] = useState("All");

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

    fetch(`${API_BASE}/admin/user-analytics`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.users) setAdminUsers(data.users);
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
    const userRole = user.role || "Procurement Officer";
    const maxCat = summary?.category_spend?.length
      ? Math.max(...summary.category_spend.map((c) => c.amount))
      : 1;

    const showKPIs = ["Administrator", "Procurement Manager", "Finance Approver", "Data Analyst", "Auditor"].includes(userRole);
    const showCategorySpend = ["Administrator", "Procurement Manager", "Finance Approver", "Data Analyst"].includes(userRole);
    const showSuppliers = ["Administrator", "Procurement Manager", "Procurement Officer", "Data Analyst", "Auditor"].includes(userRole);
    const showPOs = ["Administrator", "Procurement Manager", "Procurement Officer", "Finance Approver", "Auditor"].includes(userRole);
    const canCreatePO = ["Administrator", "Procurement Manager", "Procurement Officer"].includes(userRole);

    const roleMeta = ROLE_META[userRole] || {
      color: "#2563eb",
      bg: "#eff6ff",
      tagline: "Smart Procurement & Supplier Management",
    };

    return (
      <div className="proc-dashboard" style={{ "--role-accent": roleMeta.color, "--role-bg": roleMeta.bg }}>
        <header className="proc-header proc-header-rich">
          <div>
            <span className="role-badge">{userRole}</span>
            <h1>{userRole} Portal</h1>
            <p className="role-tagline">{roleMeta.tagline}</p>
            <p className="signed-in-text">
              Signed in as <strong>{user.name}</strong> · {user.email}
            </p>
          </div>
          <button type="button" className="nav-btn-outline" onClick={handleLogout}>
            Sign Out
          </button>
        </header>

        {userRole === "Administrator" && (() => {
          const allDomains = [
            ...new Set(
              adminUsers
                .map((u) => (u.email || "").split("@")[1])
                .filter(Boolean)
            ),
          ].sort();

          const filteredUsers = adminUsers.filter((u) => {
            const domain = (u.email || "").split("@")[1] || "";
            const matchRole = adminRoleFilter === "All" || u.role === adminRoleFilter;
            const matchDomain = adminDomainFilter === "All" || domain === adminDomainFilter;
            return matchRole && matchDomain;
          });

          const totalUsers = filteredUsers.length;
          const uniqueEmails = new Set(filteredUsers.map((u) => (u.email || "").toLowerCase())).size;

          const roleList = [
            "Administrator",
            "Procurement Manager",
            "Procurement Officer",
            "Finance Approver",
            "Data Analyst",
            "Auditor",
          ];
          const roleCounts = roleList.map((r) => {
            const count = filteredUsers.filter((u) => u.role === r).length;
            const pct = totalUsers ? Math.round((count / totalUsers) * 100) : 0;
            return { role: r, count, pct };
          });
          const topRoleObj = [...roleCounts].sort((a, b) => b.count - a.count)[0];

          const monthMap = {};
          const dayMap = {};
          const domainMap = {};
          filteredUsers.forEach((u) => {
            const d = u.created_at || "";
            if (d.length >= 7) {
              const m = d.slice(0, 7);
              monthMap[m] = (monthMap[m] || 0) + 1;
            }
            if (d.length >= 10) {
              dayMap[d] = (dayMap[d] || 0) + 1;
            }
            const dom = (u.email || "").split("@")[1] || "unknown";
            domainMap[dom] = (domainMap[dom] || 0) + 1;
          });

          const monthEntries = Object.entries(monthMap).sort((a, b) => b[0].localeCompare(a[0]));
          const topMonth = Object.entries(monthMap).sort((a, b) => b[1] - a[1])[0];
          const dayEntries = Object.entries(dayMap).sort((a, b) => b[0].localeCompare(a[0]));
          const domainEntries = Object.entries(domainMap).sort((a, b) => b[1] - a[1]);
          const maxMonth = monthEntries.length ? Math.max(...monthEntries.map((x) => x[1])) : 1;
          const maxDomain = domainEntries.length ? Math.max(...domainEntries.map((x) => x[1])) : 1;

          return (
            <section className="panel-card">
              <h2>User Registration & Role Analytics (Admin)</h2>

              <div className="po-form-inline" style={{ marginBottom: "18px" }}>
                <div className="field">
                  <label htmlFor="adminRoleFilter">Filter by Role</label>
                  <select
                    id="adminRoleFilter"
                    value={adminRoleFilter}
                    onChange={(e) => setAdminRoleFilter(e.target.value)}
                  >
                    <option value="All">All Roles</option>
                    {roleList.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="adminDomainFilter">Filter by Email Domain</label>
                  <select
                    id="adminDomainFilter"
                    value={adminDomainFilter}
                    onChange={(e) => setAdminDomainFilter(e.target.value)}
                  >
                    <option value="All">All Domains</option>
                    {allDomains.map((d) => (
                      <option key={d} value={d}>@{d}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="kpi-grid" style={{ marginBottom: "20px" }}>
                <div className="kpi-card">
                  <div className="kpi-label">Total Registered Users</div>
                  <div className="kpi-value">{totalUsers}</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">Unique Email Addresses</div>
                  <div className="kpi-value good">{uniqueEmails}</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">Highest Role Count</div>
                  <div className="kpi-value" style={{ fontSize: "1.2rem" }}>
                    {topRoleObj && topRoleObj.count > 0 ? `${topRoleObj.role} (${topRoleObj.count})` : "—"}
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">Top Registration Month</div>
                  <div className="kpi-value" style={{ fontSize: "1.2rem" }}>
                    {topMonth ? `${topMonth[0]} (${topMonth[1]})` : "—"}
                  </div>
                </div>
              </div>

              <div className="proc-grid-2">
                <div>
                  <h3 style={{ fontSize: "0.95rem", marginBottom: "12px", color: "#0f172a" }}>
                    Users by Role (Count & %)
                  </h3>
                  <div className="cat-bar-list">
                    {roleCounts.map((item) => (
                      <div key={item.role}>
                        <div className="cat-bar-header">
                          <span>{item.role}</span>
                          <span>{item.count} ({item.pct}%)</span>
                        </div>
                        <div className="cat-bar-track">
                          <div className="cat-bar-fill" style={{ width: `${item.pct}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 style={{ fontSize: "0.95rem", marginBottom: "12px", color: "#0f172a" }}>
                    Registrations by Email Domain
                  </h3>
                  <div className="cat-bar-list" style={{ marginBottom: "18px" }}>
                    {domainEntries.map(([dom, cnt]) => (
                      <div key={dom}>
                        <div className="cat-bar-header">
                          <span>@{dom}</span>
                          <span>{cnt} users</span>
                        </div>
                        <div className="cat-bar-track">
                          <div className="cat-bar-fill" style={{ width: `${Math.round((cnt / maxDomain) * 100)}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>

                  <h3 style={{ fontSize: "0.95rem", marginBottom: "10px", color: "#0f172a" }}>
                    Registrations by Month & Day
                  </h3>
                  <div className="cat-bar-list">
                    {monthEntries.map(([m, cnt]) => (
                      <div key={m}>
                        <div className="cat-bar-header">
                          <span>Month: {m}</span>
                          <span>{cnt} registrations</span>
                        </div>
                        <div className="cat-bar-track">
                          <div className="cat-bar-fill" style={{ width: `${Math.round((cnt / maxMonth) * 100)}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                  {dayEntries.length > 0 && (
                    <table className="data-table" style={{ marginTop: "12px" }}>
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Registrations</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dayEntries.slice(0, 7).map(([day, cnt]) => (
                          <tr key={day}>
                            <td>{day}</td>
                            <td><strong>{cnt}</strong></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>

              <div style={{ marginTop: "20px" }}>
                <h3 style={{ fontSize: "0.95rem", marginBottom: "10px", color: "#0f172a" }}>
                  Registered Users ({filteredUsers.length})
                </h3>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Registered Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((u) => (
                      <tr key={u.id}>
                        <td>{u.id}</td>
                        <td><strong>{u.name}</strong></td>
                        <td>{u.email}</td>
                        <td><span className="pill pill-ok">{u.role}</span></td>
                        <td>{u.created_at || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })()}

        {showKPIs && (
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
        )}

        {(showCategorySpend || showSuppliers) && (
          <section className="proc-grid-2">
            {showCategorySpend && (
              <div className="panel-card">
                <h2>Spend Analysis by Category</h2>
                <div className="cat-bar-list">
                  {(summary?.category_spend || []).map((item) => (
                    <div key={item.category}>
                      <div className="cat-bar-header">
                        <span>{item.category}</span>
                        <span>{item.amount} POs</span>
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
            )}

            {showSuppliers && (
              <div className="panel-card">
                <h2>Supplier Performance & Compliance</h2>
                <div className="po-form-inline" style={{ marginBottom: "12px" }}>
                  <div className="field" style={{ flex: 1 }}>
                    <label htmlFor="supplierSearch">Search</label>
                    <input
                      id="supplierSearch"
                      type="text"
                      placeholder="Search supplier or category..."
                      value={supplierSearch}
                      onChange={(e) => setSupplierSearch(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="supplierStatusFilter">Status</label>
                    <select
                      id="supplierStatusFilter"
                      value={supplierStatusFilter}
                      onChange={(e) => setSupplierStatusFilter(e.target.value)}
                    >
                      <option value="All">All</option>
                      {[...new Set((summary?.suppliers || []).map((s) => s.SupplierStatus).filter(Boolean))].map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Supplier</th>
                      <th>Category</th>
                      <th>Rating</th>
                      <th>Compliance</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(summary?.suppliers || [])
                      .filter((s) => {
                        const q = supplierSearch.trim().toLowerCase();
                        const matchesQuery =
                          !q ||
                          (s.SupplierName || "").toLowerCase().includes(q) ||
                          (s.SupplierCategory || "").toLowerCase().includes(q);
                        const matchesStatus =
                          supplierStatusFilter === "All" || s.SupplierStatus === supplierStatusFilter;
                        return matchesQuery && matchesStatus;
                      })
                      .slice(0, 6)
                      .map((s) => (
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
            )}
          </section>
        )}

        {showPOs && (
          <section className="panel-card">
            <h2>Purchase Orders & Approvals</h2>
            {canCreatePO && (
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
            )}

            <div className="po-form-inline" style={{ marginBottom: "12px" }}>
              <div className="field" style={{ flex: 1 }}>
                <label htmlFor="poSearch">Search</label>
                <input
                  id="poSearch"
                  type="text"
                  placeholder="Search PO #, supplier, or department..."
                  value={poSearch}
                  onChange={(e) => setPoSearch(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="poDeptFilter">Department</label>
                <select
                  id="poDeptFilter"
                  value={poDeptFilter}
                  onChange={(e) => setPoDeptFilter(e.target.value)}
                >
                  <option value="All">All</option>
                  {(summary?.departments || []).map((d) => (
                    <option key={d.DepartmentID} value={d.DepartmentName}>
                      {d.DepartmentName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="poStatusFilter">Status</label>
                <select
                  id="poStatusFilter"
                  value={poStatusFilter}
                  onChange={(e) => setPoStatusFilter(e.target.value)}
                >
                  <option value="All">All</option>
                  {[...new Set((summary?.purchase_orders || []).map((p) => p.POStatus).filter(Boolean))].map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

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
                {(summary?.purchase_orders || [])
                  .filter((po) => {
                    const q = poSearch.trim().toLowerCase();
                    const matchesQuery =
                      !q ||
                      (po.PONumber || "").toLowerCase().includes(q) ||
                      (po.supplier_name || "").toLowerCase().includes(q) ||
                      (po.department || "").toLowerCase().includes(q);
                    const matchesDept = poDeptFilter === "All" || po.department === poDeptFilter;
                    const matchesStatus = poStatusFilter === "All" || po.POStatus === poStatusFilter;
                    return matchesQuery && matchesDept && matchesStatus;
                  })
                  .slice(0, 10)
                  .map((po) => (
                  <tr key={po.POID}>
                    <td>
                      <strong>{po.PONumber}</strong>
                    </td>
                    <td>{po.supplier_name}</td>
                    <td>{po.department}</td>
                    <td>{po.PODate}</td>
                    <td>
                      <span
                        className={`pill ${
                          po.POStatus === "Closed" || po.POStatus === "Approved"
                            ? "pill-ok"
                            : "pill-warn"
                        }`}
                      >
                        {po.POStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
                      onCopy={(e) => e.preventDefault()}
                      onCut={(e) => e.preventDefault()}
                      onPaste={(e) => e.preventDefault()}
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
                      onCopy={(e) => e.preventDefault()}
                      onCut={(e) => e.preventDefault()}
                      onPaste={(e) => e.preventDefault()}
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
