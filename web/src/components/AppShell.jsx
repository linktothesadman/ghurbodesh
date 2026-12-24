import { useState } from "react";
import Sidebar from "./Sidebar";
import Header from "./Header";

// Sidebar + header + page body for the staff tools. On wide screens the sidebar is always shown;
// on phones and tablets it slides in from the menu button in the header.
export default function AppShell({ sidebar, header, children }) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="min-h-full">
      <Sidebar {...sidebar} open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="lg:pl-60">
        <Header {...header} onMenu={() => setMenuOpen(true)} />
        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
