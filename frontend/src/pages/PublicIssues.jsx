// UNIFIX – PublicIssues.jsx
import React, { useState, useEffect, useRef } from 'react';
import { apiPublicIssues, apiMeta, getMediaUrl } from '../api';
import IssueCard from '../components/IssueCard';
import { Spinner, EmptyState, Modal } from '../components/Toast';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:5000';

function timeSince(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  if (diff < 0) return 'Just now';
  const s = Math.floor(diff / 1000);
  if (s < 10) return 'Just now';
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function isImage(path) { return /\.(png|jpg|jpeg|gif|webp)$/i.test(path || ''); }
function isVideo(path) { return /\.(mp4|mov|avi|webm)$/i.test(path || ''); }
function getFileIcon(path) {
  if (!path) return '📎';
  if (isVideo(path)) return '🎬';
  if (/\.pdf$/i.test(path)) return '📄';
  return '🖼️';
}

export function PublicIssues() {
  const [issues, setIssues]     = useState([]);
  const [loading, setLoading]   = useState(true);
  const [depts, setDepts]       = useState([]);
  const [deptF, setDeptF]       = useState('');
  const [prioF, setPrioF]       = useState('');
  const [selected, setSelected] = useState(null);
  const [modal, setModal]       = useState(false);
  const [tick, setTick]         = useState(0);

  useEffect(() => {
    apiMeta().then(r => setDepts(r.data)).catch(() => {});
    apiPublicIssues()
      .then(r => setIssues(r.data))
      .catch(() => window.showToast?.('❌', 'Error', 'Failed to load public issues', true))
      .finally(() => setLoading(false));
    // Live timestamp ticker
    const t = setInterval(() => setTick(n => n + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const filtered = issues.filter(i => {
    if (deptF && String(i.department_id) !== deptF) return false;
    if (prioF && i.priority !== prioF) return false;
    return true;
  });

  const statusMap = { 'Pending': 'badge-pending', 'In Progress': 'badge-progress', 'Resolved': 'badge-resolved', 'Closed': 'badge-closed' };

  function openDetail(issue) {
    setSelected(issue);
    setModal(true);
  }

  return (
    <div style={{ background: 'var(--gray-50)', minHeight: 'calc(100vh - 56px)' }}>
      <div style={{ background: 'var(--white)', borderBottom: '2px solid var(--gray-200)', padding: '0 28px', height: 56, display: 'flex', alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 16, fontWeight: 700 }}>Public Issues</div>
          <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Campus-wide complaints with public visibility</div>
        </div>
      </div>
      <div style={{ padding: '24px 28px' }}>
        <div className="filter-bar" style={{ marginBottom: 0 }}>
          <select className="filter-select" value={deptF} onChange={e => setDeptF(e.target.value)}>
            <option value="">All Departments</option>
            {depts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <select className="filter-select" value={prioF} onChange={e => setPrioF(e.target.value)}>
            <option value="">All Priority</option>
            <option>High</option><option>Medium</option><option>Low</option>
          </select>
        </div>
        <div style={{ marginTop: 0 }}>
          {loading ? <Spinner /> :
           !filtered.length ? <EmptyState icon="🌍" message="No public issues" sub="Public issues appear here when users set visibility to Public" /> :
           filtered.map(i => (
             <div key={i.id} style={{ position: 'relative' }}>
               <IssueCard issue={i} onClick={() => openDetail(i)} />
               {/* View Details button overlay */}
               <button
                 onClick={() => openDetail(i)}
                 style={{
                   position: 'absolute', bottom: 18, right: 18,
                   background: 'var(--blue-dark)', color: '#fff',
                   border: 'none', padding: '5px 14px', fontSize: 12,
                   fontWeight: 600, cursor: 'pointer', borderRadius: 3,
                 }}
               >
                 View Details →
               </button>
             </div>
           ))}
        </div>
      </div>

      {/* Full Issue Detail Modal */}
      <Modal isOpen={modal} onClose={() => setModal(false)}
        title={`Issue #UNF-${selected?.id?.slice(-6) || selected?.id}`}
        subtitle={selected?.title || selected?.description?.slice(0, 60)}>
        {selected && (
          <div>
            {/* Badges */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
              <span className={`badge badge-${selected.priority?.toLowerCase()}`}>{selected.priority?.toUpperCase()}</span>
              <span className={`badge ${statusMap[selected.status] || 'badge-closed'}`}>{selected.status?.toUpperCase()}</span>
              <span className={`badge ${selected.visibility === 'public' ? 'badge-public' : 'badge-private'}`}>{selected.visibility?.toUpperCase()}</span>
            </div>

            {/* Key details table */}
            <table className="detail-table" style={{ marginBottom: 16 }}>
              <tbody>
                <tr><th>Issue Title</th><td style={{ fontWeight: 600 }}>{selected.title || '(No title)'}</td></tr>
                <tr><th>Department</th><td>{selected.department_name || <span style={{ color: '#d97706' }}>Unassigned</span>}</td></tr>
                <tr><th>Category</th><td>{selected.category_name || '—'}</td></tr>
                <tr><th>Location</th><td>{selected.location || '—'}</td></tr>
                <tr><th>Reported by</th><td>{selected.reporter_name || 'Anonymous'}</td></tr>
                <tr>
                  <th>Submitted</th>
                  <td style={{ fontFamily: 'var(--mono)', fontSize: 12 }}>
                    {new Date(selected.created_at).toLocaleString('en-IN', {
                      day: 'numeric', month: 'short', year: 'numeric',
                      hour: '2-digit', minute: '2-digit'
                    })}
                    <span style={{ marginLeft: 8, color: '#2563eb', fontWeight: 600 }}>
                      ({timeSince(selected.created_at)})
                    </span>
                  </td>
                </tr>
                {selected.resolved_at && (
                  <tr><th>Resolved</th><td style={{ fontFamily: 'var(--mono)', fontSize: 12 }}>{new Date(selected.resolved_at).toLocaleString()}</td></tr>
                )}
              </tbody>
            </table>

            {/* Description */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--gray-500)', marginBottom: 8 }}>Description</div>
              <div style={{ background: 'var(--gray-50)', border: '1px solid var(--border)', borderLeft: '4px solid var(--blue-dark)', padding: '12px 14px', fontSize: 13, lineHeight: 1.65, color: '#1a1a1a' }}>
                {selected.description}
              </div>
            </div>

            {/* Attachments — image */}
            {selected.image_path && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--gray-500)', marginBottom: 8 }}>
                  {getFileIcon(selected.image_path)} Attachment
                </div>
                {isImage(selected.image_path) ? (
                  <img
                    src={getMediaUrl(selected.image_path)}
                    alt="Attachment"
                    style={{ maxWidth: '100%', maxHeight: 300, objectFit: 'contain', border: '1px solid var(--border)', borderRadius: 4 }}
                  />
                ) : isVideo(selected.image_path) ? (
                  <video
                    src={getMediaUrl(selected.image_path)}
                    controls
                    style={{ maxWidth: '100%', maxHeight: 300, border: '1px solid var(--border)', borderRadius: 4 }}
                  />
                ) : (
                  <a
                    href={getMediaUrl(selected.image_path)}
                    target="_blank" rel="noreferrer"
                    className="btn btn-outline btn-sm"
                  >📄 Download File</a>
                )}
              </div>
            )}

            {/* Resolution notes */}
            {selected.resolution_notes && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--gray-500)', marginBottom: 8 }}>Resolution Notes</div>
                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderLeft: '4px solid #16a34a', padding: '12px 14px', fontSize: 13, color: '#14532d' }}>
                  {selected.resolution_notes}
                </div>
              </div>
            )}

            {/* SLA info */}
            {selected.sla_deadline && selected.status !== 'Resolved' && (
              <div style={{ fontSize: 12, color: '#777', borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                ⏱️ SLA Deadline: <span style={{ fontFamily: 'var(--mono)', color: '#d97706', fontWeight: 600 }}>
                  {new Date(selected.sla_deadline).toLocaleString()}
                </span>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

export default PublicIssues;


// ─────────────────────────────────────────────────────────────────────────────
// LOST & FOUND PAGE
// ─────────────────────────────────────────────────────────────────────────────

export function LostFound() {
  const items = [
    { id: 1, type: 'lost',  title: 'Black Dell Laptop Bag', location: 'Library, 2nd Floor', desc: 'Has stickers, charger inside', contact: 'arjun@uni.edu', date: '17 Jan' },
    { id: 2, type: 'found', title: 'Blue Water Bottle',      location: 'Near Canteen B',     desc: 'Sipper bottle with name tag', contact: '9876543210',   date: '16 Jan' },
    { id: 3, type: 'lost',  title: 'Student ID Card – 22CS045', location: 'Academic Block', desc: 'Arjun Reddy ID card', contact: 'arjun@uni.edu',    date: '15 Jan' },
    { id: 4, type: 'found', title: 'Gray Hoodie – XL',       location: 'Sports Ground',      desc: 'Left near cricket nets',     contact: '9123456780',   date: '14 Jan' },
  ];
  const [tab, setTab] = useState('all');

  const filtered = tab === 'all' ? items : items.filter(i => i.type === tab);

  return (
    <div style={{ background: 'var(--gray-50)', minHeight: 'calc(100vh - 56px)' }}>
      <div style={{ background: 'var(--white)', borderBottom: '2px solid var(--gray-200)', padding: '0 28px', height: 56, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontSize: 16, fontWeight: 700 }}>Lost &amp; Found</div>
          <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Post and find lost items on campus</div>
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => window.showToast?.('📦', 'Post Item', 'Feature available in full build')}>+ Post Item</button>
      </div>
      <div style={{ padding: '24px 28px' }}>
        <div className="tab-bar">
          {['all','lost','found'].map(t => (
            <button key={t} className={`tab-btn ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>{t.charAt(0).toUpperCase() + t.slice(1)} Items</button>
          ))}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {filtered.map(item => (
            <div key={item.id} style={{ background: 'var(--white)', border: '1px solid var(--border)', borderLeft: `4px solid ${item.type === 'lost' ? 'var(--red-dark)' : 'var(--green-dark)'}`, padding: '16px 18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span className={`badge ${item.type === 'lost' ? 'badge-high' : 'badge-low'}`}>{item.type.toUpperCase()}</span>
                  <span style={{ fontSize: 14, fontWeight: 600 }}>{item.title}</span>
                </div>
                <span style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--gray-400)' }}>{item.date}</span>
              </div>
              <div style={{ fontSize: 13, color: 'var(--gray-500)', marginBottom: 8 }}>{item.desc}</div>
              <div style={{ display: 'flex', gap: 16, fontSize: 12, color: 'var(--gray-400)' }}>
                <span>📍 {item.location}</span>
                <span>📞 {item.contact}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
