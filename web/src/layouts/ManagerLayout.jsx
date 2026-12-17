import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import { useSession } from "../lib/SessionContext";
import { otherTools } from "./otherTools";

// Shell for hotel managers (room listings and front-desk staff), same look as the other staff tools
export default function ManagerLayout() {
  const { user } = useSession();
  const { pathname } = useLocation();
  const sections = [{ title: "Property", items: [
    { to: "/manage/rooms", icon: "bed", label: "Room Listings" },
    { to: "/manage/staff", icon: "user", label: "Front-Desk Staff" },
  ] }, ...otherTools(user?.role, "manage")];
  return (
    <div className="min-h-full">
      <Sidebar subtitle="HOTEL MANAGER" sections={sections} footer={{ title: "GhurboDesh Partners", subtitle: "Manage what guests see" }} />
      <div className="pl-60">
        <Header title={pathname.startsWith("/manage/staff") ? "Staff Accounts" : "Property & Room Listings"} />
        <main className="px-8 py-8"><Outlet /></main>
      </div>
    </div>
  );
}
