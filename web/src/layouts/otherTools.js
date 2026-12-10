// Sidebar section linking to the other areas the signed-in role can open
export function otherTools(role, current) {
  const items = [
    ["frontdesk", { to: "/frontdesk", end: true, icon: "checkin", label: "Front Desk" }, ["frontdesk", "hotel_manager", "admin"]],
    ["manage", { to: "/manage/rooms", icon: "bed", label: "Room Listings" }, ["hotel_manager", "admin"]],
    ["admin", { to: "/admin", end: true, icon: "dashboard", label: "Hotel Approvals" }, ["admin"]],
    ["site", { to: "/hotels", icon: "hotel", label: "Traveller site" }, ["frontdesk", "hotel_manager", "admin"]],
  ].filter(([key, , roles]) => key !== current && roles.includes(role)).map(([, item]) => item);
  return items.length ? [{ title: "Other tools", items }] : [];
}
