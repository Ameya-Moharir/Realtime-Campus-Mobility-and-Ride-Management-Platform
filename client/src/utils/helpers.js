export const formatTime = (iso) => {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true,
  });
};

export const formatDate = (iso) => {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const timeAgo = (iso) => {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
};

export const statusLabel = {
  requested: 'Requested',
  accepted: 'Accepted',
  in_progress: 'In Progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const IITR_LOCATIONS = [
  { name: 'Main Gate', lat: 29.8668, lng: 77.8956 },
  { name: 'Convocation Hall', lat: 29.8643, lng: 77.8942 },
  { name: 'Thomso Ground', lat: 29.8671, lng: 77.8963 },
  { name: 'IIT Roorkee Hospital', lat: 29.8655, lng: 77.8920 },
  { name: 'New SAC', lat: 29.8680, lng: 77.8970 },
  { name: 'Govind Bhawan', lat: 29.8630, lng: 77.8935 },
  { name: 'Rajendra Bhawan', lat: 29.8660, lng: 77.8975 },
  { name: 'James Thomason Building', lat: 29.8645, lng: 77.8950 },
  { name: 'Mechanical Dept', lat: 29.8637, lng: 77.8962 },
  { name: 'Library', lat: 29.8652, lng: 77.8948 },
  { name: 'Roorkee Railway Station', lat: 29.8537, lng: 77.8852 },
];
