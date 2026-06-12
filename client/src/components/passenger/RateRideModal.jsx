import { useState } from 'react';
import api from '../../utils/api';
import { useToast } from '../../context/ToastContext';

export default function RateRideModal({ rideId, driverName, onClose }) {
  const [rating, setRating] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  const submit = async () => {
    if (!rating) return toast.error('Please select a rating');
    setLoading(true);
    try {
      await api.post(`/rides/${rideId}/rate`, { rating, feedback });
      toast.success('Thanks for your feedback!');
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to submit rating');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px' }}>
      <div className="card" style={{ width: '100%', maxWidth: '380px' }}>
        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
          <div style={{ fontSize: '36px', marginBottom: '8px' }}>🎉</div>
          <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '18px', fontWeight: '600' }}>Ride Completed!</h3>
          {driverName && <p style={{ color: 'var(--text-2)', fontSize: '13px', marginTop: '4px' }}>How was your ride with {driverName}?</p>}
        </div>

        <div className="stars" style={{ justifyContent: 'center', marginBottom: '16px' }}>
          {[1, 2, 3, 4, 5].map(n => (
            <span key={n} className={`star ${n <= rating ? 'filled' : ''}`} onClick={() => setRating(n)}>★</span>
          ))}
        </div>

        <div className="form-group">
          <label className="label">Feedback (optional)</label>
          <textarea className="input" rows={3} placeholder="Tell us about your experience..."
            value={feedback} onChange={e => setFeedback(e.target.value)}
            style={{ resize: 'vertical' }} />
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button className="btn btn-ghost" style={{ flex: 1 }} onClick={onClose}>Skip</button>
          <button className="btn btn-primary" style={{ flex: 1 }} onClick={submit} disabled={loading}>
            {loading ? <span className="spinner" style={{ width: 14, height: 14 }} /> : 'Submit'}
          </button>
        </div>
      </div>
    </div>
  );
}
