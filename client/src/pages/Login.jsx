import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

const handleSubmit = async (e) => {
  e.preventDefault();
  setLoading(true);
  try {
    await login(form.email, form.password);
    navigate('/');
  } catch (err) {
    const msg = err.response?.data?.error || 'Login failed';
    // Force new toast instance each time by using a unique key approach
    toast.error(msg);
  } finally {
    setLoading(false);
  }
};

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)', padding: '20px' }}>
      <div style={{ width: '100%', maxWidth: '400px' }}>
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '28px', fontWeight: '700', color: 'var(--accent)', marginBottom: '6px' }}>
            Ride<span style={{ color: 'var(--text)' }}>X</span>
          </div>
          <div style={{ color: 'var(--text-2)', fontSize: '15px' }}>Campus Mobility Platform</div>
        </div>

        <div className="card">
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '18px', fontWeight: '600', marginBottom: '20px' }}>Sign in</h2>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="label">Email</label>
              <input className="input" type="email" placeholder="you@iitr.ac.in" value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))} required />
            </div>
            <div className="form-group">
              <label className="label">Password</label>
              <input className="input" type="password" placeholder="••••••••" value={form.password}
                onChange={e => setForm(f => ({ ...f, password: e.target.value }))} required />
            </div>
            <button className="btn btn-primary btn-full btn-lg" type="submit" disabled={loading}>
              {loading ? <span className="spinner" /> : 'Sign in'}
            </button>
          </form>

          <div style={{ marginTop: '16px', textAlign: 'center', color: 'var(--text-2)', fontSize: '13px' }}>
            Don't have an account? <Link to="/register" style={{ color: 'var(--accent)', textDecoration: 'none' }}>Register</Link>
          </div>

          <div className="divider" />
<div style={{ fontSize:'12px', color:'var(--text-3)' }}>
  <div style={{ fontWeight:'600', marginBottom:'6px', color:'var(--text-2)' }}>Demo Accounts</div>
  {[
    { role:'Passenger', email:'rohan@iitr.ac.in', password:'password' },
    { role:'Driver',    email:'driver@iitr.ac.in', password:'password' },
    { role:'Admin',     email:'admin@ridex.in',    password:'admin123' },
  ].map(({ role, email, password }) => (
    <div key={role} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'4px' }}>
      <span style={{ color:'var(--text-3)' }}>{role}</span>
      <button
        type="button"
        style={{ fontSize:'11px', color:'var(--accent)', background:'none', border:'none', cursor:'pointer', padding:0 }}
        onClick={() => setForm({ email, password })}
      >
        {email}
      </button>
    </div>
  ))}
  <div style={{ fontSize:'11px', color:'var(--text-3)', marginTop:'4px' }}>Click email to autofill</div>
</div>
        </div>
      </div>
    </div>
  );
}
