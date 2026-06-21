// UNIFIX – Login.jsx (updated: forgot password with security questions)
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiLogin, setAuth, apiForgotGetQuestions, apiForgotVerifyAnswers, apiForgotReset } from '../api';

const STRONG_PASSWORD_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,}$/;

// ── Forgot Password Modal ─────────────────────────────────────────
function ForgotModal({ onClose }) {
  const [fpStep, setFpStep]     = useState(0); // 0=email, 1=questions, 2=new pw, 3=done
  const [email, setEmail]       = useState('');
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers]   = useState(['', '']);
  const [resetToken, setToken]  = useState('');
  const [newPw, setNewPw]       = useState('');
  const [confirmPw, setConfirm] = useState('');
  const [loading, setLoading]   = useState(false);

  async function submitEmail(e) {
    e.preventDefault();
    if (!email.trim()) { window.showToast?.('⚠️', 'Required', 'Enter your email', true); return; }
    setLoading(true);
    try {
      const r = await apiForgotGetQuestions({ email });
      setQuestions(r.data.questions);
      setFpStep(1);
    } catch(err) {
      window.showToast?.('❌', 'Error', err.response?.data?.error || 'Failed', true);
    } finally { setLoading(false); }
  }

  async function submitAnswers(e) {
    e.preventDefault();
    if (answers.some(a => !a.trim())) { window.showToast?.('⚠️', 'Required', 'Answer both questions', true); return; }
    setLoading(true);
    try {
      const r = await apiForgotVerifyAnswers({
        email,
        answers: questions.map((q, i) => ({ question: q.question, answer: answers[i] })),
      });
      setToken(r.data.reset_token);
      setFpStep(2);
    } catch(err) {
      window.showToast?.('❌', 'Wrong Answers', err.response?.data?.error || 'Incorrect answers', true);
    } finally { setLoading(false); }
  }

  async function submitNewPw(e) {
    e.preventDefault();
    if (!STRONG_PASSWORD_RE.test(newPw)) {
      window.showToast?.('⚠️', 'Weak', 'Use 8+ chars with uppercase, lowercase, number, and special character', true); return;
    }
    if (newPw !== confirmPw) { window.showToast?.('⚠️', 'Mismatch', 'Passwords do not match', true); return; }
    setLoading(true);
    try {
      await apiForgotReset({ reset_token: resetToken, new_password: newPw });
      setFpStep(3);
    } catch(err) {
      window.showToast?.('❌', 'Error', err.response?.data?.error || 'Reset failed', true);
    } finally { setLoading(false); }
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div style={{ background: 'var(--white)', width: '100%', maxWidth: 460, padding: 32, position: 'relative', boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: 12, right: 16, background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: 'var(--gray-500)' }}>×</button>
        <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 4 }}>Reset Password</h3>

        {fpStep === 0 && (
          <>
            <p style={{ fontSize: 13, color: 'var(--gray-500)', marginBottom: 20 }}>Enter your registered email to receive security questions.</p>
            <form onSubmit={submitEmail}>
              <div className="form-group">
                <label className="form-label">Email Address</label>
                <input type="email" className="form-control" value={email} onChange={e => setEmail(e.target.value)} />
              </div>
              <button type="submit" className="btn btn-primary btn-block" disabled={loading}>{loading ? 'Checking...' : 'Continue →'}</button>
            </form>
          </>
        )}

        {fpStep === 1 && (
          <>
            <p style={{ fontSize: 13, color: 'var(--gray-500)', marginBottom: 20 }}>Answer the 2 security questions below.</p>
            <form onSubmit={submitAnswers}>
              {questions.map((q, i) => (
                <div key={i} className="form-group">
                  <label className="form-label">{q.question}</label>
                  <input type="text" className="form-control" value={answers[i]} onChange={e => setAnswers(prev => prev.map((a, idx) => idx === i ? e.target.value : a))} />
                </div>
              ))}
              <button type="submit" className="btn btn-primary btn-block" disabled={loading}>{loading ? 'Verifying...' : 'Verify Answers'}</button>
            </form>
          </>
        )}

        {fpStep === 2 && (
          <>
            <p style={{ fontSize: 13, color: 'var(--gray-500)', marginBottom: 20 }}>Answers verified! Set your new password.</p>
            <form onSubmit={submitNewPw}>
              <div className="form-group">
                <label className="form-label">New Password</label>
                <input type="password" className="form-control" value={newPw} onChange={e => setNewPw(e.target.value)} />
                <div className="form-hint">8+ chars with uppercase, lowercase, number, and special character</div>
              </div>
              <div className="form-group">
                <label className="form-label">Confirm Password</label>
                <input type="password" className="form-control" value={confirmPw} onChange={e => setConfirm(e.target.value)} />
              </div>
              <button type="submit" className="btn btn-primary btn-block" disabled={loading}>{loading ? 'Resetting...' : 'Reset Password'}</button>
            </form>
          </>
        )}

        {fpStep === 3 && (
          <div style={{ textAlign: 'center', padding: '20px 0' }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>✅</div>
            <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>Password Reset Successful!</div>
            <p style={{ fontSize: 13, color: 'var(--gray-500)', marginBottom: 20 }}>You can now log in with your new password.</p>
            <button className="btn btn-primary" onClick={onClose}>Go to Login</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main Login Component ──────────────────────────────────────────
export default function Login() {
  const [form, setForm]       = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [showForgot, setForgot] = useState(false);
  const navigate = useNavigate();

  async function handleLogin(e) {
    e.preventDefault();
    if (!form.email || !form.password) {
      window.showToast?.('⚠️', 'Required', 'Please enter email and password', true); return;
    }
    setLoading(true);
    try {
      const res = await apiLogin(form);
      const { token, user } = res.data;
      setAuth(token, user);
      window.showToast?.('👋', `Welcome back, ${user.name}!`, `Signed in as ${user.role}`);
      if (user.role === 'super_admin') navigate('/superadmin');
      else if (user.role === 'dept_admin') navigate('/admin');
      else navigate('/dashboard');
    } catch (err) {
      const msg = err.response?.data?.error || 'Login failed';
      window.showToast?.('❌', 'Error', msg, true);
    } finally { setLoading(false); }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'grid', gridTemplateColumns: '380px 1fr' }}>
      {showForgot && <ForgotModal onClose={() => setForgot(false)} />}

      {/* Left panel */}
      <div style={{ background: 'var(--blue-dark)', padding: '48px 40px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 32 }}>
          <div style={{ width: 36, height: 36, background: 'var(--green-dark)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--mono)', fontSize: 14, fontWeight: 700, color: 'var(--white)' }}>UF</div>
          <span style={{ fontSize: 22, fontWeight: 800, letterSpacing: 3, color: 'var(--white)' }}>UNIFIX</span>
        </div>
        <h1 style={{ fontSize: 34, fontWeight: 800, color: 'var(--white)', letterSpacing: -1, lineHeight: 1.1, marginBottom: 14 }}>
          Campus Issue<br />Management
        </h1>
        <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13, lineHeight: 1.65, marginBottom: 36 }}>
          AI-powered complaint routing that gets the right people working on the right problems — automatically.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {['Auto-classification with NLP keyword extraction', 'Role-based access: Student → Dept Admin → Super Admin', 'SLA tracking with automatic breach alerts', 'Notifications for all status changes'].map((t, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 8, height: 8, background: 'var(--green-mid)', flexShrink: 0 }}></div>
              <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.6)' }}>{t}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Right panel */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 40, background: 'var(--white)' }}>
        <div style={{ width: '100%', maxWidth: 400 }}>
          <h2 style={{ fontSize: 24, fontWeight: 700, marginBottom: 6 }}>Sign In</h2>
          <p style={{ fontSize: 13, color: 'var(--gray-500)', marginBottom: 28 }}>Enter your credentials to continue</p>

          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label className="form-label">Email Address <span className="req">*</span></label>
              <input type="email" className="form-control" value={form.email} onChange={e => setForm({...form, email: e.target.value})} />
            </div>
            <div className="form-group">
              <label className="form-label">Password <span className="req">*</span></label>
              <input type="password" className="form-control" value={form.password} onChange={e => setForm({...form, password: e.target.value})} />
            </div>
            <div style={{ textAlign: 'right', marginBottom: 12, marginTop: -8 }}>
              <button type="button" onClick={() => setForgot(true)} style={{ background: 'none', border: 'none', color: 'var(--blue-dark)', fontSize: 13, cursor: 'pointer', fontWeight: 600, padding: 0 }}>
                Forgot Password?
              </button>
            </div>
            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div style={{ textAlign: 'center', margin: '20px 0', position: 'relative' }}>
            <div style={{ height: 1, background: 'var(--gray-200)', position: 'absolute', top: '50%', left: 0, right: 0 }}></div>
            <span style={{ background: 'var(--white)', padding: '0 12px', color: 'var(--gray-400)', fontSize: 12, position: 'relative' }}>or</span>
          </div>

          <p style={{ textAlign: 'center', fontSize: 13, color: 'var(--gray-500)' }}>
            Don't have an account?{' '}
            <Link to="/register" style={{ color: 'var(--blue-dark)', fontWeight: 600, textDecoration: 'none' }}>Register here</Link>
          </p>

        </div>
      </div>
    </div>
  );
}
