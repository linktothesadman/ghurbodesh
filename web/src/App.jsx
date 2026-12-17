import { Navigate, Route, Routes } from "react-router-dom";
import AdminLayout from "./layouts/AdminLayout";
import StaffLayout from "./layouts/StaffLayout";
import PublicLayout from "./layouts/PublicLayout";
import ManagerLayout from "./layouts/ManagerLayout";
import RequireAuth from "./components/RequireAuth";
import Dashboard from "./pages/admin/Dashboard";
import HotelList from "./pages/admin/HotelList";
import HotelDetails from "./pages/admin/HotelDetails";
import CheckIn from "./pages/frontdesk/CheckIn";
import Bookings from "./pages/frontdesk/Bookings";
import RoomStatus from "./pages/frontdesk/RoomStatus";
import Payments from "./pages/frontdesk/Payments";
import Hotels from "./pages/hotels/Hotels";
import Compare from "./pages/hotels/Compare";
import Reviews from "./pages/hotels/Reviews";
import HotelPage from "./pages/hotels/HotelPage";
import Inbox from "./pages/inbox/Inbox";
import MyTrips from "./pages/trips/MyTrips";
import Payment from "./pages/trips/Payment";
import Receipt from "./pages/trips/Receipt";
import Souvenirs from "./pages/souvenirs/Souvenirs";
import SouvenirCheckout from "./pages/souvenirs/SouvenirCheckout";
import MyOrders from "./pages/souvenirs/MyOrders";
import RoomListings from "./pages/manage/RoomListings";
import Staff from "./pages/manage/Staff";
import HotelApplications from "./pages/manage/HotelApplications";
import OccupancyCalendar from "./pages/manage/OccupancyCalendar";
import SeasonalRates from "./pages/manage/SeasonalRates";
import Explore from "./pages/explore/Explore";
import Wishlist from "./pages/explore/Wishlist";
import GhurboBot from "./pages/explore/GhurboBot";
import DemoGuide from "./pages/DemoGuide";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import ChangePassword from "./pages/auth/ChangePassword";
import { Empty, Loading } from "./components/States";
import { homeFor, STAFF_ROLES, useSession } from "./lib/SessionContext";

function Home() {
  const { user, checking } = useSession();
  if (checking) return <Loading />;
  return <Navigate to={user ? homeFor(user) : "/login"} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route index element={<Home />} />
      <Route path="login" element={<Login />} />
      <Route path="register" element={<Register />} />
      <Route path="account/password" element={<ChangePassword />} />

      <Route element={<PublicLayout />}>
        <Route path="demo" element={<DemoGuide />} />
        <Route element={<RequireAuth />}>
          <Route path="hotels" element={<Hotels />} />
          <Route path="compare" element={<Compare />} />
          <Route path="hotels/:slug" element={<HotelPage />} />
          <Route path="hotels/:slug/reviews" element={<Reviews />} />
          <Route path="explore" element={<Explore />} />
          <Route path="wishlist" element={<Wishlist />} />
          <Route path="ghurbobot" element={<GhurboBot />} />
          <Route path="souvenirs" element={<Souvenirs />} />
          <Route path="souvenirs/checkout" element={<SouvenirCheckout />} />
          <Route path="orders" element={<MyOrders />} />
          <Route path="trips" element={<MyTrips />} />
          <Route path="trips/:bookingId/pay" element={<Payment />} />
          <Route path="receipts/:txnId" element={<Receipt />} />
          <Route path="inbox" element={<Inbox />} />
        </Route>
      </Route>

      <Route path="manage" element={<RequireAuth roles={["hotel_manager", "admin"]}><ManagerLayout /></RequireAuth>}>
        <Route index element={<Navigate to="rooms" replace />} />
        <Route path="rooms" element={<RoomListings />} />
        <Route path="applications" element={<HotelApplications />} />
        <Route path="occupancy" element={<OccupancyCalendar />} />
        <Route path="staff" element={<Staff />} />
        <Route path="seasonal-rates" element={<SeasonalRates />} />
      </Route>

      <Route path="frontdesk" element={<RequireAuth roles={STAFF_ROLES}><StaffLayout /></RequireAuth>}>
        <Route index element={<CheckIn />} />
        <Route path="bookings" element={<Bookings />} />
        <Route path="rooms" element={<RoomStatus />} />
        <Route path="payments" element={<Payments />} />
      </Route>

      <Route path="admin" element={<RequireAuth roles={["admin"]}><AdminLayout /></RequireAuth>}>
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
