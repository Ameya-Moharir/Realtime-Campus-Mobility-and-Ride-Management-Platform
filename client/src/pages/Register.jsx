import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function Register() {
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'passenger', phone: '', vehicle_number: '', license_number: '', vehicle_type: 'e-rickshaw' });
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await register(form);
      navigate('/');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)', padding: '20px' }}>
      <div style={{ width: '100%', maxWidth: '440px' }}>
        <div style={{ textAlign: 'center', marginBottom: '28px' }}>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '28px', fontWeight: '700', color: 'var(--accent)' }}>
            Ride<span style={{ color: 'var(--text)' }}>X</span>
          </div>
        </div>

        <div className="card">
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '18px', fontWeight: '600', marginBottom: '20px' }}>Create account</h2>

          {/* Role toggle */}
          <div style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
            {['passenger', 'driver'].map(r => (
              <button key={r} type="button"
                className={`btn ${form.role === r ? 'btn-primary' : 'btn-ghost'}`}
                style={{ flex: 1 }}
                onClick={() => setForm(f => ({ ...f, role: r }))}>
                {r === 'passenger' ? '🧑 Passenger' : '🛺 Driver'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit}>
            <div className="grid-2">
              <div className="form-group">
                <label className="label">Full Name</label>
                <input className="input" placeholder="Arjun Singh" value={form.name} onChange={set('name')} required />
              </div>
              <div className="form-group">
                <label className="label">Phone</label>
                <input className="input" placeholder="9876543210" value={form.phone} onChange={set('phone')} />
              </div>
            </div>
            <div className="form-group">
              <label className="label">Email</label>
              <input className="input" type="email" placeholder="you@iitr.ac.in" value={form.email} onChange={set('email')} required />
            </div>
            <div className="form-group">
              <label className="label">Password</label>
              <input className="input" type="password" placeholder="Min 6 characters" value={form.password} onChange={set('password')} required minLength={6} />
            </div>

            {form.role === 'driver' && (
              <>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="label">Vehicle Number</label>
                    <input className="input" placeholder="UK07 E1234" value={form.vehicle_number} onChange={set('vehicle_number')} required />
                  </div>
                  <div className="form-group">
                    <label className="label">License Number</label>
                    <input className="input" placeholder="UK-0420230012345" value={form.license_number} onChange={set('license_number')} required />
                  </div>
                </div>
                <div className="form-group">
                  <label className="label">Vehicle Type</label>
                  <select className="input" value={form.vehicle_type} onChange={set('vehicle_type')}>
                    <option value="e-rickshaw">E-Rickshaw</option>
                    <option value="cycle-rickshaw">Cycle Rickshaw</option>
                    <option value="golf-cart">Golf Cart</option>
                  </select>
                </div>
              </>
            )}

            <button className="btn btn-primary btn-full btn-lg" type="submit" disabled={loading}>
              {loading ? <span className="spinner" /> : 'Create account'}
            </button>
          </form>

          <div style={{ marginTop: '16px', textAlign: 'center', color: 'var(--text-2)', fontSize: '13px' }}>
            Already have an account? <Link to="/login" style={{ color: 'var(--accent)', textDecoration: 'none' }}>Sign in</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
