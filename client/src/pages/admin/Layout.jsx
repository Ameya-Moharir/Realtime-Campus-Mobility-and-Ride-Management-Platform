import { Outlet } from 'react-router-dom';
import Sidebar from '../../components/common/Sidebar';

const links = [
  { to: '/admin', icon: '📊', label: 'Analytics & Forecast' },
];

export default function AdminLayout() {
  return (
    <div className="app-layout">
      <Sidebar links={links} />
      <main className="main-content"><Outlet /></main>
    </div>
  );
}
