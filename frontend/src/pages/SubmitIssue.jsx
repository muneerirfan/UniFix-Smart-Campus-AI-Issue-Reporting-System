// UNIFIX – SubmitIssue.jsx
import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiSubmitIssue, apiSubmitIssueWithFile, apiMeta } from '../api';

// ── Client-side AI mirrors backend rule engine ──────────────────────────────
const HIGH_KW = [
  'leak','leaking','electric','switchboard','fire','smoke','gas','unsafe','hazard',
  'dangerous','injury','sparking','shock','flood','flooding','burst','emergency',
  'urgent','contaminated','poison','short circuit','power cut',
];
const MED_KW = [
  'wifi','wi-fi','internet','projector','computer','server','printer','classroom',
  'exam','broken','not working','ac','network','lab','seminar','pest','dirty','unclean',
];
const DEPT_MAP = {
  'IT/KM':   ['wifi','wi-fi','internet','projector','computer','server','printer','software','network','portal','tech','login','access','laptop','keyboard','scanner','router','malware'],
  'CLM':     ['fan','ac','lift','elevator','ceiling','switchboard','electricity','wiring','power socket','plumbing','flush','pipe','water','door','window','classroom','campus','garbage','washroom','chair','bench'],
  'Sports':  ['sports','ground','court','cricket','football','basketball','gym','equipment','stadium','badminton','volleyball','treadmill','swimming pool','table tennis'],
  'Hostel':  ['hostel','bed','pest','hot water','warden','security guard','mosquito','insect','hostel room','room cleaning'],
  'Transport':['bus','transport','vehicle','shuttle','parking','route','driver','breakdown','bus timing','bus pass'],
  'Library': ['library','book','reading room','catalogue','journal','librarian','library card'],
  'Mess':    ['food','mess','hygiene','canteen','stale food','cockroach','utensils','handwash','sanitation','flies in mess'],
};

const DEPT_PRIORITY = ['CLM', 'Hostel', 'IT/KM', 'Mess', 'Transport', 'Library', 'Sports'];

const SPELL_MAP = {
  'wfi':'wifi','wify':'wifi','hostle':'hostel','hostal':'hostel','buss':'bus',
  'mees':'mess','fod':'food','librry':'library','gim':'gym','faan':'fan',
  'eletric':'electric','ligth':'light','brokn':'broken','smeel':'smell',
};

function fixSpelling(text) {
  let t = text.toLowerCase();
  Object.entries(SPELL_MAP).forEach(([w, c]) => { t = t.replaceAll(w, c); });
  return t;
}

function clientAI(text) {
  const low = fixSpelling(text);
  let priority = 'Low', reason = 'No urgent keywords detected. Assigned LOW priority.', dept = null, maxScore = 0;
  const keywords = [];

  for (const kw of HIGH_KW) {
    if (low.includes(kw)) {
      priority = 'High'; reason = `Safety keyword "${kw}" detected. Priority elevated to HIGH.`;
      keywords.push({ w: kw, flagged: true }); break;
    }
  }
  if (priority !== 'High') {
    for (const kw of MED_KW) {
      if (low.includes(kw)) {
        priority = 'Medium'; reason = `Equipment/service keyword "${kw}" detected. Assigned MEDIUM priority.`;
        keywords.push({ w: kw, flagged: false }); break;
      }
    }
  }

  let scores = {};
  for (const [d, words] of Object.entries(DEPT_MAP)) {
    const score = words.filter(w => low.includes(w)).length;
    scores[d] = score;
    if (score > maxScore) { maxScore = score; dept = d; }
    words.filter(w => low.includes(w) && !keywords.find(k => k.w === w)).forEach(w => keywords.push({ w, flagged: HIGH_KW.includes(w) }));
  }

  if (maxScore === 0) {
    dept = null;
  } else {
    const tied = Object.entries(scores).filter(([, score]) => score === maxScore).map(([name]) => name);
    if (tied.length > 1) {
      dept = tied.sort((a, b) => DEPT_PRIORITY.indexOf(a) - DEPT_PRIORITY.indexOf(b))[0];
      reason += ` Multiple departments matched. Assigned by department priority policy: ${dept}.`;
    }
  }

  return { priority, reason, dept, keywords: keywords.slice(0, 8), needsDeptSelection: !dept };
}

// ── File helpers ────────────────────────────────────────────────────────────
const ALLOWED_TYPES = ['image/png','image/jpeg','image/gif','image/webp','video/mp4','video/quicktime','application/pdf'];
const MAX_MB = 16;

function getFilePreviewIcon(file) {
  if (!file) return null;
  if (file.type.startsWith('image/')) return 'image';
  if (file.type.startsWith('video/')) return 'video';
  return 'file';
}

export default function SubmitIssue() {
  const [attachment, setAttachment]   = useState(null);   // File object
  const [preview, setPreview]         = useState(null);   // object URL
  const [previewType, setPreviewType] = useState(null);
  const fileRef = useRef();
  const [form, setForm] = useState({ title: '', description: '', department_id: '', category_id: '', location: '', visibility: 'private' });
  const [departments, setDepts] = useState([]);
  const [categories, setCats]   = useState([]);
  const [aiResult, setAiResult] = useState(null);
  const [deptManuallySelected, setDeptManuallySelected] = useState(false);
  const [loading, setLoading]   = useState(false);
  const debounceRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    apiMeta().then(r => setDepts(r.data)).catch(() => {});
  }, []);

  // Revoke object URL on unmount
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function onDescChange(val) {
    setForm(f => ({ ...f, description: val }));
    clearTimeout(debounceRef.current);
    if (val.trim().length < 10) { setAiResult(null); return; }
    debounceRef.current = setTimeout(() => {
      const result = clientAI(val);
      setAiResult(result);
      // Keep AI assignment in sync while user types, unless user manually picked a department.
      if (!deptManuallySelected) {
        if (result.dept) {
          const match = departments.find(d => d.name === result.dept);
          if (match) {
            setForm(f => ({ ...f, department_id: match.id, category_id: '' }));
            setCats(match.categories || []);
          }
        } else {
          setForm(f => ({ ...f, department_id: '', category_id: '' }));
          setCats([]);
        }
      }
    }, 450);
  }

  function onDeptChange(deptId) {
    setDeptManuallySelected(Boolean(deptId));
    setForm(f => ({ ...f, department_id: deptId, category_id: '' }));
    const dept = departments.find(d => String(d.id) === deptId);
    setCats(dept?.categories || []);
  }

  function onFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      window.showToast?.('❌', 'Invalid File', 'Allowed: images, videos (mp4/mov), PDF', true); return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      window.showToast?.('❌', 'Too Large', `Max file size is ${MAX_MB}MB`, true); return;
    }
    if (preview) URL.revokeObjectURL(preview);
    setAttachment(file);
    setPreview(URL.createObjectURL(file));
    setPreviewType(getFilePreviewIcon(file));
  }

  function removeAttachment() {
    if (preview) URL.revokeObjectURL(preview);
    setAttachment(null); setPreview(null); setPreviewType(null);
    if (fileRef.current) fileRef.current.value = '';
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.description.trim()) {
      window.showToast?.('⚠️', 'Required', 'Issue description is mandatory', true); return;
    }
    setLoading(true);
    try {
      let res;
      const fieldName = attachment
        ? (attachment.type.startsWith('video/') ? 'video' : attachment.type === 'application/pdf' ? 'attachment' : 'image')
        : null;

      if (attachment && fieldName) {
        const fd = new FormData();
        Object.entries(form).forEach(([k, v]) => { if (v) fd.append(k, v); });
        fd.append(fieldName, attachment);
        res = await apiSubmitIssueWithFile(fd);
      } else {
        const payload = { ...form };
        if (!payload.department_id) delete payload.department_id;
        if (!payload.category_id)   delete payload.category_id;
        res = await apiSubmitIssue(payload);
      }

      const { issue, ai } = res.data;
      const deptLabel = issue.department_name || 'TBD';
      const needsSel  = ai?.needs_dept_selection || !issue.department_name;
      window.showToast?.('⚡', 'Issue Submitted!',
        `Priority: ${ai?.priority || issue.priority} · Dept: ${deptLabel}${needsSel ? ' ⚠️ Please select dept in My Issues' : ''}`
      );
      setTimeout(() => navigate('/my-issues'), 1600);
    } catch (err) {
      const msg = err.response?.data?.error || 'Submission failed';
      window.showToast?.('❌', 'Error', msg, true);
    } finally { setLoading(false); }
  }

  const pMap = { High: 'badge-high', Medium: 'badge-medium', Low: 'badge-low' };

  return (
    <div style={{ background: 'var(--gray-50)', minHeight: 'calc(100vh - 56px)' }}>
      {/* Topbar */}
      <div style={{ background: 'var(--white)', borderBottom: '2px solid var(--gray-200)', padding: '0 28px', height: 56, display: 'flex', alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 16, fontWeight: 700 }}>Report an Issue</div>
          <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Describe your problem — AI handles the rest</div>
        </div>
      </div>

      <div style={{ padding: '24px 28px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 20 }}>

          {/* Form */}
          <div className="card">
            <div className="card-header"><div className="card-title">Issue Details</div></div>
            <form onSubmit={handleSubmit}>

              <div className="form-group">
                <label className="form-label">Issue Title</label>
                <input type="text" className="form-control" value={form.title}
                  onChange={e => setForm({...form, title: e.target.value})} />
              </div>

              <div className="form-group">
                <label className="form-label">Description <span className="req">*</span></label>
                <textarea className="form-control" value={form.description}
                  onChange={e => onDescChange(e.target.value)} style={{ minHeight: 120 }} />
                <div className="form-hint">Be specific — location, time, severity help AI classify accurately</div>
              </div>

              {/* AI Live Result */}
              {aiResult && (
                <div style={{ background: '#f0fdf4', border: '1px solid var(--green-border)', borderLeft: '4px solid var(--green-dark)', padding: 16, marginBottom: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', color: 'var(--green-dark)', marginBottom: 12 }}>
                    🤖 AI Live Analysis
                    <span style={{ background: 'var(--green-dark)', color: 'var(--white)', fontFamily: 'var(--mono)', fontSize: 9, padding: '2px 6px' }}>LIVE</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--gray-500)', marginBottom: 6 }}>Priority</div>
                      <span className={`badge ${pMap[aiResult.priority]}`}>{aiResult.priority.toUpperCase()}</span>
                    </div>
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--gray-500)', marginBottom: 6 }}>Department</div>
                      {aiResult.needsDeptSelection
                        ? <span style={{ fontSize: 12, color: '#d97706', fontWeight: 700 }}>⚠️ Please select below</span>
                        : <span style={{ fontFamily: 'var(--mono)', fontSize: 13, fontWeight: 700, color: 'var(--blue-dark)' }}>{aiResult.dept}</span>
                      }
                    </div>
                  </div>
                  {aiResult.keywords.length > 0 && (
                    <div style={{ marginBottom: 10 }}>
                      <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--gray-500)', marginBottom: 6 }}>Keywords</div>
                      <div>{aiResult.keywords.map((k, i) => (
                        <span key={i} style={{ display: 'inline-block', background: k.flagged ? 'var(--red-light)' : 'var(--green-light)', color: k.flagged ? 'var(--red-dark)' : 'var(--green-dark)', border: `1px solid ${k.flagged ? 'var(--red-border)' : 'var(--green-border)'}`, fontFamily: 'var(--mono)', fontSize: 11, padding: '2px 8px', margin: 2 }}>{k.w}</span>
                      ))}</div>
                    </div>
                  )}
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--gray-500)', marginBottom: 4 }}>Reasoning</div>
                    <div style={{ fontSize: 12, color: 'var(--gray-600)', lineHeight: 1.55 }}>{aiResult.reason}</div>
                  </div>
                </div>
              )}

              <div style={{ height: 1, background: 'var(--gray-200)', margin: '16px 0' }}></div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">Department {aiResult?.needsDeptSelection && <span className="req">* required</span>}</label>
                  <select className="form-control" value={form.department_id} onChange={e => onDeptChange(e.target.value)}
                    style={aiResult?.needsDeptSelection && !form.department_id ? { borderColor: '#d97706' } : {}}>
                    <option value="">AI will auto-assign</option>
                    {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                  {aiResult?.needsDeptSelection && !form.department_id && (
                    <div style={{ fontSize: 11, color: '#d97706', marginTop: 4 }}>⚠️ AI couldn't detect dept — please select manually</div>
                  )}
                </div>
                <div className="form-group">
                  <label className="form-label">Category</label>
                  <select className="form-control" value={form.category_id} onChange={e => setForm({...form, category_id: e.target.value})} disabled={!categories.length}>
                    <option value="">Select department first</option>
                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Location</label>
                  <input type="text" className="form-control" value={form.location}
                    onChange={e => setForm({...form, location: e.target.value})} />
                </div>
                <div className="form-group">
                  <label className="form-label">Visibility</label>
                  <select className="form-control" value={form.visibility} onChange={e => setForm({...form, visibility: e.target.value})}>
                    <option value="private">Private (only you + admins)</option>
                    <option value="public">Public (visible to all users)</option>
                  </select>
                </div>
              </div>

              {/* ── File / Photo / Video Attachment ── */}
              <div style={{ marginTop: 8, marginBottom: 16 }}>
                <label className="form-label">Attachment <span style={{ fontSize: 11, color: 'var(--gray-400)', fontWeight: 400 }}>(Optional — photo, video, or PDF)</span></label>

                {!attachment ? (
                  <div
                    onClick={() => fileRef.current?.click()}
                    style={{
                      border: '2px dashed var(--border)', borderRadius: 4, padding: '24px 20px',
                      textAlign: 'center', cursor: 'pointer', background: 'var(--gray-50)',
                      transition: 'border-color 0.2s',
                    }}
                    onMouseOver={e => e.currentTarget.style.borderColor = 'var(--blue-dark)'}
                    onMouseOut={e => e.currentTarget.style.borderColor = 'var(--border)'}
                  >
                    <div style={{ fontSize: 28, marginBottom: 6 }}>📎</div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--gray-700)' }}>Click to attach a file</div>
                    <div style={{ fontSize: 11, color: 'var(--gray-400)', marginTop: 4 }}>
                      Images (PNG/JPG/WebP/GIF) · Videos (MP4/MOV) · PDF — Max {MAX_MB}MB
                    </div>
                    <input ref={fileRef} type="file"
                      accept="image/*,video/mp4,video/quicktime,application/pdf"
                      style={{ display: 'none' }} onChange={onFileChange} />
                  </div>
                ) : (
                  <div style={{ border: '1px solid var(--border)', background: 'var(--gray-50)', padding: 14 }}>
                    {previewType === 'image' && (
                      <img src={preview} alt="Preview" style={{ maxWidth: '100%', maxHeight: 200, objectFit: 'contain', display: 'block', marginBottom: 10 }} />
                    )}
                    {previewType === 'video' && (
                      <video src={preview} controls style={{ maxWidth: '100%', maxHeight: 200, display: 'block', marginBottom: 10 }} />
                    )}
                    {previewType === 'file' && (
                      <div style={{ fontSize: 14, marginBottom: 10 }}>📄 {attachment.name}</div>
                    )}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div style={{ fontSize: 12, color: 'var(--gray-600)' }}>
                        <strong>{attachment.name}</strong> · {(attachment.size / 1024 / 1024).toFixed(2)} MB
                      </div>
                      <button type="button" onClick={removeAttachment}
                        style={{ background: 'none', border: '1px solid var(--border)', cursor: 'pointer', fontSize: 12, color: 'var(--gray-500)', padding: '4px 10px' }}>
                        ✕ Remove
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={loading}>
                {loading ? '⏳ Submitting...' : '⚡ Submit Issue'}
              </button>
            </form>
          </div>

          {/* Info panel */}
          <div>
            <div className="card" style={{ marginBottom: 16 }}>
              <div className="card-header"><div className="card-title">How It Works</div></div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                {[
                  ['✓', 'done',    'Describe your issue',      'Plain language, no forms to fill'],
                  ['●', 'current', 'AI classifies instantly',  'Priority + Department auto-assigned'],
                  ['3', 'pending', 'Notification sent to department',  'Admin notified immediately'],
                  ['4', 'pending', 'Track your issue',          'Live status via My Issues'],
                ].map(([dot, cls, title, sub], i) => (
                  <div key={i} style={{ display: 'flex', gap: 14, paddingBottom: i < 3 ? 18 : 0, position: 'relative' }}>
                    {i < 3 && <div style={{ position: 'absolute', left: 11, top: 24, bottom: 0, width: 1, background: 'var(--gray-200)' }}></div>}
                    <div style={{ width: 24, height: 24, flexShrink: 0, border: '2px solid', borderColor: cls === 'done' ? 'var(--green-dark)' : cls === 'current' ? 'var(--blue-dark)' : 'var(--gray-300)', background: cls === 'done' ? 'var(--green-dark)' : cls === 'current' ? 'var(--blue-dark)' : 'var(--white)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, color: cls === 'pending' ? 'var(--gray-400)' : 'var(--white)', zIndex: 1, position: 'relative' }}>{dot}</div>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>{title}</div>
                      <div style={{ fontSize: 12, color: 'var(--gray-500)', marginTop: 2 }}>{sub}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card" style={{ marginBottom: 16 }}>
              <div className="card-header"><div className="card-title">Priority Guide</div></div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {[
                  { prio: 'HIGH',   bg: 'var(--red-light)',   border: 'var(--red-border)',   left: 'var(--red-dark)',  text: 'Safety hazards, electrical issues, water leaks, fire, gas leaks' },
                  { prio: 'MEDIUM', bg: 'var(--amber-light)', border: 'var(--amber-border)', left: '#d97706',          text: 'WiFi/IT failures, projectors, academic disruptions, exam halls' },
                  { prio: 'LOW',    bg: 'var(--green-light)', border: 'var(--green-border)', left: 'var(--green-dark)',text: 'Minor comfort issues, cosmetic damage, suggestions' },
                ].map(p => (
                  <div key={p.prio} style={{ background: p.bg, border: `1px solid ${p.border}`, borderLeft: `4px solid ${p.left}`, padding: 12 }}>
                    <div style={{ marginBottom: 4 }}><span className={`badge badge-${p.prio.toLowerCase()}`}>{p.prio}</span></div>
                    <div style={{ fontSize: 11, color: p.left, lineHeight: 1.5 }}>{p.text}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card">
              <div className="card-header"><div className="card-title">Attachment Tips</div></div>
              <div style={{ fontSize: 12, color: 'var(--gray-600)', lineHeight: 1.7 }}>
                📸 <strong>Photos</strong> — Show physical damage, leaks, or hazards<br/>
                🎬 <strong>Videos</strong> — Demonstrate flickering lights, sounds, or intermittent issues<br/>
                📄 <strong>PDF</strong> — Attach relevant documents or logs<br/>
                <span style={{ color: 'var(--gray-400)', fontSize: 11 }}>Max {MAX_MB}MB per file</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
