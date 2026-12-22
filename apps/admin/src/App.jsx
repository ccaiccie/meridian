import { Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import { useMe } from './hooks/useApi';
import ErrorBoundary from './components/ErrorBoundary';
import LoadError from './components/LoadError';
import Sidebar from './components/Sidebar';
import Login from './pages/Login';
import AdminDashboard from './pages/AdminDashboard';
import Targets from './pages/Targets';
import Groups from './pages/Groups';
import Settings from './pages/Settings';
import Incidents from './pages/Incidents';
import Maintenance from './pages/Maintenance';

function ProtectedLayout() {
  const me = useMe();
  const { pathname } = useLocation();

  if (me.isLoading) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}><div className="spinner" /></div>;
  // Only "not signed in" leads to the login page. If the server is briefly unreachable (an upgrade, a restart)
  // someone who is signed in stays where they are, with whatever they were typing.
  if (me.error?.status === 401) return <Navigate to="/login" replace />;
  if (!me.data) return <div className="login-wrap"><LoadError query={me} what="your session" /></div>;

  return (
    <div className="layout">
      <Sidebar username={me.data.username} />
      <main className="main">
        <ErrorBoundary resetKey={pathname}>
        <Routes>
          <Route path="/" element={<AdminDashboard />} />
          <Route path="/targets" element={<Targets />} />
          <Route path="/groups" element={<Groups />} />
          <Route path="/incidents" element={<Incidents />} />
          <Route path="/maintenance" element={<Maintenance />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<p className="muted">Page not found. <Link to="/">Back to the dashboard</Link></p>} />
        </Routes>
        </ErrorBoundary>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/*" element={<ProtectedLayout />} />
    </Routes>
  );
}
