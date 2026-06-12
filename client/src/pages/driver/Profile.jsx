import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/helpers';

export default function DriverProfile() {
  const { user, profile, updateProfile } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ name: '', phone: '', vehicle_number: '', license_number: '', vehicle_type: 'e-rickshaw' });
  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '', confirm: '' });
  const [saving, setSaving] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name || '',
        phone: user.phone || '',
        vehicle_number: profile?.vehicle_number || '',
        license_number: profile?.license_number || '',
        vehicle_type: profile?.vehicle_type || 'e-rickshaw',
      });
    }
  }, [user, profile]);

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
    if (pwForm.new_password !== pwForm.confirm) return toast.error('Passwords do not match');
    setSavingPw(true);
    try {
      await api.patch('/auth/password', { current_password: pwForm.current_password, new_password: pwForm.new_password });
      toast.success('Password changed');
      setPwForm({ current_password: '', new_password: '', confirm: '' });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed');
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div>
      <h1 className="page-title">Driver Profile</h1>

      {/* Driver stats banner */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '24px' }}>
        <div className="stat-card">
          <div className="stat-label">Total Rides</div>
          <div className="stat-value" style={{ color: 'var(--accent)' }}>{profile?.total_rides || 0}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Avg Rating</div>
          <div className="stat-value" style={{ color: 'var(--orange)' }}>
            ⭐ {parseFloat(profile?.avg_rating || 0).toFixed(1)}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Status</div>
          <div style={{ marginTop: '8px' }}>
            <span className={`badge ${profile?.is_online ? 'badge-online' : 'badge-offline'}`} style={{ fontSize: '14px', padding: '4px 14px' }}>
              {profile?.is_online ? '● Online' : '○ Offline'}
            </span>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
        {/* Profile + vehicle info */}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '20px' }}>
            <div style={{ width: 52, height: 52, background: 'var(--accent-dim)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-display)', fontWeight: '700', fontSize: '18px', color: 'var(--accent)' }}>
              {user?.name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div style={{ fontWeight: '600', fontFamily: 'var(--font-display)' }}>{user?.name}</div>
              <div style={{ fontSize: '12px', color: 'var(--text-2)' }}>{user?.email}</div>
              <div style={{ fontSize: '11px', color: 'var(--text-3)' }}>Driver since {formatDate(user?.created_at)}</div>
            </div>
          </div>

          <form onSubmit={saveProfile}>
            <div className="form-group">
              <label className="label">Full Name</label>
              <input className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
            </div>
            <div className="form-group">
              <label className="label">Phone</label>
              <input className="input" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
            </div>

            <div className="divider" />
            <div style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '12px' }}>Vehicle Information</div>

            <div className="form-group">
              <label className="label">Vehicle Type</label>
              <select className="input" value={form.vehicle_type} onChange={e => setForm(f => ({ ...f, vehicle_type: e.target.value }))}>
                <option value="e-rickshaw">E-Rickshaw</option>
                <option value="cycle-rickshaw">Cycle Rickshaw</option>
                <option value="golf-cart">Golf Cart</option>
              </select>
            </div>
            <div className="form-group">
              <label className="label">Vehicle Number</label>
              <input className="input" value={form.vehicle_number} onChange={e => setForm(f => ({ ...f, vehicle_number: e.target.value }))} />
            </div>
            <div className="form-group">
              <label className="label">License Number</label>
              <input className="input" value={form.license_number} onChange={e => setForm(f => ({ ...f, license_number: e.target.value }))} />
              <div style={{ fontSize: '11px', color: 'var(--text-3)' }}>Driver verification credential</div>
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
