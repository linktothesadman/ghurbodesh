import { Outlet } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import { useSession } from "../lib/SessionContext";
import { otherTools } from "./otherTools";

// Shell for hotel staff tools (front desk), same look as the admin portal
export default function StaffLayout() {
  const { user } = useSession();
  const sections = [{ title: "Front desk", items: [{ to: "/frontdesk", end: true, icon: "checkin", label: "Guest Check-In" }] }, ...otherTools(user?.role, "frontdesk")];
  return (
    <div className="min-h-full">
      <Sidebar subtitle="FRONT DESK" sections={sections} footer={{ title: "GhurboDesh Staff", subtitle: "Arrivals and check-in" }} />
      <div className="pl-60">
        <Header title="Front Desk" />
        <main className="px-8 py-8"><Outlet /></main>
      </div>
    </div>
  );
}
