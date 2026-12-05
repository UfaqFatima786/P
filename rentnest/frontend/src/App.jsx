import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Spinner from './components/Spinner.jsx';
import { useAuth } from './context/AuthContext.jsx';
import { homeFor } from './lib/format.js';

import Landing from './pages/Landing.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import AccessDenied from './pages/AccessDenied.jsx';
import NotFound from './pages/NotFound.jsx';
import Browse from './pages/Browse.jsx';
import PropertyDetails from './pages/PropertyDetails.jsx';
import Profile from './pages/Profile.jsx';
import Favorites from './pages/Favorites.jsx';
import Compare from './pages/Compare.jsx';
import RequestsBoard from './pages/RequestsBoard.jsx';
import AdminDashboard from './pages/admin/AdminDashboard.jsx';
import AdminUsers from './pages/admin/AdminUsers.jsx';
import AdminListings from './pages/admin/AdminListings.jsx';
import MyProperties from './pages/owner/MyProperties.jsx';
import PropertyForm from './pages/owner/PropertyForm.jsx';
import AssignedProperties from './pages/agent/AssignedProperties.jsx';

function RoleRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  return <Navigate to={user ? homeFor(user.role) : '/login'} replace />;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Navbar />
      <main>
        <Routes>
          {/* Public */}
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/properties" element={<Browse />} />
          <Route path="/properties/:id" element={<PropertyDetails />} />
          <Route path="/compare" element={<Compare />} />
          <Route path="/access-denied" element={<AccessDenied />} />
          <Route path="/dashboard" element={<RoleRedirect />} />

          {/* Any signed-in user */}
          <Route element={<ProtectedRoute />}>
            <Route path="/profile" element={<Profile />} />
          </Route>

          {/* Admin */}
          <Route element={<ProtectedRoute roles={['admin']} />}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/users" element={<AdminUsers />} />
            <Route path="/admin/listings" element={<AdminListings />} />
            <Route path="/admin/activity" element={<RequestsBoard role="admin" mode="both" title="Inquiries & visit requests" subtitle="Read-only view of all platform activity." />} />
          </Route>

          {/* Owner */}
          <Route element={<ProtectedRoute roles={['owner']} />}>
            <Route path="/owner/properties" element={<MyProperties />} />
            <Route path="/owner/properties/new" element={<PropertyForm />} />
            <Route path="/owner/properties/:id/edit" element={<PropertyForm />} />
            <Route path="/owner/requests" element={<RequestsBoard role="owner" mode="both" title="Property requests" subtitle="Inquiries and visit requests on your listings." />} />
          </Route>

          {/* Agent */}
          <Route element={<ProtectedRoute roles={['agent']} />}>
            <Route path="/agent/properties" element={<AssignedProperties />} />
            <Route path="/agent/inquiries" element={<RequestsBoard role="agent" mode="inquiries" title="Manage inquiries" subtitle="Tenant inquiries on your assigned properties." />} />
            <Route path="/agent/visits" element={<RequestsBoard role="agent" mode="visits" title="Visit requests" subtitle="Confirm, reschedule or reject visit requests." />} />
          </Route>

          {/* Tenant */}
          <Route element={<ProtectedRoute roles={['tenant']} />}>
            <Route path="/tenant/favorites" element={<Favorites />} />
            <Route path="/tenant/requests"element={<RequestsBoard role="tenant" mode="both" title="My inquiries & visits" subtitle="Track your messages and visit requests." />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
    </>
  );
}
