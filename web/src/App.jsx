import { Navigate, Route, Routes } from "react-router-dom";
import AdminLayout from "./layouts/AdminLayout";
import StaffLayout from "./layouts/StaffLayout";
import PublicLayout from "./layouts/PublicLayout";
import ManagerLayout from "./layouts/ManagerLayout";
import Dashboard from "./pages/admin/Dashboard";
import HotelList from "./pages/admin/HotelList";
import HotelDetails from "./pages/admin/HotelDetails";
import CheckIn from "./pages/frontdesk/CheckIn";
import Hotels from "./pages/hotels/Hotels";
import Compare from "./pages/hotels/Compare";
import Reviews from "./pages/hotels/Reviews";
import HotelPage from "./pages/hotels/HotelPage";
import MyTrips from "./pages/trips/MyTrips";
import Payment from "./pages/trips/Payment";
import Receipt from "./pages/trips/Receipt";
import Souvenirs from "./pages/souvenirs/Souvenirs";
import RoomListings from "./pages/manage/RoomListings";
import Explore from "./pages/explore/Explore";
import Wishlist from "./pages/explore/Wishlist";
import DemoGuide from "./pages/DemoGuide";
import { Empty } from "./components/States";

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<Navigate to="/hotels" replace />} />
        <Route path="hotels" element={<Hotels />} />
        <Route path="compare" element={<Compare />} />
        <Route path="hotels/:slug" element={<HotelPage />} />
        <Route path="hotels/:slug/reviews" element={<Reviews />} />
        <Route path="demo" element={<DemoGuide />} />
        <Route path="explore" element={<Explore />} />
        <Route path="wishlist" element={<Wishlist />} />
        <Route path="souvenirs" element={<Souvenirs />} />
        <Route path="trips" element={<MyTrips />} />
        <Route path="trips/:bookingId/pay" element={<Payment />} />
        <Route path="receipts/:txnId" element={<Receipt />} />
      </Route>

      <Route path="manage" element={<ManagerLayout />}>
        <Route index element={<Navigate to="rooms" replace />} />
        <Route path="rooms" element={<RoomListings />} />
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
