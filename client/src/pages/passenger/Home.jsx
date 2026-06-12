import { useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import api from '../../utils/api';
import { useToast } from '../../context/ToastContext';
import { useSocket } from '../../context/SocketContext';
import { IITR_LOCATIONS, statusLabel, timeAgo } from '../../utils/helpers';
import RateRideModal from '../../components/passenger/RateRideModal';

// Fix leaflet default icon
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const driverIcon = L.divIcon({
  html: '<div style="background:#4f8ef7;border:2px solid #fff;width:16px;height:16px;border-radius:50%;box-shadow:0 2px 8px rgba(79,142,247,0.6)"></div>',
  className: '', iconSize: [16, 16], iconAnchor: [8, 8],
});
const pickupIcon = L.divIcon({
  html: '<div style="background:#22c55e;border:2px solid #fff;width:14px;height:14px;border-radius:50%"></div>',
  className: '', iconSize: [14, 14], iconAnchor: [7, 7],
});
const destIcon = L.divIcon({
  html: '<div style="background:#ef4444;border:2px solid #fff;width:14px;height:14px;border-radius:50%"></div>',
  className: '', iconSize: [14, 14], iconAnchor: [7, 7],
});

function MapCenter({ lat, lng }) {
  const map = useMap();
  useEffect(() => { if (lat && lng) map.setView([lat, lng], 16); }, [lat, lng]);
  return null;
}

export default function PassengerHome() {
  const [form, setForm] = useState({ pickup_location: '', pickup_lat: '', pickup_lng: '', destination: '', destination_lat: '', destination_lng: '' });
  const [activeRide, setActiveRide] = useState(null);
  const [onlineDrivers, setOnlineDrivers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [driverLoc, setDriverLoc] = useState(null);
  const [showRateModal, setShowRateModal] = useState(false);
  const toast = useToast();
  const { socket } = useSocket();
  const prevStatus = useRef(null);
  const [completedRide, setCompletedRide] = useState(null);

  // Fetch active ride and online drivers
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [rideRes, driversRes] = await Promise.all([
          api.get('/rides/active'),
          api.get('/drivers/online'),
        ]);
        setActiveRide(rideRes.data);
        setOnlineDrivers(driversRes.data);
        prevStatus.current = rideRes.data?.status;
      } catch {}
    };
    fetchData();
  }, []);

  // Socket: ride updates + driver location
  useEffect(() => {
    if (!socket) return;

    socket.on('ride_updated', (ride) => {
      setActiveRide(ride);
      if (prevStatus.current !== ride.status) {
        const msgs = { accepted: '🛺 Driver accepted your ride!', in_progress: '🚀 Ride started!', completed: '✅ Ride completed!', cancelled: '❌ Ride cancelled' };
        if (msgs[ride.status]) toast.info(msgs[ride.status]);
        if (ride.status === 'completed') {
  setCompletedRide(ride);
  setShowRateModal(true);
}

if (ride.status === 'cancelled') {
  setTimeout(() => setActiveRide(null), 2000);
}

if (ride.status === 'completed') {
  setTimeout(() => setActiveRide(null), 2000);
}
        prevStatus.current = ride.status;
      }
      // Track driver location
      if (ride.driver_id) socket.emit('track_driver', ride.driver_id);
    });

    socket.on('driver_location_update', ({ lat, lng }) => {
      setDriverLoc({ lat, lng });
    });

    socket.on('driver_availability_changed', ({ driver_id, is_online }) => {
      setOnlineDrivers(prev => is_online
        ? prev.find(d => d.id === driver_id) ? prev : [...prev]
        : prev.filter(d => d.id !== driver_id)
      );
    });

    return () => {
      socket.off('ride_updated');
      socket.off('driver_location_update');
      socket.off('driver_availability_changed');
    };
  }, [socket]);

  // Join active ride room
  useEffect(() => {
    if (socket && activeRide?.id) {
      socket.emit('join_ride', activeRide.id);
      if (activeRide.driver_id) {
        socket.emit('track_driver', activeRide.driver_id);
      }
    }
  }, [socket, activeRide?.id]);

  const setLocation = (field, loc) => {
  setForm(f => ({
    ...f,

    [field === 'pickup'
      ? 'pickup_location'
      : 'destination']: loc.name,

    [`${field}_lat`]: loc.lat,
    [`${field}_lng`]: loc.lng,
  }));
};

  const requestRide = async () => {
    if (!form.pickup_location || !form.destination) {
      return toast.error('Select pickup and destination');
    }
    setLoading(true);
    try {
      const { data } = await api.post('/rides', form);
      setActiveRide(data);
      prevStatus.current = data.status;
      toast.success('Ride requested! Finding drivers...');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to request ride');
    } finally {
      setLoading(false);
    }
  };

const cancelRide = async () => {
  try {
    await api.patch(
      `/rides/${activeRide.id}/status`,
      {
        status: 'cancelled',
        cancellation_reason: 'Passenger cancelled',
      }
    );

    toast.info('Ride cancelled');

    setActiveRide(null);

  } catch (err) {
    toast.error(
      err.response?.data?.error || 'Failed to cancel'
    );
  }
};

  const mapCenter = [29.8651, 77.8952]; // IIT Roorkee center

  return (
    <div>
      <h1 className="page-title">Book a Ride</h1>

      <div style={{ display: 'grid', gridTemplateColumns: '340px 1fr', gap: '20px', alignItems: 'start' }}>
        {/* Left panel */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

          {/* Booking form */}
          {!activeRide && (
            <div className="card">
              <div style={{ marginBottom: '16px', fontWeight: '600', fontFamily: 'var(--font-display)' }}>Where to?</div>

              <div className="form-group">
                <label className="label">Pickup Location</label>
                <select className="input" value={form.pickup_location}
                  onChange={e => {
                    const loc = IITR_LOCATIONS.find(l => l.name === e.target.value);
                    if (loc) setLocation('pickup', loc);
                    else setForm(f => ({ ...f, pickup_location: e.target.value }));
                  }}>
                  <option value="">Select pickup...</option>
                  {IITR_LOCATIONS.map(l => <option key={l.name} value={l.name}>{l.name}</option>)}
                </select>
              </div>

              <div className="form-group">
                <label className="label">Destination</label>
                <select className="input" value={form.destination}
                  onChange={e => {
                    const loc = IITR_LOCATIONS.find(l => l.name === e.target.value);
                    if (loc) setLocation('destination', loc);
                    else setForm(f => ({ ...f, destination: e.target.value }));
                  }}>
                  <option value="">Select destination...</option>
                  {IITR_LOCATIONS.map(l => <option key={l.name} value={l.name}>{l.name}</option>)}
                </select>
              </div>

              <button className="btn btn-primary btn-full btn-lg" onClick={requestRide} disabled={loading}>
                {loading ? <><span className="spinner" style={{ width: 16, height: 16 }} /> Requesting...</> : '🛺 Request Ride'}
              </button>
            </div>
          )}

          {/* Active ride card */}
          {activeRide && (
            <div className="card" style={{ borderColor: 'var(--accent)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <span style={{ fontWeight: '600', fontFamily: 'var(--font-display)' }}>Active Ride</span>
                <span className={`badge badge-${activeRide.status}`}>{statusLabel[activeRide.status]}</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px' }}>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <span style={{ color: 'var(--green)' }}>●</span>
                  <div>
                    <div style={{ color: 'var(--text-3)', fontSize: '11px' }}>PICKUP</div>
                    <div style={{ fontWeight: '500' }}>{activeRide.pickup_location}</div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <span style={{ color: 'var(--red)' }}>●</span>
                  <div>
                    <div style={{ color: 'var(--text-3)', fontSize: '11px' }}>DESTINATION</div>
                    <div style={{ fontWeight: '500' }}>{activeRide.destination}</div>
                  </div>
                </div>
              </div>

              {activeRide.driver_name && (
                <div style={{ marginTop: '12px', padding: '10px', background: 'var(--bg-3)', borderRadius: 'var(--radius)' }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-3)', marginBottom: '4px' }}>DRIVER</div>
                  <div style={{ fontWeight: '600' }}>{activeRide.driver_name}</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-2)' }}>
                    {activeRide.vehicle_type} • {activeRide.vehicle_number}
                    {activeRide.driver_avg_rating && <span> • ⭐ {parseFloat(activeRide.driver_avg_rating).toFixed(1)}</span>}
                  </div>
                  {activeRide.driver_phone && <div style={{ fontSize: '12px', color: 'var(--accent)' }}>📞 {activeRide.driver_phone}</div>}
                </div>
              )}

              {activeRide.status === 'requested' && (
                <div style={{ marginTop: '12px', display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-2)', fontSize: '13px' }}>
                  <span className="spinner" style={{ width: 14, height: 14 }} />
                  Waiting for driver...
                </div>
              )}

              {['requested', 'accepted'].includes(activeRide.status) && (
                <button className="btn btn-danger btn-full" style={{ marginTop: '12px' }} onClick={cancelRide}>
                  Cancel Ride
                </button>
              )}
            </div>
          )}

          {/* Online drivers count */}
          <div className="card" style={{ padding: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '13px', color: 'var(--text-2)' }}>Drivers online now</span>
              <span style={{ fontFamily: 'var(--font-display)', fontWeight: '700', fontSize: '20px', color: 'var(--green)' }}>
                {onlineDrivers.length}
              </span>
            </div>
          </div>
        </div>

        {/* Map */}
        <div style={{ borderRadius: 'var(--radius-lg)', overflow: 'hidden', border: '1px solid var(--border)', height: '520px' }}>
          <MapContainer center={mapCenter} zoom={15} style={{ height: '100%', width: '100%' }}>
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='© OpenStreetMap'
            />

            {/* Online drivers */}
            {onlineDrivers.map(d => d.current_lat && (
              <Marker key={d.id} position={[d.current_lat, d.current_lng]} icon={driverIcon}>
                <Popup><b>{d.name}</b><br />{d.vehicle_type} • {d.vehicle_number}<br />⭐ {parseFloat(d.avg_rating || 0).toFixed(1)}</Popup>
              </Marker>
            ))}

            {/* Active ride markers */}
            {activeRide?.pickup_lat && (
              <Marker position={[activeRide.pickup_lat, activeRide.pickup_lng]} icon={pickupIcon}>
                <Popup>Pickup: {activeRide.pickup_location}</Popup>
              </Marker>
            )}
            {activeRide?.destination_lat && (
              <Marker position={[activeRide.destination_lat, activeRide.destination_lng]} icon={destIcon}>
                <Popup>Destination: {activeRide.destination}</Popup>
              </Marker>
            )}

            {/* Live driver location */}
            {driverLoc && <Marker position={[driverLoc.lat, driverLoc.lng]} icon={driverIcon} />}
            {driverLoc && <MapCenter lat={driverLoc.lat} lng={driverLoc.lng} />}
          </MapContainer>
        </div>
      </div>

      {showRateModal && completedRide && (
  <RateRideModal
    rideId={completedRide.id}
    driverName={completedRide.driver_name}
    onClose={() => {
      setShowRateModal(false);
      setCompletedRide(null);
    }}
  />
)}
    </div>
  );
}
