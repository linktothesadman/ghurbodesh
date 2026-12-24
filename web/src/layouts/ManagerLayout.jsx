import { Outlet, useLocation } from "react-router-dom";
import AppShell from "../components/AppShell";
import { useSession } from "../lib/SessionContext";
import { otherTools } from "./otherTools";

// Shell for hotel managers (room listings and front-desk staff), same look as the other staff tools
export default function ManagerLayout() {
  const { user } = useSession();
  const { pathname } = useLocation();
  const items = [
    { to: "/manage/rooms", icon: "bed", label: "Room Listings", title: "Property & Room Listings" },
    { to: "/manage/applications", icon: "hotel", label: "Hotel Applications", title: "Hotel Applications" },
    { to: "/manage/occupancy", icon: "calendar", label: "Occupancy Calendar", title: "Occupancy Calendar" },
    { to: "/manage/seasonal-rates", icon: "calendar", label: "Seasonal Rates", title: "Seasonal Rates" },
    { to: "/manage/staff", icon: "user", label: "Hotel Staff", title: "Staff Accounts" },
  ];
  const sections = [{ title: "Property", items }, ...otherTools(user?.role, "manage")];
  return (
    <AppShell sidebar={{ subtitle: "HOTEL MANAGER", sections, footer: { title: "GhurboDesh Partners", subtitle: "Manage what guests see" } }}
      header={{ title: items.find((i) => pathname.startsWith(i.to))?.title || "Property Management" }}>
      <Outlet />
    </AppShell>
  );
}
