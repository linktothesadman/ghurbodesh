import { Outlet } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";

// Shell for hotel staff tools (front desk), same look as the admin portal
export default function StaffLayout() {
  const sections = [{ title: "Front desk", items: [{ to: "/frontdesk", end: true, icon: "checkin", label: "Guest Check-In" }] }];
  return (
    <div className="min-h-full">
      <Sidebar subtitle="FRONT DESK" sections={sections} footer={{ title: "GhurboDesh Staff", subtitle: "Arrivals and check-in" }} />
      <div className="pl-60">
        <Header title="Front Desk" user={{ name: "Front Desk", role: "Hotel staff" }} />
        <main className="px-8 py-8"><Outlet /></main>
      </div>
    </div>
  );
}
