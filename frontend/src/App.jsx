import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import AdminLayout from './components/AdminLayout';
import TravelerLayout from './components/TravelerLayout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import HotelList from './pages/HotelList';
import HotelDetails from './pages/HotelDetails';
import Explore from './pages/Explore';
import Wishlist from './pages/Wishlist';

const home = (user) => (!user ? '/login' : user.role === 'admin' ? '/admin' : '/explore');

function RequireRole({ role }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={home(user)} replace />;
  return <Outlet />;
}

export default function App() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to={home(user)} replace /> : <Login />} />

      <Route element={<RequireRole role="admin" />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<Dashboard />} />
          <Route path="/admin/applications" element={<HotelList mode="pending" />} />
          <Route path="/admin/applications/:id" element={<HotelDetails />} />
          <Route path="/admin/verified" element={<HotelList mode="verified" />} />
          <Route path="/admin/rejected" element={<HotelList mode="rejected" />} />
          <Route path="/admin/search" element={<HotelList mode="search" />} />
        </Route>
      </Route>

      <Route element={<RequireRole role="traveler" />}>
        <Route element={<TravelerLayout />}>
          <Route path="/explore" element={<Explore />} />
          <Route path="/wishlist" element={<Wishlist />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to={home(user)} replace />} />
    </Routes>
  );
}
