// UNIFIX – MyIssues.jsx
import { useState, useEffect } from 'react';
import { apiMyIssues, apiUpdateIssue, apiMeta, apiDeleteMyIssue, getMediaUrl } from '../api';
import { Spinner, EmptyState, Modal, AiPanel } from '../components/Toast';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:5000';

export default function MyIssues() {
  const [issues, setIssues]         = useState([]);
  const [loading, setLoading]       = useState(true);
  const [selected, setSelected]     = useState(null);
  const [modalOpen, setModal]       = useState(false);
  const [statusF, setStatusF]       = useState('');
  const [prioF, setPrioF]           = useState('');
  const [search, setSearch]         = useState('');
  const [departments, setDepts]     = useState([]);
  const [deptSel, setDeptSel]       = useState('');
  const [savingDept, setSavingDept] = useState(false);

  useEffect(() => {
    apiMyIssues()
      .then(r => setIssues(r.data))
      .catch(() => window.showToast?.('❌', 'Error', 'Failed to load issues', true))
      .finally(() => setLoading(false));
    apiMeta().then(r => setDepts(r.data || [])).catch(() => {});
  }, []);

  function openDetail(issue) {
    setSelected(issue);
    setDeptSel(issue.department_id || '');
    setModal(true);
  }

  async function saveDept() {
    if (!deptSel) { window.showToast?.('⚠️', 'Required', 'Please select a department', true); return; }
    setSavingDept(true);
    try {
      const dept = departments.find(d => d.id === deptSel);
      await apiUpdateIssue(selected.id, { department_id: deptSel, department_name: dept?.name });
      setIssues(prev => prev.map(i => i.id === selected.id
        ? { ...i, department_id: deptSel, department_name: dept?.name }
        : i
      ));
      setSelected(s => ({ ...s, department_id: deptSel, department_name: dept?.name }));
      window.showToast?.('✅', 'Department Assigned', `Issue assigned to ${dept?.name}`);
    } catch (err) {
      window.showToast?.('❌', 'Error', err.response?.data?.error || 'Failed', true);
    } finally { setSavingDept(false); }
  }

  async function deleteIssue(issueId) {
    if (!confirm('Delete this issue? This cannot be undone.')) return;
    try {
      await apiDeleteMyIssue(issueId);
      setIssues(prev => prev.filter(i => i.id !== issueId));
      if (selected?.id === issueId) setModal(false);
      window.showToast?.('🗑️', 'Deleted', 'Pending issue removed successfully');
    } catch (err) {
      window.showToast?.('❌', 'Error', err.response?.data?.error || 'Failed to delete issue', true);
    }
  }

  const filtered = issues.filter(i => {
    if (statusF && i.status !== statusF) return false;
    if (prioF && i.priority !== prioF) return false;
    if (search && !i.title?.toLowerCase().includes(search) && !i.description?.toLowerCase().includes(search)) return false;
    return true;
  });

  const statusMap = { 'Pending': 'badge-pending', 'In Progress': 'badge-progress', 'Resolved': 'badge-resolved', 'Closed': 'badge-closed' };

  function getFileIcon(path) {
    if (!path) return '📎';
    const ext = path.split('.').pop().toLowerCase();
    if (['mp4','mov','avi','webm'].includes(ext)) return '🎬';
    if (['pdf'].includes(ext)) return '📄';
    return '🖼️';
  }

  function isImage(path) {
    if (!path) return false;
    return /\.(png|jpg|jpeg|gif|webp)$/i.test(path);
  }

  function isVideo(path) {
    if (!path) return false;
    return /\.(mp4|mov|avi|webm)$/i.test(path);
  }

  return (
    <div style={{ background: 'var(--gray-50)', minHeight: 'calc(100vh - 56px)' }}>
      {/* Topbar */}
      <div style={{ background: 'var(--white)', borderBottom: '2px solid var(--gray-200)', padding: '0 28px', height: 56, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontSize: 16, fontWeight: 700 }}>My Issues</div>
          <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Track all your submitted complaints</div>
        </div>
      </div>

      <div style={{ padding: '24px 28px' }}>
        {/* Filters */}
        <div className="filter-bar" style={{ marginBottom: 0 }}>
          <select className="filter-select" value={statusF} onChange={e => setStatusF(e.target.value)}>
            <option value="">All Status</option>
            <option>Pending</option><option>In Progress</option><option>Resolved</option><option>Closed</option>
          </select>
          <select className="filter-select" value={prioF} onChange={e => setPrioF(e.target.value)}>
            <option value="">All Priority</option>
            <option>High</option><option>Medium</option><option>Low</option>
          </select>
          <input type="text" className="search-input" placeholder="Search issues..."
            value={search} onChange={e => setSearch(e.target.value.toLowerCase())} />
        </div>

        {/* Table */}
        <div className="table-wrap">
          {loading ? <Spinner /> :
           !filtered.length ? <EmptyState icon="📭" message="No issues found" sub={issues.length ? 'Try adjusting your filters' : 'No complaints submitted yet'} /> :
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th><th>Title / Description</th><th>Department</th>
                <th>Priority</th><th>Status</th><th>Submitted</th><th>SLA</th><th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(i => (
                <tr key={i.id}>
                  <td className="issue-id-cell">#UNF-{i.id?.slice(-6)}</td>
                  <td>
                    <div style={{ fontWeight: 500, fontSize: 13 }}>{i.title || '(No title)'}</div>
                    <div style={{ fontSize: 11, color: 'var(--gray-500)', marginTop: 2 }}>{i.description?.slice(0, 60)}...</div>
                    {i.image_path && <span style={{ fontSize: 10, color: 'var(--blue-dark)' }}>{getFileIcon(i.image_path)} Attachment</span>}
                  </td>
                  <td style={{ fontSize: 13 }}>
                    {i.department_name
                      ? i.department_name
                      : <span style={{ color: '#d97706', fontWeight: 600, fontSize: 12 }}>⚠️ Select dept</span>}
                  </td>
                  <td><span className={`badge badge-${i.priority?.toLowerCase()}`}>{i.priority?.toUpperCase()}</span></td>
                  <td><span className={`badge ${statusMap[i.status] || 'badge-closed'}`}>{i.status?.toUpperCase()}</span></td>
                  <td style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--gray-500)' }}>
                    {new Date(i.created_at).toLocaleString('en-IN', {
                      day: '2-digit', month: '2-digit', year: 'numeric',
                      hour: '2-digit', minute: '2-digit', second: '2-digit',
                      hour12: false,
                    })}
                  </td>
                  <td>
                    {i.status === 'Resolved' && i.resolved_at ? (
                      <div style={{ fontSize: 10, fontFamily: 'var(--mono)', color: 'var(--green-dark)', fontWeight: 600 }}>
                        {new Date(i.resolved_at).toLocaleString('en-IN', {
                          day: '2-digit', month: '2-digit', year: 'numeric',
                          hour: '2-digit', minute: '2-digit', second: '2-digit',
                          hour12: false,
                        })}
                      </div>
                    ) : i.sla_deadline && i.status !== 'Resolved' ? (
                      <div>
                        <div className="sla-bar"><div className="sla-fill sla-ok" style={{ width: '60%' }}></div></div>
                        <div style={{ fontSize: 10, fontFamily: 'var(--mono)', color: 'var(--gray-400)', marginTop: 2 }}>
                          {new Date(i.sla_deadline).toLocaleDateString()}
                        </div>
                      </div>
                    ) : <span style={{ fontSize: 11, color: 'var(--gray-400)' }}>—</span>}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="btn btn-outline btn-sm" onClick={() => openDetail(i)}>View →</button>
                      {i.status === 'Pending' && (
                        <button className="btn btn-danger btn-sm" onClick={() => deleteIssue(i.id)}>Delete</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>}
        </div>
      </div>

      {/* Issue Detail Modal */}
      <Modal isOpen={modalOpen} onClose={() => setModal(false)}
        title={`Issue #UNF-${selected?.id?.slice(-6)}`}
        subtitle={selected?.title || selected?.description?.slice(0, 60)}>
        {selected && (
          <div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
              <span className={`badge badge-${selected.priority?.toLowerCase()}`}>{selected.priority?.toUpperCase()}</span>
              <span className={`badge ${statusMap[selected.status] || 'badge-closed'}`}>{selected.status?.toUpperCase()}</span>
              <span className={`badge badge-${selected.visibility}`}>{selected.visibility?.toUpperCase()}</span>
            </div>

            {/* ── Dept not assigned: let user pick ── */}
            {!selected.department_id && (
              <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderLeft: '4px solid #d97706', padding: 14, marginBottom: 16 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#92400e', marginBottom: 8 }}>
                  ⚠️ Department not assigned — AI couldn't determine the department
                </div>
                <div style={{ fontSize: 12, color: '#78350f', marginBottom: 10 }}>
                  Please select the correct department for this complaint:
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <select className="form-control" value={deptSel} onChange={e => setDeptSel(e.target.value)} style={{ flex: 1 }}>
                    <option value="">Select department...</option>
                    {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                  <button className="btn btn-primary" onClick={saveDept} disabled={savingDept} style={{ whiteSpace: 'nowrap' }}>
                    {savingDept ? 'Saving...' : 'Assign →'}
                  </button>
                </div>
              </div>
            )}

            <table className="detail-table" style={{ marginBottom: 16 }}>
              <tbody>
                <tr><th>Department</th><td>{selected.department_name || <span style={{ color: '#d97706' }}>Unassigned</span>}</td></tr>
                <tr><th>Category</th><td>{selected.category_name || '—'}</td></tr>
                <tr><th>Location</th><td>{selected.location || '—'}</td></tr>
                <tr><th>Submitted</th><td style={{ fontFamily: 'var(--mono)', fontSize: 12 }}>{new Date(selected.created_at).toLocaleString()}</td></tr>
                {selected.resolved_at && <tr><th>Resolved</th><td style={{ fontFamily: 'var(--mono)', fontSize: 12 }}>{new Date(selected.resolved_at).toLocaleString()}</td></tr>}
              </tbody>
            </table>

            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--gray-500)', marginBottom: 8 }}>Description</div>
              <div style={{ background: 'var(--gray-50)', border: '1px solid var(--border)', borderLeft: '4px solid var(--blue-dark)', padding: '12px 14px', fontSize: 13, lineHeight: 1.65 }}>
                {selected.description}
              </div>
            </div>

            {/* Attachment preview */}
            {selected.image_path && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--gray-500)', marginBottom: 8 }}>
                  {getFileIcon(selected.image_path)} Attachment
                </div>
                {isImage(selected.image_path) ? (
                  <img src={getMediaUrl(selected.image_path)} alt="Attachment"
                    style={{ maxWidth: '100%', maxHeight: 280, objectFit: 'contain', border: '1px solid var(--border)' }} />
                ) : isVideo(selected.image_path) ? (
                  <video src={getMediaUrl(selected.image_path)} controls
                    style={{ maxWidth: '100%', maxHeight: 280, border: '1px solid var(--border)' }} />
                ) : (
                  <a href={getMediaUrl(selected.image_path)} target="_blank" rel="noreferrer"
                    className="btn btn-outline btn-sm">📄 View File</a>
                )}
              </div>
            )}

            {selected.resolution_notes && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--gray-500)', marginBottom: 8 }}>Resolution Notes</div>
                <div style={{ background: 'var(--green-light)', border: '1px solid var(--green-border)', borderLeft: '4px solid var(--green-dark)', padding: '12px 14px', fontSize: 13 }}>
                  {selected.resolution_notes}
                </div>
              </div>
            )}

            {selected.ai_keywords && (
              <AiPanel keywords={selected.ai_keywords} reason={selected.ai_reason} dept={selected.department_name} priority={selected.priority} />
            )}

            {selected.status === 'Pending' && (
              <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
                <button className="btn btn-danger" onClick={() => deleteIssue(selected.id)}>Delete Issue</button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
