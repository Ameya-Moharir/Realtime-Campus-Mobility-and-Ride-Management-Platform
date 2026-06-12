import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { formatTime, statusLabel } from '../../utils/helpers';

export default function PassengerRides() {
  const [rides, setRides] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/rides/my'),
      api.get('/rides/passenger-stats'),
    ]).then(([r, s]) => {
      setRides(r.data);
      setStats(s.data);
    }).finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <h1 className="page-title">My Rides</h1>

      {/* Stats row */}
      {stats && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 16, marginBottom: 20 }}>
          {[
            { label: 'Total Rides',  value: stats.total_rides, color: 'var(--accent)' },
            { label: 'Completed',    value: stats.completed,   color: 'var(--green)'  },
            { label: 'Cancelled',    value: stats.cancelled,   color: 'var(--red)'    },
            { label: 'This Month',   value: stats.this_month,  color: 'var(--purple)' },
          ].map(s => (
            <div key={s.label} className="stat-card">
              <div className="stat-label">{s.label}</div>
              <div className="stat-value" style={{ color: s.color }}>{s.value}</div>
            </div>
          ))}
        </div>
      )}

      <div className="card">
        {loading ? (
          <div style={{ display:'flex', justifyContent:'center', padding:48 }}>
            <div className="spinner" style={{ width:32, height:32 }} />
          </div>
        ) : rides.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">🛺</div>
            <div>No rides yet. Book your first ride!</div>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Pickup → Destination</th>
                  <th>Driver</th>
                  <th>Status</th>
                  <th>Rating</th>
                </tr>
              </thead>
              <tbody>
                {rides.map(r => (
                  <tr key={r.id}>
                    <td style={{ color:'var(--text-2)', fontSize:12, whiteSpace:'nowrap' }}>{formatTime(r.requested_at)}</td>
                    <td style={{ color:'var(--text)' }}>
                      <div style={{ fontWeight:500 }}>{r.pickup_location}</div>
                      <div style={{ color:'var(--text-2)', fontSize:12 }}>→ {r.destination}</div>
                    </td>
                    <td>{r.driver_name || <span style={{ color:'var(--text-3)' }}>—</span>}</td>
                    <td><span className={`badge badge-${r.status}`}>{statusLabel[r.status]}</span></td>
                    <td>
                      {r.rating
                        ? <span style={{ color:'var(--orange)' }}>{'★'.repeat(r.rating)}{'☆'.repeat(5-r.rating)}</span>
                        : <span style={{ color:'var(--text-3)' }}>{r.status === 'completed' ? 'Not rated' : '—'}</span>
                      }
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
