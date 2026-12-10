import { useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import { useApi } from "../lib/useApi";
import { useSession } from "../lib/SessionContext";
import { otherTools } from "./otherTools";

// Shell for the Hotel Approval Portal: sidebar + header + page body
export default function AdminLayout() {
  const navigate = useNavigate();
  const stats = useApi("/api/admin/stats");
  const [query, setQuery] = useState("");
  const { user } = useSession();

  const sections = [
    {
      title: "Workspace",
      items: [
        { to: "/admin", end: true, icon: "dashboard", label: "Dashboard" },
        { to: "/admin/applications", icon: "applications", label: "Hotel Applications", badge: stats.data?.stats.pending },
        { to: "/admin/verified", icon: "verified", label: "Verified Hotels" },
        { to: "/admin/rejected", icon: "rejected", label: "Rejected Hotels" },
      ],
    },
  ];

  return (
    <div className="min-h-full">
      <Sidebar subtitle="HOTEL APPROVAL PORTAL" sections={[...sections, ...otherTools(user?.role, "admin")]}
        footer={{ title: "GhurboDesh Admin", subtitle: "Hotel partner management" }} />
      <div className="pl-60">
        <Header title="Hotel Approval Portal"
          search={{
            placeholder: "Search hotels or applications",
            value: query,
            onChange: setQuery,
            onSubmit: () => navigate(`/admin/all?q=${encodeURIComponent(query.trim())}`),
          }} />
        <main className="px-8 py-8">
          <Outlet context={{ stats, refreshStats: stats.reload }} />
        </main>
      </div>
    </div>
  );
}
