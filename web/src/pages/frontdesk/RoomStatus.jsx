import { useState } from "react";
import StatusBadge from "../../components/StatusBadge";
import { Loading, ErrorNote, Empty } from "../../components/States";
import { useApi } from "../../lib/useApi";
import { api } from "../../lib/api";
import { formatTime } from "../../lib/format";
import { allowed, HotelPicker, Notice, PageHead, useDesk, useDeskHotel } from "./deskShared";

const ORDER = ["cleaning", "maintenance", "available", "occupied"];
const NEXT = { // what housekeeping can do from each status
  cleaning: [["available", "Mark clean"]],
  available: [["cleaning", "Needs cleaning"], ["maintenance", "Maintenance"]],
  maintenance: [["available", "Fixed"]],
  occupied: [],
};

// Housekeeping: every room of the hotel and its status
export default function RoomStatus() {
  const desk = useDesk();
  const [hotel, setHotel] = useDeskHotel(desk.hotels);
  const board = useApi(hotel ? `/api/desk/hotels/${hotel}/rooms` : null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(null);
  const canChange = allowed(desk, "room_status");

  const change = async (room, status) => {
    setBusy(room._id);
    try {
      const res = await api(`/api/desk/rooms/${room._id}`, { method: "PATCH", body: { status } });
      setNotice({ text: res.message });
      board.reload();
    } catch (err) {
      setNotice({ text: err.message, error: true });
    } finally {
      setBusy(null);
    }
  };

  const rooms = [...(board.data?.rooms || [])].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || a.roomNumber.localeCompare(b.roomNumber));
  return (
    <div className="space-y-6">
      <PageHead eyebrow="Housekeeping" title="Room status" right={<HotelPicker hotels={desk.hotels} value={hotel} onChange={setHotel} />}>
        Rooms that guests checked out of come here for cleaning. Mark them clean when they are ready for the next guest.
      </PageHead>
      <Notice notice={notice} onClose={() => setNotice(null)} />
      {board.data && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[["cleaning", "To clean"], ["maintenance", "Maintenance"], ["available", "Ready"], ["occupied", "Guest staying"]].map(([key, label]) => (
            <div key={key} className="card px-5 py-4"><div className="text-xs text-muted">{label}</div><div className="mt-1 text-2xl font-semibold text-ink">{board.data.counts[key]}</div></div>
          ))}
        </div>
      )}
      {board.loading && !board.data && <Loading />}
      <ErrorNote error={board.error} onRetry={board.reload} />
      {board.data && (rooms.length ? (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="border-b border-line bg-panel text-xs text-muted">
              <tr><th className="px-5 py-3 font-medium">Room</th><th className="px-5 py-3 font-medium">Type</th><th className="px-5 py-3 font-medium">Floor</th>
                <th className="px-5 py-3 font-medium">Status</th><th className="px-5 py-3 font-medium">Last change</th><th className="px-5 py-3" /></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rooms.map((r) => (
                <tr key={r._id}>
                  <td className="px-5 py-3 font-semibold text-ink">{r.roomNumber}</td>
                  <td className="px-5 py-3 text-ink-2">{r.type}</td>
                  <td className="px-5 py-3 text-ink-2">{r.floor ?? "—"}</td>
                  <td className="px-5 py-3"><StatusBadge status={`room_${r.status}`} /></td>
                  <td className="px-5 py-3 text-xs text-muted">{r.statusBy ? `${r.statusBy.name}, ${formatTime(r.statusAt)}` : "—"}</td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-2">
                      {canChange && NEXT[r.status]?.map(([status, label]) => (
                        <button key={status} className={status === "available" ? "btn-primary h-9 px-3" : "btn-secondary h-9 px-3"} disabled={busy === r._id}
                          onClick={() => change(r, status)}>{label}</button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <Empty title="No rooms at this hotel yet" />)}
    </div>
  );
}
