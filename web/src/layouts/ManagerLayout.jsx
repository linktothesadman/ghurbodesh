import { Outlet } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";

// Shell for hotel managers (property and room listings), same look as the other staff tools
export default function ManagerLayout() {
  const sections = [{ title: "Property", items: [{ to: "/manage/rooms", icon: "bed", label: "Room Listings" }] }];
  return (
    <div className="min-h-full">
      <Sidebar subtitle="HOTEL MANAGER" sections={sections} footer={{ title: "GhurboDesh Partners", subtitle: "Manage what guests see" }} />
      <div className="pl-60">
        <Header title="Property & Room Listings" user={{ name: "Ayesha Siddiqua", role: "Hotel manager" }} />
        <main className="px-8 py-8"><Outlet /></main>
      </div>
    </div>
  );
}
