import { Outlet } from 'react-router-dom';
import Sidebar from '../../components/common/Sidebar';

const links = [
  { to: '/driver', icon: '📊', label: 'Dashboard' },
  { to: '/driver/rides', icon: '🛺', label: 'Ride Requests' },
  { to: '/driver/profile', icon: '👤', label: 'Profile' },
];

export default function DriverLayout() {
  return (
    <div className="app-layout">
      <Sidebar links={links} />
      <main className="main-content"><Outlet /></main>
    </div>
  );
}
