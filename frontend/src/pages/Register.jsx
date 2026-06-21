// UNIFIX – Register.jsx (updated: reg_no, faculty_id, security questions)
import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRegister, apiSecurityQuestions } from '../api';

const STEPS = ['Account Info', 'Security Questions'];
const SRMAP_DOMAIN = '@srmap.edu.in';
const STRONG_PASSWORD_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,}$/;
const STUDENT_REG_NO_RE = /^AP\d{11}$/;
const FACULTY_ID_RE = /^\d{5}$/;

const ACADEMIC_DEPARTMENTS = [
  'Computer Science & Engineering (CSE)',
  'Electronics & Communication Engineering (ECE)',
  'Electrical & Electronics Engineering (EEE)',
  'Mechanical Engineering',
  'Civil Engineering',
  'Information Technology (IT)',
  'Data Science / AI & ML',
  'MBA',
  'BBA',
  'Commerce',
  'Humanities',
  'Other',
];

export default function Register() {
  const [step, setStep]       = useState(0);
  const [form, setForm]       = useState({ name: '', email: '', password: '', role: 'student', academic_department: '', reg_no: '', faculty_id: '' });
  const [allQuestions, setAllQ] = useState([]);
  const [selectedQA, setSelQA]  = useState([
    { question: '', answer: '' },
    { question: '', answer: '' },
    { question: '', answer: '' },
    { question: '', answer: '' },
  ]);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    apiSecurityQuestions().then(r => setAllQ(r.data.questions || [])).catch(() => {});
  }, []);

  function setQA(i, field, val) {
    setSelQA(prev => prev.map((qa, idx) => idx === i ? { ...qa, [field]: val } : qa));
  }

  function availableQs(idx) {
    const used = selectedQA.map((q, i) => i !== idx ? q.question : '').filter(Boolean);
    return allQuestions.filter(q => !used.includes(q));
  }

  function nextStep(e) {
    e.preventDefault();
    const { name, email, password, role, academic_department, reg_no, faculty_id } = form;
    if (!name || !email || !password) {
      window.showToast?.('⚠️', 'Required', 'Please fill all fields', true); return;
    }
    if (!email.toLowerCase().endsWith(SRMAP_DOMAIN)) {
      window.showToast?.('⚠️', 'Invalid Email', `Email must end with ${SRMAP_DOMAIN}`, true); return;
    }
    if (!academic_department) {
      window.showToast?.('⚠️', 'Required', 'Please select your academic department', true); return;
    }
    if (!STRONG_PASSWORD_RE.test(password)) {
      window.showToast?.('⚠️', 'Weak Password', 'Use 8+ chars with uppercase, lowercase, number, and special character', true); return;
    }
    if (role === 'student' && !reg_no.trim()) {
      window.showToast?.('⚠️', 'Required', 'Registration number is required', true); return;
    }
    if (role === 'student' && !STUDENT_REG_NO_RE.test(reg_no.trim().toUpperCase())) {
      window.showToast?.('⚠️', 'Invalid Registration Number', 'Registration number must be AP followed by 11 digits', true); return;
    }
    if (role === 'faculty' && !faculty_id.trim()) {
      window.showToast?.('⚠️', 'Required', 'Faculty ID is required', true); return;
    }
    if (role === 'faculty' && !FACULTY_ID_RE.test(faculty_id.trim())) {
      window.showToast?.('⚠️', 'Invalid Faculty ID', 'Faculty ID must be exactly 5 digits', true); return;
    }
    setStep(1);
  }

  async function handleRegister(e) {
    e.preventDefault();
    for (let i = 0; i < 4; i++) {
      if (!selectedQA[i].question || !selectedQA[i].answer.trim()) {
        window.showToast?.('⚠️', 'Required', `Please answer security question ${i + 1}`, true); return;
      }
    }
    const uniqueQs = new Set(selectedQA.map(q => q.question));
    if (uniqueQs.size < 4) {
      window.showToast?.('⚠️', 'Duplicate', 'Please select 4 different security questions', true); return;
    }
    setLoading(true);
    try {
      await apiRegister({
        name:        form.name,
        email:       form.email,
        password:    form.password,
        role:        form.role,
        academic_department: form.academic_department,
        reg_no:      form.reg_no || undefined,
        faculty_id:  form.faculty_id || undefined,
        security_qa: selectedQA,
      });
      window.showToast?.('✅', 'Registered!', 'Your account is pending admin approval');
      setTimeout(() => navigate('/login'), 1800);
    } catch (err) {
      const msg = err.response?.data?.error || 'Registration failed';
      window.showToast?.('❌', 'Error', msg, true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'grid', gridTemplateColumns: '380px 1fr' }}>
      {/* Left panel */}
      <div style={{ background: 'var(--blue-dark)', padding: '48px 40px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 32 }}>
          <div style={{ width: 36, height: 36, background: 'var(--green-dark)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--mono)', fontSize: 14, fontWeight: 700, color: 'var(--white)' }}>UF</div>
          <span style={{ fontSize: 22, fontWeight: 800, letterSpacing: 3, color: 'var(--white)' }}>UNIFIX</span>
        </div>
        <h1 style={{ fontSize: 34, fontWeight: 800, color: 'var(--white)', letterSpacing: -1, lineHeight: 1.1, marginBottom: 14 }}>
          Join the<br />Campus System
        </h1>
        <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13, lineHeight: 1.65, marginBottom: 28 }}>
          Create your account to start reporting campus issues. Your account will be reviewed by the Super Admin.
        </p>
        {/* Step indicators */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {STEPS.map((s, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 28, height: 28, borderRadius: '50%', background: i <= step ? 'var(--green-dark)' : 'rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, color: 'var(--white)', flexShrink: 0 }}>
                {i < step ? '✓' : i + 1}
              </div>
              <span style={{ fontSize: 13, color: i <= step ? 'var(--white)' : 'rgba(255,255,255,0.45)', fontWeight: i === step ? 700 : 400 }}>{s}</span>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 32, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', padding: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: 6 }}>Security Note</div>
          <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.55)', lineHeight: 1.6 }}>
            You will set 4 security questions during registration. You'll need to answer any 2 of them to reset your password.
          </div>
        </div>
      </div>

      {/* Right panel */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 32px', background: 'var(--white)', overflowY: 'auto' }}>
        <div style={{ width: '100%', maxWidth: 480 }}>

          {step === 0 && (
            <>
              <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>Account Information</h2>
              <p style={{ fontSize: 13, color: 'var(--gray-500)', marginBottom: 24 }}>Step 1 of 2 — Basic details</p>
              <form onSubmit={nextStep}>
                <div className="form-group">
                  <label className="form-label">Full Name <span className="req">*</span></label>
                  <input type="text" className="form-control" value={form.name} onChange={e => setForm({...form, name: e.target.value})} />
                </div>
                <div className="form-group">
                  <label className="form-label">University Email <span className="req">*</span></label>
                  <input type="email" className="form-control" value={form.email} onChange={e => setForm({...form, email: e.target.value})} />
                    <div className="form-hint">Use your official SRMAP email (ends with @srmap.edu.in)</div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="form-group">
                    <label className="form-label">Password <span className="req">*</span></label>
                    <input type="password" className="form-control" value={form.password} onChange={e => setForm({...form, password: e.target.value})} />
                    <div className="form-hint">Min 8 chars with uppercase, lowercase, number, and special character</div>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Role <span className="req">*</span></label>
                    <select className="form-control" value={form.role} onChange={e => setForm({...form, role: e.target.value, reg_no: '', faculty_id: ''})}>
                      <option value="student">Student</option>
                      <option value="faculty">Faculty</option>
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Academic Department <span className="req">*</span></label>
                  <select className="form-control" value={form.academic_department} onChange={e => setForm({...form, academic_department: e.target.value})}>
                    <option value="">Select Academic Department</option>
                    {ACADEMIC_DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                {form.role === 'student' && (
                  <div className="form-group">
                    <label className="form-label">Registration Number <span className="req">*</span></label>
                    <input
                      type="text"
                      className="form-control"
                      value={form.reg_no}
                      maxLength={13}
                      onChange={e => setForm({...form, reg_no: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 13)})}
                    />
                    <div className="form-hint">Format: AP followed by 11 digits (e.g. AP12345678901)</div>
                  </div>
                )}
                {form.role === 'faculty' && (
                  <div className="form-group">
                    <label className="form-label">Faculty ID <span className="req">*</span></label>
                    <input
                      type="text"
                      className="form-control"
                      value={form.faculty_id}
                      maxLength={5}
                      inputMode="numeric"
                      onChange={e => setForm({...form, faculty_id: e.target.value.replace(/\D/g, '').slice(0, 5)})}
                    />
                    <div className="form-hint">Your official 5-digit faculty ID (e.g. 12345)</div>
                  </div>
                )}
                <button type="submit" className="btn btn-primary btn-block btn-lg" style={{ marginTop: 8 }}>
                  Continue →
                </button>
              </form>
            </>
          )}

          {step === 1 && (
            <>
              <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>Security Questions</h2>
              <p style={{ fontSize: 13, color: 'var(--gray-500)', marginBottom: 4 }}>Step 2 of 2 — Set 4 security questions for password recovery</p>
              <div style={{ background: 'var(--amber-light)', border: '1px solid var(--amber-border)', borderLeft: '4px solid #d97706', padding: '10px 12px', marginBottom: 20, fontSize: 12, color: 'var(--amber-dark)' }}>
                ⚠️ You will need to answer 2 of these 4 questions to reset your password. Choose questions you can remember easily.
              </div>
              <form onSubmit={handleRegister}>
                {selectedQA.map((qa, i) => (
                  <div key={i} className="form-group" style={{ background: 'var(--gray-50)', border: '1px solid var(--border)', padding: 14, marginBottom: 12 }}>
                    <label className="form-label">Security Question {i + 1} <span className="req">*</span></label>
                    <select className="form-control" value={qa.question} onChange={e => setQA(i, 'question', e.target.value)} style={{ marginBottom: 8 }}>
                      <option value="">Select a question...</option>
                      {availableQs(i).map(q => <option key={q} value={q}>{q}</option>)}
                      {qa.question && !availableQs(i).includes(qa.question) && <option value={qa.question}>{qa.question}</option>}
                    </select>
                    <input type="text" className="form-control" placeholder="Your answer" value={qa.answer} onChange={e => setQA(i, 'answer', e.target.value)} />
                  </div>
                ))}
                <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                  <button type="button" className="btn btn-outline" onClick={() => setStep(0)} style={{ flex: 1 }}>← Back</button>
                  <button type="submit" className="btn btn-primary" disabled={loading} style={{ flex: 2 }}>
                    {loading ? 'Creating Account...' : 'Create Account'}
                  </button>
                </div>
              </form>
            </>
          )}

          <p style={{ textAlign: 'center', fontSize: 13, color: 'var(--gray-500)', marginTop: 16 }}>
            Already have an account?{' '}
            <Link to="/login" style={{ color: 'var(--blue-dark)', fontWeight: 600, textDecoration: 'none' }}>Sign In</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
