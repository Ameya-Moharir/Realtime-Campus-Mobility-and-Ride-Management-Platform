import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/helpers';

export default function PassengerProfile() {
  const { user, updateProfile } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ name: '', phone: '' });
  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '', confirm: '' });
  const [stats, setStats] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  useEffect(() => {
    if (user) setForm({ name: user.name || '', phone: user.phone || '' });
    api.get('/rides/passenger-stats').then(({ data }) => setStats(data)).catch(() => {});
  }, [user]);

  const saveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.patch('/auth/profile', form);
      updateProfile(data);
      toast.success('Profile updated');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    if (pwForm.new_password !== pwForm.confirm)
      return toast.error('Passwords do not match');
    if (pwForm.new_password.length < 6)
      return toast.error('Password must be at least 6 characters');
    setSavingPw(true);
    try {
      await api.patch('/auth/password', { current_password: pwForm.current_password, new_password: pwForm.new_password });
      toast.success('Password changed');
      setPwForm({ current_password: '', new_password: '', confirm: '' });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to change password');
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div>
      <h1 className="page-title">My Profile</h1>

      {/* Stats summary */}
      {stats && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '24px' }}>
          {[
            { label: 'Total Rides', value: stats.total_rides, color: 'var(--accent)' },
            { label: 'Completed', value: stats.completed, color: 'var(--green)' },
            { label: 'Cancelled', value: stats.cancelled, color: 'var(--red)' },
            { label: 'This Month', value: stats.this_month, color: 'var(--purple)' },
          ].map(s => (
            <div key={s.label} className="stat-card">
              <div className="stat-label">{s.label}</div>
              <div className="stat-value" style={{ color: s.color }}>{s.value}</div>
            </div>
          ))}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
        {/* Profile info */}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '20px' }}>
            <div style={{ width: 56, height: 56, background: 'var(--accent-dim)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-display)', fontWeight: '700', fontSize: '20px', color: 'var(--accent)', flexShrink: 0 }}>
              {user?.name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div style={{ fontWeight: '600', fontFamily: 'var(--font-display)', fontSize: '16px' }}>{user?.name}</div>
              <div style={{ color: 'var(--text-2)', fontSize: '13px' }}>{user?.email}</div>
              <div style={{ fontSize: '11px', color: 'var(--text-3)', marginTop: '2px' }}>Member since {formatDate(user?.created_at)}</div>
            </div>
          </div>

          <form onSubmit={saveProfile}>
            <div className="form-group">
              <label className="label">Full Name</label>
              <input className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
            </div>
            <div className="form-group">
              <label className="label">Phone Number</label>
              <input className="input" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="9876543210" />
            </div>
            <div className="form-group">
              <label className="label">Email</label>
              <input className="input" value={user?.email || ''} disabled style={{ opacity: 0.5 }} />
              <div style={{ fontSize: '11px', color: 'var(--text-3)' }}>Email cannot be changed</div>
            </div>
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? <><span className="spinner" style={{ width: 14, height: 14 }} /> Saving...</> : 'Save Changes'}
            </button>
          </form>
        </div>

        {/* Change password */}
        <div className="card">
          <div style={{ fontWeight: '600', fontFamily: 'var(--font-display)', fontSize: '16px', marginBottom: '20px' }}>Change Password</div>
          <form onSubmit={savePassword}>
            <div className="form-group">
              <label className="label">Current Password</label>
              <input className="input" type="password" value={pwForm.current_password}
                onChange={e => setPwForm(f => ({ ...f, current_password: e.target.value }))} required />
            </div>
            <div className="form-group">
              <label className="label">New Password</label>
              <input className="input" type="password" value={pwForm.new_password}
                onChange={e => setPwForm(f => ({ ...f, new_password: e.target.value }))} required minLength={6} />
            </div>
            <div className="form-group">
              <label className="label">Confirm New Password</label>
              <input className="input" type="password" value={pwForm.confirm}
                onChange={e => setPwForm(f => ({ ...f, confirm: e.target.value }))} required />
            </div>
            <button className="btn btn-ghost" type="submit" disabled={savingPw}>
              {savingPw ? <span className="spinner" style={{ width: 14, height: 14 }} /> : 'Update Password'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
