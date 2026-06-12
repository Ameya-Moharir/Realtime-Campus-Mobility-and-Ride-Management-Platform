import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useToast } from '../../context/ToastContext';
import { useSocket } from '../../context/SocketContext';
import { timeAgo, statusLabel, formatTime } from '../../utils/helpers';

export default function DriverRides() {
  const [pending, setPending] = useState([]);
  const [activeRide, setActiveRide] = useState(null);
  const [myRides, setMyRides] = useState([]);
  const [acting, setActing] = useState({}); // rideId -> action
  const toast = useToast();
  const { socket } = useSocket();

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [pendingRes, activeRes, myRes] = await Promise.all([
          api.get('/rides/pending'),
          api.get('/rides/active'),
          api.get('/rides/my'),
        ]);
        setPending(pendingRes.data);
        setActiveRide(activeRes.data);
        setMyRides(myRes.data);
      } catch {}
    };
    fetchAll();
  }, []);

  useEffect(() => {
    if (!socket) return;

    socket.on('new_ride_request', (ride) => {
      setPending(prev => prev.find(r => r.id === ride.id) ? prev : [ride, ...prev]);
      toast.info(`🔔 New request: ${ride.pickup_location} → ${ride.destination}`);
    });

    socket.on('ride_taken', ({ ride_id }) => {
      setPending(prev => prev.filter(r => r.id !== ride_id));
    });

    socket.on('ride_rejected_by_you', ({ ride_id }) => {
      setPending(prev => prev.filter(r => r.id !== ride_id));
    });

    socket.on('ride_updated', (ride) => {
      setActiveRide(prev => {
        if (prev?.id === ride.id) {
          if (['completed', 'cancelled'].includes(ride.status)) {
            setTimeout(() => setActiveRide(null), 1500);
            setMyRides(p => [ride, ...p.filter(r => r.id !== ride.id)]);
          }
          return ride;
        }
        return prev;
      });
    });

    return () => {
      socket.off('new_ride_request');
      socket.off('ride_taken');
      socket.off('ride_rejected_by_you');
      socket.off('ride_updated');
    };
  }, [socket]);

  useEffect(() => {
    if (socket && activeRide?.id) socket.emit('join_ride', activeRide.id);
  }, [socket, activeRide?.id]);

  const acceptRide = async (rideId) => {
    setActing(a => ({ ...a, [rideId]: 'accept' }));
    try {
      const { data } = await api.post(`/rides/${rideId}/accept`);
      setActiveRide(data);
      setPending(prev => prev.filter(r => r.id !== rideId));
      toast.success('✅ Ride accepted!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not accept ride');
      setPending(prev => prev.filter(r => r.id !== rideId));
    } finally {
      setActing(a => ({ ...a, [rideId]: null }));
    }
  };

  const rejectRide = async (rideId) => {
    setActing(a => ({ ...a, [rideId]: 'reject' }));
    try {
      await api.post(`/rides/${rideId}/reject`);
      setPending(prev => prev.filter(r => r.id !== rideId));
    } catch {
      setPending(prev => prev.filter(r => r.id !== rideId));
    } finally {
      setActing(a => ({ ...a, [rideId]: null }));
    }
  };

  const updateStatus = async (rideId, status) => {
    setActing(a => ({ ...a, [rideId]: status }));
    try {
      await api.patch(`/rides/${rideId}/status`, { status });
      const labels = { in_progress: '🚀 Ride started!', completed: '✅ Ride completed!', cancelled: 'Ride cancelled' };
      toast.success(labels[status] || 'Updated');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update');
    } finally {
      setActing(a => ({ ...a, [rideId]: null }));
    }
  };

  const historyRides = myRides.filter(r => ['completed', 'cancelled'].includes(r.status));

  return (
    <div>
      <h1 className="page-title">Rides</h1>

      {/* Active ride */}
      {activeRide && (
        <div className="card" style={{ borderColor: 'var(--accent)', borderWidth: 2, marginBottom: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <span style={{ fontWeight: '700', fontFamily: 'var(--font-display)', fontSize: '15px' }}>🛺 Current Ride</span>
            <span className={`badge badge-${activeRide.status}`}>{statusLabel[activeRide.status]}</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
            <div style={{ padding: '12px', background: 'var(--bg-3)', borderRadius: 'var(--radius)' }}>
              <div style={{ fontSize: '11px', color: 'var(--text-3)', marginBottom: '4px' }}>PASSENGER</div>
              <div style={{ fontWeight: '600' }}>{activeRide.passenger_name}</div>
              {activeRide.passenger_phone && (
                <a href={`tel:${activeRide.passenger_phone}`} style={{ fontSize: '12px', color: 'var(--accent)', textDecoration: 'none' }}>
                  📞 {activeRide.passenger_phone}
                </a>
              )}
            </div>
            <div style={{ padding: '12px', background: 'var(--bg-3)', borderRadius: 'var(--radius)' }}>
              <div style={{ fontSize: '11px', color: 'var(--text-3)', marginBottom: '4px' }}>ROUTE</div>
              <div style={{ display: 'flex', gap: '6px', alignItems: 'flex-start' }}>
                <span style={{ color: 'var(--green)', marginTop: '2px' }}>●</span>
                <div style={{ fontWeight: '500', fontSize: '13px' }}>{activeRide.pickup_location}</div>
              </div>
              <div style={{ display: 'flex', gap: '6px', alignItems: 'flex-start', marginTop: '4px' }}>
                <span style={{ color: 'var(--red)', marginTop: '2px' }}>●</span>
                <div style={{ color: 'var(--text-2)', fontSize: '13px' }}>{activeRide.destination}</div>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            {activeRide.status === 'accepted' && (
              <button className="btn btn-primary"
                disabled={!!acting[activeRide.id]}
                onClick={() => updateStatus(activeRide.id, 'in_progress')}>
                🚀 Start Ride
              </button>
            )}
            {activeRide.status === 'in_progress' && (
              <button className="btn btn-success"
                disabled={!!acting[activeRide.id]}
                onClick={() => updateStatus(activeRide.id, 'completed')}>
                ✅ Mark Complete
              </button>
            )}
            {['accepted', 'in_progress'].includes(activeRide.status) && (
              <button className="btn btn-ghost"
                disabled={!!acting[activeRide.id]}
                onClick={() => updateStatus(activeRide.id, 'cancelled')}>
                Cancel
              </button>
            )}
          </div>
        </div>
      )}

      {/* Pending requests */}
      <div className="card" style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <span style={{ fontWeight: '600', fontFamily: 'var(--font-display)', fontSize: '15px' }}>Incoming Requests</span>
          <span style={{ fontSize: '12px', color: pending.length > 0 ? 'var(--orange)' : 'var(--text-3)', padding: '3px 10px', background: pending.length > 0 ? 'var(--orange-dim)' : 'var(--bg-3)', borderRadius: '999px', fontWeight: '600' }}>
            {pending.length} pending
          </span>
        </div>

        {pending.length === 0 ? (
          <div className="empty-state" style={{ padding: '32px' }}>
            <div className="empty-state-icon">📡</div>
            <div>Waiting for ride requests...</div>
            <div style={{ fontSize: '12px', marginTop: '4px', color: 'var(--text-3)' }}>
              {activeRide ? 'Complete your current ride to accept new ones' : 'Go online from the Dashboard to receive requests'}
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {pending.map(r => (
              <div key={r.id} style={{ padding: '14px', background: 'var(--bg-3)', borderRadius: 'var(--radius)', border: '1px solid var(--border-light)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center', marginBottom: '6px' }}>
                      <span style={{ color: 'var(--green)', fontSize: '12px' }}>●</span>
                      <span style={{ fontWeight: '500', fontSize: '14px' }}>{r.pickup_location}</span>
                    </div>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center', marginBottom: '8px' }}>
                      <span style={{ color: 'var(--red)', fontSize: '12px' }}>●</span>
                      <span style={{ fontSize: '13px', color: 'var(--text-2)' }}>{r.destination}</span>
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-3)' }}>
                      👤 {r.passenger_name} • {timeAgo(r.requested_at)}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
                    <button className="btn btn-ghost btn-sm"
                      onClick={() => rejectRide(r.id)}
                      disabled={!!acting[r.id] || !!activeRide}
                      title="Skip this ride">
                      {acting[r.id] === 'reject' ? <span className="spinner" style={{ width: 12, height: 12 }} /> : '✕ Skip'}
                    </button>
                    <button className="btn btn-primary btn-sm"
                      onClick={() => acceptRide(r.id)}
                      disabled={!!acting[r.id] || !!activeRide}>
                      {acting[r.id] === 'accept' ? <span className="spinner" style={{ width: 12, height: 12 }} /> : '✓ Accept'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Ride history */}
      <div className="card">
        <div style={{ fontWeight: '600', marginBottom: '14px', fontFamily: 'var(--font-display)', fontSize: '15px' }}>
          Ride History <span style={{ fontSize: '13px', color: 'var(--text-3)', fontFamily: 'var(--font-body)', fontWeight: '400' }}>({historyRides.length} rides)</span>
        </div>
        {historyRides.length === 0 ? (
          <div className="empty-state" style={{ padding: '24px' }}>No completed rides yet</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Route</th>
                  <th>Passenger</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Rating</th>
                </tr>
              </thead>
              <tbody>
                {historyRides.map(r => (
                  <tr key={r.id}>
                    <td style={{ color: 'var(--text)' }}>{r.pickup_location} → {r.destination}</td>
                    <td>{r.passenger_name}</td>
                    <td style={{ color: 'var(--text-3)', fontSize: '12px', whiteSpace: 'nowrap' }}>{formatTime(r.requested_at)}</td>
                    <td><span className={`badge badge-${r.status}`}>{statusLabel[r.status]}</span></td>
                    <td>{r.rating ? <span style={{ color: 'var(--orange)' }}>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</span> : <span style={{ color: 'var(--text-3)' }}>—</span>}</td>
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
