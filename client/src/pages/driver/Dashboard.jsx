import { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';
import api from '../../utils/api';
import { useToast } from '../../context/ToastContext';
import { useSocket } from '../../context/SocketContext';
import { formatTime, statusLabel } from '../../utils/helpers';

const chartStyle = { fontSize: '12px' };
const tooltipStyle = { background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '12px' };

export default function DriverDashboard() {
  const [data, setData] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [isOnline, setIsOnline] = useState(false);
  const [toggling, setToggling] = useState(false);
  const toast = useToast();
  const { socket } = useSocket();

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [dashRes, analyticsRes] = await Promise.all([
          api.get('/driver/dashboard'),
          api.get('/driver/analytics'),
        ]);
        setData(dashRes.data);
        setAnalytics(analyticsRes.data);
        setIsOnline(dashRes.data.profile?.is_online || false);
      } catch {}
    };
    fetchAll();
  }, []);

  const toggleOnline = async () => {
    setToggling(true);
    try {
      const { data: updated } = await api.patch('/driver/availability', { is_online: !isOnline });
      setIsOnline(updated.is_online);
      toast.info(updated.is_online ? '🟢 You are now online' : '🔴 You are now offline');
    } catch {
      toast.error('Failed to update status');
    } finally {
      setToggling(false);
    }
  };

  // Location broadcasting via socket
  useEffect(() => {
    if (!socket || !isOnline) return;
    let interval;
    const broadcast = () => {
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          ({ coords }) => {
            socket.emit('location_update', { lat: coords.latitude, lng: coords.longitude });
          },
          () => {
            // Simulate IITR location for demo
            const base = { lat: 29.8651, lng: 77.8952 };
            socket.emit('location_update', {
              lat: base.lat + (Math.random() - 0.5) * 0.005,
              lng: base.lng + (Math.random() - 0.5) * 0.005,
            });
          }
        );
      }
    };
    broadcast();
    interval = setInterval(broadcast, 10000);
    return () => clearInterval(interval);
  }, [socket, isOnline]);

  const stats = data?.stats;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '22px', fontWeight: '700' }}>Dashboard</h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span className={`badge ${isOnline ? 'badge-online' : 'badge-offline'}`}>
            {isOnline ? '● Online' : '○ Offline'}
          </span>
          <button className={`btn ${isOnline ? 'btn-danger' : 'btn-success'}`} onClick={toggleOnline} disabled={toggling}>
            {toggling ? <span className="spinner" style={{ width: 14, height: 14 }} /> : isOnline ? 'Go Offline' : 'Go Online'}
          </button>
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid-4" style={{ marginBottom: '20px' }}>
        <div className="stat-card">
          <div className="stat-label">Total Rides</div>
          <div className="stat-value" style={{ color: 'var(--accent)' }}>{stats?.total_completed || 0}</div>
          <div className="stat-sub">completed</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">This Week</div>
          <div className="stat-value" style={{ color: 'var(--green)' }}>{stats?.rides_this_week || 0}</div>
          <div className="stat-sub">rides</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">This Month</div>
          <div className="stat-value">{stats?.rides_this_month || 0}</div>
          <div className="stat-sub">rides</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Avg Rating</div>
          <div className="stat-value" style={{ color: 'var(--orange)' }}>
            {parseFloat(data?.profile?.avg_rating || 0).toFixed(1)}
          </div>
          <div className="stat-sub">⭐ out of 5.0</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
        {/* Hourly performance */}
        <div className="card">
          <div style={{ fontWeight: '600', marginBottom: '16px', fontFamily: 'var(--font-display)', fontSize: '15px' }}>Rides by Hour (Last 30 days)</div>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={analytics?.hourlyPerformance || []} {...chartStyle}>
              <XAxis dataKey="hour" tick={{ fill: '#6b7280', fontSize: 11 }} tickFormatter={h => `${h}:00`} />
              <YAxis tick={{ fill: '#6b7280', fontSize: 11 }} />
              <Tooltip contentStyle={tooltipStyle} labelFormatter={h => `${h}:00`} />
              <Bar dataKey="count" fill="#4f8ef7" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Weekly trend */}
        <div className="card">
          <div style={{ fontWeight: '600', marginBottom: '16px', fontFamily: 'var(--font-display)', fontSize: '15px' }}>Weekly Trend</div>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={analytics?.weeklyRides || []}>
              <XAxis dataKey="date" tick={{ fill: '#6b7280', fontSize: 11 }} tickFormatter={d => d?.slice(5)} />
              <YAxis tick={{ fill: '#6b7280', fontSize: 11 }} />
              <Tooltip contentStyle={tooltipStyle} />
              <Line type="monotone" dataKey="count" stroke="#22c55e" strokeWidth={2} dot={{ fill: '#22c55e', r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
        {/* Recent rides */}
        <div className="card">
          <div style={{ fontWeight: '600', marginBottom: '14px', fontFamily: 'var(--font-display)', fontSize: '15px' }}>Recent Rides</div>
          {!data?.recentRides?.length ? (
            <div className="empty-state" style={{ padding: '24px' }}>
              <div>No rides yet</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {data.recentRides.slice(0, 5).map(r => (
                <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px', background: 'var(--bg-3)', borderRadius: 'var(--radius)' }}>
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: '500' }}>{r.pickup_location} → {r.destination}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-3)' }}>{r.passenger_name}</div>
                  </div>
                  <span className={`badge badge-${r.status}`}>{statusLabel[r.status]}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent ratings */}
        <div className="card">
          <div style={{ fontWeight: '600', marginBottom: '14px', fontFamily: 'var(--font-display)', fontSize: '15px' }}>Recent Ratings</div>
          {!data?.recentRatings?.length ? (
            <div className="empty-state" style={{ padding: '24px' }}>
              <div>No ratings yet</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {data.recentRatings.map(r => (
                <div key={r.created_at} style={{ padding: '10px', background: 'var(--bg-3)', borderRadius: 'var(--radius)' }}>
                  <div style={{ display: 'flex', gap: '2px', marginBottom: '4px' }}>
                    {[1,2,3,4,5].map(n => (
                      <span key={n} style={{ color: n <= r.rating ? 'var(--orange)' : 'var(--text-3)', fontSize: '14px' }}>★</span>
                    ))}
                  </div>
                  {r.feedback && <div style={{ fontSize: '12px', color: 'var(--text-2)' }}>{r.feedback}</div>}
                  <div style={{ fontSize: '11px', color: 'var(--text-3)', marginTop: '4px' }}>{formatTime(r.created_at)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
