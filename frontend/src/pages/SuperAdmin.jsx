// UNIFIX – SuperAdmin.jsx
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiAllIssues, apiDeleteIssue, apiAllUsers, apiApproveUser, apiDeleteUser, apiMeta, apiAddDept, apiDeleteDept, apiAddCategory, apiAnalytics, apiUpdateIssue, apiListDepts, clearAuth, getUser, getMediaUrl } from '../api';
import NotificationBell from '../components/NotificationBell';
import { Spinner, EmptyState, Modal } from '../components/Toast';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:5000';

export default function SuperAdmin() {
  const [view, setView]         = useState('overview');
  const [issues, setIssues]     = useState([]);
  const [users, setUsers]       = useState([]);
  const [depts, setDepts]       = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading]   = useState(false);
  const [selected, setSelected] = useState(null);
  const [selectedUser, setSelectedUser] = useState(null);
  const [modal, setModal]       = useState(false);
  const [userModal, setUserModal] = useState(false);
  const [deptModal, setDeptModal] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [deptForm, setDeptForm] = useState({ name: '', email: '', password: '' });
  const [deptEditForm, setDeptEditForm] = useState({
    name: '',
    email: '',
    sla_high: 24,
    sla_medium: 48,
    sla_low: 72,
    password: '',
  });
  const [catForm, setCatForm]   = useState({ name: '', department_id: '' });
  const [updateForm, setUpdateForm] = useState({ status: '', resolution_notes: '', priority: '', department_id: '' });
  const [deptCreds, setDeptCreds]   = useState([]);
  const [showPass, setShowPass]     = useState({});
  const [filterDept, setFilterDept] = useState('');
  const [filterPrio, setFilterPrio] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [search, setSearch]     = useState('');
  const user = getUser();
  const navigate = useNavigate();

  async function refreshAnalytics() {
    try {
      const r = await apiAnalytics();
      setAnalytics(r.data);
    } catch {}
  }

  useEffect(() => { loadView(view); }, [view]);

  useEffect(() => {
    refreshAnalytics();
    const t = setInterval(refreshAnalytics, 30000);
    return () => clearInterval(t);
  }, []);

  function loadView(v) {
    setLoading(true);
    if (v === 'overview' || v === 'analytics') {
      apiAnalytics().then(r => setAnalytics(r.data)).catch(() => {}).finally(() => setLoading(false));
    } else if (v === 'issues') {
      apiAllIssues().then(r => setIssues(r.data)).catch(() => {}).finally(() => setLoading(false));
    } else if (v === 'users') {
      Promise.all([apiAllUsers(), apiMeta()])
        .then(([usersRes, deptsRes]) => {
          setUsers(usersRes.data || []);
          setDepts(deptsRes.data || []);
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    } else if (v === 'departments') {
      apiMeta().then(r => setDepts(r.data)).catch(() => {}).finally(() => setLoading(false));
    } else if (v === 'dept_credentials') {
      apiListDepts().then(r => setDeptCreds(r.data || [])).catch(() => {}).finally(() => setLoading(false));
    } else setLoading(false);
  }

  async function deleteIssue(id) { if (!confirm('Delete this issue?')) return; await apiDeleteIssue(id); window.showToast?.('🗑️','Deleted','Issue removed'); loadView('issues'); }
  async function approveUser(id)  { await apiApproveUser(id); window.showToast?.('✅','Approved','User activated'); loadView('users'); refreshAnalytics(); }
  async function deleteUser(id)   { if (!confirm('Delete user?')) return; await apiDeleteUser(id); loadView('users'); refreshAnalytics(); }
  async function addDept()        { if (!deptForm.name) return; await apiAddDept(deptForm); window.showToast?.('✅','Done','Department added'); setDeptForm({ name: '', email: '', password: '' }); loadView('departments'); }
  async function addCat()         { if (!catForm.name || !catForm.department_id) return; await apiAddCategory(catForm); window.showToast?.('✅','Done','Category added'); setCatForm({ name: '', department_id: '' }); loadView('departments'); }
  async function deleteDept(id)   { if (!confirm('Delete department?')) return; await apiDeleteDept(id); loadView('departments'); }
  async function updateIssue()    { await apiUpdateIssue(selected.id, updateForm); window.showToast?.('✅','Updated','Issue updated'); setModal(false); loadView('issues'); }
  async function updateDeptDetails() {
    if (!editingDept?.id || !deptEditForm.name?.trim()) return;
    const payload = {
      name: deptEditForm.name.trim(),
      email: deptEditForm.email?.trim() || '',
      sla_high: Number(deptEditForm.sla_high) || 24,
      sla_medium: Number(deptEditForm.sla_medium) || 48,
      sla_low: Number(deptEditForm.sla_low) || 72,
    };
    if (deptEditForm.password?.trim()) payload.password = deptEditForm.password.trim();
    await apiUpdateDept(editingDept.id, payload);
    window.showToast?.('✅', 'Updated', 'Department details saved');
    setDeptModal(false);
    setEditingDept(null);
    setDeptEditForm({ name: '', email: '', sla_high: 24, sla_medium: 48, sla_low: 72, password: '' });
    loadView('departments');
  }

  function openDeptEditor(dept) {
    setEditingDept(dept);
    setDeptEditForm({
      name: dept.name || '',
      email: dept.email || '',
      sla_high: dept.sla_high ?? 24,
      sla_medium: dept.sla_medium ?? 48,
      sla_low: dept.sla_low ?? 72,
      password: '',
    });
    setDeptModal(true);
  }

  function logout() { clearAuth(); navigate('/login'); }

  function formatDateSafe(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString();
  }

  function formatDateTimeSafe(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString();
  }

  function userDeptName(u) {
    if (!u?.department_id) return '—';
    const dept = depts.find(d => d.id === u.department_id);
    return dept?.name || u.department_id;
  }

  const navItems = [
    { id: 'overview',         icon: '⊞', label: 'System Overview' },
    { id: 'issues',           icon: '≡', label: 'All Issues',        badge: analytics?.total_issues },
    { id: 'users',            icon: '◎', label: 'Users',             badge: analytics?.pending_approvals },
    { id: 'departments',      icon: '◇', label: 'Departments' },
    { id: 'lost_found',       icon: '⌕', label: 'Lost & Found',      to: '/lost-found' },
    { id: 'dept_credentials', icon: '🔑', label: 'Dept Credentials' },
    { id: 'analytics',        icon: '▦', label: 'Analytics' },
  ];

  const filteredIssues = issues.filter(i => {
    if (filterDept && String(i.department_id) !== filterDept) return false;
    if (filterPrio && i.priority !== filterPrio) return false;
    if (filterStatus && i.status !== filterStatus) return false;
    if (search && !i.title?.toLowerCase().includes(search) && !i.reporter_name?.toLowerCase().includes(search)) return false;
    return true;
  });

  const statusMap = { 'Pending': 'badge-pending', 'In Progress': 'badge-progress', 'Resolved': 'badge-resolved', 'Closed': 'badge-closed' };

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-logo">
            <div className="brand-mark">SA</div>
            <div><div className="brand-name" style={{ fontSize: 16 }}>UNIFIX</div><div className="brand-sub">Super Admin</div></div>
          </div>
        </div>
        <div className="sidebar-section">
          <div className="sidebar-section-label">System Control</div>
          {navItems.map(n => (
            <button
              key={n.id}
              className={`nav-item ${view === n.id ? 'active' : ''}`}
              onClick={() => {
                if (n.to) {
                  navigate(n.to);
                  return;
                }
                setView(n.id);
              }}
            >
              <span className="nav-icon">{n.icon}</span> {n.label}
              {n.badge > 0 && <span className="nav-badge">{n.badge}</span>}
            </button>
          ))}
        </div>
        <div className="sidebar-footer">
          <div className="user-info-block">
            <div className="user-avatar" style={{ background: 'var(--green-dark)' }}>SA</div>
            <div><div className="user-info-name">{user?.name}</div><div className="user-info-role">Super Admin</div></div>
          </div>
          <button className="nav-item mt-8" onClick={logout}><span className="nav-icon">⇲</span> Sign Out</button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="main-wrap">

        {/* ── OVERVIEW ─────────────────────────────────────────────── */}
        {view === 'overview' && (
          <>
            <div className="topbar">
              <div><div className="topbar-title">System Overview</div><div className="topbar-subtitle">All systems operational</div></div>
              <div className="topbar-actions"><NotificationBell theme="light" /></div>
            </div>
            <div className="content">
              {loading ? <Spinner /> : analytics && (
                <>
                  <div className="grid-4 mb-16">
                    <div className="metric-card blue"><div className="metric-label">Total Issues</div><div className="metric-value" style={{ color: 'var(--blue-dark)' }}>{analytics.total_issues}</div></div>
                    <div className="metric-card red"><div className="metric-label">High Priority Open</div><div className="metric-value" style={{ color: 'var(--red-dark)' }}>{analytics.high_priority_open ?? analytics.by_priority?.High}</div></div>
                    <div className="metric-card green"><div className="metric-label">Resolved</div><div className="metric-value" style={{ color: 'var(--green-dark)' }}>{analytics.by_status?.Resolved}</div></div>
                    <div className="metric-card amber"><div className="metric-label">Pending Approvals</div><div className="metric-value">{analytics.pending_approvals}</div></div>
                  </div>
                  <div className="grid-2">
                    <div className="card">
                      <div className="card-header"><div className="card-title">Department Breakdown</div></div>
                      <table className="data-table">
                        <thead><tr><th>Dept</th><th>Total</th><th>High</th><th>Resolved</th></tr></thead>
                        <tbody>
                          {analytics.dept_breakdown?.map(d => (
                            <tr key={d.name}>
                              <td className="fw-600">{d.name}</td>
                              <td className="mono">{d.total}</td>
                              <td className="mono" style={{ color: d.high > 0 ? 'var(--red-dark)' : 'inherit', fontWeight: d.high > 0 ? 700 : 400 }}>{d.high}</td>
                              <td className="mono text-green">{d.resolved}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="card">
                      <div className="card-header"><div className="card-title">System Status</div></div>
                      <table className="detail-table"><tbody>
                        <tr><th>Total Users</th><td className="mono fw-600">{analytics.total_users}</td></tr>
                        <tr><th>Pending Approvals</th><td className="mono" style={{ color: analytics.pending_approvals > 0 ? 'var(--red-dark)' : 'inherit' }}>{analytics.pending_approvals}</td></tr>
                        <tr><th>Notifications Sent</th><td className="mono">{analytics.emails_sent}</td></tr>
                        <tr><th>Issues Pending</th><td className="mono">{analytics.by_status?.Pending}</td></tr>
                        <tr><th>Issues In Progress</th><td className="mono">{analytics.by_status?.['In Progress']}</td></tr>
                        <tr><th>AI Engine</th><td><span className="badge badge-low">ACTIVE</span></td></tr>
                      </tbody></table>
                    </div>
                  </div>
                </>
              )}
            </div>
          </>
        )}

        {/* ── ALL ISSUES ───────────────────────────────────────────── */}
        {view === 'issues' && (
          <>
            <div className="topbar">
              <div><div className="topbar-title">All Issues — System-wide</div></div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <NotificationBell theme="light" />
                <input type="text" className="search-input" placeholder="Search..." value={search} onChange={e => setSearch(e.target.value.toLowerCase())} />
              </div>
            </div>
            <div className="content">
              <div className="filter-bar" style={{ marginBottom: 0 }}>
                <select className="filter-select" value={filterDept} onChange={e => setFilterDept(e.target.value)}>
                  <option value="">All Departments</option>
                  {depts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
                <select className="filter-select" value={filterPrio} onChange={e => setFilterPrio(e.target.value)}>
                  <option value="">All Priority</option>
                  <option>High</option><option>Medium</option><option>Low</option>
                </select>
                <select className="filter-select" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
                  <option value="">All Status</option>
                  <option>Pending</option><option>In Progress</option><option>Resolved</option>
                </select>
              </div>
              <div className="table-wrap">
                {loading ? <Spinner /> :
                 !filteredIssues.length ? <EmptyState icon="📭" message="No issues found" /> :
                <table className="data-table">
                  <thead><tr><th>ID</th><th>Issue</th><th>Reporter</th><th>Dept</th><th>Priority</th><th>Status</th><th>Date</th><th>Actions</th></tr></thead>
                  <tbody>
                    {filteredIssues.map(i => (
                      <tr key={i.id}>
                        <td className="issue-id-cell">#UNF-{i.id}</td>
                        <td><div style={{ fontWeight: 500, fontSize: 13 }}>{i.title || '(No title)'}</div><div style={{ fontSize: 11, color: 'var(--gray-500)' }}>{i.description?.slice(0,55)}...</div></td>
                        <td style={{ fontSize: 13 }}>{i.reporter_name}</td>
                        <td style={{ fontSize: 13, fontWeight: 600 }}>{i.department_name || '—'}</td>
                        <td><span className={`badge badge-${i.priority?.toLowerCase()}`}>{i.priority?.toUpperCase()}</span></td>
                        <td><span className={`badge ${statusMap[i.status] || 'badge-closed'}`}>{i.status?.toUpperCase()}</span></td>
                        <td style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--gray-400)' }}>{new Date(i.created_at).toLocaleDateString()}</td>
                        <td>
                          <div style={{ display: 'flex', gap: 4 }}>
                            <button className="btn btn-outline btn-sm" onClick={() => { setSelected(i); setUpdateForm({ status: i.status, resolution_notes: i.resolution_notes || '', priority: i.priority, department_id: i.department_id || '' }); setModal(true); }}>View</button>
                            <button className="btn btn-danger btn-sm" onClick={() => deleteIssue(i.id)}>Del</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>}
              </div>
            </div>
          </>
        )}

        {/* ── USERS ────────────────────────────────────────────────── */}
        {view === 'users' && (
          <>
            <div className="topbar">
              <div><div className="topbar-title">User Management</div></div>
              <div className="topbar-actions"><NotificationBell theme="light" /></div>
            </div>
            <div className="content">
              <div className="table-wrap">
                {loading ? <Spinner /> :
                <table className="data-table">
                  <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Registered At</th><th>Actions</th></tr></thead>
                  <tbody>
                    {users.map(u => (
                      <tr key={u.id}>
                        <td className="fw-600">{u.name}</td>
                        <td style={{ fontFamily: 'var(--mono)', fontSize: 11 }}>{u.email}</td>
                        <td><span className="badge badge-closed">{u.role?.toUpperCase()}</span></td>
                        <td><span className={`badge ${u.is_approved ? 'badge-resolved' : 'badge-pending'}`}>{u.is_approved ? 'ACTIVE' : 'PENDING'}</span></td>
                        <td style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--gray-400)' }}>
                          {u.created_at ? formatDateTimeSafe(u.created_at) : '— Legacy record'}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 4 }}>
                            <button className="btn btn-outline btn-sm" onClick={() => { setSelectedUser(u); setUserModal(true); }}>View</button>
                            {!u.is_approved && <button className="btn btn-primary btn-sm" onClick={() => approveUser(u.id)}>Approve</button>}
                            {u.role !== 'super_admin' && <button className="btn btn-danger btn-sm" onClick={() => deleteUser(u.id)}>Delete</button>}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>}
              </div>
            </div>
          </>
        )}

        {/* ── DEPARTMENTS ──────────────────────────────────────────── */}
        {view === 'departments' && (
          <>
            <div className="topbar">
              <div><div className="topbar-title">Department Management</div></div>
              <div className="topbar-actions"><NotificationBell theme="light" /></div>
            </div>
            <div className="content">
              <div className="grid-2 mb-16">
                <div className="card">
                  <div className="card-header"><div className="card-title">Add Department</div></div>
                  <div className="form-group">
                    <label className="form-label">Name <span className="req">*</span></label>
                    <input type="text" className="form-control" value={deptForm.name} onChange={e => setDeptForm({...deptForm, name: e.target.value})} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Email</label>
                    <input type="email" className="form-control" value={deptForm.email} onChange={e => setDeptForm({...deptForm, email: e.target.value})} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Password</label>
                    <input type="password" className="form-control" value={deptForm.password} onChange={e => setDeptForm({...deptForm, password: e.target.value})} />
                    <div className="form-hint">Department login password (min 8 chars)</div>
                  </div>
                  <button className="btn btn-primary" onClick={addDept}>+ Add Department</button>
                </div>
                <div className="card">
                  <div className="card-header"><div className="card-title">Add Category</div></div>
                  <div className="form-group">
                    <label className="form-label">Department <span className="req">*</span></label>
                    <select className="form-control" value={catForm.department_id} onChange={e => setCatForm({...catForm, department_id: e.target.value})}>
                      <option value="">Select Department</option>
                      {depts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Category Name <span className="req">*</span></label>
                    <input type="text" className="form-control"  value={catForm.name} onChange={e => setCatForm({...catForm, name: e.target.value})} />
                  </div>
                  <button className="btn btn-secondary" onClick={addCat}>+ Add Category</button>
                </div>
              </div>

              <div className="card">
                <div className="card-header"><div className="card-title">All Departments</div></div>
                {loading ? <Spinner /> :
                <table className="data-table">
                  <thead><tr><th>Department</th><th>Email</th><th>Categories</th><th>SLA (H/M/L hrs)</th><th>Actions</th></tr></thead>
                  <tbody>
                    {depts.map(d => (
                      <tr key={d.id}>
                        <td className="fw-600">{d.name}</td>
                        <td style={{ fontFamily: 'var(--mono)', fontSize: 11 }}>{d.email || '—'}</td>
                        <td style={{ fontSize: 12, color: 'var(--gray-500)', maxWidth: 200 }}>{d.categories?.map(c => c.name).join(', ') || '—'}</td>
                        <td style={{ fontFamily: 'var(--mono)', fontSize: 12 }}>{d.sla_high}h / {d.sla_medium}h / {d.sla_low}h</td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button className="btn btn-outline btn-sm" onClick={() => openDeptEditor(d)}>Edit</button>
                            <button className="btn btn-danger btn-sm" onClick={() => deleteDept(d.id)}>Delete</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>}
              </div>
            </div>
          </>
        )}

        {/* ── ANALYTICS ────────────────────────────────────────────── */}
        {view === 'analytics' && (
          <>
            <div className="topbar">
              <div><div className="topbar-title">Analytics Dashboard</div></div>
              <div className="topbar-actions"><NotificationBell theme="light" /></div>
            </div>
            <div className="content">
              {loading ? <Spinner /> : analytics && (
                <>
                  <div className="grid-3 mb-16">
                    <div className="metric-card blue"><div className="metric-label">Total Issues</div><div className="metric-value" style={{ color: 'var(--blue-dark)' }}>{analytics.total_issues}</div></div>
                    <div className="metric-card green"><div className="metric-label">Resolved</div><div className="metric-value" style={{ color: 'var(--green-dark)' }}>{analytics.by_status?.Resolved}</div></div>
                    <div className="metric-card blue"><div className="metric-label">Notifications Sent</div><div className="metric-value" style={{ color: 'var(--blue-dark)' }}>{analytics.emails_sent}</div></div>
                  </div>
                  <div className="grid-2">
                    <div className="card">
                      <div className="card-header"><div className="card-title">Issues by Priority</div></div>
                      <table className="data-table"><thead><tr><th>Priority</th><th>Count</th></tr></thead>
                      <tbody>
                        <tr><td><span className="badge badge-high">HIGH</span></td><td className="mono fw-600">{analytics.by_priority?.High}</td></tr>
                        <tr><td><span className="badge badge-medium">MEDIUM</span></td><td className="mono fw-600">{analytics.by_priority?.Medium}</td></tr>
                        <tr><td><span className="badge badge-low">LOW</span></td><td className="mono fw-600">{analytics.by_priority?.Low}</td></tr>
                      </tbody></table>
                    </div>
                    <div className="card">
                      <div className="card-header"><div className="card-title">Issues by Status</div></div>
                      <table className="data-table"><thead><tr><th>Status</th><th>Count</th></tr></thead>
                      <tbody>
                        <tr><td><span className="badge badge-pending">PENDING</span></td><td className="mono fw-600">{analytics.by_status?.Pending}</td></tr>
                        <tr><td><span className="badge badge-progress">IN PROGRESS</span></td><td className="mono fw-600">{analytics.by_status?.['In Progress']}</td></tr>
                        <tr><td><span className="badge badge-resolved">RESOLVED</span></td><td className="mono fw-600">{analytics.by_status?.Resolved}</td></tr>
                        <tr><td><span className="badge badge-closed">CLOSED</span></td><td className="mono fw-600">{analytics.by_status?.Closed || 0}</td></tr>
                      </tbody></table>
                    </div>
                  </div>
                </>
              )}
            </div>
          </>
        )}
        {/* ── DEPT CREDENTIALS ─────────────────────────────────── */}
        {view === 'dept_credentials' && (
          <>
            <div className="topbar">
              <div>
                <div className="topbar-title">Department Credentials</div>
                <div className="topbar-subtitle">Login emails &amp; passwords for all departments</div>
              </div>
              <div className="topbar-actions"><NotificationBell theme="light" /></div>
            </div>
            <div className="content">
              <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderLeft: '4px solid #d97706', padding: '12px 16px', marginBottom: 20, fontSize: 13, color: '#92400e' }}>
                🔒 <strong>Confidential:</strong> This page is only visible to Super Admins. Do not share these credentials.
              </div>
              <div className="card">
                <div className="card-header"><div className="card-title">All Department Credentials</div></div>
                {loading ? <Spinner /> : deptCreds.length === 0 ? (
                  <EmptyState icon="🏢" message="No departments found" sub="Add departments from the Departments tab" />
                ) : (
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Department</th>
                        <th>Login Email</th>
                        <th>Password</th>
                        <th>SLA (H/M/L)</th>
                        <th>Categories</th>
                      </tr>
                    </thead>
                    <tbody>
                      {deptCreds.map((d, idx) => (
                        <tr key={d.id}>
                          <td className="mono" style={{ color: 'var(--gray-400)', fontSize: 11 }}>{idx + 1}</td>
                          <td className="fw-600">{d.name}</td>
                          <td>
                            {d.email ? (
                              <span style={{ fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--blue-dark)' }}>{d.email}</span>
                            ) : <span style={{ color: 'var(--gray-400)', fontSize: 12 }}>—</span>}
                          </td>
                          <td>
                            {d.password ? (
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <span style={{ fontFamily: 'var(--mono)', fontSize: 12, letterSpacing: showPass[d.id] ? 0 : 2 }}>
                                  {showPass[d.id] ? d.password : '••••••••'}
                                </span>
                                <button
                                  onClick={() => setShowPass(p => ({ ...p, [d.id]: !p[d.id] }))}
                                  style={{ background: 'none', border: '1px solid var(--border)', cursor: 'pointer', padding: '2px 8px', fontSize: 11, color: 'var(--gray-600)', borderRadius: 3 }}
                                >
                                  {showPass[d.id] ? 'Hide' : 'Show'}
                                </button>
                              </div>
                            ) : <span style={{ color: 'var(--gray-400)', fontSize: 12 }}>Not set</span>}
                          </td>
                          <td style={{ fontFamily: 'var(--mono)', fontSize: 12 }}>
                            {d.sla_high}h / {d.sla_medium}h / {d.sla_low}h
                          </td>
                          <td style={{ fontSize: 12, color: 'var(--gray-500)', maxWidth: 180 }}>
                            {d.categories?.map(c => c.name).join(', ') || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </>
        )}

      </div>
      <Modal isOpen={modal} onClose={() => setModal(false)} title={`Issue #UNF-${selected?.id}`} subtitle="Super Admin Override">
        {selected && (
          <div>
            {/* Badges */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
              <span className={`badge badge-${selected.priority?.toLowerCase()}`}>{selected.priority?.toUpperCase()}</span>
              <span className={`badge ${statusMap[selected.status] || 'badge-closed'}`}>{selected.status?.toUpperCase()}</span>
              {selected.visibility && <span className={`badge ${selected.visibility === 'public' ? 'badge-public' : 'badge-private'}`}>{selected.visibility?.toUpperCase()}</span>}
            </div>

            {/* Full complaint info */}
            <table className="detail-table" style={{ marginBottom: 16 }}>
              <tbody>
                <tr><th>Issue Title</th><td style={{ fontWeight: 600 }}>{selected.title || '(No title)'}</td></tr>
                <tr><th>Reporter</th><td>{selected.reporter_name || '—'}</td></tr>
                <tr><th>Department</th><td>{selected.department_name || <span style={{ color: '#d97706' }}>Unassigned</span>}</td></tr>
                <tr><th>Category</th><td>{selected.category_name || '—'}</td></tr>
                <tr><th>Location</th><td>{selected.location || '—'}</td></tr>
                <tr><th>Submitted</th><td style={{ fontFamily: 'var(--mono)', fontSize: 12 }}>{new Date(selected.created_at).toLocaleString()}</td></tr>
                <tr><th>SLA Deadline</th><td style={{ fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--red-dark)' }}>{selected.sla_deadline ? new Date(selected.sla_deadline).toLocaleString() : '—'}</td></tr>
                {selected.resolved_at && <tr><th>Resolved At</th><td style={{ fontFamily: 'var(--mono)', fontSize: 12 }}>{new Date(selected.resolved_at).toLocaleString()}</td></tr>}
              </tbody>
            </table>

            {/* Description */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--gray-500)', marginBottom: 8 }}>Description</div>
              <div style={{ background: 'var(--gray-50)', border: '1px solid var(--border)', borderLeft: '4px solid var(--blue-dark)', padding: '12px 14px', fontSize: 13, lineHeight: 1.65, color: '#1a1a1a' }}>
                {selected.description}
              </div>
            </div>

            {/* Attachment */}
            {selected.image_path && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--gray-500)', marginBottom: 8 }}>
                  {(() => { const p = selected.image_path; return /\.(mp4|mov|avi|webm)$/i.test(p) ? '🎬' : /\.pdf$/i.test(p) ? '📄' : '🖼️'; })()} Attachment
                </div>
                {/\.(png|jpg|jpeg|gif|webp)$/i.test(selected.image_path) ? (
                  <img src={getMediaUrl(selected.image_path)} alt="Attachment"
                    style={{ maxWidth: '100%', maxHeight: 260, objectFit: 'contain', border: '1px solid var(--border)', borderRadius: 4 }} />
                ) : /\.(mp4|mov|avi|webm)$/i.test(selected.image_path) ? (
                  <video src={getMediaUrl(selected.image_path)} controls
                    style={{ maxWidth: '100%', maxHeight: 260, border: '1px solid var(--border)', borderRadius: 4 }} />
                ) : (
                  <a href={getMediaUrl(selected.image_path)} target="_blank" rel="noreferrer"
                    className="btn btn-outline btn-sm">📄 Download File</a>
                )}
              </div>
            )}

            {selected.resolution_notes && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--gray-500)', marginBottom: 8 }}>Current Resolution Notes</div>
                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderLeft: '4px solid #16a34a', padding: '12px 14px', fontSize: 13, color: '#14532d' }}>
                  {selected.resolution_notes}
                </div>
              </div>
            )}

            <div style={{ height: 1, background: 'var(--gray-200)', margin: '16px 0' }}></div>
            <div style={{ fontSize: 13, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 12 }}>Super Admin Override</div>
            <div className="grid-2 mb-12">
              <div className="form-group">
                <label className="form-label">Status</label>
                <select className="form-control" value={updateForm.status} onChange={e => setUpdateForm({...updateForm, status: e.target.value})}>
                  <option>Pending</option><option>In Progress</option><option>Resolved</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Priority (Override)</label>
                <select className="form-control" value={updateForm.priority} onChange={e => setUpdateForm({...updateForm, priority: e.target.value})}>
                  <option>Low</option><option>Medium</option><option>High</option>
                </select>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Resolution Notes</label>
              <textarea className="form-control" style={{ minHeight: 80 }}
                value={updateForm.resolution_notes} onChange={e => setUpdateForm({...updateForm, resolution_notes: e.target.value})} />
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-primary" onClick={updateIssue}>Save & Notify</button>
              <button className="btn btn-outline" onClick={() => setModal(false)}>Cancel</button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={userModal}
        onClose={() => setUserModal(false)}
        title={selectedUser?.name || 'User Details'}
        subtitle="Review before approval"
      >
        {selectedUser && (
          <div>
            <table className="detail-table" style={{ marginBottom: 16 }}>
              <tbody>
                <tr><th>Name</th><td>{selectedUser.name || '—'}</td></tr>
                <tr><th>Email</th><td style={{ fontFamily: 'var(--mono)', fontSize: 12 }}>{selectedUser.email || '—'}</td></tr>
                <tr><th>Role</th><td><span className="badge badge-closed">{selectedUser.role?.toUpperCase() || '—'}</span></td></tr>
                <tr><th>Status</th><td><span className={`badge ${selectedUser.is_approved ? 'badge-resolved' : 'badge-pending'}`}>{selectedUser.is_approved ? 'ACTIVE' : 'PENDING'}</span></td></tr>
                <tr><th>Department</th><td>{userDeptName(selectedUser)}</td></tr>
                <tr><th>Academic Department</th><td>{selectedUser.academic_department || '—'}</td></tr>
                <tr><th>Registration No</th><td>{selectedUser.reg_no || '—'}</td></tr>
                <tr><th>Faculty ID</th><td>{selectedUser.faculty_id || '—'}</td></tr>
                <tr><th>Registered At</th><td style={{ fontFamily: 'var(--mono)', fontSize: 12 }}>{formatDateTimeSafe(selectedUser.created_at)}</td></tr>
              </tbody>
            </table>
            <div style={{ display: 'flex', gap: 8 }}>
              {!selectedUser.is_approved && (
                <button
                  className="btn btn-primary"
                  onClick={async () => {
                    await approveUser(selectedUser.id);
                    setUserModal(false);
                  }}
                >
                  Approve User
                </button>
              )}
              {selectedUser.role !== 'super_admin' && (
                <button
                  className="btn btn-danger"
                  onClick={async () => {
                    await deleteUser(selectedUser.id);
                    setUserModal(false);
                  }}
                >
                  Delete User
                </button>
              )}
              <button className="btn btn-outline" onClick={() => setUserModal(false)}>Close</button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={deptModal}
        onClose={() => {
          setDeptModal(false);
          setEditingDept(null);
        }}
        title={`Edit Department${editingDept?.name ? `: ${editingDept.name}` : ''}`}
        subtitle="Update login details, SLA and password"
      >
        <div className="form-group">
          <label className="form-label">Department Name <span className="req">*</span></label>
          <input
            type="text"
            className="form-control"
            value={deptEditForm.name}
            onChange={e => setDeptEditForm({ ...deptEditForm, name: e.target.value })}
          />
        </div>
        <div className="form-group">
          <label className="form-label">Login Email</label>
          <input
            type="email"
            className="form-control"
            value={deptEditForm.email}
            onChange={e => setDeptEditForm({ ...deptEditForm, email: e.target.value })}
          />
        </div>
        <div className="grid-3 mb-12">
          <div className="form-group">
            <label className="form-label">SLA High (hrs)</label>
            <input
              type="number"
              min="1"
              className="form-control"
              value={deptEditForm.sla_high}
              onChange={e => setDeptEditForm({ ...deptEditForm, sla_high: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">SLA Medium (hrs)</label>
            <input
              type="number"
              min="1"
              className="form-control"
              value={deptEditForm.sla_medium}
              onChange={e => setDeptEditForm({ ...deptEditForm, sla_medium: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">SLA Low (hrs)</label>
            <input
              type="number"
              min="1"
              className="form-control"
              value={deptEditForm.sla_low}
              onChange={e => setDeptEditForm({ ...deptEditForm, sla_low: e.target.value })}
            />
          </div>
        </div>
        <div className="form-group">
          <label className="form-label">New Password</label>
          <input
            type="password"
            className="form-control"
            value={deptEditForm.password}
            onChange={e => setDeptEditForm({ ...deptEditForm, password: e.target.value })}
          />
          <div className="form-hint">Leave blank to keep current password</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-primary" onClick={updateDeptDetails}>Save Changes</button>
          <button className="btn btn-outline" onClick={() => setDeptModal(false)}>Cancel</button>
        </div>
      </Modal>
    </div>
  );
}
