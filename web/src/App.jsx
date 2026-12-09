import { Navigate, Route, Routes } from "react-router-dom";
import AdminLayout from "./layouts/AdminLayout";
import StaffLayout from "./layouts/StaffLayout";
import PublicLayout from "./layouts/PublicLayout";
import Dashboard from "./pages/admin/Dashboard";
import HotelList from "./pages/admin/HotelList";
import HotelDetails from "./pages/admin/HotelDetails";
import CheckIn from "./pages/frontdesk/CheckIn";
import Hotels from "./pages/hotels/Hotels";
import Compare from "./pages/hotels/Compare";
import { Empty } from "./components/States";

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<Navigate to="/hotels" replace />} />
        <Route path="hotels" element={<Hotels />} />
        <Route path="compare" element={<Compare />} />
      </Route>

      <Route path="frontdesk" element={<StaffLayout />}>
        <Route index element={<CheckIn />} />
      </Route>

      <Route path="admin" element={<AdminLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="applications" element={<HotelList key="pending" status="pending" />} />
        <Route path="verified" element={<HotelList key="approved" status="approved" />} />
        <Route path="rejected" element={<HotelList key="rejected" status="rejected" />} />
        <Route path="all" element={<HotelList key="all" status="all" />} />
        <Route path="hotels/:slug" element={<HotelDetails />} />
      </Route>

      <Route path="*" element={<Empty title="Page not found" />} />
    </Routes>
  );
}
