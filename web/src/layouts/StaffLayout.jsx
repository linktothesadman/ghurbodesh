import { Navigate, Outlet, useLocation } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import { ErrorNote, Loading } from "../components/States";
import { useSession } from "../lib/SessionContext";
import { useApi } from "../lib/useApi";
import { otherTools } from "./otherTools";

// Staff pages, and which staff role sees each one (see api/services/staff.py)
export const DESK_PAGES = [
  { to: "/frontdesk", end: true, icon: "checkin", label: "Guest Check-In", title: "Front Desk", needs: "checkin" },
  { to: "/frontdesk/bookings", icon: "search", label: "Booking Tools", title: "Booking Tools", needs: "cancel" },
  { to: "/frontdesk/rooms", icon: "bed", label: "Room Status", title: "Housekeeping", needs: "room_status" },
  { to: "/frontdesk/payments", icon: "receipt", label: "Payments", title: "Accounts", needs: "payments" },
];

// Shell for hotel staff tools, same look as the admin portal. The menu shows only what the staff role allows.
export default function StaffLayout() {
  const { user } = useSession();
  const { pathname } = useLocation();
  const desk = useApi("/api/desk/me");
  const pages = DESK_PAGES.filter((p) => desk.data?.permissions.includes(p.needs));
  const current = DESK_PAGES.find((p) => (p.end ? pathname === p.to : pathname.startsWith(p.to)));
  const sections = [{ title: desk.data?.label || "Front desk", items: pages }, ...otherTools(user?.role, "frontdesk")];

  let content = <Outlet context={desk.data} />;
  if (!desk.data) content = desk.error ? <ErrorNote error={desk.error} onRetry={desk.reload} /> : <Loading />;
  else if (current && !pages.includes(current)) content = pages.length ? <Navigate to={pages[0].to} replace /> : <ErrorNote error={new Error("Your staff role has no pages yet. Ask your hotel manager.")} />;
  else if (!desk.data.hotels.length) content = (
    <div className="rounded-[8px] border border-line bg-panel px-5 py-4 text-sm text-ink-2">No hotel is assigned to your account yet. Ask your hotel manager to add you to their hotel.</div>
  );

  return (
    <div className="min-h-full">
      <Sidebar subtitle="HOTEL STAFF" sections={sections} footer={{ title: desk.data?.label || "GhurboDesh Staff", subtitle: desk.data?.about || "Arrivals and check-in" }} />
      <div className="pl-60">
        <Header title={current?.title || "Front Desk"} />
        <main className="px-8 py-8">{content}</main>
      </div>
    </div>
  );
}
