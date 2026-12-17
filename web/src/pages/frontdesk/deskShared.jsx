import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import Icon from "../../components/Icon";

// What the signed-in staff account may do (from /api/desk/me, loaded by StaffLayout)
export const useDesk = () => useOutletContext() || { permissions: [], hotels: [] };
export const allowed = (desk, permission) => desk.permissions?.includes(permission);

const HOTEL_KEY = "ghurbodesh.frontdesk.hotel"; // the same hotel as on the check-in page

// The hotel this staff member is working at right now (only their assigned hotels)
export function useDeskHotel(hotels) {
  const [hotel, setHotel] = useState(() => localStorage.getItem(HOTEL_KEY) || "");
  useEffect(() => {
    if (hotels?.length && !hotels.some((h) => h.slug === hotel)) setHotel(hotels[0].slug);
  }, [hotel, hotels]);
  useEffect(() => { if (hotel) localStorage.setItem(HOTEL_KEY, hotel); }, [hotel]);
  return [hotel, setHotel];
}

export function HotelPicker({ hotels, value, onChange }) {
  if (!hotels?.length) return null;
  return (
    <label className="text-xs text-muted">Hotel
      <select className="input mt-1 min-w-[240px]" value={value} onChange={(e) => onChange(e.target.value)}>
        {hotels.map((h) => <option key={h._id} value={h.slug}>{h.name}</option>)}
      </select>
    </label>
  );
}

export function Notice({ notice, onClose }) {
  if (!notice) return null;
  return (
    <div className={`flex items-center justify-between gap-3 rounded-[8px] border px-4 py-3 text-sm ${notice.error ? "border-rejected/20 bg-rejected-soft text-rejected" : "border-brand/20 bg-brand-soft text-brand"}`} role="status">
      <span>{notice.text}</span><button onClick={onClose} aria-label="Dismiss"><Icon name="x" size={16} /></button>
    </div>
  );
}

export function PageHead({ eyebrow, title, children, right }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1 className="page-title mt-1">{title}</h1>
        {children && <p className="mt-1 max-w-[720px] text-[15px] text-muted">{children}</p>}
      </div>
      {right}
    </div>
  );
}
