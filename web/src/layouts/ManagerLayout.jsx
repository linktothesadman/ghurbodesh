import { Outlet } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import { useSession } from "../lib/SessionContext";
import { otherTools } from "./otherTools";

// Shell for hotel managers (property and room listings), same look as the other staff tools
export default function ManagerLayout() {
  const { user } = useSession();
  const sections = [{ title: "Property", items: [{ to: "/manage/rooms", icon: "bed", label: "Room Listings" }, { to: "/manage/applications", icon: "building", label: "Hotel Applications" }, { to: "/manage/occupancy", icon: "calendar", label: "Occupancy Calendar" }, { to: "/manage/staff", icon: "checkin", label: "Staff Management" }, { to: "/manage/seasonal-rates", icon: "calendar", label: "Seasonal Rates" }] }, ...otherTools(user?.role, "manage")];
  return (
    <div className="min-h-full">
      <Sidebar subtitle="HOTEL MANAGER" sections={sections} footer={{ title: "GhurboDesh Partners", subtitle: "Manage what guests see" }} />
      <div className="pl-60">
        <Header title="Property Management" />
        <main className="px-8 py-8"><Outlet /></main>
      </div>
    </div>
  );
}
