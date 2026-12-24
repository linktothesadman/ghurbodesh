// Simple stroke icons used across the app (20x20 by default)
const paths = {
  dashboard: "M3 3h6v8H3zM11 3h6v5h-6zM11 10h6v7h-6zM3 13h6v4H3z",
  applications: "M6 2h6l4 4v11a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM12 2v4h4M8 10h5M8 13h5",
  verified: "M10 2l2.2 1.6 2.7-.1.8 2.6 2.2 1.6-.9 2.6.9 2.6-2.2 1.6-.8 2.6-2.7-.1L10 18l-2.2-1.6-2.7.1-.8-2.6L2.1 12.3 3 9.7l-.9-2.6 2.2-1.6.8-2.6 2.7.1zM7 10l2 2 4-4",
  rejected: "M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM7 7l6 6M13 7l-6 6",
  search: "M9 16a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM18 18l-4-4",
  back: "M16 10H4M9 5l-5 5 5 5",
  checkin: "M8 3H4a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h4M13 14l4-4-4-4M17 10H8",
  hotel: "M3 17V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v12M13 8h3a1 1 0 0 1 1 1v8M2 17h16M6 7h1M9 7h1M6 10h1M9 10h1M6 13h1M9 13h1",
  compare: "M7 3v14M13 3v14M3 6h4M3 10h4M3 14h4M13 6h4M13 10h4M13 14h4",
  star: "M10 2l2.4 5 5.4.6-4 3.7 1.1 5.4L10 14l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z",
  check: "M4 10l4 4 8-8",
  x: "M5 5l10 10M15 5L5 15",
  plus: "M10 4v12M4 10h12",
  pin: "M10 18s6-5.3 6-10a6 6 0 1 0-12 0c0 4.7 6 10 6 10zM10 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  file: "M6 2h6l4 4v11a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM12 2v4h4",
  user: "M10 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 18a7 7 0 0 1 14 0",
  logout: "M8 17H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h4M13 14l4-4-4-4M17 10H8",
  bag: "M5 7h10l-1 10H6zM7.5 7V5.5a2.5 2.5 0 0 1 5 0V7",
  card: "M3 5h14a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM2 8.5h16M5 12h3",
  receipt: "M5 2h10v16l-2-1.5L11 18l-2-1.5L7 18l-2-1.5zM8 6h4M8 9h4M8 12h2",
  bed: "M2 16V5M2 12h16v4M18 12V9a2 2 0 0 0-2-2H9v5M5.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z",
  edit: "M13 3l4 4-9 9H4v-4zM11 5l4 4",
  trash: "M4 6h12M8 6V4h4v2M6 6l1 11h6l1-11",
  print: "M6 8V3h8v5M6 14H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-2M6 12h8v5H6z",
  heart: "M10 17s-7-4.4-7-9.5A3.8 3.8 0 0 1 10 5a3.8 3.8 0 0 1 7 2.5C17 12.6 10 17 10 17z",
  landmark: "M2 17h16M3 8h14M10 2l8 4H2zM5 8v7M8.5 8v7M11.5 8v7M15 8v7",
  compass: "M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM13.5 6.5l-2 5-5 2 2-5z",
  menu: "M3 5h14M3 10h14M3 15h14",
  mail: "M3 5h14a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM2.5 5.5L10 11l7.5-5.5",
  lock: "M5 9h10a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1zM7 9V6a3 3 0 0 1 6 0v3M10 13v2",
  calendar: "M4 4h12a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM3 8h14M7 2v4M13 2v4",
};

export default function Icon({ name, size = 20, className = "", strokeWidth = 1.7 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={strokeWidth}
      strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}
