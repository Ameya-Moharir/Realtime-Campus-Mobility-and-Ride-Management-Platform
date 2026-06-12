import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { SocketProvider } from './context/SocketContext';

import Login from './pages/Login';
import Register from './pages/Register';

import PassengerLayout from './pages/passenger/Layout';
import PassengerHome from './pages/passenger/Home';
import PassengerRides from './pages/passenger/Rides';
import PassengerProfile from './pages/passenger/Profile';

import DriverLayout from './pages/driver/Layout';
import DriverDashboard from './pages/driver/Dashboard';
import DriverRides from './pages/driver/Rides';
import DriverProfile from './pages/driver/Profile';

import AdminLayout from './pages/admin/Layout';
import AdminDashboard from './pages/admin/Dashboard';

function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth();
  if (loading) return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'100vh', color:'var(--text-2)' }}>
      <div className="spinner" style={{ width:32, height:32 }} />
    </div>
  );
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

function RoleRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'driver') return <Navigate to="/driver" replace />;
  if (user.role === 'admin') return <Navigate to="/admin" replace />;
  return <Navigate to="/passenger" replace />;
}

function AppInner() {
  const token = localStorage.getItem('token');
  return (
    <SocketProvider token={token}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RoleRedirect />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route path="/passenger" element={
            <ProtectedRoute allowedRoles={['passenger']}><PassengerLayout /></ProtectedRoute>
          }>
            <Route index element={<PassengerHome />} />
            <Route path="rides" element={<PassengerRides />} />
            <Route path="profile" element={<PassengerProfile />} />
          </Route>

          <Route path="/driver" element={
            <ProtectedRoute allowedRoles={['driver']}><DriverLayout /></ProtectedRoute>
          }>
            <Route index element={<DriverDashboard />} />
            <Route path="rides" element={<DriverRides />} />
            <Route path="profile" element={<DriverProfile />} />
          </Route>

          <Route path="/admin" element={
            <ProtectedRoute allowedRoles={['admin']}><AdminLayout /></ProtectedRoute>
          }>
            <Route index element={<AdminDashboard />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </SocketProvider>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <AppInner />
      </AuthProvider>
    </ToastProvider>
  );
}
