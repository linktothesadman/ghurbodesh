import { useNavigate } from 'react-router-dom';
import StatusBadge from './StatusBadge';
import { fmtDate } from '../utils';

export default function HotelTable({ hotels, showSubmitted = false, showReason = false, actionLabel = 'View' }) {
  const navigate = useNavigate();
  const th = 'px-5 py-3 text-left text-xs font-normal text-gray-500';

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[13px]">
        <thead className="bg-surface">
          <tr>
            <th className={th}>Hotel name</th>
            <th className={th}>Owner</th>
            <th className={th}>Location</th>
            {showSubmitted && <th className={th}>Submitted on</th>}
            {showReason && <th className={th}>Reason</th>}
            <th className={th}>Status</th>
            <th className={th}>Action</th>
          </tr>
        </thead>
        <tbody>
          {hotels.map((h) => (
            <tr key={h.id} className="border-t border-line">
              <td className="px-5 py-3">
                <div className="font-medium">{h.hotel_name}</div>
                <div className="text-[10px] text-gray-400">{h.id}</div>
              </td>
              <td className="px-5 py-3">{h.owner_name}</td>
              <td className="px-5 py-3">{h.location}</td>
              {showSubmitted && <td className="px-5 py-3">{fmtDate(h.submitted_on)}</td>}
              {showReason && <td className="max-w-[220px] px-5 py-3 text-gray-600">{h.reject_reason || '—'}</td>}
              <td className="px-5 py-3"><StatusBadge status={h.status} /></td>
              <td className="px-5 py-3">
                <button className="btn-primary min-w-[96px]" onClick={() => navigate(`/admin/applications/${h.id}`)}>
                  {actionLabel}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
