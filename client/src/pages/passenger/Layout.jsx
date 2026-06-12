import { Outlet } from 'react-router-dom';
import Sidebar from '../../components/common/Sidebar';

const links = [
  { to: '/passenger', icon: '🏠', label: 'Book a Ride' },
  { to: '/passenger/rides', icon: '📋', label: 'My Rides' },
  { to: '/passenger/profile', icon: '👤', label: 'Profile' },
];

export default function PassengerLayout() {
  return (
    <div className="app-layout">
      <Sidebar links={links} />
      <main className="main-content"><Outlet /></main>
    </div>
  );
}
